//go:build windows

// Живе місто: програма для Windows. Місто лежить на робочому столі замість шпалер, слухається миші просто там, а за клавішами Ctrl+Alt+G виходить на весь екран.
package main

import (
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

//go:embed all:web
var web embed.FS

const (
	name  = "Живе місто"
	class = "LiveCityHost"
	host  = "city.local"

	wmTray, wmRun, wmShow        = 0x8001, 0x8002, 0x8003
	idWatch, idWall              = 2, 3
	idAuto, idExit, idWeb, idMon = 10, 11, 12, 100
	idNew                        = 13
	wmMouse                      = 0x8004
	artifact                     = "https://claude.ai/artifact/XUi7JZaWbYbB8rz1G1Acgw"
)

var (
	u32, s32, k32 = windows.NewLazySystemDLL("user32.dll"), windows.NewLazySystemDLL("shell32.dll"), windows.NewLazySystemDLL("kernel32.dll")
	hwnd          uintptr
	taskbarMsg    uintptr
	cr            *edge.Chromium
	mode          = "wall"
	attached      bool
	paused        bool
	ready         bool
	busy          = -1
	icon          uintptr
	mu            sync.Mutex
	queue         []func()
	dir           = filepath.Join(os.Getenv("LocalAppData"), "LiveCity")
	conf          struct{ Monitor string }
	mouseOn       atomic.Int32 // 0 миша не для міста, 1 чекає першого кліку, 2 містом керують, 3 місто притемнене: лише лівий клік, він будить
	onWall        atomic.Bool  // режим шпалер, навіть коли місто закрите вікном
	onDesk        atomic.Bool  // місто лежить на столі й не закрите
	area          atomic.Value
	quitting      bool
	embedded      bool
	placed        rect
	version       = "0"  // справжній номер підставляє збірка
	fresh         string // завантажена нова версія, чекає перезапуску
	alive         bool
	stale, wakes  int
	born          = time.Now()
	lastBeat      time.Time
)

//go:uintptrescapes
func call(p string, a ...uintptr) uintptr { r, _, _ := u32.NewProc(p).Call(a...); return r }

var keep = map[string]*uint16{} // рядки для Windows живуть, поки живе програма
func ptr(s string) uintptr {
	if keep[s] == nil {
		keep[s], _ = windows.UTF16PtrFromString(s)
	}
	return uintptr(unsafe.Pointer(keep[s]))
}
func logf(f string, a ...any) {
	if w, e := os.OpenFile(filepath.Join(dir, "log.txt"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644); e == nil {
		fmt.Fprintf(w, time.Now().Format("2006-01-02 15:04:05 ")+f+"\n", a...)
		w.Close()
	}
}

// виконати у головному потоці
func ui(f func()) {
	mu.Lock()
	queue = append(queue, f)
	mu.Unlock()
	call("PostMessageW", hwnd, wmRun, 0, 0)
}
func send(k string, v any) {
	if ready {
		push_(k, v)
	}
}

// Відповідь на запит сторінки йде завжди, навіть коли місто ще завантажується: інакше сторінка чекала б на неї вічно
func reply(k string, id int, v any) { push_(k, map[string]any{"id": id, "v": v}) }
func push_(k string, v any) {
	if !embedded {
		return
	}
	b, _ := json.Marshal(v)
	cr.Eval(fmt.Sprintf("window.cityHost&&cityHost._(%q,%s)", k, b))
}

/* ---------- Монітори ---------- */
type rect struct{ L, T, R, B int32 }
type monInfo struct {
	Size      uint32
	Mon, Work rect
	Flags     uint32
	Device    [32]uint16
}
type monitor struct {
	h       uintptr
	r, work rect
	dev     string
	main    bool
}

var found []monitor
var enumMon = syscall.NewCallback(func(h, dc, r, p uintptr) uintptr {
	i := monInfo{}
	i.Size = uint32(unsafe.Sizeof(i))
	call("GetMonitorInfoW", h, uintptr(unsafe.Pointer(&i)))
	found = append(found, monitor{h, i.Mon, i.Work, windows.UTF16ToString(i.Device[:]), i.Flags&1 == 1})
	return 1
})

func monitors() []monitor { found = nil; call("EnumDisplayMonitors", 0, 0, enumMon, 0); return found }
func target() monitor {
	l := monitors()
	for _, m := range l {
		if m.dev == conf.Monitor {
			return m
		}
	}
	for _, m := range l {
		if m.main {
			return m
		}
	}
	if len(l) > 0 {
		return l[0]
	}
	return monitor{r: rect{0, 0, 1920, 1080}}
}

/* ---------- Місце за значками робочого столу ---------- */
var workerW, defView uintptr
var enumTop = syscall.NewCallback(func(h, p uintptr) uintptr {
	if d := call("FindWindowExW", h, 0, ptr("SHELLDLL_DefView"), 0); d != 0 {
		defView = d
		workerW = call("FindWindowExW", 0, h, ptr("WorkerW"), 0)
	}
	return 1
})

const (
	gwlStyle, gwlEx   = ^uintptr(15), ^uintptr(19) // -16, -20
	wsChild, wsPopup  = 0x40000000, 0x80000000
	exLayered, exTool = 0x80000, 0x80
	exNoRedir         = 0x200000
)

func style(add, del uintptr) {
	s := call("GetWindowLongPtrW", hwnd, gwlStyle)
	call("SetWindowLongPtrW", hwnd, gwlStyle, s&^del|add)
}
func exStyle(add, del uintptr) {
	s := call("GetWindowLongPtrW", hwnd, gwlEx)
	call("SetWindowLongPtrW", hwnd, gwlEx, s&^del|add)
}

func attach() bool {
	prog := call("FindWindowW", ptr("Progman"), 0)
	if prog == 0 {
		return false
	}
	var res uintptr
	call("SendMessageTimeoutW", prog, 0x052C, 0xD, 0x1, 0, 1000, uintptr(unsafe.Pointer(&res)))
	workerW, defView = 0, 0
	call("EnumWindows", enumTop, 0)
	raised := call("GetWindowLongPtrW", prog, gwlEx)&exNoRedir != 0 // новіші збірки Windows 11: значки й шпалери лежать в одному вікні Progman
	parent := workerW
	if raised {
		workerW = call("FindWindowExW", prog, 0, ptr("WorkerW"), 0)
		defView = call("FindWindowExW", prog, 0, ptr("SHELLDLL_DefView"), 0)
		parent = prog
	}
	if parent == 0 {
		parent = prog
	}
	call("ShowWindow", hwnd, 0)
	style(wsChild, wsPopup)
	if raised {
		exStyle(exLayered, 0)
		call("SetLayeredWindowAttributes", hwnd, 0, 255, 2)
	}
	if call("SetParent", hwnd, parent) == 0 {
		logf("SetParent не вдався, raised=%v", raised)
		style(wsPopup, wsChild)
		return false
	}
	m := target()
	p := [2]int32{m.r.L, m.r.T}
	call("MapWindowPoints", 0, parent, uintptr(unsafe.Pointer(&p)), 1)
	after := uintptr(0)
	if raised && defView != 0 {
		after = defView // одразу під значками
	}
	call("SetWindowPos", hwnd, after, uintptr(p[0]), uintptr(p[1]), uintptr(m.r.R-m.r.L), uintptr(m.r.B-m.r.T), 0x10|0x40)
	if raised && workerW != 0 {
		call("SetWindowPos", workerW, hwnd, 0, 0, 0, 0, 0x13) // звичайні шпалери нижче за місто
	}
	attached = true
	placed = m.r
	area.Store(m.r)
	logf("шпалери: raised=%v worker=%x view=%x %v", raised, workerW, defView, m.r)
	return true
}

func detach() {
	if !attached {
		return
	}
	attached = false
	call("ShowWindow", hwnd, 0)
	call("SetParent", hwnd, 0)
	style(wsPopup, wsChild)
	exStyle(0, exLayered)
	p := uintptr(0) // повернути звичайні шпалери
	call("SystemParametersInfoW", 20, 0, p, 2)
}

func setMode(m string) {
	mode = m
	if m == "wall" {
		if !attach() {
			mode = "watch"
			front()
			balloon("Не вдалося лягти під значки", "Місто відкрите звичайним вікном на весь екран.")
		}
	} else {
		detach()
		front()
	}
	wake()
	untype()
	pause(false)
	onDesk.Store(mode == "wall")
	onWall.Store(mode == "wall")
	inset()
	send("mode", mode)
}

// скільки місця з країв займає панель завдань: сторінка відсуває від неї свої кнопки
func inset() {
	m := target()
	if mode != "wall" {
		m.work = m.r
	}
	send("inset", map[string]int32{"l": m.work.L - m.r.L, "t": m.work.T - m.r.T, "r": m.r.R - m.work.R, "b": m.r.B - m.work.B})
}

/* ---------- Мишка на робочому столі ---------- */
// Над містом лежать значки, тому мишку отримує стіл, а не ми. Поки курсор над порожнім місцем столу, програма слухає мишку й передає рухи сторінці.
// Над іншими вікнами й значками вона не слухає нічого, клавіатуру не чує (хіба на прогулянці, див. walkKeys).
type mouse struct {
	K    string `json:"k"`
	X, Y int32
	D    int32
}
type point struct{ X, Y int32 }

var (
	mq       []mouse
	mqMu     sync.Mutex
	hookID   uintptr
	held     bool
	heldR    bool
	iconSeen bool
	desk     uintptr // список значків під курсором
	seen     = map[string]bool{}
)

func (m mouse) MarshalJSON() ([]byte, error) {
	return []byte(fmt.Sprintf(`{"k":%q,"x":%d,"y":%d,"d":%d}`, m.K, m.X, m.Y, m.D)), nil
}
func push(k string, p point, d int32) {
	r, _ := area.Load().(rect)
	mqMu.Lock()
	n := len(mq)
	if n > 0 && k == "move" && mq[n-1].K == "move" {
		mq[n-1].X, mq[n-1].Y = p.X-r.L, p.Y-r.T
	} else {
		mq = append(mq, mouse{k, p.X - r.L, p.Y - r.T, d})
	}
	mqMu.Unlock()
	if n == 0 {
		call("PostMessageW", hwnd, wmMouse, 0, 0)
	}
}
func className(w uintptr) string {
	var c [64]uint16
	call("GetClassNameW", w, uintptr(unsafe.Pointer(&c)), 64)
	return windows.UTF16ToString(c[:])
}
func overDesk(p point) bool {
	r, ok := area.Load().(rect)
	if !ok || p.X < r.L || p.Y < r.T || p.X >= r.R || p.Y >= r.B {
		return false
	}
	w := call("WindowFromPoint", uintptr(uint32(p.X))|uintptr(uint32(p.Y))<<32)
	if w == 0 {
		return false
	}
	desk = 0
	switch className(w) {
	case "SysListView32":
		desk = w
	case "SHELLDLL_DefView", "Progman", "WorkerW", class:
	default:
		if !strings.HasPrefix(className(w), "Chrome_") {
			return false
		}
	}
	n := className(call("GetAncestor", w, 2))
	return n == "Progman" || n == "WorkerW"
}
func ask(w, msg uintptr) int32 { // запитати стіл, але не чекати на нього довше за мить
	r := ^uintptr(0)
	if w == 0 || call("SendMessageTimeoutW", w, msg, 0, 0, 2, 60, uintptr(unsafe.Pointer(&r))) == 0 {
		return -1
	}
	return int32(r)
}

var hookProc = syscall.NewCallback(func(n, wp, lp uintptr) uintptr {
	if int32(n) >= 0 {
		i := (*struct {
			P     point
			Data  uint32
			Flags uint32
			Time  uint32
			Extra uintptr
		})(unsafe.Pointer(lp))
		full := mouseOn.Load() == 2
		switch wp {
		case 0x200:
			if full || held || heldR {
				push("move", i.P, 0)
			}
		case 0x201:
			if hot := overDesk(i.P); hot && ask(desk, 0x103D) != -1 {
				if !iconSeen {
					iconSeen = true
					logf("клік по значку лишаю столу")
				}
			} else if hot && !full { // перший клік лише вмикає керування, стіл його теж отримує
				push("down", i.P, 0)
			} else if hot { // LVM_GETHOTITEM: під курсором немає значка
				held = true
				push("move", i.P, 0)
				push("down", i.P, 0)
				if ask(desk, 0x1032) <= 0 { // вибрані значки спершу мають згаснути, тоді клік бачить і стіл
					return 1
				}
			}
		case 0x202:
			if held {
				held = false
				push("up", i.P, 0)
				if ask(desk, 0x1032) <= 0 {
					return 1
				}
			}
		case 0x204: // правий клік притемнює місто або крутить його. На притемненому столі, як і над значком, це звичайне меню Windows
			if (full || mouseOn.Load() == 1) && overDesk(i.P) && ask(desk, 0x103D) == -1 {
				heldR = true
				if full { // правою крутять місто
					push("rdown", i.P, 0)
				}
				return 1
			}
		case 0x205:
			if heldR {
				heldR = false
				push("right", i.P, 0)
				return 1
			}
		case 0x20A:
			if full && overDesk(i.P) {
				push("wheel", i.P, int32(int16(i.Data>>16)))
				return 1
			}
		}
	}
	return call("CallNextHookEx", 0, n, wp, lp)
})

func mouseThread() {
	runtime.LockOSThread()
	var m struct {
		Wnd  uintptr
		Msg  uint32
		W, L uintptr
		Time uint32
		X, Y int32
		_    uint32
	}
	inst, _, _ := k32.NewProc("GetModuleHandleW").Call(0)
	timer := call("SetTimer", 0, 0, 70, 0)
	for int32(call("GetMessageW", uintptr(unsafe.Pointer(&m)), 0, 0, 0)) > 0 {
		if m.Msg != 0x113 || m.W != timer {
			continue
		}
		var p point
		call("GetCursorPos", uintptr(unsafe.Pointer(&p)))
		on := held || heldR || onDesk.Load() && mouseOn.Load() > 0 && overDesk(p)
		if on && hookID == 0 {
			hookID = call("SetWindowsHookExW", 14, hookProc, inst, 0)
			push("move", p, 0)
		} else if !on && hookID != 0 {
			call("UnhookWindowsHookEx", hookID)
			hookID, heldR = 0, false
			push("leave", p, 0)
		}
		if held && call("GetAsyncKeyState", 1)&0x8000 == 0 && hookID != 0 && !onDesk.Load() {
			held = false
		}
	}
}

/* ---------- Поле для тексту поверх робочого столу ---------- */
type typing struct {
	X, Y, W, H, Size int32
	V                string
	Set              bool
}

var (
	box, edit, editFont uintptr
	editBrush           uintptr
	mute                bool
)

func gdi(p string, a ...uintptr) uintptr {
	r, _, _ := windows.NewLazySystemDLL("gdi32.dll").NewProc(p).Call(a...)
	return r
}
func editText() string {
	n := call("GetWindowTextLengthW", edit)
	b := make([]uint16, n+1)
	call("GetWindowTextW", edit, uintptr(unsafe.Pointer(&b[0])), n+1)
	return strings.ReplaceAll(windows.UTF16ToString(b), "\r\n", "\n")
}

var editProc = syscall.NewCallback(func(h, msg, wp, lp uintptr) uintptr {
	switch msg {
	case 0x133: // кольори поля
		gdi("SetTextColor", wp, 0xD9ECE9)
		gdi("SetBkColor", wp, 0x22241A)
		return editBrush
	case 0x111:
		if wp>>16 == 0x300 && !mute {
			send("typed", map[string]string{"k": "text", "v": editText()})
		}
		return 0
	case 0x6:
		if wp&0xffff == 0 {
			ui(untype)
		} else if edit != 0 {
			call("SetFocus", edit)
		}
		return 0
	}
	return call("DefWindowProcW", h, msg, wp, lp)
})

func typeAt(t typing) {
	if mode != "wall" {
		return
	}
	pad := t.Size * 9 / 14
	x, y := uintptr(placed.L+t.X+1), uintptr(placed.T+t.Y+1)
	if box == 0 {
		inst, _, _ := k32.NewProc("GetModuleHandleW").Call(0)
		editBrush = gdi("CreateSolidBrush", 0x22241A)
		c := wndClass{Proc: editProc, Inst: inst, Cursor: call("LoadCursorW", 0, 32513), Brush: editBrush, Name: ptr(class + "Edit")}
		c.Size = uint32(unsafe.Sizeof(c))
		call("RegisterClassExW", uintptr(unsafe.Pointer(&c)))
		box = call("CreateWindowExW", 0x80|8, ptr(class+"Edit"), ptr(name), wsPopup, x, y, uintptr(t.W-2), uintptr(t.H-2), 0, 0, inst, 0)
		edit = call("CreateWindowExW", 0, ptr("EDIT"), 0, wsChild|0x10000000|0x4|0x40, uintptr(pad), uintptr(pad*7/9), uintptr(t.W-2-pad*2), uintptr(t.H-2-pad*14/9), box, 0, inst, 0)
		editFont = gdi("CreateFontW", uintptr(-t.Size), 0, 0, 0, 400, 0, 0, 0, 1, 0, 0, 5, 0, ptr("Segoe UI"))
		call("SendMessageW", edit, 0x30, editFont, 1)
		call("SendMessageW", edit, 0xC5, 600, 0)
	} else {
		call("SetWindowPos", box, ^uintptr(0), x, y, uintptr(t.W-2), uintptr(t.H-2), 0x10)
		call("SetWindowPos", edit, 0, uintptr(pad), uintptr(pad*7/9), uintptr(t.W-2-pad*2), uintptr(t.H-2-pad*14/9), 0x14)
	}
	if t.Set && t.V != editText() {
		mute = true
		s, _ := windows.UTF16PtrFromString(strings.ReplaceAll(t.V, "\n", "\r\n"))
		call("SetWindowTextW", edit, uintptr(unsafe.Pointer(s)))
		call("SendMessageW", edit, 0xB1, 60000, 60000)
		mute = false
	}
	if call("GetForegroundWindow") != box {
		me, _, _ := k32.NewProc("GetCurrentThreadId").Call()
		f := call("GetWindowThreadProcessId", call("GetForegroundWindow"), 0)
		call("AttachThreadInput", me, f, 1)
		call("ShowWindow", box, 5)
		call("SetForegroundWindow", box)
		call("SetFocus", edit)
		call("AttachThreadInput", me, f, 0)
		if !seen["edit"] {
			seen["edit"] = true
			logf("поле для тексту: у фокусі %v", call("GetForegroundWindow") == box)
		}
	}
}
func untype() {
	if box != 0 {
		b := box
		box, edit = 0, 0
		call("DestroyWindow", b)
		gdi("DeleteObject", editFont)
		send("typed", map[string]string{"k": "end"})
	}
}
func editKey(msg uint32, w uintptr) bool { // Enter, Esc і Ctrl+A у полі
	if msg != 0x100 {
		return false
	}
	switch {
	case w == 13 && call("GetKeyState", 16)&0x8000 == 0:
		send("typed", map[string]string{"k": "enter", "v": editText()})
	case w == 27:
		untype()
	case w == 'A' && call("GetKeyState", 17)&0x8000 != 0:
		call("SendMessageW", edit, 0xB1, 0, ^uintptr(0))
	default:
		return false
	}
	return true
}

/*
---------- Клавіші для прогулянки містом ----------

	На робочому столі сторінка не має фокуса, тому на час прогулянки з'являється маленьке прозоре вікно, яке його бере.
	Клавіші чує лише воно, лише поки активне, і передає тільки ті, що потрібні для ходьби.
*/
var (
	walker  uintptr
	walking bool
)

func walkKey(k uintptr) bool {
	switch k {
	case 'W', 'A', 'S', 'D', 'E', '2', '3', '4', 16, 27, 32, 37, 38, 39, 40:
		return true
	}
	return false
}

var walkProc = syscall.NewCallback(func(h, msg, wp, lp uintptr) uintptr {
	switch msg {
	case 0x100, 0x101:
		if walkKey(wp) && !(msg == 0x100 && lp&(1<<30) != 0 && wp != 'W') {
			k := "down"
			if msg == 0x101 {
				k = "up"
			}
			send("key", map[string]any{"k": k, "v": wp})
		}
		return 0
	case 0x6:
		if wp&0xffff == 0 {
			send("key", map[string]any{"k": "end"})
		}
		return 0
	}
	return call("DefWindowProcW", h, msg, wp, lp)
})

func walkKeys(on bool) {
	walking = on && mode == "wall"
	if !walking {
		if walker != 0 {
			w := walker
			walker = 0
			call("DestroyWindow", w)
		}
		return
	}
	if walker == 0 {
		inst, _, _ := k32.NewProc("GetModuleHandleW").Call(0)
		c := wndClass{Proc: walkProc, Inst: inst, Cursor: call("LoadCursorW", 0, 32512), Name: ptr(class + "Walk")}
		c.Size = uint32(unsafe.Sizeof(c))
		call("RegisterClassExW", uintptr(unsafe.Pointer(&c)))
		walker = call("CreateWindowExW", 0x80|0x80000|8, ptr(class+"Walk"), ptr(name), wsPopup, uintptr(placed.L), uintptr(placed.T), 1, 1, 0, 0, inst, 0)
		call("SetLayeredWindowAttributes", walker, 0, 1, 2)
	}
	if f := call("GetForegroundWindow"); f != walker {
		me, _, _ := k32.NewProc("GetCurrentThreadId").Call()
		t := call("GetWindowThreadProcessId", f, 0)
		call("AttachThreadInput", me, t, 1)
		call("ShowWindow", walker, 5)
		call("SetForegroundWindow", walker)
		call("SetFocus", walker)
		call("AttachThreadInput", me, t, 0)
		logf("прогулянка: клавіші %v", call("GetForegroundWindow") == walker)
	}
}

// WebView2 запам’ятовує вікно схованим, якщо воно таким було під час створення чи перенесення, і не малює жодного кадру.
// Сховати й показати його ще раз: єдиний надійний спосіб повідомити, що сторінку видно.
func wake() {
	if embedded {
		cr.Hide()
		cr.Show()
		cr.Resize()
		cr.NotifyParentWindowPositionChanged()
	}
}
func front() {
	m := target()
	call("SetWindowPos", hwnd, 0, uintptr(m.r.L), uintptr(m.r.T), uintptr(m.r.R-m.r.L), uintptr(m.r.B-m.r.T), 0x40|0x20)
	call("SetForegroundWindow", hwnd)
	if embedded {
		cr.Focus()
	}
}
func pause(on bool) {
	if on != paused {
		paused = on
		send("pause", on)
	}
}

/* ---------- Значок біля годинника ---------- */
type notify struct {
	Size             uint32
	Wnd              uintptr
	ID, Flags, Msg   uint32
	Icon             uintptr
	Tip              [128]uint16
	State, StateMask uint32
	Info             [256]uint16
	Ver              uint32
	Title            [64]uint16
	InfoFlags        uint32
	Guid             windows.GUID
	Balloon          uintptr
}

func tray(op uintptr, title, text string) {
	n := notify{Wnd: hwnd, ID: 1, Flags: 7, Msg: wmTray, Icon: icon}
	n.Size = uint32(unsafe.Sizeof(n))
	copy(n.Tip[:], windows.StringToUTF16(name+": Ctrl+Alt+G"))
	if text != "" {
		n.Flags |= 16
		n.InfoFlags = 1
		copy(n.Title[:], windows.StringToUTF16(title))
		copy(n.Info[:], windows.StringToUTF16(text))
	}
	s32.NewProc("Shell_NotifyIconW").Call(op, uintptr(unsafe.Pointer(&n)))
}
func balloon(title, text string) { tray(1, title, text) }

func menu() {
	m := call("CreatePopupMenu")
	item := func(h uintptr, id uintptr, s string, on bool) {
		f := uintptr(0)
		if on {
			f = 8
		}
		call("AppendMenuW", h, f, id, ptr(s))
	}
	item(m, idWatch, "На весь екран\tCtrl+Alt+G", mode != "wall")
	item(m, idWall, "Лежати на робочому столі", mode == "wall")
	call("AppendMenuW", m, 0x800, 0, 0)
	if l := monitors(); len(l) > 1 {
		sub, t := call("CreatePopupMenu"), target()
		for i, q := range l {
			s := fmt.Sprintf("Монітор %d, %d×%d", i+1, q.r.R-q.r.L, q.r.B-q.r.T)
			if q.main {
				s += ", головний"
			}
			item(sub, uintptr(idMon+i), s, q.dev == t.dev)
		}
		call("AppendMenuW", m, 0x10, sub, ptr("Де показувати"))
	}
	item(m, idAuto, "Запускати разом із Windows", autostart())
	item(m, idWeb, "Відкрити місто в Claude", false)
	item(m, idNew, "Перевірити оновлення (зараз "+version+")", false)
	call("AppendMenuW", m, 0x800, 0, 0)
	item(m, idExit, "Вийти", false)
	var p [2]int32
	call("GetCursorPos", uintptr(unsafe.Pointer(&p)))
	call("SetForegroundWindow", hwnd)
	id := call("TrackPopupMenu", m, 0x100|0x80|0x20, uintptr(p[0]), uintptr(p[1]), 0, hwnd, 0)
	call("DestroyMenu", m)
	switch {
	case id == idWatch:
		setMode("watch")
	case id == idWall:
		setMode("wall")
	case id == idAuto:
		setAuto(!autostart())
	case id == idNew:
		go update(true)
	case id == idWeb:
		open(artifact)
	case id == idExit:
		quitting = true
		call("DestroyWindow", hwnd)
	case id >= idMon:
		if l := monitors(); int(id-idMon) < len(l) {
			conf.Monitor = l[id-idMon].dev
			saveConf()
			detach()
			setMode(mode)
		}
	}
}

const runKey = `Software\Microsoft\Windows\CurrentVersion\Run`

func autostart() bool {
	k, e := registry.OpenKey(registry.CURRENT_USER, runKey, registry.QUERY_VALUE)
	if e != nil {
		return false
	}
	defer k.Close()
	_, _, e = k.GetStringValue("LiveCity")
	return e == nil
}
func setAuto(on bool) {
	k, e := registry.OpenKey(registry.CURRENT_USER, runKey, registry.SET_VALUE)
	if e != nil {
		return
	}
	defer k.Close()
	if on {
		exe, _ := os.Executable()
		k.SetStringValue("LiveCity", `"`+exe+`" --wall`)
	} else {
		k.DeleteValue("LiveCity")
	}
}
func open(u string) {
	if strings.HasPrefix(u, "https://") {
		s32.NewProc("ShellExecuteW").Call(0, ptr("open"), ptr(u), 0, 0, 1)
	}
}
func saveConf() {
	b, _ := json.Marshal(conf)
	os.WriteFile(filepath.Join(dir, "config.json"), b, 0o644)
}

/* ---------- Погода за вікном: open-meteo, без ключів і реєстрації ---------- */
func get(u string, v any) error {
	c := http.Client{Timeout: 12 * time.Second}
	r, e := c.Get(u)
	if e != nil {
		return e
	}
	defer r.Body.Close()
	b, e := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if e != nil {
		return e
	}
	return json.Unmarshal(b, v)
}
func weather(zone string) any {
	lat, lon, place := 0.0, 0.0, ""
	switch zone {
	case "Europe/Kiev", "Europe/Kyiv":
		lat, lon = 50.45, 30.52
	case "Europe/Stockholm":
		lat, lon = 57.71, 11.97
	default:
		if strings.HasPrefix(zone, "@") { // місце з геолокації, якщо господар дозволив
			if n, _ := fmt.Sscanf(zone[1:], "%f,%f", &lat, &lon); n != 2 {
				return nil
			}
			break
		}
		p := strings.Split(zone, "/")
		var g struct {
			Results []struct {
				Latitude, Longitude float64
				Name                string
			}
		}
		if get("https://geocoding-api.open-meteo.com/v1/search?count=1&language=uk&name="+url.QueryEscape(strings.ReplaceAll(p[len(p)-1], "_", " ")), &g) != nil || len(g.Results) == 0 {
			return nil
		}
		lat, lon, place = g.Results[0].Latitude, g.Results[0].Longitude, g.Results[0].Name
	}
	var w struct {
		Current struct {
			Temperature float64  `json:"temperature_2m"`
			Code        int      `json:"weather_code"`
			Cloud       float64  `json:"cloud_cover"`
			Depth       *float64 `json:"snow_depth"` // скільки снігу лежить насправді, м
		}
	}
	if e := get(fmt.Sprintf("https://api.open-meteo.com/v1/forecast?latitude=%.2f&longitude=%.2f&current=temperature_2m,weather_code,cloud_cover,snow_depth", lat, lon), &w); e != nil {
		logf("погода: %v", e)
		return nil
	}
	c, wet, kind := w.Current.Code, 0.0, "rain"
	switch {
	case c >= 51 && c <= 57:
		wet = .35
	case c >= 61 && c <= 82, c >= 95: // дощ, сніг, злива, гроза
		wet = .8
	case c == 85, c == 86:
		wet = .8
	}
	if c >= 71 && c <= 77 || c == 85 || c == 86 || w.Current.Temperature < .5 {
		kind = "snow"
	}
	return map[string]any{"wet": wet, "kind": kind, "cloud": w.Current.Cloud / 100, "temp": w.Current.Temperature, "place": place, "depth": w.Current.Depth}
}

/* ---------- Сторінка й програма розмовляють ---------- */
const bridge = `(()=>{const w=window.chrome.webview,cb={},q={};let id=0;const s=o=>w.postMessage(JSON.stringify(o));const ask=(k,v)=>new Promise(r=>{q[++id]=r;s({k,id,v})}),done=v=>{const f=q[v.id];delete q[v.id];f&&f(v.v)};window.cityHost={_:(k,v)=>k==='weather'||k==='rpc'?done(v):cb[k]&&cb[k](v),weather:c=>ask('weather',c||Intl.DateTimeFormat().resolvedOptions().timeZone),ask:o=>ask('ask',JSON.stringify(o)),ai:()=>ask('ai','{}'),files:(op,dir,o)=>ask('files',JSON.stringify({op,dir,...o})),login:()=>s({k:'login'}),onMode:f=>cb.mode=f,onIdle:f=>cb.idle=f,onPause:f=>cb.pause=f,onMouse:f=>cb.mouse=f,onTyped:f=>cb.typed=f,onInset:f=>cb.inset=f,onBar:f=>cb.bar=f,mouse:n=>s({k:'mouse',v:n?String(+n):''}),type:t=>s({k:'type',t}),untype:()=>s({k:'untype'}),keys:v=>s({k:'keys',v:v?'1':''}),onKey:f=>cb.key=f,notify:(t,v)=>s({k:'notify',v,h:t}),ready:()=>s({k:'ready'}),mode:m=>s({k:'mode',v:m}),open:u=>s({k:'open',v:u})};let ok=0,n=0;const log=v=>{if(n++<30)s({k:'log',v:String(v).slice(0,600)})};addEventListener('error',e=>log('помилка: '+(e.error&&e.error.stack||e.message||(e.target&&e.target.src))),true);addEventListener('unhandledrejection',e=>log('помилка: '+(e.reason&&e.reason.stack||e.reason)));const ce=console.error;console.error=(...a)=>{log(a.join(' '));ce(...a)};setInterval(()=>{const a=ok;ok=0;requestAnimationFrame(()=>ok=1);s({k:'beat',v:(a?'1 ':'0 ')+document.visibilityState})},2000);addEventListener('load',()=>setTimeout(()=>{try{const g=document.createElement('canvas').getContext('webgl2'),d=g&&g.getExtension('WEBGL_debug_renderer_info');log('відеокарта: '+(g?d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):'?':'WebGL2 недоступний'));const w=document.querySelector('#wait');if(w&&!w.classList.contains('off'))log('заставка: '+w.textContent.trim())}catch(e){log(e)}},9000))})()`

func message(s string, _ *edge.ICoreWebView2, _ *edge.ICoreWebView2WebMessageReceivedEventArgs) {
	var m struct {
		K, V, H string
		ID      int
		T       typing
	}
	if json.Unmarshal([]byte(s), &m) != nil {
		return
	}
	switch m.K {
	case "ready":
		ready = true
		barAgain.Store(true)
		inset()
		send("mode", mode)
	case "mouse":
		n := int32(0)
		if m.V != "" {
			n = int32(m.V[0] - '0')
		}
		mouseOn.Store(n)
	case "type":
		ui(func() { typeAt(m.T) })
	case "untype":
		ui(untype)
	case "keys":
		ui(func() { walkKeys(m.V == "1") })
	case "notify":
		ui(func() { balloon(m.H, m.V) })
	case "mode":
		if m.V == "wall" || m.V == "watch" {
			ui(func() { setMode(m.V) })
		}
	case "open":
		open(m.V)
	case "log":
		logf("сторінка: %s", m.V)
	case "beat":
		beat(m.V)
	case "ask", "ai", "files":
		rpc(m.K, m.ID, m.V)
	case "login":
		loginClaude()
	case "weather":
		go func() { v := weather(m.V); ui(func() { reply("weather", m.ID, v) }) }()
	}
}

/* ---------- Пульс: чи справді місто малюється ---------- */
func beat(v string) {
	lastBeat = time.Now()
	if v[0] == '1' {
		stale = 0
		if !alive {
			alive = true
			logf("місто малюється, версія %s, режим %s", version, mode)
		}
		return
	}
	if stale++; stale >= 2 && busy != 0 && call("IsIconic", hwnd) == 0 && wakes < 40 {
		wakes++
		logf("кадрів немає (%s), буджу сторінку, спроба %d", v, wakes)
		stale = 0
		ui(wake)
	}
}
func watchdog() {
	if !embedded || time.Since(lastBeat) < 25*time.Second || time.Since(born) < 25*time.Second || busy == 0 {
		return
	}
	logf("сторінка мовчить, відкриваю знову")
	lastBeat, ready = time.Now(), false
	cr.Navigate("https://" + host + "/index.html")
	wake()
}

/* ---------- Оновлення з GitHub: випуск → перевірка суми → заміна файла → перезапуск ---------- */
const releases = "https://api.github.com/repos/oleksiyevych/livecity/releases/latest"

func newer(a, b string) bool {
	num := func(s string) (o [3]int) {
		fmt.Sscanf(strings.TrimPrefix(s, "v"), "%d.%d.%d", &o[0], &o[1], &o[2])
		return
	}
	x, y := num(a), num(b)
	for i := range x {
		if x[i] != y[i] {
			return x[i] > y[i]
		}
	}
	return false
}
func update(asked bool) {
	say := func(s string) {
		logf("оновлення: %s", s)
		if asked {
			ui(func() { balloon(name, s) })
		}
	}
	var r struct {
		Tag    string `json:"tag_name"`
		Assets []struct {
			Name, Digest string
			URL          string `json:"browser_download_url"`
		}
	}
	if e := get(releases, &r); e != nil {
		say("не вдалося перевірити: " + e.Error())
		return
	}
	if !newer(r.Tag, version) || r.Tag == fresh {
		if asked {
			say("У тебе вже найновіша версія, " + version)
		}
		return
	}
	for _, a := range r.Assets {
		if a.Name != "LiveCity.exe" || !strings.HasPrefix(a.Digest, "sha256:") {
			continue
		}
		c := http.Client{Timeout: 10 * time.Minute}
		q, e := c.Get(a.URL)
		if e != nil {
			say(e.Error())
			return
		}
		b, e := io.ReadAll(io.LimitReader(q.Body, 200<<20))
		q.Body.Close()
		sum := sha256.Sum256(b)
		if e != nil || q.StatusCode != 200 || hex.EncodeToString(sum[:]) != a.Digest[7:] {
			say("файл завантажився з помилкою, спробую пізніше")
			return
		}
		exe, _ := os.Executable()
		os.Remove(exe + ".old")
		if e = os.WriteFile(exe+".new", b, 0o755); e == nil {
			if e = os.Rename(exe, exe+".old"); e == nil {
				if e = os.Rename(exe+".new", exe); e != nil {
					os.Rename(exe+".old", exe)
				}
			}
		}
		if e != nil {
			say("не можу замінити файл: " + e.Error())
			return
		}
		logf("оновлення: встановлено %s", r.Tag)
		ui(func() {
			fresh = r.Tag
			if mode == "wall" || asked {
				restart()
			} else {
				balloon("Є нова версія "+r.Tag, "Увімкнеться, щойно місто повернеться на робочий стіл.")
			}
		})
		return
	}
}
func restart() {
	exe, e := os.Executable()
	if e != nil {
		return
	}
	a := []string{"--again"}
	if mode == "wall" {
		a = append(a, "--wall")
	}
	quitting = true
	exec.Command(exe, a...).Start()
	call("DestroyWindow", hwnd)
}

/* ---------- Раз на секунду: чи не закрите місто іншим вікном, чи працює господар ---------- */
func tick() {
	watchdog()
	if fresh != "" && mode == "wall" {
		restart()
		return
	}
	if mode == "wall" {
		if attached && (call("GetParent", hwnd) == 0 || placed != target().r) { // змінилися монітори чи робочий стіл
			detach()
			setMode("wall")
		}
		f, hide := call("GetForegroundWindow"), false
		if f != 0 && f != hwnd {
			var c [64]uint16
			call("GetClassNameW", f, uintptr(unsafe.Pointer(&c)), 64)
			n := windows.UTF16ToString(c[:])
			if n != "Progman" && n != "WorkerW" && n != "Shell_TrayWnd" {
				t := target()
				var r rect
				call("GetWindowRect", f, uintptr(unsafe.Pointer(&r)))
				hide = r.L <= t.work.L+8 && r.T <= t.work.T+8 && r.R >= t.work.R-8 && r.B >= t.work.B-8
			} else if n == "Shell_TrayWnd" {
				hide = paused
			}
		}
		pause(hide)
		onDesk.Store(attached && !hide)
	} else {
		pause(call("IsIconic", hwnd) != 0)
	}
	li := struct{ Size, Time uint32 }{Size: 8}
	call("GetLastInputInfo", uintptr(unsafe.Pointer(&li)))
	now, _, _ := k32.NewProc("GetTickCount").Call()
	b := 0
	if uint32(now)-li.Time < 120000 {
		b = 1
	}
	if b != busy && ready {
		busy = b
		send("idle", b == 1)
	}
}

func proc(h, msg, wp, lp uintptr) uintptr {
	switch {
	case msg == wmRun:
		mu.Lock()
		q := queue
		queue = nil
		mu.Unlock()
		for _, f := range q {
			f()
		}
		return 0
	case msg == wmMouse:
		mqMu.Lock()
		q := mq
		mq = nil
		mqMu.Unlock()
		for _, e := range q {
			if e.K != "move" && !seen[e.K] {
				seen[e.K] = true
				logf("мишка на столі: %s %d,%d", e.K, e.X, e.Y)
			}
		}
		if len(q) > 0 {
			send("mouse", q)
		}
		return 0
	case msg == wmTray:
		if lp == 0x205 || lp == 0x7B {
			menu()
		} else if lp == 0x203 || lp == 0x202 {
			if mode == "wall" {
				setMode("watch")
			} else {
				call("SetForegroundWindow", hwnd)
			}
		}
		return 0
	case msg == wmShow:
		setMode("watch")
		return 0
	case msg == 0x312: // Ctrl+Alt+G
		if mode == "wall" {
			setMode("watch")
		} else {
			setMode("wall")
		}
		return 0
	case msg == 0x113:
		tick()
		return 0
	case msg == 0x5:
		if embedded {
			cr.Resize()
		}
		return 0
	case msg == 0x3:
		if embedded {
			cr.NotifyParentWindowPositionChanged()
		}
	case msg == 0x7:
		if embedded && mode != "wall" {
			cr.Focus()
		}
	case msg == 0x7E: // змінилися монітори
		if mode != "wall" {
			ui(func() { setMode(mode) })
		}
	case msg == 0x10: // Alt+F4 повертає місто на стіл, а не закриває
		if mode != "wall" {
			setMode("wall")
		}
		return 0
	case msg == 0x2:
		tray(2, "", "")
		call("SystemParametersInfoW", 20, 0, 0, 2)
		if !quitting { // Провідник перезапустився й забрав вікно з собою: відкритися знову
			if exe, e := os.Executable(); e == nil {
				exec.Command(exe, "--wall", "--again").Start()
			}
		}
		call("PostQuitMessage", 0)
		return 0
	case taskbarMsg != 0 && msg == taskbarMsg: // Провідник перезапустився
		tray(0, "", "")
		if mode == "wall" {
			attached = false
			attach()
		}
		return 0
	}
	return call("DefWindowProcW", h, msg, wp, lp)
}

type wndClass struct {
	Size, Style               uint32
	Proc                      uintptr
	ClsExtra, WndExtra        int32
	Inst, Icon, Cursor, Brush uintptr
	Menu, Name                uintptr
	IconSm                    uintptr
}

func unpack() string { // розкласти файли сторінки поруч із налаштуваннями
	out := filepath.Join(dir, "web")
	fs.WalkDir(web, "web", func(p string, d fs.DirEntry, e error) error {
		if e != nil {
			return e
		}
		t := filepath.Join(dir, filepath.FromSlash(p))
		if d.IsDir() {
			return os.MkdirAll(t, 0o755)
		}
		b, _ := web.ReadFile(p)
		return os.WriteFile(t, b, 0o644)
	})
	return out
}

// вікно вже запущеної програми: окреме або вкладене в робочий стіл
func running() uintptr {
	if w := call("FindWindowExW", 0, 0, ptr(class), 0); w != 0 {
		return w
	}
	if w := call("FindWindowExW", call("FindWindowW", ptr("Progman"), 0), 0, ptr(class), 0); w != 0 {
		return w
	}
	for q := call("FindWindowExW", 0, 0, ptr("WorkerW"), 0); q != 0; q = call("FindWindowExW", 0, q, ptr("WorkerW"), 0) {
		if w := call("FindWindowExW", q, 0, ptr(class), 0); w != 0 {
			return w
		}
	}
	return 0
}
func fail(s string) { call("MessageBoxW", 0, ptr(s), ptr(name), 0x10); os.Exit(1) }

func openPage(page string) {
	if !cr.Embed(hwnd) || cr.GetController() == nil {
		fail("Для програми потрібен Microsoft Edge WebView2. У Windows 11 він є від початку; якщо його видалено, встанови WebView2 Runtime із сайту Microsoft.")
	}
	embedded = true
	if s, e := cr.GetSettings(); e == nil {
		s.PutAreDefaultContextMenusEnabled(false)
		s.PutAreDevToolsEnabled(false)
		s.PutIsStatusBarEnabled(false)
		s.PutIsZoomControlEnabled(false)
		s.PutAreBrowserAcceleratorKeysEnabled(false)
	}
	cr.SetBackgroundColour(0x26, 0x33, 0x2f, 255)
	v3 := cr.GetICoreWebView2_3()
	if v3 == nil {
		fail("Онови Microsoft Edge WebView2: ця версія застаріла.")
	}
	if e := v3.SetVirtualHostNameToFolderMapping(host, page, edge.COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY_CORS); e != nil {
		logf("mapping: %v", e)
	}
	cr.Init(bridge)
	cr.Resize()
	cr.Navigate("https://" + host + "/index.html")
}

func main() {
	runtime.LockOSThread()
	call("SetProcessDpiAwarenessContext", ^uintptr(3))
	args := strings.Join(os.Args[1:], " ")
	wall := strings.Contains(args, "--wall")
	if strings.Contains(args, "--again") {
		time.Sleep(4 * time.Second)
	}
	if _, e := windows.CreateMutex(nil, false, windows.StringToUTF16Ptr("LiveCity.Single")); e == windows.ERROR_ALREADY_EXISTS {
		if w := running(); w != 0 && !wall {
			call("AllowSetForegroundWindow", ^uintptr(0))
			call("PostMessageW", w, wmShow, 0, 0)
		}
		return
	}
	for i := 0; wall && os.Getenv("LIVECITY_TEST") == "" && i < 90 && (call("FindWindowW", ptr("Progman"), 0) == 0 || call("FindWindowW", ptr("Shell_TrayWnd"), 0) == 0); i++ {
		time.Sleep(time.Second) // під час входу в Windows робочий стіл з’являється не одразу
	}
	os.MkdirAll(dir, 0o755)
	os.Remove(filepath.Join(dir, "log.txt"))
	if b, e := os.ReadFile(filepath.Join(dir, "config.json")); e == nil {
		json.Unmarshal(b, &conf)
	}
	page := unpack()
	inst, _, _ := k32.NewProc("GetModuleHandleW").Call(0)
	icon = call("LoadImageW", inst, 2, 1, 0, 0, 0x40)
	c := wndClass{Proc: syscall.NewCallback(proc), Inst: inst, Icon: icon, IconSm: icon, Cursor: call("LoadCursorW", 0, 32512), Name: ptr(class)}
	c.Size = uint32(unsafe.Sizeof(c))
	br, _, _ := windows.NewLazySystemDLL("gdi32.dll").NewProc("CreateSolidBrush").Call(0x2f3326)
	c.Brush = br
	call("RegisterClassExW", uintptr(unsafe.Pointer(&c)))
	m := target()
	hwnd = call("CreateWindowExW", 0, ptr(class), ptr(name), wsPopup|0x02000000, uintptr(m.r.L), uintptr(m.r.T), uintptr(m.r.R-m.r.L), uintptr(m.r.B-m.r.T), 0, 0, inst, 0)
	if hwnd == 0 {
		fail("Не вдалося створити вікно.")
	}
	taskbarMsg = call("RegisterWindowMessageW", ptr("TaskbarCreated"))
	cr = edge.NewChromium()
	cr.SetErrorCallback(func(e error) { logf("webview: %v", e) })
	cr.DataPath = filepath.Join(dir, "browser")
	cr.AdditionalBrowserArgs = []string{"--disable-features=CalculateNativeWinOcclusion,msSmartScreenProtection", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"}
	cr.MessageCallback = message
	cr.NavigationCompletedCallback = func(_ *edge.ICoreWebView2, _ *edge.ICoreWebView2NavigationCompletedEventArgs) { ui(wake) }
	cr.ProcessFailedCallback = func(_ *edge.ICoreWebView2, _ *edge.ICoreWebView2ProcessFailedEventArgs) {
		logf("процес сторінки впав, відкриваю знову")
		ready = false
		ui(func() { cr.Navigate("https://" + host + "/index.html") })
	}
	if wall { // вікно вже видно, коли народжується сторінка, інакше вона вважає себе схованою
		setMode("wall")
	} else {
		setMode("watch")
	}
	if os.Getenv("LIVECITY_TEST") == "" { // без сторінки: лише перевірити вікно й значок
		openPage(page)
		wake()
	}
	tray(0, "", "")
	if call("RegisterHotKey", hwnd, 1, 1|2|0x4000, 'G') == 0 {
		logf("Ctrl+Alt+G зайняте")
	}
	call("SetTimer", hwnd, 1, 1000, 0)
	go mouseThread()
	go barThread()
	if !wall {
		balloon(name, "Ctrl+Alt+G кладе місто на робочий стіл і повертає назад. На столі його теж можна клікати.")
	}
	if version != "0" && os.Getenv("LIVECITY_NOUPDATE") == "" {
		go func() {
			if exe, e := os.Executable(); e == nil {
				os.Remove(exe + ".old")
			}
			for time.Sleep(20 * time.Second); ; time.Sleep(3 * time.Hour) {
				update(false)
			}
		}()
	}
	var msg struct {
		Wnd  uintptr
		Msg  uint32
		W, L uintptr
		Time uint32
		X, Y int32
		_    uint32
	}
	for int32(call("GetMessageW", uintptr(unsafe.Pointer(&msg)), 0, 0, 0)) > 0 {
		if edit != 0 && msg.Wnd == edit && editKey(msg.Msg, msg.W) {
			continue
		}
		call("TranslateMessage", uintptr(unsafe.Pointer(&msg)))
		call("DispatchMessageW", uintptr(unsafe.Pointer(&msg)))
	}
}

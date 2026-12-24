//go:build windows

// Панель завдань: чи є розгорнуте вікно і де саме стоять значки відкритих програм. Сторінка малює під ними темну смугу й панельку.
package main

import (
	"hash/fnv"
	"runtime"
	"strings"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

type barState struct {
	Max   bool     `json:"max"`   // на цьому моніторі є розгорнуте вікно
	N     int      `json:"n"`     // скільки кнопок програм
	Apps  [4]int32 `json:"apps"`  // прямокутник кнопок програм від краю міста: ліво, верх, право, низ
	Group [4]int32 `json:"group"` // те саме разом із «Пуском» і пошуком
	Icons int32    `json:"icons"` // де праворуч закінчуються значки столу, що стоять у лівому верхньому куті; 0, якщо їх там немає
}

var (
	barAgain atomic.Bool // сторінка відкрилася заново: надіслати ще раз
	ole32    = windows.NewLazySystemDLL("ole32.dll")
	oleaut   = windows.NewLazySystemDLL("oleaut32.dll")
	dwm      = windows.NewLazySystemDLL("dwmapi.dll")
	winHash  uint64
	winMax   bool
	winMon   uintptr
)

// Вікна, які мають кнопку на панелі: видимі, з назвою, не службові
var enumWin = syscall.NewCallback(func(w, _ uintptr) uintptr {
	if w == hwnd || call("IsWindowVisible", w) == 0 {
		return 1
	}
	ex := uint32(call("GetWindowLongPtrW", w, gwlEx))
	if ex&0x80 != 0 || ex&0x40000 == 0 && call("GetWindow", w, 4) != 0 || call("GetWindowTextLengthW", w) == 0 {
		return 1
	}
	cloak := uint32(0)
	dwm.NewProc("DwmGetWindowAttribute").Call(w, 14, uintptr(unsafe.Pointer(&cloak)), 4)
	if cloak != 0 {
		return 1
	}
	h := fnv.New64a()
	h.Write((*[8]byte)(unsafe.Pointer(&w))[:])
	winHash ^= h.Sum64()
	if call("IsZoomed", w) != 0 && call("IsIconic", w) == 0 && call("MonitorFromWindow", w, 2) == winMon {
		winMax = true
	}
	return 1
})

/* ---------- UI Automation: справжні місця кнопок ---------- */
type com struct{ v *[64]uintptr }

//go:uintptrescapes
func (c *com) do(i int, a ...uintptr) bool {
	r, _, _ := syscall.SyscallN(c.v[i], append([]uintptr{uintptr(unsafe.Pointer(c))}, a...)...)
	return int32(r) >= 0
}
func (c *com) free() {
	if c != nil {
		c.do(2)
	}
}
func (c *com) text(i int) string {
	var s *uint16
	if !c.do(i, uintptr(unsafe.Pointer(&s))) || s == nil {
		return ""
	}
	t := windows.UTF16PtrToString(s)
	oleaut.NewProc("SysFreeString").Call(uintptr(unsafe.Pointer(s)))
	return t
}

func automation() *com {
	cls, iid := windows.GUID{Data1: 0xff48dba4, Data2: 0x60ef, Data3: 0x4201, Data4: [8]byte{0xaa, 0x87, 0x54, 0x10, 0x3e, 0xef, 0x59, 0x4e}}, windows.GUID{Data1: 0x30cbe57d, Data2: 0xd9d0, Data3: 0x452a, Data4: [8]byte{0xab, 0x13, 0x7a, 0xc5, 0xac, 0x48, 0x25, 0xee}}
	var a *com
	ole32.NewProc("CoInitializeEx").Call(0, 0)
	ole32.NewProc("CoCreateInstance").Call(uintptr(unsafe.Pointer(&cls)), 0, 1, uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&a)))
	return a
}
func taskbarOn(mon uintptr) uintptr {
	if w := call("FindWindowW", ptr16("Shell_TrayWnd"), 0); w != 0 && call("MonitorFromWindow", w, 2) == mon {
		return w
	}
	for w := uintptr(0); ; {
		if w = call("FindWindowExW", 0, w, ptr16("Shell_SecondaryTrayWnd"), 0); w == 0 || call("MonitorFromWindow", w, 2) == mon {
			return w
		}
	}
}

var ptrKeep = map[string]*uint16{} // свої рядки: ptr() належить головному потоку
func ptr16(s string) uintptr {
	if ptrKeep[s] == nil {
		ptrKeep[s], _ = windows.UTF16PtrFromString(s)
	}
	return uintptr(unsafe.Pointer(ptrKeep[s]))
}
func join(a [4]int32, r rect) [4]int32 {
	if a[2] == 0 {
		return [4]int32{r.L, r.T, r.R, r.B}
	}
	return [4]int32{min(a[0], r.L), min(a[1], r.T), max(a[2], r.R), max(a[3], r.B)}
}
func buttons(a *com, bar uintptr, m rect) (n int, apps, group [4]int32, ok bool) {
	var root, all, list *com
	if !a.do(6, bar, uintptr(unsafe.Pointer(&root))) || root == nil {
		return
	}
	defer root.free()
	if !a.do(21, uintptr(unsafe.Pointer(&all))) || all == nil {
		return
	}
	defer all.free()
	if !root.do(6, 4, uintptr(unsafe.Pointer(all)), uintptr(unsafe.Pointer(&list))) || list == nil {
		return
	}
	defer list.free()
	size := int32(0)
	list.do(3, uintptr(unsafe.Pointer(&size)))
	for i := int32(0); i < size && i < 300; i++ {
		var e *com
		if !list.do(4, uintptr(i), uintptr(unsafe.Pointer(&e))) || e == nil {
			continue
		}
		id := e.text(29)
		app := strings.HasPrefix(id, "Appid:") || strings.Contains(e.text(30), "TaskListButton")
		if app || id == "StartButton" || id == "SearchButton" || id == "TaskViewButton" {
			var r rect
			if e.do(43, uintptr(unsafe.Pointer(&r))) && r.R > r.L && r.B > r.T {
				r = rect{r.L - m.L, r.T - m.T, r.R - m.L, r.B - m.T}
				if group = join(group, r); app {
					apps = join(apps, r)
					n++
				}
			}
		}
		e.free()
	}
	return n, apps, group, true
}

// Значки столу біля годинника міста: правий край тих, що стоять у лівому верхньому куті
func iconsEdge(a *com, m rect) int32 {
	list := uintptr(0)
	if defView != 0 {
		list = call("FindWindowExW", defView, 0, ptr16("SysListView32"), 0)
	}
	if list == 0 || call("IsWindowVisible", list) == 0 {
		return 0
	}
	var root, all, kids *com
	if !a.do(6, list, uintptr(unsafe.Pointer(&root))) || root == nil {
		return 0
	}
	defer root.free()
	if !a.do(21, uintptr(unsafe.Pointer(&all))) || all == nil {
		return 0
	}
	defer all.free()
	if !root.do(6, 2, uintptr(unsafe.Pointer(all)), uintptr(unsafe.Pointer(&kids))) || kids == nil {
		return 0
	}
	defer kids.free()
	size, k, edge := int32(0), max(int32(call("GetDpiForWindow", list)), 96), int32(0)
	kids.do(3, uintptr(unsafe.Pointer(&size)))
	for i := int32(0); i < size && i < 200; i++ {
		var e *com
		if !kids.do(4, uintptr(i), uintptr(unsafe.Pointer(&e))) || e == nil {
			continue
		}
		var r rect
		if e.do(43, uintptr(unsafe.Pointer(&r))) && r.R > r.L && r.R-r.L < 200*k/96 && r.T-m.T < 130*k/96 && r.B > m.T && r.L-m.L < 330*k/96 && r.R > m.L {
			edge = max(edge, r.R-m.L)
		}
		e.free()
	}
	return edge
}

// Окремий потік: вікна дивиться чотири рази на секунду, а кнопки питає лише тоді, коли вікна змінилися, і зрідка про всяк випадок
func barThread() {
	runtime.LockOSThread()
	a := automation()
	if a == nil {
		logf("панель завдань: немає UI Automation, панельки не буде")
	}
	var last, cur barState
	var hash uint64
	left, told, zoomed := 3, 0, false
	for n := 0; ; n++ {
		time.Sleep(250 * time.Millisecond)
		m, ok := area.Load().(rect)
		if !ok || !onWall.Load() {
			barAgain.Store(true)
			continue
		}
		winHash, winMax, winMon = 14695981039346656037, false, call("MonitorFromRect", uintptr(unsafe.Pointer(&m)), 2)
		call("EnumWindows", enumWin, 0)
		if cur.Max = winMax; winMax && !zoomed {
			zoomed = true
			logf("розгорнуте вікно: темна смуга під панеллю завдань")
		}
		if winHash != hash {
			hash, left = winHash, 6 // кнопки ще їдуть на місце: перепитати кілька разів
		}
		if a != nil && (left > 0 || n%24 == 0) {
			left--
			if bar := taskbarOn(winMon); bar != 0 {
				if c, x, g, ok := buttons(a, bar, m); ok {
					if (c != cur.N || told == 0) && told < 8 {
						told++
						logf("панель завдань: програм %d, місце %v, усе разом %v", c, x, g)
					}
					cur.N, cur.Apps, cur.Group = c, x, g
				}
			}
		}
		if a != nil && n%80 == 2 {
			if e := iconsEdge(a, m); e != cur.Icons {
				cur.Icons = e
				logf("значки столу біля годинника: до %d", e)
			}
		}
		if cur != last || barAgain.Load() {
			if ready {
				barAgain.Store(false)
				last = cur
				v := cur
				ui(func() { send("bar", v) })
			}
		}
	}
}

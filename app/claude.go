//go:build windows

package main

// Claude для жителів: програма питає Claude Code, у який господар увійшов своєю підпискою. Ключів і паролів програма не бачить.

import (
	"bytes"
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/windows"
)

type rpcIn struct {
	Prompt string
	Search bool
	Fast   bool
	Op     string
	Dir    string
	Type   string
	Path   string
	Words  []string
}

var (
	aiSlots = make(chan struct{}, 2)
	plan    *tidyPlan
)

func findClaude() string {
	home := os.Getenv("USERPROFILE")
	for _, p := range []string{filepath.Join(home, ".local", "bin", "claude.exe"), filepath.Join(os.Getenv("LocalAppData"), "Microsoft", "WinGet", "Links", "claude.exe"), filepath.Join(os.Getenv("AppData"), "npm", "claude.cmd")} {
		if i, e := os.Stat(p); e == nil && !i.IsDir() {
			return p
		}
	}
	if p, e := exec.LookPath("claude"); e == nil {
		return p
	}
	return ""
}
func claude(limit time.Duration, stdin string, args ...string) (string, error) {
	exe := findClaude()
	if exe == "" {
		return "", os.ErrNotExist
	}
	ctx, stop := context.WithTimeout(context.Background(), limit)
	defer stop()
	c := exec.CommandContext(ctx, exe, args...)
	c.WaitDelay = 3 * time.Second
	c.Dir = filepath.Join(dir, "claude") // порожня тека: жодних файлів господаря поруч
	os.MkdirAll(c.Dir, 0o755)
	for _, v := range os.Environ() { // лише підписка: ключ API коштував би окремо
		if u := strings.ToUpper(v); !strings.HasPrefix(u, "ANTHROPIC_API_KEY=") && !strings.HasPrefix(u, "ANTHROPIC_AUTH_TOKEN=") {
			c.Env = append(c.Env, v)
		}
	}
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	c.Stdin = strings.NewReader(stdin)
	var o bytes.Buffer
	c.Stdout = &o
	e := c.Run()
	if ctx.Err() != nil {
		e = ctx.Err()
	}
	return o.String(), e
}
func aiState() string {
	if findClaude() == "" {
		return "none"
	}
	o, e := claude(25*time.Second, "", "auth", "status")
	var s struct{ LoggedIn *bool }
	if json.Unmarshal([]byte(o), &s) == nil && s.LoggedIn != nil {
		if *s.LoggedIn {
			return "ok"
		}
		return "login"
	}
	if e != nil {
		logf("claude auth status: %v", e)
		return "login"
	}
	return "ok"
}
func askClaude(q rpcIn) map[string]any {
	aiSlots <- struct{}{}
	defer func() { <-aiSlots }()
	a := []string{"-p", "--output-format", "json", "--no-session-persistence", "--strict-mcp-config", "--disable-slash-commands", "--system-prompt", "You are a resident of a small fictional town. Follow the message exactly and reply only with what it asks for."}
	model := "sonnet"
	if q.Fast {
		model = "haiku"
	}
	a = append(a, "--model", model)
	if q.Search {
		a = append(a, "--tools", "WebSearch", "--allowedTools", "WebSearch")
	} else {
		a = append(a, "--tools", "")
	}
	t := time.Now()
	o, e := claude(4*time.Minute, q.Prompt, a...)
	var r struct {
		Result  string
		IsError bool `json:"is_error"`
	}
	bad := json.Unmarshal([]byte(o), &r) != nil || r.IsError || strings.TrimSpace(r.Result) == ""
	code := ""
	if e != nil || bad {
		code = "fail"
		l := strings.ToLower(r.Result + o)
		switch {
		case e == os.ErrNotExist:
			code = "none"
		case e == context.DeadlineExceeded:
			code = "slow"
		case strings.Contains(l, "limit"):
			code = "limit"
		case strings.Contains(l, "login") || strings.Contains(l, "authenticat") || strings.Contains(l, "logged in"):
			code = "login"
		}
	}
	logf("claude: %s %.0f с %s", model, time.Since(t).Seconds(), code) // самі запити й відповіді в журнал не йдуть
	if code != "" {
		return map[string]any{"err": code}
	}
	return map[string]any{"text": r.Result}
}

/* ---------- Файли ---------- */
func folder(k string) string {
	id := windows.FOLDERID_Desktop
	switch k {
	case "downloads":
		id = windows.FOLDERID_Downloads
	case "pictures":
		id = windows.FOLDERID_Pictures
	case "documents":
		id = windows.FOLDERID_Documents
	case "videos":
		id = windows.FOLDERID_Videos
	case "music":
		id = windows.FOLDERID_Music
	}
	p, _ := windows.KnownFolderPath(id, 0)
	return p
}
func hidden(p string) bool {
	n, e := windows.UTF16PtrFromString(p)
	if e != nil {
		return true
	}
	a, e := windows.GetFileAttributes(n)
	return e != nil || a&(windows.FILE_ATTRIBUTE_HIDDEN|windows.FILE_ATTRIBUTE_SYSTEM) != 0
}
func files(q rpcIn) map[string]any {
	journal := filepath.Join(dir, "files.json")
	switch q.Op {
	case "plan":
		root := folder(q.Dir)
		p, e := makePlan(root, hidden)
		if root == "" || e != nil {
			return map[string]any{"err": "fail"}
		}
		plan = p
		logf("файли: у плані %d", p.Total)
		return map[string]any{"plan": p}
	case "do": // лише те, що було показано в плані
		if plan == nil {
			return map[string]any{"err": "old"}
		}
		n, bad := applyPlan(plan, journal)
		plan = nil
		logf("файли: розкладено %d, не вийшло %d", n, len(bad))
		return map[string]any{"n": n, "bad": bad}
	case "find": // лише читає назви й дати
		at := []string{folder(q.Dir)}
		if q.Dir == "" {
			at = []string{folder("desktop"), folder("downloads"), folder("pictures"), folder("documents"), folder("videos"), folder("music")}
		}
		l, named := findFiles(at, q.Type, q.Words, 12, hidden, time.Now().Add(9*time.Second))
		for i, end := 0, time.Now().Add(6*time.Second); i < len(l) && i < 8 && time.Now().Before(end); i++ {
			l[i].Thumb = thumb(l[i].Path, 88)
		}
		logf("файли: знайдено %d", len(l))
		return map[string]any{"list": l, "named": named}
	case "show": // відкрити теку й виділити файл, сам файл не запускається
		if i, e := os.Stat(q.Path); e != nil || i.IsDir() || strings.Contains(q.Path, `"`) {
			return map[string]any{"err": "gone"}
		}
		c := exec.Command("explorer.exe")
		c.SysProcAttr = &syscall.SysProcAttr{CmdLine: `explorer.exe /select,"` + filepath.Clean(q.Path) + `"`}
		if e := c.Start(); e == nil {
			go c.Wait()
		}
		return map[string]any{"ok": true}
	case "undo":
		n, bad := undoPlan(journal)
		logf("файли: повернуто %d, не вийшло %d", n, len(bad))
		return map[string]any{"n": n, "bad": bad}
	}
	return map[string]any{"err": "fail"}
}
func loginClaude() {
	if exe := findClaude(); exe != "" { // видиме вікно: входить сам господар
		c := exec.Command(exe, "auth", "login")
		c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x10}
		if e := c.Start(); e == nil {
			go c.Wait()
		} else {
			logf("claude auth login: %v", e)
		}
	}
}
func rpc(k string, id int, v string) {
	var q rpcIn
	json.Unmarshal([]byte(v), &q)
	go func() {
		var r any
		switch k {
		case "ask":
			r = askClaude(q)
		case "ai":
			r = map[string]any{"state": aiState()}
		case "files":
			r = files(q)
		}
		ui(func() { reply("rpc", id, r) })
	}()
}

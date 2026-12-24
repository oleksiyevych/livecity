package main

// Лад у теці: план, розкладання й повернення назад. Нічого не видаляє й не переписує.

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
)

type moved struct {
	From, To string
	Made     bool `json:",omitempty"` // теку призначення створило саме це розкладання
}
type group struct {
	Name  string   `json:"name"`
	N     int      `json:"n"`
	Files []string `json:"files"` // кілька назв для прикладу
}
type tidyPlan struct {
	ID     int64   `json:"id"`
	Total  int     `json:"total"`
	Groups []group `json:"groups"`
	Links  bool    `json:"links"` // є макети й картинки разом: посилання в макетах можуть збитися
	moves  []moved
}

var kinds = []struct{ name, ext string }{
	{"Картинки", "png jpg jpeg webp gif bmp svg heic tif tiff avif"},
	{"Макети", "psd psb ai eps indd idml fig sketch xd aep prproj afdesign afphoto"},
	{"Документи", "pdf doc docx odt rtf txt md xls xlsx csv ppt pptx pages epub"},
	{"Відео", "mp4 mov mkv avi webm m4v"},
	{"Музика", "mp3 wav flac ogg m4a aac"},
	{"Архіви", "zip rar 7z tar gz"},
	{"Шрифти", "ttf otf woff woff2"},
	{"Встановлювачі", "msi"},
}

func kindOf(file string) string {
	e := strings.TrimPrefix(strings.ToLower(filepath.Ext(file)), ".")
	if e == "" {
		return ""
	}
	if n := strings.ToLower(file); e == "exe" && (strings.Contains(n, "setup") || strings.Contains(n, "install")) {
		return "Встановлювачі"
	}
	for _, k := range kinds {
		if strings.Contains(" "+k.ext+" ", " "+e+" ") {
			return k.name
		}
	}
	return ""
}

// skip каже, що файл чіпати не можна: схований, системний, хмарна заглушка
func makePlan(root string, skip func(string) bool) (*tidyPlan, error) {
	l, e := os.ReadDir(root)
	if e != nil {
		return nil, e
	}
	p, at := &tidyPlan{Groups: []group{}}, map[string]*group{}
	for _, f := range l {
		path := filepath.Join(root, f.Name())
		k := kindOf(f.Name())
		if !f.Type().IsRegular() || strings.HasPrefix(f.Name(), ".") || strings.HasPrefix(f.Name(), "~$") || k == "" || skip != nil && skip(path) {
			continue
		}
		if at[k] == nil {
			at[k] = &group{Name: k}
		}
		g := at[k]
		g.N++
		if len(g.Files) < 3 {
			g.Files = append(g.Files, f.Name())
		}
		p.Total++
		p.moves = append(p.moves, moved{From: path, To: filepath.Join(root, k, f.Name())})
	}
	for _, k := range kinds {
		if g := at[k.name]; g != nil {
			p.Groups = append(p.Groups, *g)
		}
	}
	p.Links = at["Макети"] != nil && at["Картинки"] != nil
	return p, nil
}
func freeName(to string) string { // не переписувати однойменний файл; порожньо, якщо вільної назви не знайти
	ext := filepath.Ext(to)
	for i, q := 2, to; ; i++ {
		if _, e := os.Lstat(q); os.IsNotExist(e) {
			return q
		} else if e != nil { // задовга назва чи немає доступу: інші номери не допоможуть
			return ""
		}
		q = fmt.Sprintf("%s (%d)%s", strings.TrimSuffix(to, ext), i, ext)
	}
}

// Журнал: рядок на кожен крок. Обірваний запис псує лише останній рядок, а не весь журнал
func readJournal(path string) (l []moved, e error) {
	b, e := os.ReadFile(path)
	if e != nil {
		return nil, e
	}
	if bytes.HasPrefix(b, []byte("[")) || bytes.HasPrefix(b, []byte("null")) { // журнал старих версій: один список
		e = json.Unmarshal(b, &l)
		return l, e
	}
	for _, s := range bytes.Split(b, []byte("\n")) {
		var m moved
		if json.Unmarshal(s, &m) == nil && m.From != "" && m.To != "" {
			l = append(l, m)
		}
	}
	return l, nil
}
func writeJournal(path string, l []moved) error { // цілий старий журнал лишається, доки не записано цілий новий
	var b []byte
	for _, m := range l {
		s, _ := json.Marshal(m)
		b = append(append(b, s...), '\n')
	}
	if e := os.WriteFile(path+".new", b, 0o644); e != nil {
		return e
	}
	return os.Rename(path+".new", path)
}

// Кожен крок одразу записано в журнал, тож повернути можна й після збою
func applyPlan(p *tidyPlan, journal string) (done int, failed []string) {
	var l []moved
	w, e := os.Create(journal)
	if e != nil { // без журналу не розкладати
		for _, m := range p.moves {
			failed = append(failed, filepath.Base(m.From))
		}
		return 0, failed
	}
	made := map[string]bool{}
	for _, m := range p.moves {
		if _, e := os.Lstat(m.From); e != nil {
			continue
		}
		to := filepath.Dir(m.To)
		if _, e := os.Lstat(to); os.IsNotExist(e) && os.MkdirAll(to, 0o755) == nil {
			made[to] = true
		}
		m.Made = made[to]
		if m.To = freeName(m.To); m.To == "" {
			failed = append(failed, filepath.Base(m.From))
			continue
		}
		b, _ := json.Marshal(m)
		if _, e := w.Write(append(b, '\n')); e != nil {
			failed = append(failed, filepath.Base(m.From))
			break
		}
		if os.Rename(m.From, m.To) != nil {
			failed = append(failed, filepath.Base(m.From))
			continue
		}
		l = append(l, m)
	}
	w.Close()
	if len(l) == 0 { // повертати нічого
		os.Remove(journal)
	} else if len(failed) > 0 { // викинути кроки, які не вдалися
		writeJournal(journal, l)
	}
	return len(l), failed
}
func undoPlan(journal string) (done int, failed []string) {
	l, e := readJournal(journal)
	if e != nil { // не прочитався: не стирати
		return 0, nil
	}
	var rest []moved
	for i := len(l) - 1; i >= 0; i-- {
		m := l[i]
		if _, e := os.Lstat(m.To); e != nil { // файл уже кудись переклали самі
			continue
		}
		if to := freeName(m.From); to == "" || os.Rename(m.To, to) != nil {
			failed = append(failed, filepath.Base(m.To))
			rest = append(rest, m)
			continue
		}
		done++
		if m.Made { // лише порожню теку й лише свою
			os.Remove(filepath.Dir(m.To))
		}
	}
	if len(rest) > 0 {
		slices.Reverse(rest)
		writeJournal(journal, rest)
	} else {
		os.Remove(journal)
	}
	return
}

// Кілька розкладань водночас: стіл може чекати на «так», поки складається план завантажень.
// Кожне має свій номер і свій журнал. Номер 0 (сторінка його не назвала): останній план, останній журнал.
type tidyDesk struct {
	mu    sync.Mutex
	plans map[int64]*tidyPlan
	last  int64
}

func (t *tidyDesk) plan(root string, skip func(string) bool) (*tidyPlan, error) {
	t.mu.Lock()
	defer t.mu.Unlock()
	p, e := makePlan(root, skip)
	if e != nil {
		return nil, e
	}
	if t.plans == nil {
		t.plans = map[int64]*tidyPlan{}
	}
	t.last = max(time.Now().UnixMilli(), t.last+1) // не повторюється й після перезапуску
	p.ID = t.last
	t.plans[p.ID] = p
	return p, nil
}
func (t *tidyDesk) do(dir string, id int64) (n int, bad []string, ok bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if id == 0 {
		id = t.last
	}
	p := t.plans[id]
	if p == nil {
		return 0, nil, false
	}
	delete(t.plans, id)
	n, bad = applyPlan(p, filepath.Join(dir, fmt.Sprintf("files-%d.json", id)))
	return n, bad, true
}
func (t *tidyDesk) undo(dir string, id int64) (int, []string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if id != 0 {
		return undoPlan(filepath.Join(dir, fmt.Sprintf("files-%d.json", id)))
	}
	journal := "files.json" // журнал старих версій
	l, _ := os.ReadDir(dir)
	for _, f := range l { // за абеткою, тож останній збіг найновіший
		if n := f.Name(); strings.HasPrefix(n, "files-") && strings.HasSuffix(n, ".json") {
			journal = n
		}
	}
	return undoPlan(filepath.Join(dir, journal))
}

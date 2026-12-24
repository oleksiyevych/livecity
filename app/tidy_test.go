package main

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func names(d string) map[string]string {
	m := map[string]string{}
	filepath.Walk(d, func(p string, i os.FileInfo, e error) error {
		if i.Mode().IsRegular() {
			b, _ := os.ReadFile(p)
			r, _ := filepath.Rel(d, p)
			m[filepath.ToSlash(r)] = string(b)
		}
		return nil
	})
	return m
}
func TestTidy(t *testing.T) {
	d, j := t.TempDir(), filepath.Join(t.TempDir(), "j.json")
	w := func(n, s string) {
		os.MkdirAll(filepath.Dir(filepath.Join(d, n)), 0o755)
		os.WriteFile(filepath.Join(d, n), []byte(s), 0o644)
	}
	for n, s := range map[string]string{"а.PNG": "1", "б.jpg": "2", "лого.ai": "3", "x.pdf": "4", "Гра.lnk": "5", "LiveCity.exe": "6", "Setup App.exe": "7", "без": "8", "Картинки/а.PNG": "старий", "Тека/z.png": "9", "~$x.docx": "10", "hid.zip": "11"} {
		w(n, s)
	}
	before := names(d)
	p, e := makePlan(d, func(s string) bool { return filepath.Base(s) == "hid.zip" })
	if e != nil || p.Total != 5 || !p.Links {
		t.Fatal(e, p)
	}
	w("новий.png", "z") // з'явився після плану: не чіпати
	n, bad := applyPlan(p, j)
	a := names(d)
	if n != 5 || len(bad) > 0 || a["Картинки/а.PNG"] != "старий" || a["Картинки/а (2).PNG"] != "1" || a["Гра.lnk"] != "5" || a["LiveCity.exe"] != "6" || a["новий.png"] != "z" || a["Тека/z.png"] != "9" {
		t.Fatal(n, bad, a)
	}
	n, bad = undoPlan(j)
	a = names(d)
	delete(a, "новий.png")
	if n != 5 || len(bad) > 0 || len(a) != len(before) {
		t.Fatal(n, bad, a)
	}
	for k, v := range before {
		if a[k] != v {
			t.Fatal(k, a[k], v)
		}
	}
	if _, e := os.Stat(filepath.Join(d, "Макети")); e == nil {
		t.Fatal("порожня тека лишилася")
	}
}

// Програму вимкнули посеред запису журналу: усе, що записано раніше, має повернутися
func TestTidyCut(t *testing.T) {
	d, j := t.TempDir(), filepath.Join(t.TempDir(), "j.json")
	for _, n := range []string{"a.png", "b.png", "c.pdf"} {
		os.WriteFile(filepath.Join(d, n), []byte(n), 0o644)
	}
	p, _ := makePlan(d, nil)
	applyPlan(p, j)
	b, _ := os.ReadFile(j)
	os.WriteFile(j, b[:len(b)-10], 0o644)
	if n, bad := undoPlan(j); n != 2 || len(bad) > 0 {
		t.Fatal(n, bad, names(d))
	}
	os.WriteFile(j, []byte(`[{"From":"a","To"`), 0o644) // старий журнал, який не прочитати, не стирати
	if undoPlan(j); names(filepath.Dir(j))["j.json"] == "" {
		t.Fatal("журнал стерто")
	}
	old := filepath.Join(d, "Документи", "c.pdf") // журнал старої версії
	os.WriteFile(j, []byte(`[{"From":`+strconv.Quote(filepath.Join(d, "c.pdf"))+`,"To":`+strconv.Quote(old)+`}]`), 0o644)
	if n, bad := undoPlan(j); n != 1 || len(bad) > 0 || names(d)["c.pdf"] != "c.pdf" {
		t.Fatal(n, bad, names(d))
	}
}

// Назва майже найдовша з можливих, і така вже є: «(2)» не вміщається. Пропустити, а не шукати вічно
func TestTidyLong(t *testing.T) {
	d, j := t.TempDir(), filepath.Join(t.TempDir(), "j.json")
	long := strings.Repeat("x", 250) + ".png"
	os.Mkdir(filepath.Join(d, "Картинки"), 0o755)
	for n, s := range map[string]string{long: "новий", "Картинки/" + long: "старий", "a.png": "a"} {
		if e := os.WriteFile(filepath.Join(d, n), []byte(s), 0o644); e != nil {
			t.Fatal(e)
		}
	}
	p, _ := makePlan(d, nil)
	end := make(chan bool)
	go func() {
		n, bad := applyPlan(p, j)
		if a := names(d); n != 1 || len(bad) != 1 || a[long] != "новий" || a["Картинки/"+long] != "старий" {
			t.Error(n, bad)
		}
		close(end)
	}()
	select {
	case <-end:
	case <-time.After(5 * time.Second):
		t.Fatal("вічний цикл")
	}
}

// Порожня тека «Картинки» була в господаря й до розкладання: повернення не має її стерти
func TestTidyOwnDir(t *testing.T) {
	d, j := t.TempDir(), filepath.Join(t.TempDir(), "j.json")
	os.Mkdir(filepath.Join(d, "Картинки"), 0o755)
	os.WriteFile(filepath.Join(d, "a.png"), nil, 0o644)
	os.WriteFile(filepath.Join(d, "b.pdf"), nil, 0o644)
	p, _ := makePlan(d, nil)
	applyPlan(p, j)
	undoPlan(j)
	if _, e := os.Stat(filepath.Join(d, "Картинки")); e != nil {
		t.Fatal("теку господаря стерто")
	}
	if _, e := os.Stat(filepath.Join(d, "Документи")); e == nil {
		t.Fatal("своя порожня тека лишилася")
	}
}

package main

import (
	"image"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestFind(t *testing.T) {
	d := t.TempDir()
	put := func(p string, age time.Duration) {
		p = filepath.Join(d, p)
		os.MkdirAll(filepath.Dir(p), 0o755)
		os.WriteFile(p, []byte("x"), 0o644)
		os.Chtimes(p, time.Now().Add(-age), time.Now().Add(-age))
	}
	put("старе.jpg", 9*time.Hour)
	put("Робота/нове.PNG", time.Hour)
	put("договір Гронінген.pdf", time.Hour)
	put("рахунок.pdf", time.Minute)
	put("node_modules/x.png", 0)
	put("ярлик.lnk", 0)
	far := time.Now().Add(time.Minute)
	l, named := findFiles([]string{d}, "image", nil, 9, nil, far)
	if named || len(l) != 2 || l[0].Name != "нове.PNG" || l[0].Dir != "Робота" {
		t.Fatal(l)
	}
	l, named = findFiles([]string{d, d}, "doc", []string{"договору", "Гронінгена"}, 9, nil, far)
	if !named || len(l) != 1 || !strings.HasPrefix(l[0].Name, "договір") {
		t.Fatal(l, named)
	}
	if l, _ = findFiles([]string{d}, "any", nil, 3, nil, far); len(l) != 3 {
		t.Fatal(l)
	}
	p := filepath.Join(d, "k.png")
	f, _ := os.Create(p)
	png.Encode(f, image.NewRGBA(image.Rect(0, 0, 40, 20)))
	f.Close()
	if s := thumb(p, 64); !strings.HasPrefix(s, "data:image/jpeg;base64,") {
		t.Fatal(s)
	}
	if thumb(filepath.Join(d, "старе.jpg"), 64) != "" {
		t.Fatal("зіпсований файл")
	}
}

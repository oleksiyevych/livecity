package main

// Пошук файлів на прохання господаря: назви, дати й маленькі зображення. Нічого не змінює й нікуди не надсилає.

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/color"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

type hit struct {
	Name  string `json:"name"`
	Dir   string `json:"dir"`  // назва теки, де лежить
	Path  string `json:"path"` // щоб показати в Провіднику
	At    int64  `json:"at"`
	Thumb string `json:"thumb,omitempty"`
	score int
}

var findExt = map[string]string{
	"image":  "png jpg jpeg webp gif bmp heic tif tiff avif",
	"video":  "mp4 mov mkv avi webm m4v",
	"design": "psd psb ai eps svg indd idml fig xd aep prproj",
	"doc":    "pdf doc docx odt rtf txt md xls xlsx csv ppt pptx epub",
	"audio":  "mp3 wav flac ogg m4a aac",
	"any":    "",
}

const findMax = 60000

// roots: де шукати; words: слова з назви, якщо їх назвали; спершу найкращий збіг, тоді найновіші
func findFiles(roots []string, kind string, words []string, limit int, skip func(string) bool, until time.Time) (l []hit, named bool) {
	ext, seen, n := findExt[kind], map[string]bool{}, 0
	var stem []string
	for _, w := range words { // «логотипу» і «логотип» мають збігтися: порівнюємо без закінчення
		r := []rune(strings.ToLower(w))
		if len(r) > 5 {
			r = r[:len(r)-2]
		}
		if len(r) > 1 {
			stem = append(stem, string(r))
		}
	}
	for _, root := range roots {
		if root == "" {
			continue
		}
		base := strings.Count(filepath.Clean(root), string(filepath.Separator))
		filepath.WalkDir(root, func(p string, d fs.DirEntry, e error) error {
			if n++; n > findMax || n%256 == 0 && time.Now().After(until) {
				return filepath.SkipAll
			}
			if e != nil {
				if d != nil && d.IsDir() {
					return filepath.SkipDir
				}
				return nil
			}
			name := d.Name()
			if d.IsDir() {
				if p != root && (strings.HasPrefix(name, ".") || name == "node_modules" || strings.Count(p, string(filepath.Separator))-base > 5 || skip != nil && skip(p)) {
					return filepath.SkipDir
				}
				return nil
			}
			x := strings.TrimPrefix(strings.ToLower(filepath.Ext(name)), ".")
			if !d.Type().IsRegular() || strings.HasPrefix(name, ".") || strings.HasPrefix(name, "~$") || seen[p] || x == "ini" || x == "lnk" || x == "tmp" || ext != "" && !strings.Contains(" "+ext+" ", " "+x+" ") {
				return nil
			}
			i, e := d.Info()
			if e != nil || skip != nil && skip(p) {
				return nil
			}
			seen[p] = true
			h := hit{Name: name, Dir: filepath.Base(filepath.Dir(p)), Path: p, At: i.ModTime().UnixMilli()}
			low := strings.ToLower(name)
			for _, w := range stem {
				if strings.Contains(low, w) {
					h.score++
					named = true
				}
			}
			l = append(l, h)
			return nil
		})
	}
	sort.SliceStable(l, func(a, b int) bool {
		if l[a].score != l[b].score {
			return l[a].score > l[b].score
		}
		return l[a].At > l[b].At
	})
	if named { // є збіг за назвою: решта не потрібна
		for i, h := range l {
			if h.score == 0 {
				l = l[:i]
				break
			}
		}
	}
	if len(l) > limit {
		l = l[:limit]
	}
	return
}

// маленьке зображення для картки; великі чи незнайомі файли лишаються без нього
func thumb(p string, side int) string {
	s, e := os.Stat(p)
	if e != nil || s.Size() > 30<<20 {
		return ""
	}
	f, e := os.Open(p)
	if e != nil {
		return ""
	}
	defer f.Close()
	c, _, e := image.DecodeConfig(f)
	if e != nil || c.Width < 1 || c.Height < 1 || c.Width*c.Height > 60_000_000 {
		return ""
	}
	f.Seek(0, 0)
	m, _, e := image.Decode(f)
	if e != nil {
		return ""
	}
	b := m.Bounds()
	q := min(b.Dx(), b.Dy())
	x0, y0 := b.Min.X+(b.Dx()-q)/2, b.Min.Y+(b.Dy()-q)/2 // квадрат із середини
	o := image.NewRGBA(image.Rect(0, 0, side, side))
	const k = 3
	for y := 0; y < side; y++ {
		for x := 0; x < side; x++ {
			var r, g, bl uint32
			for i := 0; i < k*k; i++ {
				cr, cg, cb, ca := m.At(x0+(x*k+i%k)*q/(side*k), y0+(y*k+i/k)*q/(side*k)).RGBA()
				w := 0xffff - ca
				r += cr + w
				g += cg + w
				bl += cb + w
			}
			o.SetRGBA(x, y, color.RGBA{uint8(r / (k * k) >> 8), uint8(g / (k * k) >> 8), uint8(bl / (k * k) >> 8), 255})
		}
	}
	var w bytes.Buffer
	if jpeg.Encode(&w, o, &jpeg.Options{Quality: 72}) != nil {
		return ""
	}
	return "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(w.Bytes())
}

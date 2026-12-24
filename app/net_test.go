package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

// Відмова сервера теж приходить як JSON: це помилка, а не погода 0° і не «найновіша версія»
func TestGet(t *testing.T) {
	code := 429
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(code)
		io.WriteString(w, `{"error":true,"reason":"Minutely API request limit exceeded."}`)
	}))
	defer s.Close()
	var v struct{ Error bool }
	if e := get(s.URL, &v); e == nil {
		t.Fatal("відмову сервера прийнято за відповідь")
	}
	if code = 200; get(s.URL, &v) != nil || !v.Error {
		t.Fatal("добра відповідь не прочиталася")
	}
}

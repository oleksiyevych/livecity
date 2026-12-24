package main

// Запит до мережі за невеликим JSON: погода й номер останнього випуску.

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"
)

func get(u string, v any) error {
	c := http.Client{Timeout: 12 * time.Second}
	r, e := c.Get(u)
	if e != nil {
		return e
	}
	defer r.Body.Close()
	if r.StatusCode != 200 { // відмова теж буває в JSON
		return errors.New(r.Status)
	}
	b, e := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if e != nil {
		return e
	}
	return json.Unmarshal(b, v)
}

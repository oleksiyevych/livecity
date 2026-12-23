module livecity

go 1.26.0

require (
	github.com/wailsapp/go-webview2 v1.0.0
	golang.org/x/sys v0.27.0
)

replace github.com/wailsapp/go-webview2 => ./vendor_src/go-webview2

replace golang.org/x/sys => ./vendor_src/sys

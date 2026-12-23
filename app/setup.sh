#!/bin/bash
# Бібліотеки для програми з GitHub: точні версії, щоб збірка не змінювалася сама
set -e; cd "$(dirname "$0")"; mkdir -p vendor_src; cd vendor_src
get() { local d; d=$(basename "$1"); [ -d "$d" ] && return; git init -q "$d"; git -C "$d" fetch -q --depth 1 "https://github.com/$1.git" "$2"; git -C "$d" checkout -q FETCH_HEAD; }
get wailsapp/go-webview2 e08e9397f04ad0b1050d7e5bdc8e27faddc87987
get golang/sys cbc2f6131de562a16438d9f5b56a35495326bf55
get akavel/rsrc 936343600d578fb5da472acf6987ed76935a389b
rm -rf go-webview2/pkg/edge/*_test.go go-webview2/webviewloader/native_module*.go go-webview2/pkg/edge/create_env_native.go; sed -i '/go-winloader\|testify\|spew\|difflib\|yaml/d' go-webview2/go.mod

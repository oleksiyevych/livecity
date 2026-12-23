#!/bin/bash
# Збирає «Живе місто.exe» для Windows на Linux: сторінка → app/web, шрифт локально, значок, один файл.
set -e; R=$(cd "$(dirname "$0")/.." && pwd); A=${1:-$R/app}; cd "$A"; [ -d vendor_src ] || bash setup.sh; rm -rf web; mkdir -p web/fonts; cp -r "$R/index.html" "$R/src" "$R/lib" web/; cp "$R"/tools/fonts/*.ttf web/fonts/
python3 - <<'P'
import re
s=open('web/index.html').read()
s=re.sub(r'<link rel="preconnect"[^>]*>\n','',s); s=re.sub(r'<link rel="stylesheet" href="https://fonts[^>]*>','<link rel="stylesheet" href="./fonts/onest.css">',s)
assert 'googleapis' not in s; open('web/index.html','w').write(s)
css=''
for w,f in ((400,'400 500'),(600,'501 700')):
    for n,r in (('cyrillic','U+0400-045F,U+0490-0491,U+2116'),('latin','U+0000-00FF,U+2010-2122,U+20AC,U+2190-2193,U+2212')): css+=f"@font-face{{font-family:Onest;font-weight:{f};src:url(onest-{n}-{w}.ttf);unicode-range:{r}}}\n"
open('web/fonts/onest.css','w').write(css)
P
(cd vendor_src/rsrc && go build -o /tmp/rsrc . ) ; /tmp/rsrc -ico icon.ico -manifest app.manifest -arch amd64 -o rsrc_windows_amd64.syso
export GOFLAGS=-mod=mod GOPROXY=off GOSUMDB=off GOOS=windows GOARCH=amd64; go build -trimpath -ldflags "-H windowsgui -s -w -X main.version=${VERSION:-0}" -o "$A/LiveCity.exe" . ; ls -la "$A/LiveCity.exe"

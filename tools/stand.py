# Тестовий стенд: відкриває місто в Chromium і дає доступ до внутрішнього стану як window.T
import threading,http.server,os
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
    def log_message(s,*a): pass
    def do_GET(s):
        if s.path.startswith('/src/town.js'):
            t=open(ROOT+'/src/town.js').read().replace("begin();\n","begin().then(()=>window.T={W3,folk,spots,route,lots,rel,get t(){return t},news:()=>news,jobs:()=>jobs,live,settle,play:v=>playing=v,set(v){t=v;settle()}});\n").encode()
            s.send_response(200);s.send_header('content-type','text/javascript');s.end_headers();s.wfile.write(t);return
        super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8126),Q);threading.Thread(target=srv.serve_forever,daemon=True).start()
F={'cyrillic-400':'onest-cyrillic-400.ttf','latin-400':'onest-latin-400.ttf','cyrillic-600':'onest-cyrillic-600.ttf','latin-600':'onest-latin-600.ttf'}
def fonts(r):
    u=r.request.url
    if 'googleapis' in u:
        css=''.join(f"@font-face{{font-family:Onest;font-weight:{w};src:url(https://fonts.gstatic.com/{s}-{w});unicode-range:{'U+0400-045F,U+0490-0491,U+2116' if s=='cyrillic' else 'U+0000-00FF,U+2010-2122'}}}" for w in(400,600) for s in('cyrillic','latin'));return r.fulfill(body=css,content_type='text/css')
    if 'gstatic' in u: return r.fulfill(path=HERE+'/fonts/'+F[u.split('/')[-1]],content_type='font/ttf',headers={'access-control-allow-origin':'*'})
    if '127.0.0.1' in u or u.startswith(('blob','data')): return r.continue_()
    r.abort()
def open_(pw,w=1600,h=900,init=None):
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':w,'height':h});pg.set_default_timeout(120000)
    pg.on('pageerror',lambda e:print('ERR',(e.stack or str(e))[:900]));pg.on('console',lambda m:m.type in('error','warning') and 'ReadPixels' not in m.text and 'ERR_' not in m.text and print('C',m.text[:900]))
    pg.route('**/*',fonts)
    if init: pg.add_init_script(init)
    pg.goto('http://127.0.0.1:8126/');pg.wait_for_function("window.T||!document.querySelector('#wait').textContent.includes('прокид')");return b,pg

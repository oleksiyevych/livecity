# Перевірка гри: from shot import run; run(f) відкриває сторінку, спиняє цикл і дає pg; T.frame(час, dt) малює один кадр
from stand import *
def run(f,w=1600,h=900,ls=None,url='http://127.0.0.1:8126/index.html?fast',touch=False,init=''):
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=b.new_page(viewport={'width':w,'height':h},has_touch=touch);pg.set_default_timeout(int(__import__('os').environ.get('WAIT','60000')))
        pg.on('pageerror',lambda e:print('ERR',(e.stack or str(e))[:900]));pg.on('console',lambda m:m.type in('error','warning') and 'ReadPixels' not in m.text and 'ERR_' not in m.text and print('C',m.text[:900]))
        pg.route('**/*',fonts);pg.add_init_script("const R=window.requestAnimationFrame.bind(window);window.RAF=R;window.requestAnimationFrame=f=>window.LIVE?R(f):0;"+(f"localStorage.setItem('livecity',{ls!r});" if ls else ''))
        if init: pg.add_init_script(init)
        pg.goto(url);pg.wait_for_function("window.T||document.querySelector('#wait').textContent.includes('Не вдалося')")
        pg.evaluate("()=>{window.go=(s,dt=.05)=>{const K=T.K,r=K.render;for(let i=0;i<s/dt-1;i++){window.SK=1;}};window.sim=(n,dt=.05)=>{const a=performance.now();window.CK=(window.CK||1e6);for(let i=0;i<n;i++){CK+=dt*1000;T.frame(CK,dt)}return (performance.now()-a)/n}}")
        pg.add_style_tag(content='#wait{display:none!important}*{transition:none!important}');f(pg);b.close()

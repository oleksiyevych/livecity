# Легкий вигляд для телефона: скільки разів за 10 с перемальовується місто, скільки коштує кадр, чи щипок не крутить і не перемальовує щокадру
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from stand import *
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=3);pg=c.new_page();pg.set_default_timeout(120000)
    pg.on('pageerror',lambda e:print('ERR',(e.stack or str(e))[:900]));pg.route('**/*',fonts);pg.add_init_script("const R=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>window.LIVE?R(f):0");pg.goto('http://127.0.0.1:8126/index.html');pg.wait_for_function('window.T');J=pg.evaluate;bad=[]
    J("""()=>{window.CK=1e6;const gl=document.getElementById('world').getContext('webgl2');window.tri=0;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=gl[k].bind(gl);gl[k]=(...a)=>{tri+=(k.startsWith('drawE')?a[1]:a[2])/3*(k.endsWith('Instanced')?a.at(-1):1);return f(...a)}}
      window.go=(n,step)=>{const s=T.K.stats.static,a=performance.now();let m=0;tri=0;for(let i=0;i<n;i++){step?.(i);const t=tri;T.frame(CK+=33,.033);m=Math.max(m,tri-t)}return {перемальовано:T.K.stats.static-s,трикутників:Math.round(tri/n),найбільше:Math.round(m),мс:+((performance.now()-a)/n).toFixed(1)}}}""")
    print('легкий вигляд:',J('T.K.lite'));J('()=>go(80)');q=J('()=>go(300)');print('спокій 10 с:',q);q['перемальовано']>12 and bad.append('спокій')
    q=J("()=>go(30,()=>T.K.pan(9,4))");print('рух пальцем 1 с:',q);q['перемальовано']>8 and bad.append('рух')
    s=c.new_cdp_session(pg);t=lambda k,p:s.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(p)]})
    def pinch(rot):
        import math;v=J('[T.K.view.z,T.K.view.a,T.K.stats.static]');t('touchStart',[(150,400),(240,400)])
        for i in range(24):
            r=45+i*2.4;a=rot*i/24;t('touchMove',[(195-r*math.cos(a),400-r*math.sin(a)),(195+r*math.cos(a),400+r*math.sin(a))]);J('()=>go(1)')
        t('touchEnd',[]);w=J('[T.K.view.z,T.K.view.a,T.K.stats.static]');return round(w[0]/v[0],2),round(w[1]-v[1],2),w[2]-v[2]
    q=pinch(.12);print('щипок: збільшив у',q[0],'повернув на',q[1],'перемальовано',q[2]);(q[1] or q[0]<1.5 or q[2]>6) and bad.append('щипок')
    J('()=>go(20)');q=pinch(1.2);print('щипок із поворотом:',q);abs(q[1])<.5 and bad.append('поворот')
    J("()=>{T.stroll(true);go(10)}");q=J('()=>go(20)');print('прогулянка:',q);q['найбільше']>420000 and bad.append('прогулянка')
    print('ПОГАНО: '+', '.join(bad) if bad else 'усе гаразд');b.close()

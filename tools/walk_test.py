# Прогулянка від свого лиця й картка жителя: рух, знімки /tmp/f*.png, g*.png, c*.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shot import *
def f(p):
    p.evaluate("()=>{sim(3);T.S.t=13;for(let i=0;i<600;i++)T.tick(.05)}")
    p.evaluate("()=>{T.pick(T.S.folk.find(p=>p.id==='marta'));sim(20)}");p.screenshot(path='/tmp/c1.png')
    p.evaluate("()=>{[...document.querySelectorAll('#card button')].find(b=>b.textContent==='Завдання').click();sim(2)}");p.screenshot(path='/tmp/c2.png')
    p.evaluate("()=>{[...document.querySelectorAll('#card button')].find(b=>b.textContent==='Життєпис').click();sim(2)}");p.screenshot(path='/tmp/c3.png')
    p.evaluate("()=>{T.stroll(true);sim(6)}");p.wait_for_timeout(300);p.screenshot(path='/tmp/f1.png');print(p.evaluate("[T.me.x,T.me.y,T.me.lv,T.strolling.a]"))
    print('рух',p.evaluate("()=>{const a=[T.me.x,T.me.y];dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w'}));sim(60);dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w'}));return [a,T.me.x,T.me.y]}"));p.screenshot(path='/tmp/f2.png')
    for i,(x,y,a) in enumerate([(42,45,-1.57),(66.5,59,.3),(39,75,1.2),(75,72.6,-1.57)]):
        p.evaluate("([x,y,a])=>{T.me.x=x;T.me.y=y;T.strolling.a=a;T.strolling.at=performance.now();sim(8)}",[x,y,a]);p.screenshot(path=f'/tmp/g{i}.png')
    p.evaluate("()=>{T.S.t=20;T.me.x=36;T.me.y=45;T.strolling.a=.2;sim(8)}");p.screenshot(path='/tmp/g4.png')
    print(p.evaluate("()=>{const t=sim(10);return [t,T.K.info().calls,T.K.info().triangles]}"))
    p.evaluate("()=>{T.stroll(false);sim(10)}");p.screenshot(path='/tmp/f9.png')
run(f,1100,680)

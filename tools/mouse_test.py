# Мишка на столі: притемнити, розбудити, крутити, тягнути, мітка на людині, знайомий гість, хто з ким у ліжку
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shot import *
def f(p):
    p.evaluate("()=>{T.wall=true;document.body.classList.add('wall');sim(5)}")
    print('walk btn',p.evaluate("(()=>{const b=document.getElementById('walk').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()"))
    D="(l)=>{for(const m of l)T.deskMouse({k:m[0],x:m[1],y:m[2],d:0});sim(3)}"
    st="()=>JSON.stringify({active:T.active,dim:T.dim,fol:!!T.fol,picked:T.picked?.n,a:+T.K.view.a.toFixed(2),x:+T.K.view.x.toFixed(1)})"
    p.evaluate("()=>{const V=T.K.view;V.x=-20;V.y=-20;T.K.aim();sim(2)}"); e=(300,400)
    def s(n): print(n,p.evaluate(st))
    s('старт'); 
    p.evaluate(D,[['down',*e],['up',*e]]); p.evaluate(D,[['rdown',*e],['right',*e]]); s('правий клік: темно')
    p.evaluate(D,[['down',*e],['up',*e]]); s('лівий: світло')
    p.evaluate(D,[['rdown',*e],['move',400,400],['move',450,420],['right',450,420]]); s('права тягне: крутить')
    p.evaluate(D,[['down',*e],['move',340,400],['move',420,400],['up',420,400]]); s('ліва тягне: суває')
    q=p.evaluate("()=>{const q=T.S.folk.find(q=>q.id==='olia');T.K.view.x=q.x;T.K.view.y=q.y;T.K.view.z=2;T.K.aim();sim(2);const m=T.S.folk.filter(q=>!q.hidden&&!q.off&&T.K.shown(q.lv)).map(q=>[q,T.K.screen(q.x,q.z+1,q.y)]).find(([q,[x,y]])=>x>100&&x<700&&y>130&&y<500&&T.hitPerson(x,y)===q);return m?[m[0].n,m[1][0],m[1][1]]:null}"); print(q)
    if q: p.evaluate(D,[['down',q[1],q[2]],['up',q[1],q[2]]]); s('клік по людині'); p.evaluate("()=>{T.aim=null}")
    p.evaluate("()=>{T.unwatch();T.pick(T.S.folk.find(q=>q.id==='olia'));sim(3)}"); s('стежу')
    p.evaluate("()=>{const V=T.K.view;}"); p.evaluate("()=>{T.tap(-500,-500)}"); s('клік деінде')
    g=p.evaluate("()=>{const g=T.S.folk.find(q=>q.guest);T.pick(g);T.pick(null);return [g.id,g.n,JSON.stringify(T.L.KN)]}"); print(g[0],g[1],g[2][:120])
    print(p.evaluate("(id)=>{const has=()=>T.S.folk.some(p=>p.id===id);const o=[has()];T.S.t=22.6;for(let i=0;i<9000&&has();i++)T.tick(.1);o.push(T.S.t,has());T.S.t=10;for(let i=0;i<200;i++)T.tick(.1);o.push(has(),[...document.querySelectorAll('#folk button')].at(-1).textContent);return o}",g[0]))
    print('хто з ким у ліжку',p.evaluate("()=>{const o={};for(const p of T.S.folk)if(p.homes&&!p.guest){const s=p.homes.sleep[0];(o[[s.x.toFixed(1),s.y.toFixed(1),s.lv]]||=[]).push(p.n)}return Object.values(o).filter(l=>l.length>1)}"))
run(f,1024,720)

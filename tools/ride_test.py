# Дорога мешканців: заїзди й виїзди нікого не чіпають, будь-звідки можна доїхати будь-куди, поїздки туди й назад. python3 tools/ride_test.py
import sys;__import__('os') and sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from shot import run
STEP="""()=>{window.by=id=>T.S.folk.find(p=>p.id===id);window.run_=(n,each)=>{for(let i=0;i<n;i++){T.TR.step(.05,T.L.roads());T.L.live(.05);T.TK.step(.05);T.EV.step(.05,i*.05);T.GR.step(.05);T.HM.step(.05);T.RD.step(.05);if(each&&each(i)===true)return i}return -1};
/* звільнити людину й послати її робити справу */
window.send=(id,x,y,lv,act='work',cart)=>{const p=by(id);p.goal=null;p.act=null;p.steps=[];p.path=[];p.puppet=null;p.way=null;p.tr=null;p.chat=p.pause=0;p.hidden=false;p.atJob=false;p.cart=cart||null;p.bought=cart?1:0;p.cash=Math.max(p.cash,80);p.need.rest=90;p.need.food=90;if(x==null)return T.L.start(p,act,{thought:''});return T.L.start(p,act,{steps:[{s:{x,y,lv,many:1},dur:3,pose:'stand'}],thought:''})}}"""
def f(pg):
    J=pg.evaluate;J("sim(2)");J(STEP)
    print('маневри:',J("""()=>{const R=T.RD,box=(x,y,a,L)=>{const c=Math.cos(a),s=Math.sin(a),o=[];for(const u of [-1,-.5,0,.5,1])for(const v of [-1,0,1])o.push([x+c*u*L-s*v*.98,y+s*u*L+c*v*.98]);return o},hit=(p,q,L)=>{const c=Math.cos(q.a),s=Math.sin(q.a);let m=0;for(const [x,y] of p){const u=Math.abs((x-q.x)*c+(y-q.y)*s),v=Math.abs(-(x-q.x)*s+(y-q.y)*c);if(u<L&&v<1)m=Math.max(m,Math.min(L-u,1-v))}return m},bad=[];
      const sol=T.K.solids.filter(s=>s[0]===0);for(const s of R.SLOTS)for(const k of ['enter','leave']){let m=0,w='',wall=0,ww='';for(const g of s[k]())for(let u=0;u<=g.len;u+=.15){const [x,y,a]=g.at(u),b=box(x,y,a+(g.back?Math.PI:0),2.3);for(const q of R.SLOTS)if(q!==s){const h=hit(b,q,2.3);if(h>m){m=h;w=q.id+' @'+x.toFixed(1)+','+y.toFixed(1)}}for(const [,x0,y0,x1,y1] of sol)for(const [px,py] of b)if(px>x0&&px<x1&&py>y0&&py<y1){wall++;ww=[x0,y0,x1,y1].map(v=>v.toFixed(1)).join()}}if(m>.25||wall)bad.push([s.id,k,m.toFixed(2),w,wall,ww].join(' '))}return bad.length?bad.join('\\n'):'чисто'}"""))
    print('дороги без шляху:',J("""()=>{const o=[],S=T.RD.SLOTS;for(const a of S)for(const b of S)if(a!==b&&!isFinite(T.TR.far(a.l,a.out,b.l,b.u)))o.push(a.id+'→'+b.id);return o.join(' ')||'немає'}"""))
    print('стоять:',J("()=>Object.entries(T.RD.V.cars).map(([k,q])=>k+' '+q.s).join(', ')"))
    J("()=>{T.EV.auto.on=false;T.S.road=0;T.S.t=10}")
    print('на роботу й назад:',J("""()=>{const o=[];for(const [id,x,y] of [['vira',94,66],['s7',76.7,30.5],['ostap',44,43],['roman',76.7,30.5]]){const V=T.RD.V.cars;T.RD.put(id,T.RD.slotOf(V[id].h));const h=V[id].s,p=by(id),d=T.HM.hook.door(p);if(p.lv||1){p.lv=0;p.x=d.x;p.y=d.y;p.z=0}send(id,x,y,0);const t=p.way&&p.way.kind,i=run_(9000,()=>!p.way&&!p.path.length&&Math.hypot(p.x-x,p.y-y)<2),s=V[id].s;send(id,d.x,d.y+0,0,'home');const t2=p.way&&p.way.kind;const j=run_(9000,()=>!p.way&&!p.path.length&&Math.hypot(p.x-d.x,p.y-d.y)<2);o.push([p.n,h,'→',s,t,(i*.05).toFixed(0)+' с, назад',t2,V[id].s,(j*.05).toFixed(0)+' с'].join(' '))}return '\\n  '+o.join('\\n  ')}"""))
    print('таксі:',J("""()=>{const o=[];const go=(id,x,y,act,prep,cart)=>{const p=by(id);p.lv=0;p.z=0;const from=prep(p);send(id,x,y,0,act,cart);const k=p.way&&p.way.kind,f=p.way&&p.way.for,fare=p.way&&p.way.fare,c0=p.cash,had=T.TR.cars.filter(c=>c.kind==='taxi'&&!c.free).length;let hid=0;const i=run_(12000,()=>{if(p.hidden)hid++;return !p.way&&!p.path.length&&!p.tr&&(x==null||Math.hypot(p.x-x,p.y-y)<3)});o.push([p.n,k,f,fare+' €','мінус '+(c0-p.cash).toFixed(1),(i*.05).toFixed(0)+' с','у машині '+(hid*.05).toFixed(0)+' с',T.TR.cars.some(c=>c.job&&c.job.id===id)?'НЕ ВІДПУСТИВ':''].join(' '))};
      T.RD.V.came={};T.S.wd=2;const at=(x,y)=>p=>{p.x=x;p.y=y;p.cash=150};
      T.S.t=11.9;T.S.rate=.02;go('liia',-1,46,'work',p=>{T.S.t=9.6;at(99,41.5)(p)});
      T.S.t=22.8;go('marta',null,0,'sleep',at(20,9));
      T.S.t=14;go('olia',21,9,'home',at(94,73),['milk','bread','veg','fruit','meat']);
      T.S.t=14;go('nina',50,8.5,'home',at(94,73));T.S.rate=1;return '\\n  '+o.join('\\n  ')}"""))
if __name__=='__main__': run(f)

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
# Коли поїздку перебивають: людина перед авто, завдання дорогою, автобус, що ще стоїть, прогулянка до того, як авто рушило
def cut(pg):
    J=pg.evaluate;J("sim(2)");J(STEP);r=J("""()=>{const S=T.S,R=T.RD,o=[],ok=(n,v,x='')=>o.push((v?'гаразд ':'ПОМИЛКА ')+n+' '+x);T.EV.auto.on=false;S.road=0;S.t=11;S.rate=.02;S.wd=2;const at=(id,x,y)=>{const p=by(id);p.lv=0;p.z=0;p.x=x;p.y=y;return p};
      {const p=at('vira',5.2,69);R.put('vira',R.slotOf('w1'));send('vira',94,66,0);run_(4000,()=>!R.carOf('vira').still);const m=at('ostap',8.6,64.6),c=R.carOf('vira');let hit=0;run_(140,()=>{Object.assign(m,{x:9.4,y:72.4+1.2,goal:null,path:[],puppet:null,chat:5,hidden:false,lv:0});const a=c.a,u=(m.x-c.x)*Math.cos(a)+(m.y-c.y)*Math.sin(a),v=-(m.x-c.x)*Math.sin(a)+(m.y-c.y)*Math.cos(a);if(Math.abs(u)<c.L&&Math.abs(v)<1)hit++});ok('авто не їде крізь людину',!hit,'кадрів у машині: '+hit);m.chat=0;m.x=5;m.y=60;run_(6000,()=>!p.way)}
      for(const [id,x,y,sl] of [['nina',0,60],['vira',5.2,69,'w1']]){const p=at(id,x,y);if(sl)R.put(id,R.slotOf(sl));send(id,x+1,y,0,'home');p.task={id:'t'+id,state:'іде',kind:'ai',text:'проба',who:id,name:p.n,t:0,walk:0,stuck:0};let max=0,l=[p.x,p.y];T.L.start(p,'task',{steps:[{s:{x:94,y:66,lv:0,many:1},dur:99,pose:'work'}],thought:''});
        if(id==='nina'){const t={kind:'bus',from:R.STOPS[0],to:R.STOPS[2],due:S.tick+40,st:'walk',why:'у справах',id};Object.assign(p,{way:t,path:[],puppet:null});T.L.hooks.board(p,t)}
        const k=p.way&&p.way.kind,i=run_(16000,()=>{T.stepJobs(.05);max=Math.max(max,Math.hypot(p.x-l[0],p.y-l[1]));l=[p.x,p.y];return p.arrived&&p.goal&&Math.hypot(p.x-94,p.y-66)<3});ok('завдання дорогою: '+p.n,i>=0&&max<6,(k||'пішки')+', '+(i*.05).toFixed(0)+' с, найбільший стрибок '+max.toFixed(1));p.task=null;p.goal=null;p.act=null}
      {const p=at('roman',66.8,73.2);R.put('roman',R.slotOf('m1'));R.V.cars.roman.snow=.9;send('roman',4.9,64,0);const s0=R.V.cars.roman.s;p.way&&run_(3000,()=>!!p.puppet);run_(20);const st=p.way&&p.way.st;T.L.hooks.quit(p);ok('перебили до того, як рушив',R.V.cars.roman.s===s0&&Math.hypot(p.x-66.8,p.y-73.2)<6&&!p.hidden&&p.carry!=='broom',(st||'не їхав')+' '+R.V.cars.roman.s)}
      {const l=T.TR.XL.find(l=>l.c===55.6),s=R.STOPS[0],p=at('stepan',s.foot.x,s.foot.y);for(const c of [...T.TR.cars])if(c.kind==='bus')c.stop=0;T.TR.spawn('bus',l,-14,{straight:1,dir:1,stop:s.x,stops:[39.9,93]});const c=T.TR.cars.at(-1);run_(2000,()=>!!c.told);run_(60);const t={kind:'bus',from:s,to:R.STOPS[2],due:S.tick,st:'walk',why:'у справах',id:p.id};send('stepan',94,66,0);Object.assign(p,{puppet:null,hidden:false,x:s.foot.x,y:s.foot.y,way:t,path:[]});T.L.hooks.board(p,t);run_(200,()=>p.hidden);ok('устиг в автобус, що ще стоїть',p.hidden&&t.c===c,[t.st,c.told,c.at&&c.at.n,c.x.toFixed(1),c.stop,c.dwell].join(' '))}
      return o.join('\\n')}""");print(r)
    if 'ПОМИЛКА' in r: sys.exit(1)
# Ранок за справжнім часом: хто коли прийшов на роботу сухою дорогою і в замети
CLOCK="{const D=Date,t0=D.UTC(2026,11,22,5,20);window.simT=0;window.Date=class extends D{constructor(...a){a.length?super(...a):super(t0+window.simT*1000)}static now(){return t0+window.simT*1000}}}"
def morning(road):
    def g(pg):
        print('ранок, снігу на дорозі',road,pg.evaluate("""async road=>{const GP=T.GR.G,S=T.S,L=T.L,o={},way={};T.EV.auto.on=false;let bus=0;for(let i=0;i<4.9*3600/.2;i++){window.simT+=.2;S.road=road;GP.plowAt=1e15;S.snowed=road?1:.1;S.fall=0;T.tick(.2);if(i%4000===0)await new Promise(r=>setTimeout(r,0));for(const p of S.folk){if(p.guest||p.extra)continue;if(p.way&&p.puppet&&p.act==='work')way[p.id]=p.way.kind;const w=L.workOf(p);if(w?.h&&!o[p.id]&&p.atJob&&S.t<w.h[0]+3&&S.t>w.h[0]-1)o[p.id]=[p.n,Math.round((S.t-w.h[0])*60),way[p.id]||'пішки']}}
          const l=Object.values(o).sort((a,b)=>b[1]-a[1]);return JSON.stringify({прийшли:l.length,'спізнилися понад 3 хв':l.filter(q=>q[1]>3).map(q=>q.join(' ')),вчасно:l.filter(q=>q[1]<=3).map(q=>q.join(' ')),автобусом:T.RD.V.bus||0,таксі:T.RD.V.taxi||0,новини:S.news.filter(n=>/спізн|замело/i.test(n.s)).map(n=>n.t+' '+n.s),записи:S.folk.flatMap(p=>(p.log||[]).filter(q=>/Спізн/.test(q.s)).map(q=>p.n+': '+q.s))},null,1)}""",road))
    run(g,700,440,url='http://127.0.0.1:8126/index.html',init=CLOCK)
if __name__=='__main__':
    if len(sys.argv)<2 or sys.argv[1] not in ('ранок','перебили'): run(f)
    if len(sys.argv)<2 or sys.argv[1]=='перебили': run(cut)
    if len(sys.argv)>1 and sys.argv[1]=='перебили': sys.exit()
    morning(0);morning(.9)

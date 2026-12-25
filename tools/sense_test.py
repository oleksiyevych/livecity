# Перевірка на дурниці: місто проживає кілька діб, а ми шукаємо те, чого в житті не буває. python3 tools/sense_test.py [діб] [real]
# real: життя йде зі справжньою швидкістю справ, як у програмі, лише годинник підмінено; одна доба рахується кілька хвилин
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shot import *
DAYS=float(sys.argv[1]) if len(sys.argv)>1 else 7;REAL=len(sys.argv)>2
CLOCK="""{const D=Date,t0=D.UTC(2026,11,22,4,0);window.simT=0;window.Date=class extends D{constructor(...a){a.length?super(...a):super(t0+window.simT*1000)}static now(){return t0+window.simT*1000}}}"""
JS=r"""async([days,real])=>{const DT=real?.4:.1,EV_=real?Math.round(150/DT/6):10,per=real?25/3600:1/30;const S=T.S,HM=T.HM,H=HM.H,bad={},n={},log=(k,s)=>{(bad[k]||=new Set()).size<6&&bad[k].add(s);n[k]=(n[k]||0)+1};
const L=await import('./src/life.js'),PL=(await import('./src/places.js')).PL,Q=Object.keys(HM.FOOD),m=()=>{const s=H.shops.market;return Q.reduce((a,k)=>a+s.st[k]+s.bk[k],0)},hungry={},wait={},cart={},stat={ate:0,market:0,trucks:0,cooked:{},things:0,fix:0,lampOn:0,lampOff:0,forgot:0};let t0=S.day*24+S.t,came={},prev={},brk={};
/* Авто: щомиті або стоїть на своєму місці, або їде з господарем. Не стрибає, не їздить саме, двоє на одному місці не стоять */
const V=T.RD.V.cars,was={},onRoad={},inTrip={},rides={},when=()=>`${S.day}д ${L.hhmm()}`,byId=id=>S.folk.find(p=>p.id===id);
const cars=()=>{const at={};for(const id in V){const q=V[id],o=T.RD.carOf(id),p=byId(id),w=was[id];if(w&&Math.hypot(o.x-w[0],o.y-w[1])>1.5+9*DT)log('авто стрибнуло',`${id} ${w.map(v=>v.toFixed(0))} → ${o.x.toFixed(0)},${o.y.toFixed(0)} ${when()}`);was[id]=[o.x,o.y];
 if(q.s){const s=T.RD.slotOf(q.s);if(at[q.s])log('двоє авто на одному місці',id+' '+at[q.s]);at[q.s]=id;if(Math.hypot(o.x-s.x,o.y-s.y)>.01)log('авто не там, де стоїть',id+' '+q.s)}
 else if(!(p&&p.way&&p.way.kind==='car'&&p.hidden&&Math.hypot(p.x-o.x,p.y-o.y)<1.5))log('авто їде само',id+' '+when());
 if(!q.s)onRoad[id]=(onRoad[id]||0)+DT;else onRoad[id]=0;if(onRoad[id]>500&&onRoad[id]-DT<=500)log('авто застрягло в дорозі',`${id} ${o.x.toFixed(0)},${o.y.toFixed(0)} ${o.why||''} ${when()}`)}
 const cab=T.TR.cars.filter(c=>c.job);if(cab.length>3)log('забагато таксі',cab.length+' '+when());for(const c of cab){c.idle_=S.folk.some(p=>p.way===c.job)?0:(c.idle_||0)+1;if(c.idle_===Math.round(3/DT))log('таксі їде по нікого',when())}
 for(const c of T.TR.cars)if(c.kind==='bus'){c.still_=c.v<.1?(c.still_||0)+DT:0;if(c.still_>60&&c.still_-DT<=60)log('автобус стоїть і не їде',c.x.toFixed(0)+' '+(c.why||'')+' '+when())}
 for(const p of S.folk){const w=p.way;if(w&&p.puppet&&w.kind==='bus'){if(w.st==='go'&&!(w.c&&!w.c.gone&&Math.hypot(p.x-w.c.x,p.y-w.c.y)<1.5))log('їде без автобуса',p.n+' '+when());if(w.st==='wait'&&Math.hypot(p.x-w.from.x,p.y-w.from.foot.y)>9)log('чекає не на зупинці',p.n+' '+when());if(w.st==='wait'&&S.tick-w.due>1200)log('чекає автобуса без кінця',p.n+' '+when())}}
 for(const p of S.folk){if(p.way&&p.puppet&&p.way.kind){inTrip[p.id]=(inTrip[p.id]||0)+DT;if(inTrip[p.id]===DT){const k=p.way.kind+' '+p.way.why;rides[k]=(rides[k]||0)+1}if(inTrip[p.id]>700&&inTrip[p.id]-DT<=700)log('їде й не доїде',`${p.n} ${p.way.kind} ${p.way.st} ${when()}`)}else inTrip[p.id]=0;if(p.hidden&&!p.puppet&&!p.tr&&!p.goal)log('зникла людина',p.n+' '+when())}};
const end=H.h+days*24;let i=0;while(H.h<end){window.simT+=DT;T.tick(DT);cars();if(++i%EV_)continue;if(i%(EV_*20)===0)await new Promise(r=>setTimeout(r,0));const at=`${S.day}д ${L.hhmm()}`,beds={};
for(const p of S.folk){if(p.guest||p.extra)continue;for(const k in p.need)if(!Number.isFinite(p.need[k]))log('не число',p.n+' '+k);if(!Number.isFinite(p.cash)||p.cash<-.01)log('гроші',`${p.n} ${p.cash}`);
 if(p.pose==='lie'&&p.act==='sleep'&&p.arrived){const k=[p.x.toFixed(1),p.y.toFixed(1),p.lv].join();(beds[k]||=[]).push(p)}
 if(!real||p.act==='sleep');else if(p.need.food<6&&!p.tot&&!p.babe){hungry[p.id]=(hungry[p.id]||0)+1;if(hungry[p.id]===Math.round(8/per))log('голодує понад 8 годин',`${p.n} ${at} гроші ${Math.round(p.cash)} вдома ${HM.portions(p.home)} справа ${p.act}`)}else hungry[p.id]=0;
 const q=p.step;if(q?.hold&&p.arrived){wait[p.id]=(wait[p.id]||0)+1;if(wait[p.id]===Math.round((real?.6:7)/per))log('стоїть у черзі задовго',`${p.n} ${at} ${q.doing}`)}else wait[p.id]=0;
 if(p.cart?.length&&!/market/.test(p.act||'')){cart[p.id]=(cart[p.id]||0)+1;if(cart[p.id]===Math.round((real?6:24)/per))log('довго носить покупки',`${p.n} ${at} ${p.act}`)}else cart[p.id]=0;
 if(p.act==='eat'&&p.arrived&&/^їсть /.test(q?.doing||'')&&prev[p.id]!==q){prev[p.id]=q;stat.ate++;stat.cooked[q.doing.slice(5)]=(stat.cooked[q.doing.slice(5)]||0)+1}
 if(p.home&&p.homes&&S.folk.filter(z=>z.home===p.home&&!z.guest&&!z.extra).length>3&&!p.kid)log('понад троє у квартирі',p.home)}
for(const l of Object.values(beds))if(l.length>1&&!T.GR.G.love.some(v=>v.st>3&&l.every(p=>p.id===v.a||p.id===v.b)))log('чужі в одному ліжку',l.map(p=>p.n).join('+')+' '+at);
for(const id in H.homes){const h=H.homes[id];for(const k in h.food)if(!(h.food[k].n>0)||h.food[k].n%1)log('їжа з порожнього холодильника',id+' '+k+' '+h.food[k].n);if(h.brk&&!brk[id])stat.broke=(stat.broke||0)+1;if(!h.brk&&brk[id])stat.fix++;brk[id]=h.brk;const slots=h.things.map(t=>HM.THING[t.k].s);if(new Set(slots).size<slots.length)log('меблі одні в одних',id)}
for(const k in H.shops){const s=H.shops[k];if(k==='market'){for(const q of Q)if(s.st[q]<0||s.bk[q]<0||s.st[q]>24.01)log('товар із повітря',q+' '+s.st[q]);}else if(s.n<0||s.n>320.01)log('товар із повітря',k+' '+s.n);if(HM.empty(k)&&L.isOpen(k)&&(s.eo=(s.eo||0)+1)===3)log('порожня крамниця продає',k+' '+at);if(s.came&&came[k]!==s.came){came[k]=s.came;stat.trucks++}if(s.late&&S.road<.3&&S.t>9&&S.t<20){s.lt=(s.lt||0)+1;if(s.lt===Math.round(8/per))log('вантажівка не їде чистою дорогою',k)}else delete s.lt}
for(const k of ['bench','pond','stroll','playground','tree','photo'])if(L.whyShut(k))log('зачинена лавка',k);
if((S.temp??-2)>2&&S.snowed>.2){wait.sn=(wait.sn||0)+1;if(wait.sn===Math.round(36/per))log('сніг не тане в теплі',at)}else wait.sn=0;
if(!S.nolight&&S.tick>50&&HM.isDark())for(const p of S.folk)if(p.homes&&p.arrived&&p.pose!=='lie'&&!p.hidden&&!p.guest){const a=T.K.homes[p.home];if(!a||p.lv!==a.lv||p.x<a.x||p.x>a.x+11||p.y<a.y||p.y>a.y+9)continue;const h=H.homes[p.home],r=p.x<a.x+6?0:1;h.lamp[r]?stat.lampOn++:h.brk?.k==='lamp'?0:stat.lampOff++}}
stat.rides=rides;stat.cars=Object.entries(V).map(([k,q])=>`${k} ${q.n||0} ${q.s}`).join(', ');stat.market=H.day.buyers||0;stat.lost=S.lost||0;stat.lostAt=(S.lostAt||[]).slice(0,5);stat.people=S.folk.filter(p=>!p.guest&&!p.extra).map(p=>`${p.n} ${Math.round(p.cash)}€`).join(', ');stat.shops=Object.entries(H.shops).map(([k,s])=>`${k} каса ${Math.round(s.cash)} виторг ${Math.round(s.was||0)} є ${Math.round(k==='market'?m():s.n)}`);stat.owe=H.owe;stat.home=Object.values(H.homes).filter(h=>h.set).map(h=>Object.values(h.food).reduce((a,b)=>a+b.n,0)).join(' ');stat.things=Object.values(H.homes).reduce((a,h)=>a+h.things.length,0);stat.bought=Object.values(H.homes).reduce((a,h)=>a+h.things.filter(t=>t.at).length,0);
return {bad:Object.fromEntries(Object.entries(bad).map(([k,v])=>[k,[n[k],...v]])),stat}}"""
def f(p):
    r=p.evaluate(JS,[DAYS,REAL]); print('ДУРНИЦІ:',json.dumps(r['bad'],ensure_ascii=False,indent=1) if r['bad'] else 'немає')
    for k,v in r['stat'].items(): print(k+':',v if isinstance(v,str) else json.dumps(v,ensure_ascii=False))
run(f,700,440,**(dict(url='http://127.0.0.1:8126/index.html',init=CLOCK) if REAL else {}))

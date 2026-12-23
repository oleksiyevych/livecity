# Життєписи: пари за руку, друзі, дитина від народження до першої роботи, зміна фаху, спогади, перезапуск. Ніхто не проходить крізь стіни
import sys;__import__('os') and sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from shot import run
import places_test as f1
LS=None
STEP="""window.run_=(n,each)=>{for(let i=0;i<n;i++){const w=T.L.roads();T.TR.step(.05,w);T.L.live(.05);T.TK.step(.05);T.EV.step(.05,i*.05);T.GR.step(.05);T.BIO.step(.05);T.PY.step(.05);cross();each&&each(i)}}"""
def f(pg):
    global LS;J=pg.evaluate;J("sim(2)");J("()=>{const f=%s;f()}"%f1.CROSS.replace("p.lv,p.x,p.y];p._q","p.lv,p.x+(p.ox||0),p.y+(p.oy||0)];p._q"));J("()=>{%s}"%STEP)
    J("()=>{T.EV.auto.on=false;window.by=id=>T.S.folk.find(p=>p.id===id)}")
    print('пара:',J("""()=>{const a=by('nazar'),b=by('sofia');T.S.t=17;T.GR.G.love=[{a:'nazar',b:'sofia',st:5,at:T.BIO.now()-9*864e5,dates_:{}}];b.home=a.home;b.homes=T.L.spotsOf(b.home);let hand=0,d=0,then=0,res=null;run_(200);for(const p of [a,b]){p.goal=null;p.act=null;p.steps=[];p.path=[];p.puppet=null;p.chat=p.pause=0;p.tr=null;p.hidden=false}const ok=T.L.goWith(a,[b],'cinema',{hand:1,then:()=>then=1});run_(5200,()=>{if(b.esc){d=Math.max(d,b.lv===a.lv?Math.hypot(a.x-b.x,a.y-b.y):0);if(b.hand)hand++}});return JSON.stringify([ok,'за руку '+hand,'найдалі '+d.toFixed(2),'дійшли '+then,a.act,b.act])}"""))
    print('дитина:',J("""()=>{const B=T.BIO.B;B.wait={a:'nazar',b:'sofia',t:T.BIO.now()-6*864e5};T.S.t=10;run_(80);const k=T.S.folk.find(p=>/^k\\d/.test(p.id));if(!k)return 'не народилася';window.KID=k.id;const o=[[k.n,k.stage,k.job,T.BIO.kin(k).map(q=>q[1]+' '+q[0].n).join(', ')]];run_(300);o.push(['лежить',k.pose,k.lv,k.hidden]);
      for(const a of [1.2,6.2,13.2,18.2]){B.p[k.id].a+=a-T.BIO.ageOf(k);T.S.t=11;run_(400);o.push([a,k.stage,k.job,(k.m.k/1.72).toFixed(2),k.act])}return JSON.stringify(o)}"""))
    print('фах:',J("""()=>{const p=by('andrii'),r=T.BIO.B.p.andrii;r.bore=9;T.BIO.B.study=0;run_(60);const o=[r.study&&r.study.k];for(let i=0;i<4;i++){r.study&&(r.study.day=null);T.L.hooks.done(p,r.study?.at_)}o.push(p.job,JSON.stringify(T.L.workOf(p)));return JSON.stringify(o)}"""))
    print('спогад:',J("()=>{const a=by('nazar'),b=by('sofia');for(const e of T.BIO.B.p.nazar.ev)e.t-=5*36e5;const o=[];for(let i=0;i<30;i++){for(const e of T.BIO.B.p.nazar.ev)e.u=0;const c=T.BIO.recall(a,b);c&&o.push(c.l.join(' / '))}return [...new Set(o)].slice(0,4).join('\\n')}"))
    print('доба разом:',J("""()=>{T.S.t=7;T.S.wd=2;const c={};let far=0;run_(16000,i=>{if(i%20)return;for(const p of T.S.folk)if(p.esc){c[p.n+'+'+p.esc.a.n+' '+p.act]=1;if(p.lv===p.esc.a.lv&&p.esc.w>=1)far=Math.max(far,Math.hypot(p.x-p.esc.a.x,p.y-p.esc.a.y))}});return JSON.stringify([Object.keys(c),'найдалі '+far.toFixed(1)])}"""))
    print('CROSS',J("Object.entries(xs).map(e=>e[0]+' '+e[1].slice(0,2).join(' | ')).join('\\n')"),'загублені',J("JSON.stringify(T.S.lostAt||0)"));J("dispatchEvent(new Event('pagehide'))");LS=J("localStorage.getItem('livecity')");print('збереження КБ',len(LS)//1024)
def g(pg): J=pg.evaluate;J("sim(3)");print('після перезапуску:',J("()=>{const k=T.S.folk.find(p=>/^k\\d/.test(p.id));return JSON.stringify([k&&[k.n,k.stage,k.job],T.S.folk.find(p=>p.id==='andrii').job,T.BIO.B.p.nazar.ev.length])}"))
if __name__=='__main__': run(f);run(g,ls=LS)

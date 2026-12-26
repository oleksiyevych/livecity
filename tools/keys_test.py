# Забуті ключі: хто відчиняє, у кого позичають, коли кличуть майстра, де ночують. python3 tools/keys_test.py
import sys;__import__('os') and sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from shot import run
from ride_test import STEP
def f(pg):
    J=pg.evaluate;J("sim(2)");J(STEP)
    r=J("""()=>{T.EV.auto.on=false;T.S.rate=.05;T.S.keyRate=0;const S=T.S,H=T.HM.H,K=T.K,out=[],clear=p=>{Object.assign(p,{goal:null,act:null,steps:[],path:[],puppet:null,way:null,tr:null,chat:0,pause:0,hidden:false,lost:null,ring:0,let:0,sick:0,task:null,cash:90});p.need.rest=80;p.need.food=80;T.L.free(p)};
      const inn=p=>{const a=K.homes[p.home];return p.lv===a.lv&&p.x>a.x&&p.x<a.x+11&&p.y>a.y&&p.y<a.y+9};
      const atHome=(id,act)=>{const p=by(id),a=K.homes[p.home];clear(p);p.x=a.x+4;p.y=a.y+7;p.lv=a.lv;p.z=T.N.grids[a.lv].z;T.L.start(p,act)};const away=(id,x,y)=>{const p=by(id);clear(p);p.x=x;p.y=y;p.lv=0;p.z=0;p.atHome=false;T.L.start(p,'call',{steps:[{s:{x,y,lv:0,many:1},dur:99,pose:'phone'}]})};
      const test=(name,id,t,wd,prep)=>{S.t=t;S.wd=wd;const p=by(id);H.keys={};const m=S.folk.filter(q=>q.home===p.home&&q!==p&&!q.guest);prep(p,m);clear(p);const d=T.HM.hook.door(p);p.x=d.x+3;p.y=d.y+1.5;p.lv=0;p.z=0;p.atHome=false;T.HM.forget(p,'тест');p.log=[];const why=[];T.L.start(p,'tv');let was='';const i=run_(40000,()=>{const s=T.L.doing(p);if(s!==was&&why.length<9){was=s;why.push(s)}return inn(p)&&!p.tr});
        out.push(name+': '+p.n+(i<0?' НЕ ПОТРАПИВ ДОДОМУ':' удома за '+(i*.05).toFixed(0)+' с')+'\\n   записи: '+(p.log||[]).map(q=>q.s).reverse().join(' | ')+'\\n   дорогою: '+why.join(' → '))};
      const alone=S.folk.filter(p=>!p.guest&&!p.extra&&!p.kid&&p.homes&&!p.me&&S.folk.filter(q=>q.home===p.home&&!q.guest).length===1).map(p=>p.id),pair=S.folk.filter(p=>!p.guest&&!p.extra&&!p.kid&&p.homes&&!p.me&&p.id!=='ivan'&&S.folk.filter(q=>q.home===p.home&&!q.guest&&!q.kid&&q!==p&&q.id!=='ivan').length===1&&S.folk.filter(q=>q.home===p.home).length===2).map(p=>p.id);out.push('самі живуть: '+alone.length+', удвох: '+pair.length);
      const A=pair[0],one=alone.find(i=>i!=='ivan')||'petro';
      test('сусід удома',A,12,3,(p,m)=>m.forEach(q=>atHome(q.id,'tv')));test('сусід спить',A,3,3,(p,m)=>m.forEach(q=>atHome(q.id,'sleep')));test('сусід у місті',A,12,3,(p,m)=>m.forEach(q=>away(q.id,46,44)));
      test('сам, удень',one,11,3,()=>{const v=by('ivan');clear(v);v.x=40;v.y=44;v.lv=0;v.z=0});test('сам, майстер хворіє',one,11,3,p=>{for(const id of ['ivan','stepan']){const v=by(id);clear(v);v.x=40;v.y=44;v.lv=0;v.z=0}by('ivan').sick=99;S.rate=1});by('ivan').sick=0;S.rate=.6;test('сам, уночі',one,22.5,3,p=>{for(const q of S.folk)if(q.homes&&q!==p){S.rel[T.L.pair(p,q)]=60}});return out.join('\\n')}""");print(r)
    if 'НЕ ПОТРАПИВ' in r: sys.exit(1)
if __name__=='__main__': run(f)

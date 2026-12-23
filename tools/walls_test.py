import sys;__import__('os') and sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from shot import run
import places_test as f1
def f(pg):
    J=pg.evaluate;J("sim(1)")
    J("()=>{const f=%s;f()}"%f1.CROSS.replace("p.lv,p.x,p.y];p._q","p.lv,p.x+(p.ox||0),p.y+(p.oy||0)];p._q"))
    t=J("""()=>{const a=performance.now();window.lvls={};window.poses=[];for(let i=0;i<14600;i++){const w=T.L.roads();T.TR.step(.05,w);T.L.live(.05);T.TK.step(.05);T.EV.step(.05,i*.05);T.GR.step(.05);T.PY.step(.05);cross();if(i%200===0)for(const p of T.S.folk)if(!p.hidden&&!p.off){const l=T.K.levels[p.lv],k=l?.b!=null?T.K.houses[l.b].title+' '+l.k:p.lv?'ТЦ верх':'надворі';lvls[k]=(lvls[k]||0)+1;poses.push(p.pose+(p.gest?'+'+p.gest.k:''))}}return (performance.now()-a)/14600}""")
    print('ms',t,'t',J("T.S.t"));print(J("Object.entries(lvls).sort((a,b)=>b[1]-a[1]).map(e=>e.join(': ')).join('\\n')"))
    print('CROSS',J("Object.entries(xs).map(e=>e[0]+' n'+e[1].length+' '+e[1].slice(0,3).join(' | ')).join('\\n')"))
    print('розмов',J("T.TK.talks[0]?.id"),'сцен',J("(()=>{const m={};T.TK.talks.forEach(c=>m[c.name]=(m[c.name]||0)+1);return JSON.stringify(m)})()"),'пози',J("[...new Set(poses)].join(' ')"));print(J("T.S.folk.length"),J("[T.S.lost,T.S.lostAt]"))
run(f)

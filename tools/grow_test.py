# Розвиток міста: чотири нові доми, усі речі з мрій, пів доби життя без проходів крізь стіни, перезапуск зі збереженого
import sys;__import__('os') and sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from shot import run
import places_test as f1
LS=None
def f(pg):
    global LS;J=pg.evaluate;J("sim(1)")
    print('без місця:',J("()=>{const o=[];for(const k in T.BD.THINGS){const c=T.BD.findSpot(k);if(!c){o.push(k);continue}T.BD.put(k,c.x,c.y);T.GR.G.things.push({k,x:c.x,y:c.y,who:'ivan'})}return o.join(' ')}"))
    J("()=>{const G=T.GR.G;for(let i=0;i<4;i++){if(!G.site)T.GR.found();T.GR.push(1)}}");J("()=>{const f=%s;f()}"%f1.CROSS.replace("p.lv,p.x,p.y];p._q","p.lv,p.x+(p.ox||0),p.y+(p.oy||0)];p._q"))
    print('недосяжні:',J("()=>{const o=[],PL=T.PLC.PL;for(const k in PL)for(const s of PL[k])if(!T.N.route({x:47,y:43,lv:0},s))o.push(k+' '+[s.x,s.y,s.lv]);return o.join('; ')}"))
    J("()=>{for(let i=0;i<9000;i++){const w=T.L.roads();T.TR.step(.05,w);T.L.live(.05);T.TK.step(.05);T.EV.step(.05,i*.05);T.GR.step(.05);T.PY.step(.05);cross()}}");print('CROSS',J("Object.entries(xs).map(e=>e[0]+' '+e[1].slice(0,2).join(' | ')).join('\\n')"),'загублені',J("JSON.stringify(T.S.lostAt||0)"))
    print('мешканці',J("T.GR.G.people.join(' ')"),'| каса',J("Math.round(T.GR.G.kasa)"));J("dispatchEvent(new Event('pagehide'))");LS=J("localStorage.getItem('livecity')")
def g(pg): J=pg.evaluate;J("sim(2)");print('після перезапуску: доми',J("T.GR.G.built.length"),'речі',J("T.GR.G.things.length"),'мешканці',J("T.GR.G.people.filter(id=>T.S.folk.some(p=>p.id===id&&p.home===T.GR.G.homes[id])).length"))
run(f);run(g,ls=LS)

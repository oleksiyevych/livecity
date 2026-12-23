import sys;__import__('os') and sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from shot import run
CROSS="""()=>{const W=T.K.levels.map(()=>[]);for(const [l,a,b,c,d,wl] of T.K.solids){if(!wl)continue;const w=c-a,h=d-b;if(w<.3&&h>=.9)W[l].push([a+w/2,b,a+w/2,d]);else if(h<.3&&w>=.9)W[l].push([a,b+h/2,c,b+h/2])}window.WW=W;
const sg=(a,b,c,d,e,f)=>(c-a)*(f-b)-(d-b)*(e-a);window.xs={};window.cross=()=>{for(const p of [...T.S.folk]){if(p.hidden||p.off){p._q=null;continue}const q=p._q,o=[p.lv,p.x,p.y];p._q=o;if(!q||q[0]!==o[0])continue;const m=Math.hypot(o[1]-q[1],o[2]-q[2]);if(m<1e-5)continue;const lz=p.lv||p.z<1?1:0;if(!lz)continue;for(const w of W[o[0]]){if(Math.min(w[0],w[2])-1>o[1]||Math.max(w[0],w[2])+1<o[1]||Math.min(w[1],w[3])-1>o[2]||Math.max(w[1],w[3])+1<o[2])continue;if(sg(q[1],q[2],o[1],o[2],w[0],w[1])*sg(q[1],q[2],o[1],o[2],w[2],w[3])<0&&sg(w[0],w[1],w[2],w[3],q[1],q[2])*sg(w[0],w[1],w[2],w[3],o[1],o[2])<0){const k=[o[0],...w.map(v=>v.toFixed(1))].join(',');(xs[k]||=[]).push(p.id+' '+(p.act?.k||p.act||p.kind||'')+' '+T.S.t.toFixed(1)+' m'+m.toFixed(2)+' @'+o[1].toFixed(2)+','+o[2].toFixed(2)+' '+(p.ox||0).toFixed(2)+' '+(p.moving?'йде':'стоїть'))}}}}}"""
def f(pg):
    J=pg.evaluate;J("sim(2)")
    r=J("""()=>{const out=[],PL=T.PLC.PL;let n=0;for(const k in PL)for(const s of PL[k]){n++;const r=T.N.route({x:47,y:43,lv:0},s);if(!r)out.push(k+' '+[s.x.toFixed(1),s.y.toFixed(1),s.lv]);else{let q=null;for(const v of r){if(v.link){q=v;continue}if(q&&q.lv===v.lv)for(const w of WW0(v.lv))if(X(q,v,w))out.push('СТІНА '+k+' '+[s.x.toFixed(1),s.y.toFixed(1),s.lv,'біля',v.x.toFixed(1),v.y.toFixed(1),v.soft||0]);q=v}}}return [n,out.length,out.slice(0,60)]}""") if J("""()=>{const f=%s;f();window.WW0=l=>WW[l];const sg=(a,b,c,d,e,f)=>(c-a)*(f-b)-(d-b)*(e-a);window.X=(q,v,w)=>sg(q.x,q.y,v.x,v.y,w[0],w[1])*sg(q.x,q.y,v.x,v.y,w[2],w[3])<0&&sg(w[0],w[1],w[2],w[3],q.x,q.y)*sg(w[0],w[1],w[2],w[3],v.x,v.y)<0;return true}"""%CROSS) else 0
    print(r[0],r[1]);print('\n'.join(r[2]))
    pg.screenshot(path='/tmp/a0.png')
    J("()=>{for(const h of T.K.houses)T.K.cut(h.i,1)}");J("sim(3)");pg.screenshot(path='/tmp/a1.png')
    J("()=>{for(const h of T.K.houses)T.K.cut(h.i,2)}");J("sim(3)");pg.screenshot(path='/tmp/a2.png')
if __name__=='__main__': run(f)

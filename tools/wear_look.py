# Форма, контейнери й сміттєвоз: /tmp/n_wear.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shot import *
from PIL import Image
def f(p):
    p.add_style_tag(content='#head,#tools,#dock,.panel{display:none!important}'); p.evaluate("()=>{sim(3);T.S.t=11.4;for(let i=0;i<700;i++)T.tick(.05);sim(3)}"); a=[]
    print(p.evaluate("T.S.folk.filter(p=>p.fitK!=='out'&&!p.guest).map(p=>p.n+' '+p.fitK).join(', ')"))
    def shot(js):
        p.evaluate(js); p.evaluate("sim(6)"); p.wait_for_timeout(150); p.screenshot(path='/tmp/x.png'); a.append(Image.open('/tmp/x.png').convert('RGB'))
    v="T.K.view.x=%s;T.K.view.y=%s;T.K.view.z=%s;T.K.aim()"
    for x,y,z in [(75,65,3.4),(94,66,3),(26,22,3),(75,24,3)]: shot("()=>{for(const h of T.K.houses)T.K.cut(h.i,1);"+v%(x,y,z)+"}")
    shot("()=>{T.HM.H.bins=[9,9,9,9,9,9];T.HM.mirror({...T.HM.H});"+v%(31,60,3.4)+"}")
    shot("()=>{T.S.t=6.5;T.HM.H.wasteDay=0;let c;for(let i=0;i<9000;i++){T.tick(.05);c=T.TR.cars.find(c=>c.kind==='waste');if(c?.there)break}window.c=c;const w=T.S.t;T.S.t=11;"+v%('c.x','c.y+3','2.6')+"}")
    w,h=a[0].size;m=Image.new('RGB',(w*2,h*3))
    for i,q in enumerate(a): m.paste(q,(i%2*w,i//2*h))
    m.save('/tmp/n_wear.png')
run(f,800,520)

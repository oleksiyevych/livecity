# Знімки міста з кількох боків на одному аркуші: python3 tools/look.py назва "[(x,y,наближення,бік 0..7,нахил), …]" година → /tmp/n_назва.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shot import *
from PIL import Image
tag=sys.argv[1]; pts=eval(sys.argv[2]); hour=float(sys.argv[3]) if len(sys.argv)>3 else 12.5
def f(p):
    p.add_style_tag(content='#head,#tools,#dock,#folk,.panel,#more,#quest,#tfold,#ffold{display:none!important}')
    p.evaluate("sim(3)")
    ims=[]
    for x,y,z,a,t in pts:
        p.evaluate("([x,y,z,a,t,h])=>{const K=T.K;K.view.x=x;K.view.y=y;K.view.z=z;K.view.a=a*Math.PI/4;K.view.t=t;T.S.t=h;K.aim();for(let i=0;i<3;i++){CK+=100;T.S.t=h;K.env.dirty=true;T.frame(CK,.01)}}",[x,y,z,a,t,hour]); p.wait_for_timeout(300); p.screenshot(path='/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB'))
    w,h=ims[0].size;c=2;m=Image.new('RGB',(w*c,h*((len(ims)+1)//2)))
    for i,q in enumerate(ims): m.paste(q,((i%2)*w,(i//2)*h))
    m.save(f'/tmp/n_{tag}.png'); print(m.size)
run(f,1000,620)

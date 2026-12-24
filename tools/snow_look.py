# Те саме місце з різним снігом на одному аркуші: python3 tools/snow_look.py "(x,y,наближення)" "[(сніг, дорога, мокро, дощ|сніг, сила), …]" година → /tmp/n_snow.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shot import *
from PIL import Image
at=eval(sys.argv[1]); st=eval(sys.argv[2]); hour=float(sys.argv[3]) if len(sys.argv)>3 else 12.5
def f(p):
    p.add_style_tag(content='#head,#tools,#dock,.panel{display:none!important}'); p.evaluate("sim(3)"); ims=[]
    for s in st:
        p.evaluate("([[x,y,z],[a,b,c,k,w],h])=>{const K=T.K;K.view.x=x;K.view.y=y;K.view.z=z;K.aim();T.sky(k,w);for(let i=0;i<4;i++){CK+=100;Object.assign(T.S,{t:h,snowed:a,road:b,damp:c});K.env.dirty=true;T.frame(CK,.05)}}",[at,s,hour]); p.wait_for_timeout(200); p.screenshot(path='/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB'))
    w,h=ims[0].size;m=Image.new('RGB',(w*2,h*((len(ims)+1)//2)))
    for i,q in enumerate(ims): m.paste(q,((i%2)*w,(i//2)*h))
    m.save('/tmp/n_snow.png')
run(f,1000,620)

# Дім і «Кошик» зблизька, з панелями: /tmp/n_home.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shot import *
from PIL import Image
def f(p):
    p.evaluate("()=>{sim(3);T.S.t=10;for(let i=0;i<600;i++)T.tick(.1);sim(4)}"); a=[]
    def shot(js):
        p.evaluate(js); p.evaluate("sim(40)"); p.wait_for_timeout(200); p.screenshot(path='/tmp/x.png'); a.append(Image.open('/tmp/x.png').convert('RGB'))
    p.add_style_tag(content='#head,#tools,#dock,.panel{display:none!important}')
    ids=p.evaluate("Object.keys(T.HM.H.homes).filter(id=>T.HM.people(id).length).sort((a,b)=>T.HM.H.homes[b].things.length-T.HM.H.homes[a].things.length)"); print(ids)
    for id in ids[:3]: shot("()=>{T.S.t=12;const h=T.HM.home('%s');h.dish=5;h.trash=1.2;h.things=[%s].map(k=>({k,by:'marta',at:1}));T.HM.dress('%s');T.openFlat('%s');T.showSide(null);const a=T.K.homes['%s'];T.K.view.x=a.x+5.5;T.K.view.y=a.y+4.5;T.K.view.z=5.5;T.K.view.t=.8;T.K.aim()}"%(id,["'tv','records','monstera','armchair','coffee'","'bookshelf','lamp','desk'","'aquarium','easel','tv'"][ids.index(id)],id,id,id))
    shot("()=>{T.showSide(null);const s=T.HM.H.shops.market.st;s.bread=0;s.veg=7;s.milk=9;T.openAt_('Крамниця «Кошик»');T.K.view.x=93;T.K.view.y=67;T.K.view.z=2.6;T.K.aim()}")
    shot("()=>{T.showSide(null);const l=T.TR.XL.find(l=>l.c===55.6),c=(()=>{for(let i=0;i<900;i++){const c=T.TR.truck(l);if(c)return c;T.tick(.05)}})();c.goal=86;c.onThere=()=>{};for(let i=0;i<4000&&!c.there;i++)T.tick(.05);T.K.view.x=88;T.K.view.y=58;T.K.view.z=2;T.K.aim()}")
    w,h=a[0].size;m=Image.new('RGB',(w*2,h*3))
    for i,q in enumerate(a): m.paste(q,(i%2*w,i//2*h))
    m.save('/tmp/n_home.png')
run(f,1000,640)

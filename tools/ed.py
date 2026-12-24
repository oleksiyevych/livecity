# Точна заміна в файлі з перевіркою, що знайдено рівно стільки разів: from ed import F; f=F('src/main.js'); f.r('старе','нове'); f.w()
import sys
class F:
    def __init__(s,p): s.p=p; s.t=open(p,encoding='utf-8').read()
    def r(s,a,b,n=1):
        c=s.t.count(a)
        if c!=n: print('!!',s.p,c,'≠',n,a[:90]); sys.exitcode=1; return s
        s.t=s.t.replace(a,b); return s
    def w(s): open(s.p,'w',encoding='utf-8').write(s.t)

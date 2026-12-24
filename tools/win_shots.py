# Знімки зі справжньої Windows з журналу Actions на одному аркуші: python3 tools/win_shots.py номер_запуску → /tmp/win.png, рядки журналу без картинок друкує сам
import re,sys,json,base64,io,subprocess
from PIL import Image
R='oleksiyevych/livecity';sh=lambda *a:subprocess.run(a,capture_output=True,text=True).stdout
j=[q for q in json.loads(sh('gh','run','view',sys.argv[1],'-R',R,'--json','jobs'))['jobs'] if q['name']=='windows'][0]
t=sh('gh','api',f"repos/{R}/actions/jobs/{j['databaseId']}/logs");l=re.findall(r'IMG (\w+) ([A-Za-z0-9+/=]+)',t)
for s in t.split('\n'):
    if 'IMG ' not in s and re.search(r'ПОМИЛКА|яскрав|прогулянка|помилка|малюється|##\[error',s): print(s[29:220])
a=[Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB') for _,b in l];w,h=a[0].size;m=Image.new('RGB',(w*2,h*((len(a)+1)//2)))
for i,q in enumerate(a): m.paste(q.resize((w,h)),(i%2*w,i//2*h))
m.save('/tmp/win.png');print('зліва направо:',' '.join(n for n,_ in l))

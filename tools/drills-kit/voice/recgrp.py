# Records the remaining drill phases, 3 per request (Google: 100 TTS requests a day, 10 a minute).
import json, time, base64, urllib.request, os, sys
sys.path.insert(0,'/tmp/vo')
from split import split, save
A='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4'
URL='https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/drill-voice-sample'
d=json.load(open('/tmp/vo/lines.json'))
def have(k): return all(os.path.exists(f"/tmp/vo/clips/{k.replace('/','-')}-{i}.wav") for i in range(len(d[k]['lines'])))
ONLY=os.environ.get('ONLY','').split(',') if os.environ.get('ONLY') else None
todo=[k for k in d if (ONLY is None or k in ONLY) and not have(k)]
G=int(sys.argv[1]) if len(sys.argv)>1 else 3
groups=[]; cur=[]
for k in todo:
    if cur and (len(cur)>=G or sum(len(d[x]['lines']) for x in cur)+len(d[k]['lines'])>20): groups.append(cur); cur=[]
    cur.append(k)
if cur: groups.append(cur)
print('phases',len(todo),'requests',len(groups),flush=True)
last=0
for grp in groups:
    name='+'.join(k.replace('/','-') for k in grp); f=f'/tmp/vo/ph/G{name}'
    if not os.path.exists(f+'.wav'):
        wait=7-(time.time()-last)
        if wait>0: time.sleep(wait)
        last=time.time()
        try:
            req=urllib.request.Request(URL,data=json.dumps({'action':'phases','list':[[k.split('/')[0],int(k.split('/')[1])] for k in grp]}).encode(),headers={'Authorization':'Bearer '+A,'Content-Type':'application/json'})
            r=json.load(urllib.request.urlopen(req,timeout=240))
        except Exception as e:
            body=''
            try: body=e.read().decode()[:400]
            except Exception: pass
            print('err',name,e,body,flush=True)
            if 'per_day' in body or 'limit reached' in body: sys.exit(3)
            time.sleep(30); continue
        if not r.get('wav_b64'): print('noaudio',name,flush=True); continue
        open(f+'.wav','wb').write(base64.b64decode(r.pop('wav_b64'))); r['keys']=grp; json.dump(r,open(f+'.json','w'))
        print('rec',name,r['cost_usd'],round(r['spent_before']['usd'],3),flush=True)
    lines=[l for k in grp for l in d[k]['lines']]
    res,msg=split(f+'.wav',lines)
    if not res: print('SPLITFAIL',name,msg,flush=True); continue
    sr,parts=res; i=0
    for k in grp:
        for s in range(len(d[k]['lines'])): save(sr,parts[i],f"/tmp/vo/clips/{k.replace('/','-')}-{s}.wav"); i+=1
    print('split',name,flush=True)
print('done',flush=True)

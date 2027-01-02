import json, time, base64, threading, urllib.request, os, sys
sys.path.insert(0,'/tmp/vo')
from split import split, save
from concurrent.futures import ThreadPoolExecutor
A='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4'
URL='https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/drill-voice-sample'
d=json.load(open('/tmp/vo/lines.json'))
def have(k): g,ph=k.split('/'); return all(os.path.exists(f'/tmp/vo/clips/{g}-{ph}-{i}.wav') for i in range(len(d[k]['lines'])))
jobs=[k for k in d if k!='735/1' and not have(k)]
print('todo',len(jobs),flush=True)
lock=threading.Lock(); stamps=[]
def slot():
    while True:
        with lock:
            now=time.time()
            while stamps and now-stamps[0]>62: stamps.pop(0)
            if len(stamps)<8: stamps.append(now); return
        time.sleep(1)
def run(k):
    g,ph=k.split('/'); f=f'/tmp/vo/ph/{g}-{ph}'
    if not os.path.exists(f+'.wav'):
        for attempt in range(5):
            slot()
            try:
                req=urllib.request.Request(URL,data=json.dumps({'action':'phase','game':g,'phase':int(ph)}).encode(),headers={'Authorization':'Bearer '+A,'Content-Type':'application/json'})
                r=json.load(urllib.request.urlopen(req,timeout=180))
                if not r.get('wav_b64'): raise Exception('no audio')
                open(f+'.wav','wb').write(base64.b64decode(r['wav_b64'])); r.pop('wav_b64'); json.dump(r,open(f+'.json','w'))
                print('rec',k,r['cost_usd'],round(r['spent_before']['usd'],3),flush=True); break
            except Exception as e:
                body=''
                try: body=e.read().decode()[:300]
                except Exception: pass
                print('err',k,e,body[:120],flush=True)
                if 'limit reached' in body: os._exit(2)
                time.sleep(25)
        else: return
    res,msg=split(f+'.wav', d[k]['lines'])
    if not res: print('SPLITFAIL',k,msg,flush=True); return
    sr,parts=res
    for i,p in enumerate(parts): save(sr,p,f'/tmp/vo/clips/{g}-{ph}-{i}.wav')
    print('split',k,flush=True)
with ThreadPoolExecutor(4) as ex: list(ex.map(run,jobs))
print('done',flush=True)

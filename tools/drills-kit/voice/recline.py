# One line per request on the lite TTS model (own quota): python3 -I /tmp/vo/recline.py <game>
import json, time, base64, urllib.request, os, sys
A=open('/tmp/vo/recgrp.py').read().split("A='")[1].split("'")[0]
URL='https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/drill-voice-sample'
d=json.load(open('/tmp/vo/lines.json')); g=sys.argv[1]; tot=0
for k in [k for k in d if k.split('/')[0]==g]:
    for i,l in enumerate(d[k]['lines']):
        f=f"/tmp/vo/clips/{k.replace('/','-')}-{i}.wav"
        if os.path.exists(f): continue
        time.sleep(7)
        req=urllib.request.Request(URL,data=json.dumps({'action':'line','game':g,'phase':int(k.split('/')[1]),'step':i,'lite':True}).encode(),headers={'Authorization':'Bearer '+A,'Content-Type':'application/json'})
        try: r=json.load(urllib.request.urlopen(req,timeout=120))
        except Exception as e:
            print('err',k,i,e,getattr(e,'read',lambda:b'')().decode()[:300]); sys.exit(2)
        open(f,'wb').write(base64.b64decode(r['wav_b64'])); tot+=r['cost_usd']
        print(k,i,'|',l,'\n   heard:',r['transcript'],flush=True)
print('cost',round(tot,4))

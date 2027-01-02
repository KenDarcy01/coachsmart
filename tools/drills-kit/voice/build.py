import json,os,subprocess,wave,sys
d=json.load(open('/tmp/vo/lines.json'))
OUT='/home/user/coachsmart/website/drills/voice'
SUF=os.environ.get('SUFFIX','')  # SUFFIX=-c9 builds voice/<g>-c9/ for a changed game
GAP=float(os.environ.get("GAP","0.35")); LEAD=0.3; V=2  # v2 = Option 2 voice (en-ie-tutor-2, soft), Ken 2027-01-02
ONLY=sys.argv[1:]  # optional game ids
games={}
for k in d: games.setdefault(k.split('/')[0],[]).append(k)
built=[]
for g,ks in games.items():
    if ONLY and g not in ONLY: continue
    if not all(os.path.exists(f"/tmp/vo/clips/{k.replace('/','-')}-{i}.wav") for k in ks for i in range(len(d[k]['lines']))): continue
    meta={'voice':'en-ie-tutor-2','v':V,'phases':{}}
    os.makedirs(f'{OUT}/{g}{SUF}',exist_ok=True)
    for k in ks:
        ph=k.split('/')[1]; n=len(d[k]['lines']); starts=[]; t=LEAD
        args=['ffmpeg','-y','-loglevel','error','-f','lavfi','-t',str(LEAD),'-i','anullsrc=r=24000:cl=mono']
        for i in range(n):
            f=f"/tmp/vo/clips/{k.replace('/','-')}-{i}.wav"; w=wave.open(f); du=w.getnframes()/w.getframerate(); w.close()
            starts.append(round(t,3)); t+=du+GAP
            args+=['-i',f,'-f','lavfi','-t',str(GAP),'-i','anullsrc=r=24000:cl=mono']
        cnt=1+2*n
        args+=['-filter_complex',''.join(f'[{i}:a]' for i in range(cnt))+f'concat=n={cnt}:v=0:a=1[o]','-map','[o]','-c:a','libmp3lame','-b:a','64k',f'{OUT}/{g}{SUF}/p{ph}.mp3']
        subprocess.run(args,check=True)
        meta['phases'][ph]={'file':f'p{ph}.mp3','starts':starts,'total':round(t,3),'steps':n}
    json.dump(meta,open(f'{OUT}/{g}{SUF}/meta.json','w'))
    built.append(g)
print('built',built)

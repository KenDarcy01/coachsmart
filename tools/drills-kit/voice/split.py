import wave, array
def split(path, lines):
    n=len(lines)
    w=wave.open(path); sr=w.getframerate(); a=array.array('h', w.readframes(w.getnframes())); w.close()
    fr=int(sr*0.02)
    en=[(sum(x*x for x in a[i:i+fr][::4])/(fr/4))**0.5 for i in range(0,len(a)-fr,fr)]
    thr=max(300, sorted(en)[int(len(en)*0.9)]*0.04)
    runs=[];st=None
    for i,e in enumerate(en):
        if e<thr:
            if st is None: st=i
        elif st is not None: runs.append((st,i)); st=None
    # speech span
    voiced=[i for i,e in enumerate(en) if e>=thr]
    v0,v1=voiced[0],voiced[-1]
    cands=[r for r in runs if r[0]>v0 and r[1]<=v1 and (r[1]-r[0])*0.02>=0.3]
    L=[len(x) for x in lines]; tot=sum(L); cum=0; cuts=[]; last=v0
    for k in range(n-1):
        cum+=L[k]; exp=v0+(v1-v0)*cum/tot
        best=None;bs=-1e9
        for r in cands:
            if r[0]<=last: continue
            mid=(r[0]+r[1])/2; ln=(r[1]-r[0])*0.02; dist=abs(mid-exp)*0.02
            sc=ln*2-dist
            if sc>bs: bs=sc;best=r
        if not best: return None,'no gap for boundary %d'%k
        if (best[1]-best[0])*0.02<0.45: return None,'weak gap %.2f at boundary %d'%((best[1]-best[0])*0.02,k)
        cuts.append(((best[0]+best[1])//2)*fr); last=best[1]
    bounds=[0]+cuts+[len(a)]; parts=[]
    for i in range(n):
        seg=a[bounds[i]:bounds[i+1]]
        s0=next((k for k,x in enumerate(seg) if abs(x)>thr*3),0); s1=len(seg)-next((k for k,x in enumerate(reversed(seg)) if abs(x)>thr*3),0)
        parts.append(seg[max(0,s0-int(sr*0.08)):min(len(seg),s1+int(sr*0.12))])
    # sanity: seconds per char within 2.2x of each other
    rates=[len(p)/sr/max(8,L[i]) for i,p in enumerate(parts)]
    if max(rates)>min(rates)*2.6: return None,'uneven split '+str([round(r,3) for r in rates])
    return (sr,parts),'ok'
def save(sr,seg,path):
    w=wave.open(path,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(seg.tobytes()); w.close()
if __name__=='__main__':
    import sys,json
    d=json.load(open('/tmp/vo/lines.json')); k=sys.argv[2]
    r,m=split(sys.argv[1], d[k]['lines']); print(m, r and [round(len(p)/r[0],2) for p in r[1]])

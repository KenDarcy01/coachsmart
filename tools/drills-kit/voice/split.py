import wave, array
MINGAP=0.5
PEN=0.4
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
    L=[len(x)+12 for x in lines]; tot=sum(L)
    cands=[r for r in cands if (r[1]-r[0])*0.02>=0.3]
    if len(cands)<n-1: return None,'too few gaps'
    rate=(v1-v0)/tot  # frames per char (incl. pauses, roughly)
    import math
    # DP: choose n-1 gaps in order; score = sum(gap secs) - 1.2*sum(|seg - expected| / expected)
    M=len(cands); NEG=-1e18
    mids=[(r[0]+r[1])/2 for r in cands]; lens=[(r[1]-r[0])*0.02 for r in cands]
    def segpen(start,end,k):
        exp=L[k]*rate; return PEN*abs((end-start)-exp)/exp
    dp=[[NEG]*M for _ in range(n-1)]; bk=[[-1]*M for _ in range(n-1)]
    for j in range(M): dp[0][j]=lens[j]-segpen(v0,mids[j],0)
    for k in range(1,n-1):
        for j in range(M):
            best=NEG;bi=-1
            for i in range(j):
                if dp[k-1][i]==NEG: continue
                v=dp[k-1][i]+lens[j]-segpen(mids[i],mids[j],k)
                if v>best: best=v;bi=i
            dp[k][j]=best; bk[k][j]=bi
    if n==1: cuts=[]
    else:
        fin=[(dp[n-2][j]-segpen(mids[j],v1,n-1),j) for j in range(M) if dp[n-2][j]>NEG]
        if not fin: return None,'no path'
        _,j=max(fin); sel=[j]
        for k in range(n-2,0,-1): j=bk[k][j]; sel.append(j)
        sel=sel[::-1]
        weak=[round(lens[j],2) for j in sel if lens[j]<MINGAP]
        if weak: return None,'weak gaps '+str(weak)
        cuts=[int(mids[j])*fr for j in sel]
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

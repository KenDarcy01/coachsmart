import json,glob,re,difflib
N={'1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten','20':'twenty','21':'twenty one','30':'thirty','35':'thirty five','15':'fifteen','12':'twelve','25':'twenty five','28':'twenty eight','45':'forty five','65':'sixty five','50':'fifty','90':'ninety','60':'sixty','18':'eighteen','22':'twenty two','100':'hundred'}
def norm(s):
    s=s.replace('<long pause>',' ').lower().replace('-',' ')
    s=re.sub(r"[^a-z0-9' ]",' ',s)
    w=[]
    for t in s.split():
        w+= N.get(t,t).split()
    return w
for f in sorted(glob.glob('/tmp/vo/ph/*.json')):
    j=json.load(open(f)); a=norm(j['line']); b=norm(j['transcript'])
    r=difflib.SequenceMatcher(None,a,b).ratio()
    diffs=[(' '.join(a[i1:i2]),' '.join(b[j1:j2])) for op,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,b).get_opcodes() if op!='equal']
    print(f.split('/')[-1], round(r,3), diffs[:6] if r<0.999 else '')

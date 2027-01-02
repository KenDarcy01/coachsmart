import json,re,sys
d=json.load(open('/tmp/vo/steps.json'))
NUM={'1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten','11':'eleven','12':'twelve','13':'thirteen','15':'fifteen'}
def xf(s):
    s=s.replace('Roll On/Off','Roll On, Roll Off').replace('King/Queen','King or Queen').replace('lead 2-1','lead by two scores to one')
    s=re.sub(r'(\d+)v(\d+)',r'\1 v \2',s)
    s=s.replace('2-3 metres','two or three metres').replace('2 mins','two minutes')
    s=re.sub(r'(^|\. )A (kicks|throws|pops|passes|strikes|and B)',lambda m: m.group(1)+'Player A '+m.group(2),s)
    s=s.replace('&','and').replace('’',"'").replace('“','"').replace('”','"')
    s=re.sub(r'(\d+)\s*m\s*x\s*(\d+)\s*m\b',r'\1 by \2 metre',s)
    s=re.sub(r'(\d+)\s*x\s*(\d+)\b',r'\1 by \2',s)
    s=re.sub(r'\b(\d+)\s?m\b',lambda m: m.group(1)+(' metre' if False else ' metres'),s)
    s=re.sub(r'\b(\d+) v (\d+)\b',lambda m: f"{NUM.get(m.group(1),m.group(1))} v {NUM.get(m.group(2),m.group(2))}",s)
    s=re.sub(r'^(.*?) scores = ',lambda m: 'A score by the '+m.group(1).lower()+' is worth ',s)
    s=s.replace(' = ',' is worth ').replace(' -> ',' then ').replace(' → ',' then ')
    s=re.sub(r'\s*;\s*','. ',s)
    s=re.sub(r':\s+',', ',s)
    s=s.strip()
    s=s[0].upper()+s[1:]
    if not re.search(r'[.!?]$',s): s+='.'
    s=re.sub(r'([!?])(["”]?)\.$',r'\1\2',s)
    s=re.sub(r'(\d+) metres (grid|square|channel|box|pitch|area|circle|zone|gap|line|kick|left|right)',r'\1 metre \2',s)
    s=s.replace(' v ',' versus ')
    s=re.sub(r'\b1 metres\b','1 metre',s)
    s=s.replace('2-3 metres','two or three metres')
    s=re.sub(r'\. ([a-z])',lambda m:'. '+m.group(1).upper(),s)
    return s
out={}
for k,g in d.items():
    for p in g['phases']:
        lines=[xf(s) for s in p['steps']]
        head0 = g['title'] if len(g['phases'])==1 else (g['title']+', '+(p['label'] or f"phase {p['n']}"))
        head = xf(head0.replace(' - ',', ')).rstrip('.')
        lines[0]=re.sub(r'[.!?]$','',head)+('! ' if head.endswith('!') else '. ')+lines[0]
        out[f"{k}/{p['n']}"]={'code':g['code'],'lines':lines}
OV={'721/1':{3:'Player 3 times his run in behind B and takes the reverse pass.'},
 '732/1':{0:'Win It, Keep It, Deliver to the Corner, Phase 1. In box A, play the ball into the four versus two.',1:'In box A, win it and keep it for 3 passes.',2:'Then deliver it long into corner B. The full forward runs hard into the space.'},
 '650/1':{1:'Player B steps up and catches the rebound on the move.',2:'Player B kicks it straight back off the wall for player A.'},
 '666/1':{0:"Heading Pairs. Pairs 5 metres apart, one ball per pair.",1:"Player A throws the ball underarm to player B's forehead.",2:"Player B steps in and heads it back into player A's hands."},
 '679/1':{3:'Second go. The defender drifts, so the carrier steps inside and scores.'},
 '735/1':{0:'Weave and Shoot. Three lines on the forty-five, coaches just outside the twenty-one, and a keeper in goal. The first three go together, and the middle player has the ball.',
   1:'The middle player passes right, out in front of the runner, then loops round behind.',2:'The ball goes on to the left-hand runner. Always pass it in front, so they take it on the run.',
   3:'As the left runner crosses in front of the middle coach, pop it to the coach without breaking stride.',4:'The middle player keeps running, takes the return, and goes for goal past the keeper.',
   5:'The two outside runners take a ball from their coach on the run, and kick a point. One off the left, one off the right.',6:'Then the next three go straight away, and the first three jog back round the outside to the back of a different line.'}}
try:
    for k,o in OV.items():
        for i,t in o.items():
            if k in out: out[k]['lines'][i]=t
    for k in ['704/1','704/2']:
        L=out[k]['lines']; L[0]=L[0].replace('out to A.','out to player A.')
    out['704/3']['lines'][1]=out['704/3']['lines'][1].replace('Player A and B keep','Players A and B keep')
    out['704/3']['lines'][3]=out['704/3']['lines'][3].replace('C and D keep','Players C and D keep')
    out['721/1']['lines'][2]='Player A passes to B.'
except KeyError:
    pass  # run for single games: the hand fixes for other games don't apply
import os
if len(sys.argv)>1:   # python3 xf.py <game> ... : add/replace only these games in lines.json
    cur=json.load(open('/tmp/vo/lines.json')) if os.path.exists('/tmp/vo/lines.json') else {}
    for k,v in out.items():
        if k.split('/')[0] in sys.argv[1:]: cur[k]=v
    out=cur
json.dump(out,open('/tmp/vo/lines.json','w'),indent=0)

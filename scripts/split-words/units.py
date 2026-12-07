import os
REPO=os.environ.get('REPO', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')))
import csv,re
from som import num_variants,g2p,tokens
items=[]
with open(REPO+'/recording-script/words-to-record.csv',encoding='utf-8') as f:
    for r in csv.DictReader(f): items.append((int(r['number']),int(r['group']),r['say_this']))
heads={}
for line in open(REPO+'/recording-script/words-to-record.md',encoding='utf-8'):
    m=re.match(r'### Koox (\d+) · (.*?)\s+_\(',line)
    if m: heads[int(m.group(1))]=m.group(2)
def numwords(s):
    return re.sub(r'\d+',lambda m: num_variants(int(m.group()))[0] if int(m.group())>0 else 'eber',s)
def nph(text): return sum(len(g2p(t)) for t in tokens(text))
U=[]  # dict(kind,item,text,brk) brk in must/likely/unlikely/neutral
groups={}
for n,g,s in items: groups.setdefault(g,[]).append((n,s))
for g in sorted(groups):
    if g>1:
        ht=numwords(f"Koox {g} · "+heads[g])
        hp=[p for p in re.findall(r'[^·,:!]+[·,:!]*',ht) if tokens(p)]
        for j,p in enumerate(hp):
            b='likely' if re.search(r'[,:!]\s*$',p) else ('neutral' if '·' in p else 'likely')
            U.append(dict(kind='head',item=g,part=j,text=p.strip(),brk=b))
        if g<=3: U.append(dict(kind='headx',item=g,text='shan seconds of quiet after this group',brk='likely'))
    for n,s in groups[g]:
        U.append(dict(kind='num',item=n,text=num_variants(n)[0],brk='must'))
        parts=re.findall(r'[^,?…!/]+[,?…!/]*',s)
        parts=[p for p in parts if tokens(p)]
        for j,p in enumerate(parts):
            last=j==len(parts)-1
            if re.search(r'[?…!,]\s*$',p): b='likely'
            elif '/' in p: b='neutral'
            else: b='unlikely'
            U.append(dict(kind='word',item=n,part=j,nparts=len(parts),text=p.strip().replace('/',' slash'),disp=p.strip(),brk=b))
for u in U: u['ph']=max(1,nph(u['text']))
if __name__=='__main__':
    print(len(U)); 
    for u in U[:40]: print(u)

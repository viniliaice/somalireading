import json,re,numpy as np
from units import U
import pa
from pa import dec,addw,unit_rule
A=json.load(open('aligned.json'))
numidx={U[i]['item']:i for i in range(len(U)) if U[i]['kind']=='num'}
wordidx={}
for i,u in enumerate(U):
    if u['kind']=='word': wordidx.setdefault(u['item'],[]).append(i)
def classify(a,b,options):
    for i in range(len(options)): addw(f'ck{i}',['SIL'])
    rules=[f'<c{i}> = ck{i} '+' '.join(unit_rule(U[x]) for x in opt)+';' for i,opt in enumerate(options)]
    g="#JSGF V1.0;\ngrammar g;\n"+'\n'.join(rules)+"\npublic <s> = ( "+' | '.join(f'<c{i}>' for i in range(len(options)))+" );\n"
    classify.n=getattr(classify,'n',0)+1; name=f'b{classify.n}'
    dec.add_jsgf_string(name,g); dec.activate_search(name)
    A_=max(0,int((a-0.03)*16000)); B_=int((b+0.03)*16000)
    dec.start_utt(); dec.process_raw(pa.raw[A_:B_].tobytes(),full_utt=True); dec.end_utt()
    hy=dec.hyp(); dec.remove_search(name)
    if not hy: return None
    m=re.search(r'ck(\d+)',hy.hypstr); return int(m.group(1)) if m else None
res={'num':{},'word':{}}
for o in A:
    if o['times'] is None: continue
    # group contiguous word parts by item
    items={}
    for i,t in zip(o['units'],o['times']):
        u=U[i]
        if t[0] is None: continue
        if u['kind']=='num':
            k=u['item']; opts=[numidx[j] for j in range(k-3,k+4) if j in numidx]
            c=classify(t[0],t[1],[[x] for x in opts])
            res['num'][k]=U[opts[c]]['item'] if c is not None else None
        if u['kind']=='word':
            items.setdefault(u['item'],[t[0],t[1]]); items[u['item']][1]=t[1]
    for k,(s,e) in items.items():
        # only if whole item inside this piece
        if not all(any(i==j for j in o['units']) for i in wordidx[k]): continue
        opts=[j for j in range(k-3,k+4) if j in wordidx]
        c=classify(s,e,[wordidx[j] for j in opts])
        res['word'][k]=opts[c] if c is not None else None
json.dump(res,open('check.json','w'))
nb=[k for k,v in res['num'].items() if v!=k]; wb=[k for k,v in res['word'].items() if v!=k]
print('nums',len(res['num']),'mismatch',len(nb),nb)
print('words',len(res['word']),'mismatch',len(wb),wb)

import json,numpy as np,sys,time,re
from units import U
import pa
from pa import dec,addw,unit_rule
P=np.load('pieces.npy'); P=P[P[:,0]>136.5]
d=json.load(open('path.json'))
part,nparts=int(sys.argv[1]),int(sys.argv[2])
takes=[x for x in d['path'] if x[3]=='take']
out={}
def valid(s,e):
    if s<0 or e>len(U): return False
    return sum(1 for x in range(s,e-1) if U[x]['brk']=='must')<=1
for idx,(p,u,v,k) in enumerate(takes):
    if idx%nparts!=part: continue
    a,b=P[p]
    cands=[]
    for s in range(u-5,u+6):
        for e in range(s+1,s+6):
            if valid(s,e): cands.append((s,e))
    for i in range(len(cands)): addw(f'ck{i}',['SIL'])
    rules=[]
    for i,(s,e) in enumerate(cands):
        rules.append(f'<c{i}> = ck{i} '+' '.join(unit_rule(U[x]) if U[x]['kind']!='head' else unit_rule(U[x]) for x in range(s,e))+';')
    g="#JSGF V1.0;\ngrammar g;\n"+'\n'.join(rules)+"\npublic <s> = ( "+' | '.join(f'<c{i}>' for i in range(len(cands)))+" );\n"
    name=f'c{idx}'
    dec.add_jsgf_string(name,g); dec.activate_search(name)
    A=max(0,int((a-0.05)*16000)); B=int((b+0.05)*16000)
    dec.start_utt(); dec.process_raw(pa.raw[A:B].tobytes(),full_utt=True); dec.end_utt()
    hy=dec.hyp(); best=None
    if hy:
        m=re.search(r'ck(\d+)',hy.hypstr)
        if m: best=cands[int(m.group(1))]
    dec.remove_search(name)
    out[p]=dict(dp=[u,v],best=best)
    print(p,round(a,2),[u,v],best,'OK' if best==(u,v) else 'DIFF',flush=True)
json.dump(out,open(f'cls{part}.json','w'))

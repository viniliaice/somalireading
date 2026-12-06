import json,numpy as np,time
from units import U
from pa import align
P=np.load('pieces.npy'); P=P[P[:,0]>136.5]
d=json.load(open('path.json'))
out=[]
t=time.time()
for p,u,v,k in d['path']:
    if k!='take': continue
    a,b=P[p]
    r,_=align(a,b,U[u:v])
    out.append(dict(p=p,a=float(a),b=float(b),units=list(range(u,v)),times=r))
json.dump(out,open('aligned.json','w'))
print(len(out),time.time()-t, sum(1 for o in out if o['times'] is None))

import numpy as np, json, math
from units import U
for i,u in enumerate(U):
    if i+1<len(U) and U[i+1]['kind']=='head' and U[i+1].get('part')==0 and u['brk']=='unlikely': u['brk']='neutral'
P=np.load('pieces.npy'); P=P[P[:,0]>136.5]
import os,glob
CLS={}
for fn in glob.glob('cls*.json'):
    for k,vv in json.load(open(fn)).items():
        if vv['best']: CLS[int(k)]=tuple(vv['best'])
BON=float(os.environ.get('BON','4'))
def solve(rate,P,U,verbose=False):
    nP,nU=len(P),len(U)
    INF=1e18
    f=np.full((nP+1,nU+1),INF); bk={}
    f[0][0]=0
    ph=np.array([u['ph'] for u in U],float)
    cph=np.concatenate([[0],np.cumsum(ph)])
    for p in range(nP+1):
        for u in range(nU+1):
            c=f[p][u]
            if c>=INF: continue
            if p<nP:  # skip piece
                if c+8<f[p+1][u]: f[p+1][u]=c+8; bk[(p+1,u)]=(p,u,'skip')
            if u<nU and U[u]['kind'] in('head','headx'):  # unit not spoken
                if c+6<f[p][u+1]: f[p][u+1]=c+6; bk[(p,u+1)]=(p,u,'drop')
            if p==nP: continue
            d=P[p][1]-P[p][0]
            for v in range(u+1,min(nU,u+6)+1):
                pen=0
                pen+=8*sum(1 for x in range(u,v-1) if U[x]['brk']=='must')
                for x in range(u,v-1):
                    if U[x]['brk']=='likely': pen+=3
                b=U[v-1]['brk']
                if b=='unlikely': pen+=3
                pred=(cph[v]-cph[u])/rate+0.1
                cost=c+pen+12*math.log(d/pred)**2
                cb=CLS.get(p)
                if cb is not None and cb==(u,v): cost-=BON
                if cost<f[p+1][v]: f[p+1][v]=cost; bk[(p+1,v)]=(p,u,'take')
    path=[];p,u=nP,nU
    while (p,u)!=(0,0):
        pp,uu,k=bk[(p,u)]; path.append((pp,uu,u,k)); p,u=pp,uu
    return f[nP][nU],path[::-1]
rate=float(np.sum([u['ph'] for u in U])/np.sum(P[:,1]-P[:,0]))
for it in range(4):
    cost,path=solve(rate,P,U)
    tk=[x for x in path if x[3]=='take']
    obs=sum(P[p][1]-P[p][0]-0.1 for p,u,v,k in tk); phs=sum(sum(U[i]['ph'] for i in range(u,v)) for p,u,v,k in tk)
    print(it,round(rate,2),round(cost,1),len(tk),sum(1 for x in path if x[3]=='skip'),sum(1 for x in path if x[3]=='drop'))
    rate=phs/obs
json.dump(dict(rate=rate,path=[(int(p),int(u),int(v),k) for p,u,v,k in path]),open('path.json','w'))

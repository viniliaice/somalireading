import numpy as np
db=np.load('db.npy'); s=db<-60
segs=[];i=0;n=len(s);start=None
# find speech pieces separated by >=0.2s silence
i=0
sil_run=0; cur=None
pieces=[]
in_speech=False; ps=0; last_speech=0
for k in range(n):
    if not s[k]:
        if not in_speech:
            in_speech=True; ps=k
        last_speech=k
    else:
        if in_speech and k-last_speech>=20:
            pieces.append((ps/100,(last_speech+1)/100)); in_speech=False
if in_speech: pieces.append((ps/100,(last_speech+1)/100))
pieces=[p for p in pieces if p[1]-p[0]>=0.08]
gaps=np.array([pieces[i+1][0]-pieces[i][1] for i in range(len(pieces)-1)])
print(len(pieces))
print(np.histogram(gaps,bins=[0.2,0.25,0.3,0.35,0.4,0.45,0.5,0.6,0.7,0.8,1,1.5,2,5,100]))
np.save('pieces.npy',np.array(pieces))
big=[(round(pieces[i][1],2),round(g,2)) for i,g in enumerate(gaps) if g>0.55]
print(len(big),big[:80])

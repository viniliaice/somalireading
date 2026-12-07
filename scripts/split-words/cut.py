import json,numpy as np,subprocess,os,re,csv
import imageio_ffmpeg
from units import U,items
from pa import align
from bound import boundary as _bd
FRICEND=('s','x','f','h','sh','kh')
def bnd(we,ns,prev_text,next_text):
    b=(we+ns)/2
    pt=re.sub(r'[^a-z]','',prev_text.lower()); nt=re.sub(r'[^a-z]','',next_text.lower())
    if pt.endswith(FRICEND) and nt[:1] in 'sxfh': return b
    return _bd(b,next_text)[0]
FF=imageio_ffmpeg.get_ffmpeg_exe()
A=json.load(open('aligned.json'))
P=np.load('pieces.npy')
import soundfile as sf
x44,sr=sf.read('full44.wav',dtype='float32')
raw=np.fromfile('full.raw',dtype=np.int16).astype(np.float32)/32768
def en(t0,t1,hop=0.005,win=0.01):
    h=int(hop*16000); w=int(win*16000)
    a=int(t0*16000); n=int((t1-t0)/hop)
    return np.array([10*np.log10((raw[a+i*h:a+i*h+w]**2).mean()+1e-12) for i in range(n)])
def dip(we,ns):
    b0=(we+ns)/2; lo=b0-0.06; e=en(lo,b0+0.04)
    return lo+int(np.argmin(e))*0.005+0.005
def onset(t):  # first frame above -55 dB from t-0.1
    e=en(t-0.12,t+0.25)
    idx=np.where(e>-55)[0]
    return (t-0.12+idx[0]*0.005) if len(idx) else t
def offset(t):
    e=en(t-0.25,t+0.12)
    idx=np.where(e>-55)[0]
    return (t-0.25+(idx[-1]+2)*0.005) if len(idx) else t
# unit -> (piece index in A, position)
loc={}
for oi,o in enumerate(A):
    for j,uid in enumerate(o['units']): loc[uid]=(oi,j)
loc_fix={}
# farxad fix
for oi,o in enumerate(A):
    if o['times'] is None:
        o['times']=[[1238.96,1239.40],[1239.67,1241.09]]
def seg_of_unit(uid):
    oi,j=loc[uid]; o=A[oi]; t=o['times'][j]
    us=o['units']
    # start
    if j==0: s=onset(o['a'])-0.02
    else:
        prev=o['times'][j-1]; s=bnd(prev[1],t[0],U[us[j-1]]['text'],U[us[j]]['text'])
    if j==len(us)-1: e=offset(o['b'])+0.03; ecut='pause'
    else:
        nxt=o['times'][j+1]; e=bnd(t[1],nxt[0],U[us[j]]['text'],U[us[j+1]]['text']); ecut='joined:'+U[us[j+1]]['kind']
    return s,e,ecut
def render(parts,path,fade_in=0.006,fade_out=0.025):
    chunks=[]
    for i,(s,e) in enumerate(parts):
        c=x44[int(s*sr):int(e*sr)].copy()
        fi=int(fade_in*sr); fo=int(fade_out*sr)
        c[:fi]*=np.linspace(0,1,fi); c[-fo:]*=np.linspace(1,0,fo)
        chunks.append(c)
        if i<len(parts)-1: chunks.append(np.zeros(int(0.18*sr),dtype=np.float32))
    y=np.concatenate(chunks)
    y=y/np.max(np.abs(y))*10**(-1.5/20)
    os.makedirs(os.path.dirname(path),exist_ok=True)
    tmp='tmp.wav'; sf.write(tmp,y,sr)
    subprocess.run([FF,'-v','error','-y','-i',tmp,'-ac','1','-ar','44100','-codec:a','libmp3lame','-b:a','112k',path],check=True)
    return len(y)/sr
out={}
for n,g,s in items:
    uids=[i for i,u in enumerate(U) if u['kind']=='word' and u['item']==n]
    first=seg_of_unit(uids[0]); last=seg_of_unit(uids[-1])
    info=dict(n=n,text=s,start=round(first[0],3),end=round(last[1],3),end_kind=last[2])
    if '/' in s:
        # token-level alignment for "X slash Y"
        oi,j=loc[uids[0]]; o=A[oi]
        toks=[t for t in re.split(r'\s*/\s*',s)]
        units=[dict(kind='word',item=n,text=toks[0]),dict(kind='word',item=n,text='slash'),dict(kind='word',item=n,text=toks[1])]+[U[k] for k in o['units'] if U[k]['item']!=n or U[k]['kind']!='word']
        r,_=align(o['a'],o['b'],units)
        p1=(info['start'], bnd(r[0][1],r[1][0],toks[0],'slash')); p2=(bnd(r[1][1],r[2][0],'slash',toks[1]), info['end'])
        info['parts']=[p1,p2]; info['note']='"slash" read aloud by the AI voice was cut out; the two words are joined with a short pause'
    else:
        info['parts']=[(info['start'],info['end'])]
    out[n]=info
json.dump(out,open('cuts.json','w'),indent=0)
for n,info in out.items():
    info['dur']=render(info['parts'],f'clips/{n:03d}.mp3')
json.dump(out,open('cuts.json','w'),indent=0)
print(len(out))

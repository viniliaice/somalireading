import numpy as np
from scipy.signal import stft
raw=np.fromfile('full.raw',dtype=np.int16).astype(np.float32)/32768
def feats(t0,t1):
    a=int(t0*16000); b=int(t1*16000)
    f,t,Z=stft(raw[a:b],fs=16000,nperseg=160,noverlap=80)  # 10ms win, 5ms hop
    P=np.abs(Z)**2
    tot=10*np.log10(P.sum(0)+1e-12); hf=10*np.log10(P[f>=3500].sum(0)+1e-12)
    return t0+t, tot, hf
STOPS=set('ktbdgq'); FRIC=('sh','kh','s','x','f','h','j')
def boundary(b, next_text):
    """b: aligner boundary (s). next_text: text of the following unit"""
    t,tot,hf=feats(b-0.10,b+0.14)
    m=(t>=b-0.08)&(t<=b+0.12)
    nt=next_text.lower().strip()
    first=nt[:2] if nt[:2] in ('sh','kh','dh') else nt[:1]
    if first in STOPS or first=='dh':
        i=np.argmin(np.where(m,tot,1e9)); return float(t[i]),'stop-gap'
    if first in FRIC:
        d=np.diff(hf,prepend=hf[0]); d=np.convolve(d,np.ones(2)/2,'same')
        i=np.argmax(np.where(m,d,-1e9)); return float(t[i]-0.01),'fricative-onset'
    i=np.argmin(np.where(m,tot,1e9))
    if tot[i] < np.median(tot[m])-4: return float(t[i]),'dip'
    return b,'aligner'

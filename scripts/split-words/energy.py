import numpy as np
from scipy.signal import butter, sosfilt
raw=np.fromfile('full.raw',dtype=np.int16).astype(np.float32)/32768
sos=butter(4,80,'hp',fs=16000,output='sos'); x=sosfilt(sos,raw)
hop=160; n=len(x)//hop
fr=x[:n*hop].reshape(n,hop)
db=10*np.log10((fr**2).mean(1)+1e-12)
np.save('db.npy',db)
print(n, np.percentile(db,[5,10,20,50,80,95]))

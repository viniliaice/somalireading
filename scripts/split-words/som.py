import re
UNITS={1:'kow',2:'laba',3:'saddex',4:'afar',5:'shan',6:'lix',7:'toddoba',8:'siddeed',9:'sagaal'}
TENS={1:'toban',2:'labaatan',3:'soddon',4:'afartan',5:'konton',6:'lixdan',7:'toddobaatan',8:'siddeetan',9:'sagaashan'}
def below100(n, unit_first=True):
    if n<10: return [UNITS[n]]
    t,u=divmod(n,10)
    if u==0: return [TENS[t]]
    return [f"{UNITS[u]} iyo {TENS[t]}"] + ([f"{TENS[t]} iyo {UNITS[u]}"] if not unit_first else [f"{TENS[t]} iyo {UNITS[u]}"])
def num_variants(n):
    if n<100:
        v=below100(n)
    else:
        h,r=divmod(n,100)
        hw='boqol' if h==1 else f"{UNITS[h]} boqol"
        if r==0: v=[hw]
        else:
            v=[]
            for rr in below100(r):
                v+= [f"{hw} iyo {rr}", f"{hw} {rr}"]
    out=[]
    for x in v:
        if x not in out: out.append(x)
    return out
V={'aa':'AA','ee':'EY','ii':'IY','oo':'OW','uu':'UW','a':'AH','e':'EH','i':'IH','o':'AO','u':'UH'}
C={'kh':'HH','sh':'SH','dh':'D','b':'B','t':'T','j':'JH','x':'HH','d':'D','r':'R','s':'S','c':'','g':'G','f':'F','q':'K','k':'K','l':'L','m':'M','n':'N','w':'W','h':'HH','y':'Y','p':'P','v':'V','z':'Z'}
def g2p(word):
    w=word.lower()
    w=re.sub(r"[’'`]", "", w)
    w=re.sub(r"[^a-z]", "", w)
    ph=[];i=0
    while i<len(w):
        two=w[i:i+2]
        if two in V: ph.append(V[two]); i+=2; continue
        if two in ('kh','sh','dh'):
            ph.append(C[two]); i+=2; continue
        ch=w[i]
        if ch in V: ph.append(V[ch]); i+=1; continue
        if ch in C:
            p=C[ch]
            if i+1<len(w) and w[i+1]==ch: i+=1  # geminate
            if p and not (ph and ph[-1]==p): ph.append(p)
            i+=1; continue
        i+=1
    if not ph: ph=['AH']
    return ph
def tokens(text):
    t=re.sub(r"[’']", "", text)
    t=re.sub(r"[^A-Za-z\s-]", " ", t).replace('-', ' ')
    return [x.lower() for x in t.split()]
if __name__=='__main__':
    for n in [1,11,21,30,99,100,101,121,200,256,356]: print(n,num_variants(n))
    for w in ['haddii','Dhagayso','Su’aal','As-salaamu calaykum','khudaar','Waan ku faraxsanahay']: print(w,[g2p(x) for x in tokens(w)])

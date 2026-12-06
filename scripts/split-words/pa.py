import numpy as np, re
from pocketsphinx import Decoder
from som import num_variants, g2p, tokens
raw=np.fromfile('full.raw',dtype=np.int16)
PH=['AA','AE','AH','AO','AW','AY','B','CH','D','DH','EH','ER','EY','F','G','HH','IH','IY','JH','K','L','M','N','NG','OW','OY','P','R','S','SH','T','TH','UH','UW','V','W','Y','Z','ZH']
dec=Decoder(loglevel='ERROR', lm=None)
added=set()
def addw(w,ph):
    if w in added: return
    dec.add_word(w,' '.join(ph),False); added.add(w)
for p in PH: addw('ph_'+p.lower(),[p])
def wseq(text):
    out=[]
    for t in tokens(text):
        addw('s_'+t,g2p(t)); out.append('s_'+t)
    return ' '.join(out)
def unit_rule(u):
    if u['kind']=='num': return '( '+' | '.join('( '+wseq(v)+' )' for v in num_variants(u['item']))+' )'
    return '( '+wseq(u['text'])+' )'
cnt=[0]
def align(t0,t1,units,mark=True):
    """units: list of unit dicts. returns list of (start,end) per unit and avg acoustic score"""
    cnt[0]+=1
    body=' '.join(f'<u{i}>' for i in range(len(units)))
    defs=''.join(f'<u{i}> = {"<m"+str(i)+"> " if mark else ""}{unit_rule(u)};\n' for i,u in enumerate(units))
    marks=''.join(f'<m{i}> = mk{i};\n' for i in range(len(units))) if mark else ''
    for i in range(len(units)): 
        if mark: addw(f'mk{i}',['SIL'])
    g=f"#JSGF V1.0;\ngrammar g;\n{marks}{defs}public <s> = {body};\n"
    name=f'g{cnt[0]}'
    dec.add_jsgf_string(name,g); dec.activate_search(name)
    a=max(0,int((t0-0.05)*16000)); b=int((t1+0.05)*16000)
    dec.start_utt(); dec.process_raw(raw[a:b].tobytes(),full_utt=True); dec.end_utt()
    hy=dec.hyp()
    if hy is None:
        dec.remove_search(name); return None,None
    hscore=hy.score
    segs=[(a/16000+s.start_frame/100,a/16000+(s.end_frame+1)/100,s.word,s.ascore) for s in dec.seg()]
    dec.remove_search(name)
    # unit boundaries: find marker words
    res=[];cur=None
    for st,en,w,sc in segs:
        m=re.match(r'mk(\d+)',w)
        if m:
            cur=int(m.group(1)); res.append([None,None]); continue
        if w.startswith('s_') and cur is not None:
            if res[cur][0] is None: res[cur][0]=st
            res[cur][1]=en
    return res, hscore/((b-a)/160)
def loopscore(t0,t1):
    cnt[0]+=1
    ph=' | '.join('ph_'+p.lower() for p in PH)
    g=f"#JSGF V1.0;\ngrammar g;\n<ph> = {ph};\npublic <s> = <ph>+;\n"
    name=f'g{cnt[0]}'
    dec.add_jsgf_string(name,g); dec.activate_search(name)
    a=max(0,int((t0-0.05)*16000)); b=int((t1+0.05)*16000)
    dec.start_utt(); dec.process_raw(raw[a:b].tobytes(),full_utt=True); dec.end_utt()
    hy=dec.hyp(); dec.remove_search(name)
    return hy.score/((b-a)/160)

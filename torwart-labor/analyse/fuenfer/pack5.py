"""Bibliothek der Fuenferreihen fuers Spiel: 30 Hz, x int16 (mm), d int8 (mm), Reihen int8 (halbe mm). Passseite immer +"""
import numpy as np,pickle,json,base64
from scipy.signal import savgol_filter
L=pickle.load(open('lib5.pkl','rb')); OUT={'hz':30,'T':[],'N':[]}; b=lambda a:base64.b64encode(a.tobytes()).decode(); S=121.5; st={}
V={'own':[],'opp':[]}
for r in L:
    n=len(r['x']); w=7 if n>9 else 5
    for q in('own','opp'): r[q]=np.clip(savgol_filter(r[q],w,2),-60,60); V[q].append(np.abs(np.diff(r[q]))*60)
    r['x']=savgol_filter(r['x'],w,2)
    t=np.arange(n-1,-1,-2)[::-1]   # letztes Bild = Abgabe
    o=dict(x=b(np.round(r['x'][t]).astype('<i2')),d=b(np.round(np.clip(r['d'][t],-60,60)).astype('i1')),o=b(np.round(r['own'][t]*2).astype('i1')),g=b(np.round(r['opp'][t]*2).astype('i1')),t=round(r['t0'],1))
    p=r['p']; k='TN'[r['j']]
    if p and p['vy']>1200 and p['xq'] is not None and p['d0']<58:
        ab=min(abs(p['xq']-(p['oq']+m*S)) for m in range(-2,3)); o['p']=[round(p['vx']),round(p['vy']),round(p['x0']),round(p['d0']),round(p['xq']),round(p['oq']),int(p['mx']>200),round(ab)]; st.setdefault(k,[]).append(o['p'])
    OUT[k].append(o)
json.dump(OUT,open('../fuenf/lib5.json','w'),separators=(',',':')); import os; print(os.path.getsize('../fuenf/lib5.json'))
for q in V: v=np.concatenate(V[q]); print(q,'Tempo mm/s Perzentile 50/90/99/99.9',np.percentile(v,[50,90,99,99.9]).round())
for k in st:
    P=np.array(st[k]); w=P[:,4]>285; b_=(P[:,4]>190)&~w; print(k,len(P),'vorbei',P[:,6].sum(),'| Wand',w.sum(),P[w,6].sum(),'| Bahn',b_.sum(),P[b_,6].sum(),'| sonst',(~w&~b_).sum(),P[~w&~b_,6].sum(),'vy',np.median(P[:,1]),'| Gegner bei Wand',sorted(P[w,5]),'bei Bahn',sorted(P[b_,5]))
# wie oft steht der Verteidiger wo, solange der Ball auf der Passseite ist; offene Zeit je Ziel
for k in('T','N'):
    R=[r for r in L if 'TN'[r['j']]==k]; g=np.concatenate([r['opp'][r['x']>150] for r in R if (r['x']>150).any()]); 
    for n,xq in(('Bahn 225',225),('Bahn 240',240),('Wand 318',318)): print(k,n,'offen',round(float(np.mean(np.min(np.abs(xq-(g[:,None]+np.arange(-2,3)*S)),1)>28.5)),2),end=' ')
    print('steht am Anschlag',round(float(np.mean(g>52)),2), 'Anteil in Bewegung >150 mm/s',round(float(np.mean(np.concatenate([np.abs(np.diff(r['opp']))*60 for r in R])>150)),2))
# Rollverzoegerung, Bande

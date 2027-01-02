"""Bibliothek der echten Fuenfer-Angriffe: je Besitz Ball x/d, eigene Reihe, Gegnerreihe (alles so gespiegelt, dass die Passseite + ist) + Passende"""
import numpy as np,pickle
O=pickle.load(open('bes5.pkl','rb')); EV=pickle.load(open('ev5b.pkl','rb')); SP=121.5; L=[]
def fill(t,v,tt):
    g=~np.isnan(v); return np.interp(tt,t[g],v[g]) if g.sum()>1 else None
for o in O:
    s=-1 if o['j']==0 else 1   # Tony spielt links -> spiegeln
    t=o['t']; x=s*o['x']; d=o['d']; g=~np.isnan(x); 
    if g.sum()<12 or np.diff(t[g]).max()>.45: 
        # an grossen Luecken teilen: letztes Stueck nehmen
        gi=np.flatnonzero(g); cut=np.flatnonzero(np.diff(t[gi])>.45)
        if len(cut): 
            a=gi[cut[-1]+1]
            t,x,d=t[a:],x[a:],d[a:]; own,opp=o['own'][a:],o['opp'][a:]
        else: own,opp=o['own'],o['opp']
    else: own,opp=o['own'],o['opp']
    if len(t)<20: continue
    tt=np.arange(t[0],t[-1]+1e-6,1/60); X=fill(t,x,tt); D=fill(t,d,tt)
    if X is None or tt[-1]-tt[0]<.45: continue
    r=dict(j=o['j'],k=o['k'],t0=o['t0']+t[0],x=X,d=D,own=np.interp(tt,t,s*own),opp=np.interp(tt,t,s*opp),p=None)
    te=o['t0']+t[-1]
    for e in EV:
        if e['j']==o['j'] and abs(e['t']-te)<.12:
            b=np.array(e['bahn'],float); bx=s*(b[:,1] if o['j']==0 else -b[:,1]); bd=(675-b[:,2]) if o['j']==0 else (b[:,2]-525)
            m=np.flatnonzero((bd<165)); m=m[:max(2,len(m))]; 
            m=[n for n in m if n==0 or bd[n]>bd[n-1]-1]; vy=(bd[m[-1]]-bd[0])/(b[m[-1],0]-b[0,0]+1e-9)
            w=[n for n in m if bx[n]<316]; w=w if len(w)>1 else m[:2]; vx=(bx[w[-1]]-bx[0])/(b[w[-1],0]-b[0,0]+1e-9)
            xq=None if e['xq'] is None else s*(e['xq'] if o['j']==0 else -e['xq']); r['p']=dict(vx=vx,vy=vy,x0=bx[0],d0=bd[0],xq=xq,mx=e['mx'],dr=e['dr'],oq=None if e['oppq'] is None else s*(e['oppq'] if o['j']==0 else -e['oppq']))
    L.append(r)
pickle.dump(L,open('lib5.pkl','wb'))
if __name__=='__main__':
    for j in(0,1):
        Q=[r for r in L if r['j']==j]; P=[r for r in Q if r['p'] and r['p']['vy']>1200]; print('TN'[j],len(Q),round(sum(len(r['x']) for r in Q)/60),'s, echte Paesse',len(P))
        for r in P:
            p=r['p']; ab=None if p['xq'] is None else min(abs(p['xq']-(p['oq']+n*SP)) for n in range(-2,3)); print(f"  {r['k']} {r['t0']:.1f} {len(r['x'])/60:.1f}s x0 {p['x0']:.0f} d0 {p['d0']:.0f} v {p['vx']:.0f}/{p['vy']:.0f} xq {p['xq'] and round(p['xq'])} gegner {p['oq'] and round(p['oq'])} abst {ab and round(ab)} {'GEF' if p['dr'] else 'vorb' if p['mx']>200 else 'BLOCK'}")

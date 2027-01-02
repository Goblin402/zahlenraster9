"""Besitz auf der Fuenf: Abschnitte mit Ballbahn, eigener und gegnerischer Reihe (Sicht des Passgebers, x nach rechts, d = Abstand nach vorn)"""
import numpy as np,pickle
from halte import lade
Z=np.load('x5.npz'); OUT=[]
def klar(T,X,Y):
    """Ausreisser raus: Punkt muss zu einem Nachbarn passen (<5 m/s) und Nachbarschaft zusammenhaengen"""
    i=np.flatnonzero(~np.isnan(X)); ok=np.zeros(len(X),bool)
    if len(i)<2: return ok
    dt=np.diff(T[i]); d=np.hypot(np.diff(X[i]),np.diff(Y[i])); con=(d<12+5000*np.minimum(dt,.1)); st=0
    for n in range(len(i)):
        if n==len(i)-1 or not con[n]:
            if n-st>=3: ok[i[st:n+1]]=True
            st=n+1
    return ok
for k in range(12 if 1 else 1):
    if k==11: continue   # Dopplung mit 10
    T,x,q,F,B,S=lade(k); X5=Z[f'x{k}'].astype(float)
    for a,e in S:
        X,Y=B[a:e,0].copy(),B[a:e,1].copy(); t=T[a:e]; ok=klar(t,X,Y); X[~ok]=np.nan; Y[~ok]=np.nan
        for j,(own,sg,sx) in enumerate(((675,-1,1),(525,1,-1))):
            d=(Y-own)*sg; z=np.flatnonzero((d>-65)&(d<60))
            if len(z)<15: continue
            br=np.flatnonzero(np.diff(t[z])>.5)
            for u,w in zip(np.r_[0,br+1],np.r_[br,len(z)-1]):
                i0,i1=z[u],z[w]
                if t[i1]-t[i0]<.5: continue
                OUT.append(dict(k=k,j=j,t=t[i0:i1+1]-t[i0],t0=t[i0],x=sx*X[i0:i1+1],d=d[i0:i1+1],own=sx*X5[1-j,a+i0:a+i1+1],opp=sx*X5[j,a+i0:a+i1+1],
                    nach=[(t[n]-t[i1],sx*X[n],d[n],sx*X5[1-j,a+n],sx*X5[j,a+n]) for n in range(i1,min(len(t),i1+45))]))
pickle.dump(OUT,open('bes5.pkl','wb'))
if __name__=='__main__':
    for j in(0,1):
        O=[o for o in OUT if o['j']==j]; print('TN'[j],len(O),'Dauer',round(sum(o['t'][-1] for o in O)),'s, Median',np.median([o['t'][-1] for o in O]).round(1),'max',max(o['t'][-1] for o in O).round(1))
        x=np.concatenate([o['x'] for o in O]); d=np.concatenate([o['d'] for o in O]); print(' Ball x',np.histogram(x[~np.isnan(x)],np.arange(-340,341,40))[0],' d',np.histogram(d[~np.isnan(d)],np.arange(-65,66,10))[0])
        op=np.concatenate([o['opp'] for o in O]); print(' Gegner',np.histogram(op,np.arange(-65,66,10))[0]); ow=np.concatenate([o['own'] for o in O]); print(' eigen',np.histogram(ow,np.arange(-65,66,10))[0])

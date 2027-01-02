"""Fuenferreihen verfolgen: y=525 (Nico, schwarz), y=675 (Tony, gruen). Kamm aus 5 Puppen (121,5 mm) + Puffer aussen"""
import sys,numpy as np; from trk import viterbi,laden,DT
XG=np.arange(-335,336,1.0); SH=np.arange(-72,73.)
def kamm(D,SP,puf):
    """D: n x 671 Signal (Puppe positiv); liefert n x len(SH)"""
    R=[]; C=np.cumsum(np.pad(D,((0,0),(1,0))),1)
    def m(a,b): # Mittel von a..b mm
        i=int(np.clip(round(a+335),0,671));j=int(np.clip(round(b+335),0,671)); return (C[:,j]-C[:,i])/(j-i) if j-i>6 else None
    for s in SH:
        v=0
        for k in range(-2,3):
            c=s+k*SP; p=m(c-12,c+12); g=[q for q in (m(c-36,c-20) if not(k==-2 and puf) else None,m(c+20,c+36) if not(k==2 and puf) else None) if q is not None]
            if p is None: continue
            v=v+p-(np.mean(g,0) if g else 0)
        if puf:
            for a in(-1,1):
                c=s+a*(2*SP+27); p=m(c-11,c+11); g=m(c+a*18-8,c+a*18+8) ; 
                if p is not None and g is not None: v=v+.7*(p-g)
        R.append(v)
    return np.stack(R,1)
def go(k):
    z=np.load(f'raf{k:02d}.npz');T,S,G=z['T'],z['S'].astype(np.float32),z['G']; L=np.load(f'pos{k:02d}.npz')['L']; X=np.full((2,len(T)),np.nan)
    for a,e in L:
        for j in range(2):
            d=np.clip(255-S[a:e,j,:,0],130,235)-130 if j==0 else (S[a:e,j,:,1]-100)
            K=kamm(d,121.5,j==0); K=K/(np.percentile(np.abs(K),95)+1e-6); p=viterbi(K.astype(np.float32),np.r_[1,np.round(np.diff(T[a:e])/DT)],45)
            i=np.arange(e-a); q=np.clip(p,1,len(SH)-2); y0,y1,y2=K[i,q-1],K[i,q],K[i,q+1]; X[j,a:e]=SH[p]+np.where(q==p,np.clip(.5*(y0-y2)/(y0-2*y1+y2-1e-9),-.6,.6),0)
    np.save(f'x5_{k:02d}.npy',X); print(k,[np.nanpercentile(x,[0,1,10,50,90,99,100]).round(1).tolist() for x in X],flush=True)
if __name__=='__main__':
    for k in sys.argv[1:]: go(int(k))

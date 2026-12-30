"""Digitaler Colin: ein Modell, das in jedem 50-ms-Schritt entscheidet: warten oder auf Zone b schiessen.
Multinomiales Logit (warten = 0, Zone b = Nutzen u_b), Lage um LAG verzoegert. Ausgabe: colin.json (Gewichte fuer den JS-Bot)."""
import json,sys,numpy as np,labana
from scipy.optimize import minimize
BINS=np.array([.0,.08,.2,.35,.5,.65,.8,.92,1.]); NB=9; STEP=.05
CLS=np.array([0,0,1,1,2,1,1,0,0]); TH=np.array([0,0,0,1,1,1,2,2,2])
TB=[.05,.3,.6,1.2,2.5,5.]
NAMES=[f'zone{b}' for b in BINS]+['offen_ecke','offen_halb','offen_mitte','spielraum','torwart_davor','verteid_davor','geht_auf','geht_zu_offen','spielraum_ankunft','lang_offen']+[f't{i}' for i in range(7)]+['frueh_ecke','spaet_mitte','gleich_tor','gleich_parade']
NF=len(NAMES)
def feats(S,t,tr,prev,lag):
    G=S.G; x=G['aimL']+(G['aimR']-G['aimL'])*BINS
    def m(tt):
        g=np.interp(tt,S.t,S.g); ad=S.ad[max(0,min(len(S.t)-1,np.searchsorted(S.t,tt,side='right')-1))]
        return np.abs(g-x)-G['goalieHalf'],np.abs(ad-x)-G['defHalf']
    g1,d1=m(t-lag); g0,d0=m(t-lag-.1); g2,d2=m(t-lag-.35)
    m1=np.minimum(g1,d1); vg=(g1-g0)/.1; vd=(d1-d0)/.1; vd=np.where(np.abs(vd)>1500,0,vd); m0=np.minimum(g0,d0)
    return row(m1,g1,d1,vg,vd,np.minimum(g2,d2),tr,prev)
def row(m1,g1,d1,vg,vd,m2,tr,prev):
    F=np.zeros((NB,NF)); F[np.arange(NB),np.arange(NB)]=1; o=m1>0
    for c in range(3): F[:,NB+c]=o&(CLS==c)
    k=NB+3; vm=np.where(g1<d1,vg,vd); arr=np.minimum(g1+vg*.3,d1+vd*.3)
    F[:,k]=np.clip(m1/30,-1,1); F[:,k+1]=g1<=0; F[:,k+2]=d1<=0; F[:,k+3]=np.clip(vm/600,-1,1); F[:,k+4]=o*np.clip(-vm/600,0,1); F[:,k+5]=np.clip(arr/30,-1,1); F[:,k+6]=o&(m2>0)
    k+=7; F[:,k+int(np.searchsorted(TB,tr,side='right'))]=1; k+=7
    F[:,k]=(tr<.3)&(CLS==0); F[:,k+1]=(tr>2.5)&(CLS==2)
    if prev: F[:,k+2+(0 if prev[1] else 1)]=TH==prev[0]
    return F
def data(S,lag):
    G=S.G; X=[];Y=[]; tap={e['n']:e for e in S.ev if e['type']=='tap'}; res={e['n']:e['res'] for e in S.ev if e['type']=='result'}; end={e['n']:e['t']/1000 for e in S.ev if e['type']=='timeout'}
    prev=None; info=[]
    for e in S.ev:
        if e['type']!='ready': continue
        n=e['n']; t0=e['t']/1000; tp=tap.get(n); t1=tp['t']/1000 if tp else end.get(n)
        if t1 is None: continue
        K=int(round((t1-t0)/STEP)) if tp else int((t1-t0)/STEP)
        for k in range(K+1):
            tr=k*STEP; X.append(feats(S,t0+tr,tr,prev,lag)); y=0
            if tp and k==K:
                f=(tp['target']-G['aimL'])/(G['aimR']-G['aimL']); b=int(np.argmin(np.abs(BINS-f))); y=b+1; prev=(TH[b],res.get(n)=='goal'); info.append((n,tr,b,f-BINS[b]))
            Y.append(y)
    return np.array(X),np.array(Y),info
def ll(w,X,Y):
    u=X@w; m=np.maximum(u.max(1),0); e=np.exp(u-m[:,None]); e0=np.exp(-m); Z=e0+e.sum(1); P=e/Z[:,None]
    l=np.where(Y>0,u[np.arange(len(Y)),np.maximum(Y-1,0)],0)-m-np.log(Z); return l,P
def fit(X,Y,l2=1.,w0=None):
    R=np.zeros((len(Y),NB)); R[Y>0,Y[Y>0]-1]=1
    reg=np.full(NF,l2); 
    def f(w): l,P=ll(w,X,Y); return -l.sum()+.5*(reg*w*w).sum(), -np.einsum('ij,ijk->k',R-P,X)+reg*w
    return minimize(f,np.zeros(NF) if w0 is None else w0,jac=True,method='L-BFGS-B',options=dict(maxiter=600)).x
if __name__=='__main__':
    L=labana.load('all.json'); use=[4,5,6,7,8,9,10]; test=[4,6,7,8,9,10]; best=None
    for lag in (.1,.15,.2,.25,.3,.35):
        D={i:data(L[i],lag) for i in use}; out=[]
        for i in test:
            X=np.concatenate([D[j][0] for j in use if j!=i]); Y=np.concatenate([D[j][1] for j in use if j!=i]); w=fit(X,Y,2.); Xt,Yt,_=D[i]; l,P=ll(w,Xt,Yt); s=Yt>0
            Q=P[s]/P[s].sum(1,keepdims=True); yb=Yt[s]-1
            # einfache Vergleichsmodelle: nur Zeit + Zone (ohne Lage)
            keep=[k for k,n in enumerate(NAMES) if n.startswith('zone') or (n[0]=='t' and n[1:].isdigit())]; Z=np.zeros_like(X); Z[:,:,keep]=X[:,:,keep]; Zt=np.zeros_like(Xt); Zt[:,:,keep]=Xt[:,:,keep]; w2=fit(Z,Y,2.); l2,_=ll(w2,Zt,Yt); q=np.zeros(NB); 
            for y in Y[Y>0]: q[y-1]+=1
            q/=q.sum(); top=np.argsort(-Q,1)
            out.append((s.sum(),l.sum()/s.sum(),l2.sum()/s.sum(),np.log(Q[np.arange(len(yb)),yb]).mean(),np.log(q[yb]).mean(),(TH[top[:,0]]==TH[yb]).mean(),(np.abs(top[:,0]-yb)<=1).mean()))
        o=np.array(out); n=o[:,0]; r=(o*n[:,None]).sum(0)/n.sum(); print(lag,'LL/Schuss modell %.3f ohne Lage %.3f | Zielwahl %.3f blind %.3f | Drittel richtig %.2f Zone±1 %.2f'%tuple(r[1:]),flush=True)
        if best is None or r[1]>best[0]: best=(r[1],lag)
    print('beste Verzoegerung',best); json.dump(best,open('lag.json','w'))

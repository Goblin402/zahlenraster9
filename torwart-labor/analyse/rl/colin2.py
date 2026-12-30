"""Colin 2: Nutzen je Zone = kappa*logit(offen, vorausgeahnt) + Vorlieben + Zeit. Gewichte aus echten Schuessen."""
import sys,json,torch,numpy as np; sys.path.insert(0,'/home/claude/tf')
import labana; from ahnung import *; from scipy.optimize import minimize
import colinmodel as C1
B9=C1.BINS; CLS=C1.CLS; TH=C1.TH; TB=C1.TB; NB=9
NM=['ahnung','offen_jetzt']+[f'z{b}' for b in B9]+[f't{i}' for i in range(7)]+['frueh_ecke','spaet_mitte','gleich_tor','gleich_parade','steht','ahnung_spaet']
def zeilen(S,net,lag=15):
    lv=(S.set['tempoLvl']-1)/11; g,d,t=S.g,S.d1,S.t; sg,sd=stillzeit(g,t),stillzeit(d,t); tap={e['n']:e for e in S.ev if e['type']=='tap'}; res={e['n']:e['res'] for e in S.ev if e['type']=='result'}; end={e['n']:e['t']/1000 for e in S.ev if e['type']=='timeout'}
    X=[];Y=[];prev=None;G=S.G
    for e in S.ev:
        if e['type']!='ready': continue
        n=e['n']; t0=e['t']/1000; tp=tap.get(n); t1=tp['t']/1000 if tp else end.get(n)
        if t1 is None: continue
        K=int(round((t1-t0)/.05)) if tp else int((t1-t0)/.05); tr=np.arange(K+1)*.05; i=np.clip(np.searchsorted(t,t0+tr,side='right')-1,0,len(t)-1)
        with torch.no_grad(): lo=-net(torch.tensor(merkmale(t,g,d,sg,sd,i,tr,lv,lag))).numpy()      # logit(offen)
        j=np.maximum(i-lag,0); ad=act(torch.tensor(d[j],dtype=torch.float32)).numpy(); m=np.minimum(np.abs(g[j][:,None]-X_),np.abs(ad[:,None]-X_))-GH
        F=np.zeros((K+1,NB,len(NM))); F[:,:,0]=np.clip(lo,-4,4); F[:,:,1]=m>0; F[:,np.arange(NB),2+np.arange(NB)]=1; ti=np.searchsorted(TB,tr+1e-9,side='right'); F[np.arange(K+1),:,11+ti]=1
        F[:,:,18]=(tr<.3)[:,None]&(CLS==0); F[:,:,19]=(tr>2.5)[:,None]&(CLS==2)
        if prev: F[:,:,20+(0 if prev[1] else 1)]=TH==prev[0]
        F[:,:,22]=(sg[j]>.6)[:,None]; F[:,:,23]=np.clip(lo,-4,4)*(tr>2)[:,None]
        y=np.zeros(K+1,int)
        if tp: f=(tp['target']-G['aimL'])/(G['aimR']-G['aimL']); b=int(np.argmin(np.abs(B9-f))); y[-1]=b+1; prev=(TH[b],res.get(n)=='goal')
        X.append(F);Y.append(y)
    return np.concatenate(X),np.concatenate(Y)
def ll(w,X,Y):
    u=X@w; m=np.maximum(u.max(1),0); e=np.exp(u-m[:,None]); e0=np.exp(-m); Z=e0+e.sum(1); return np.where(Y>0,u[np.arange(len(Y)),np.maximum(Y-1,0)],0)-m-np.log(Z), e/Z[:,None]
def fit(X,Y,l2=1.5,keep=None):
    R=np.zeros((len(Y),NB)); R[Y>0,Y[Y>0]-1]=1; k=np.ones(X.shape[2]) if keep is None else keep
    def f(w): w=w*k; l,P=ll(w,X,Y); return -l.sum()+.5*l2*(w*w).sum(), (-np.einsum('ij,ijk->k',R-P,X)+l2*w)*k
    return minimize(f,np.zeros(X.shape[2]),jac=True,method='L-BFGS-B',options=dict(maxiter=500)).x*k
def netz(m): n=Ahnung(); n.load_state_dict(torch.load('ahnung.pt')[m]); return n
if __name__=='__main__':
    L=labana.load('/home/claude/tf/all.json'); R=labana.load('/home/claude/tf/s5.json')[0]; nl,nr=netz('learn'),netz('robot1')
    best=None
    for lag in (9,12,15,18):
        D={i:zeilen(L[i],nl,lag) for i in (4,5,6,7,8,9,10)}; D[99]=zeilen(R,nr,lag); out=[]
        for i in D:
            if i==5: continue
            X=np.concatenate([D[j][0] for j in D if j!=i]);Y=np.concatenate([D[j][1] for j in D if j!=i]); r=[]
            for k in (None,np.array([0,1]+[1]*20+[1,0.]),np.array([0,0]+[1]*20+[0,0.])): w=fit(X,Y,keep=k); l,P=ll(w,*D[i]); s=D[i][1]>0; Q=P[s]/P[s].sum(1,keepdims=True); r+= [l.sum()/s.sum(),np.log(Q[np.arange(s.sum()),D[i][1][s]-1]).mean()]
            out.append([s.sum()]+r)
        o=np.array(out); n=o[:,0]; a=(o*n[:,None]).sum(0)/n.sum(); print('lag',round(lag/60,2),'mit Ahnung LL %.3f Ziel %.3f | nur offen/zu %.3f %.3f | ohne Lage %.3f %.3f'%tuple(a[1:]),'| neue Session',o[-1][1:].round(2),flush=True)
        if best is None or a[1]>best[0]: best=(a[1],lag)
    lag=best[1]; D={i:zeilen(L[i],nl,lag) for i in (4,5,6,7,8,9,10)}; D[99]=zeilen(R,nr,lag); w=fit(np.concatenate([d[0] for d in D.values()]),np.concatenate([d[1] for d in D.values()])); print('lag',lag,{a:round(b,2) for a,b in zip(NM,w)})
    w5=fit(*D[99],l2=1.); print('nur neue Session kappa',w5[0].round(2),w5[23].round(2))
    json.dump(dict(w=w.tolist(),lag=lag,names=NM),open('colin2.json','w'))

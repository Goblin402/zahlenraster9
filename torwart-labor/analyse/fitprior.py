"""Startwissen des lernenden Torwarts aus echten Sessions schaetzen (gleiche Merkmale wie brain.js)."""
import sys,json,numpy as np,labana
from scipy.optimize import minimize
B=np.array([.02,.08,.2,.35,.5,.65,.78,.92,.98]);NB=9;TH=[0,0,0,1,1,1,2,2,2];NF=NB+15;LAG=.18
def free(S,x,t):
    g,ad,_=S.state(t);return float(abs(g-x)>=S.G['goalieHalf'] and abs(ad-x)>=S.G['defHalf'])
def data(paths):
    X=[];Y=[];h=np.zeros(16)
    for p in paths:
        for S in labana.load(p):
            D=labana.shots_table(S);pb=pr=None
            for _,r in D.iterrows():
                F=np.zeros((NB,NF));T=0 if r.t_ready<1.2 else 1 if r.t_ready<3 else 2
                for i in range(NB):
                    x=S.G['GL']+S.G['goalW']*B[i];o=free(S,x,r.t-LAG);F[i,i]=1;F[i,NB+TH[i]]=o;F[i,NB+3]=o-free(S,x,r.t-LAG-.15);F[i,NB+4+T*3+TH[i]]=1
                    if pb is not None and TH[pb]==TH[i]:F[i,NB+13+(0 if pr=='goal' else 1)]=1
                b=int(np.argmin(abs(B-r.fx)));X.append(F);Y.append(b);pb,pr=b,r.res;h[min(15,int(r.t_ready/.5))]+=1
    return np.array(X),np.array(Y),h
def fit(X,Y,l2=.5):
    def f(w):
        u=X@w;m=u.max(1,keepdims=True);e=np.exp(u-m);s=e.sum(1);P=e/s[:,None];i=np.arange(len(Y))
        return -(u[i,Y]-m[:,0]-np.log(s)).sum()+l2*w@w, -(X[i,Y]-np.einsum('nb,nbf->nf',P,X)).sum(0)+2*l2*w
    return minimize(f,np.zeros(NF),jac=True,method='L-BFGS-B').x
if __name__=='__main__':
    X,Y,h=data(sys.argv[1:]);w=fit(X,Y)
    hit=[]
    for k in range(5):
        te=np.arange(len(Y))%5==k;ww=fit(X[~te],Y[~te]);hit+=list(np.array(TH)[(X[te]@ww).argmax(1)]==np.array(TH)[Y[te]])
    print('Drittel richtig (kreuzvalidiert)',np.mean(hit),file=sys.stderr)
    print(json.dumps(dict(w=[round(float(v),3) for v in w],h=[int(v) for v in h])))

import sys,pickle,numpy as np
sys.path.insert(0,'/home/claude/tf/tony')
import importlib.util,types
from cal import xrod
src=open('/home/claude/tf/nico/run2.py').read(); a=src.index('def ncc_all'); b=src.index('def run(')
XG=np.arange(-335,336,1.0);N=len(XG); exec(src[a:b])
Q=np.load('calT.npy')
SEG=[('t01',.3,6.64),('t02',1.5,11.05),('t03',0,6.17),('t04',.55,4.62),('t05',0,3.74),('t06',.9,11.19),('t07',2.3,20.2),('t08',.1,6.42),('t09',0,2.94),('t10',0,26.32),('t11',0,7.17),('t12',.9,4.74),('t13',0,2.58),('t14',.35,4.55),('t15',0,2.55),('t16',.1,3.5),('t17',.25,1.64),('t17',2.8,11.06),('t18',0,11.86),('t18',14.55,24.03),('t19',0,7.1),('t20',0,7.64)]
raw={r[0]:r for r in pickle.load(open('raw.pkl','rb'))}
tt=[];seg=[];P=[]
for n,(c,a,b) in enumerate(SEG):
    _,T,S,G,D=raw[c]; k=(T>=a)&(T<=b); tt.append(T[k]);seg.append(np.full(k.sum(),n));P.append(S[k])
tt=np.concatenate(tt);seg=np.concatenate(seg);P=np.concatenate(P)
def run(i,x0,marks,rng,ref):
    p=P[:,i]; U=np.arange(-800,801.); w=np.zeros(1601)
    for a in marks: w=np.maximum(w,(np.abs(U-a)<28)*1.)
    k0=[k for k in range(len(p)) if SEG[seg[k]][0]==ref[0]]; k0=k0[int(np.argmin(abs(tt[k0]-ref[1])))]
    T=np.zeros((1601,2),np.float32); a=int(round(XG[0]-x0+800)); T[a:a+N]=p[k0]; seen=np.zeros(1601);seen[a:a+N]=1
    sh=np.arange(rng[0],rng[1]+1.)
    for it in range(4):
        r=ncc_all(p,T,w*seen,sh); j=viterbi(r,sh,seg); q=r[np.arange(len(p)),j]; x=sh[j].copy()
        jj=np.clip(j,1,len(sh)-2);k=np.arange(len(p)); y0,y1,y2=r[k,jj-1],r[k,jj],r[k,jj+1]; d=np.clip(.5*(y0-y2)/(y0-2*y1+y2-1e-9),-.6,.6); x+=np.where((jj==j)&(y0>-1)&(y2>-1),d,0)
        A=np.zeros((1601,2));C=np.zeros(1601)
        for pp,s,v in zip(p,x,q):
            if v<max(.55,np.percentile(q,35)): continue
            u=U+s;ok=(u>=XG[0])&(u<=XG[-1]);A[ok]+=np.stack([np.interp(u[ok],XG,pp[:,c]) for c in(0,1)],1);C[ok]+=1
        T=(A/np.maximum(C,1)[:,None]).astype(np.float32);seen=(C>=5)*1.
    print(i,'q',np.percentile(q,[1,5,50]).round(2),'x',np.percentile(x,[0,1,99,100]).round(1),[ (SEG[n][0],round(float(np.percentile(q[seg==n],3)),2)) for n in range(len(SEG))],flush=True); return x,q,T
if __name__=='__main__':
    X=lambda i,u:float(xrod(Q,i,u)); out={}
    g=X(0,1293); out[0]=run(0,g,[0,X(0,1096.5)-g],(-110,110),('t10',16.9))
    d=X(1,1178); out[1]=run(1,d,[0,X(1,1158)-d,X(1,1372)-d,X(1,1391.7)-d],(-320,90),('t10',16.9))
    s=X(2,1298.5); out[2]=run(2,s,[0,X(2,1144)-s,X(2,1123.5)-s,X(2,1453.5)-s,X(2,1476)-s],(-160,160),('t10',16.9))
    print('Start',g,d,s); pickle.dump((SEG,tt,seg,out),open('pos.pkl','wb'))

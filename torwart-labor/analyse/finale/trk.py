"""Puppen verfolgen: trk.py lern | trk.py <k>"""
import sys,os,pickle,numpy as np
W=os.path.dirname(os.path.abspath(__file__)); XG=np.arange(-335,336,1.0);N=len(XG); DT=1/60
def ncc_all(p,T,w,sh):
    ix=[int(round(XG[0]-s+800)) for s in sh]; A=np.stack([T[a:a+N] for a in ix]);Wt=np.stack([w[a:a+N] for a in ix]).astype(np.float32); W_=Wt.sum(1)+1e-6; num=0;va=0;vb=0
    for c in range(2):
        P=p[:,:,c]; pm=(P@Wt.T)/W_; tm=(A[:,:,c]*Wt).sum(1)/W_; num=num+(P@(A[:,:,c]*Wt).T)-pm*tm*W_; va=va+(P**2)@Wt.T-pm**2*W_; vb=vb+((A[:,:,c]**2*Wt).sum(1)-tm**2*W_)[None]
    r=num/np.sqrt(np.maximum(va,1e-3)*np.maximum(vb,1e-3)); r[:,W_<.45*w.sum()]=-1; return r.astype(np.float32)
def viterbi(R,nf,mx=75):
    """nf: Bildabstand in 1/60 s; Sprungweite waechst mit der Luecke"""
    n,m=R.shape; B=np.zeros((n,m),np.int16); D=R[0].copy()
    for i in range(1,n):
        M=min(mx*int(max(1,nf[i])),m-1); d=np.arange(-M,M+1); pad=np.full(m+2*M,-1e9,np.float32); pad[M:M+m]=D
        V=np.lib.stride_tricks.sliding_window_view(pad,2*M+1)-.0002*np.abs(d)/max(1,nf[i]); j=V.argmax(1); B[i]=np.arange(m)+j-M; D=V[np.arange(m),j]+R[i]
    pos=np.zeros(n,int); j=int(D.argmax())
    for i in range(n-1,-1,-1): pos[i]=j; j=B[i,j]
    return pos
def laden(k):
    z=np.load(f'{W}/raw{k:02d}.npz'); T,S,G=z['T'],z['S'],z['G']; ok=G>.8; f=S.astype(np.float32); f[...,1]=(f[...,1]-100)*1.5
    b=np.flatnonzero(np.diff(ok.astype(int),prepend=0)|((np.diff(T,prepend=T[0])>.25).astype(int))); seg=np.full(len(T),-1); n=0; L=[]
    for a,e in zip(b,np.r_[b[1:],len(T)]):
        if ok[a] and e-a>60: seg[a:e]=n; L.append((a,e)); n+=1
    return T,f,L,G
RNG=[(-100,100),(-320,90),(-122,122),(-122,122),(-330,90),(-100,100)]
def fein(r,j,sh):
    jj=np.clip(j,1,len(sh)-2);k=np.arange(len(j)); y0,y1,y2=r[k,jj-1],r[k,jj],r[k,jj+1]; d=np.clip(.5*(y0-y2)/(y0-2*y1+y2-1e-9),-.6,.6); return sh[j]+np.where((jj==j)&(y0>-1)&(y2>-1),d,0)
def folge(p,T,L,Tp,w,i):
    sh=np.arange(RNG[i][0],RNG[i][1]+1.); x=np.full(len(T),np.nan);q=np.full(len(T),np.nan)
    for a,e in L:
        r=ncc_all(p[a:e,i],Tp,w,sh); j=viterbi(r,np.r_[1,np.round(np.diff(T[a:e])/DT)]); x[a:e]=fein(r,j,sh); q[a:e]=r[np.arange(e-a),j]
    return x,q
if __name__=='__main__':
    if sys.argv[1]=='lern':
        from tr import P; from cal import proj
        import cv2
        Q=np.load(W+'/calT.npy')
        def X(y,u,z=None):
            g=np.linspace(-420,420,1681); p=P(np.c_[g,np.full(1681,75+150*y),np.full(1681,Q[7])]); return float(np.interp(u,p[:,0],g))
        # Marken im Bild a.png (t=60): Puppe, Puffer
        K=[(0,458,[273,286]),(1,395,[375,576,598]),(2,323,[154,180,468,489]),(5,413,[234,258,571,595]),(6,191,[167,396,418]),(7,328,[105,124,533,553])]
        T,f,L,G=laden(0); k0=int(np.argmin(abs(T-60))); out={}
        for i,(y,u,m) in enumerate(K):
            x0=X(y,u); mk=[0]+[X(y,v)-x0 for v in m]; U=np.arange(-800,801.); w=np.zeros(1601)
            for a in mk: w=np.maximum(w,(np.abs(U-a)<28)*1.)
            if y==5: w=np.maximum(w,(np.abs(U)<245)*.5)
            Tp=np.zeros((1601,2),np.float32); a=int(round(XG[0]-x0+800)); Tp[a:a+N]=f[k0,i]; seen=np.zeros(1601);seen[a:a+N]=1
            for it in range(4):
                x,q=folge(f,T,L,Tp,w*seen,i); A=np.zeros((1601,2));C=np.zeros(1601); v=np.flatnonzero((np.nan_to_num(q)>max(.6,np.nanpercentile(q,35))))
                if y==5: v=np.flatnonzero(np.nan_to_num(q)>.6); h=np.digitize(x[v],np.arange(-120,121,20)); v=np.concatenate([np.random.default_rng(1).permutation(v[h==b])[:150] for b in np.unique(h)])
                else: v=v[::3]
                for n in v: uu=U+x[n]; o=(uu>=XG[0])&(uu<=XG[-1]); A[o]+=np.stack([np.interp(uu[o],XG,f[n,i][:,c]) for c in(0,1)],1); C[o]+=1
                Tp=(A/np.maximum(C,1)[:,None]).astype(np.float32); seen=(C>=5)*1.
            print(y,'x0',round(x0,1),np.round(mk,1),'q',np.nanpercentile(q,[1,5,20,50]).round(2),'x',np.nanpercentile(x,[0,1,50,99,100]).round(1),flush=True); out[i]=(Tp,w*seen)
        pickle.dump(out,open(W+'/tpl.pkl','wb'))
    else:
        k=int(sys.argv[1]); T,f,L,G=laden(k); tp=pickle.load(open(W+'/tpl.pkl','rb')); R=[folge(f,T,L,*tp[i],i) for i in range(6)]
        np.savez(f'{W}/pos{k:02d}.npz',T=T,x=np.array([r[0] for r in R]),q=np.array([r[1] for r in R]),L=np.array(L)); print(k,len(L),'Abschnitte',round(sum(T[e-1]-T[a] for a,e in L)),'s','q5',np.nanpercentile(np.array([r[1] for r in R]),5,axis=1).round(2))

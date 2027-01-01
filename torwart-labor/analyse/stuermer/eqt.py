"""Gleiche Regel fuer jede Stelle x: Eingang = Lage/Bewegung der Puppen RELATIV zu x"""
from train import *; import json
RR=(.17,.24)
LG=np.array([0,3,6,10,16,26,42])
def base_feats(g,d,i):
    i=np.asarray(i); G=g[np.maximum(i[:,None]-LG,0)];D=d[np.maximum(i[:,None]-LG,0)]
    def still(x):
        o=np.zeros(len(i));a=np.ones(len(i),bool)
        for k in range(1,46): a&=np.abs(x[np.maximum(i-k,0)]-x[i])<2.5;o+=a
        return o/45
    return G,D,still(g),still(d)
def rel(B,x):
    """B: base_feats, x: (n,) oder (n,m) Zielstellen -> (...,NF)"""
    G,D,sg,sd=B; x=np.asarray(x,float); 
    if x.ndim==1: x=x[:,None]; sq=True
    else: sq=False
    c=lambda v:np.clip(v,-150,150)/50; X=x[:,:,None]; g=G[:,None,:];d=D[:,None,:]
    vg=(g[...,:1]-g[...,1:2])*20;vd=(d[...,:1]-d[...,1:2])*20     # mm/s
    f=[c(g-X),c(d-X),c(d+232-X),vg/600,vd/600,np.broadcast_to(sg[:,None,None],vg.shape[:1]+(x.shape[1],1)),np.broadcast_to(sd[:,None,None],vg.shape[:1]+(x.shape[1],1)),X/85,np.abs(X)/85,
       np.clip(np.abs(g[...,:1]-X)-HB,-30,60)/40,np.clip(np.minimum(np.abs(d[...,:1]-X),np.abs(d[...,:1]+232-X))-HB,-30,60)/40]
    f+=[np.clip(np.abs(np.clip(g[...,:1]+vg*q,-GM,GM)-X)-HB,-30,60)/40 for q in(.15,.3)]
    dq=[np.clip(d[...,:1]+vd*q,DMIN,DMAX) for q in(.15,.3)]; f+=[np.clip(np.minimum(np.abs(e-X),np.abs(e+232-X))-HB,-30,60)/40 for e in dq]
    f=[np.broadcast_to(a,(x.shape[0],x.shape[1],a.shape[-1])) for a in f]; o=np.concatenate(f,-1).astype(np.float32); return o[:,0] if sq else o
NF=3*len(LG)+2+2+2+2+4
def flip(F): # Spiegelung x->-x
    k=len(LG); G=F[...,:k];A=F[...,k:2*k];B=F[...,2*k:3*k]; r=F[...,3*k:].clone(); r[...,0:2]*=-1; r[...,4]*=-1; return torch.cat([-G,-B,-A,r],-1)
class E(nn.Module):
    def __init__(s,h=32): super().__init__(); s.a=nn.Linear(NF,h);s.b=nn.Linear(h,h);s.c=nn.Linear(h,1)
    def forward(s,x): return s.c(torch.tanh(s.b(torch.tanh(s.a(x)))))[...,0]
def data(tr,rng,m=10):
    X=[];Y=[]
    for g,d in tr:
        i=np.arange(PRE+16,len(g)-24); r=rng.uniform(*RR); k=np.clip((i-np.round(r*HZ+rng.normal(0,1,len(i)))).astype(int),0,None); j=rng.integers(0,NB,(len(i),m)); X.append(rel(base_feats(g,d,k),XB[j]).reshape(-1,NF));Y.append(np.take_along_axis(label(g,d,i),j,1).ravel())
    return torch.tensor(np.concatenate(X)),torch.tensor(np.concatenate(Y))
def tr(pool,seed=0,steps=3000,h=32,sy=60,wd=.01,na=200,lr=2e-3):
    rng=np.random.default_rng(seed);torch.manual_seed(seed);net=E(h);op=torch.optim.AdamW(net.parameters(),lr,weight_decay=wd);sch=torch.optim.lr_scheduler.CosineAnnealingLR(op,steps)
    for st in range(steps):
        if st%1000==0: X,Y=data(augment(pool,rng,na)+[tuple(synth(rng,15)) for _ in range(sy)],rng)
        j=torch.randint(0,len(X),(2048,)); x=X[j]; x=flip(x) if st%2 else x; l=nn.functional.binary_cross_entropy_with_logits(net(x),Y[j]);op.zero_grad();l.backward();op.step();sch.step()
    return net
R,F=load(); folds=[[0,1,2],[3,4],[5,6],[7,8,9]]
def ev(nm,N):
    from spiel import kern
    K=kern(4.);H=[];T=[];LL=[];PB=[]
    for net,te in zip(N,folds):
        for i in te:
            _,g,d=R[i];t=np.arange(PRE+14,len(g)-24);Y=label(g,d,t)
            with torch.no_grad(): p=torch.sigmoid(net(torch.tensor(rel(base_feats(g,d,t-12),np.repeat(XB[None],len(t),0))))).numpy()
            pk=p@K.T;j=pk.argmax(1);pb=pk.max(1);hit=Y[np.arange(len(Y)),j];H.append(hit.mean());T.append([hit[pb>=np.quantile(pb,v)].mean() for v in(.5,.8,.9)]);PB.append(pb.mean());q=np.clip(p,.001,.999);LL.append(-(Y*np.log(q)+(1-Y)*np.log(1-q)).mean())
    print(f'{nm:30s} beste {np.mean(H):.3f} Top50/20/10 {np.mean(T,0).round(3)} glaubt {np.mean(PB):.2f} LL {np.mean(LL):.4f}',flush=True)
if __name__=='__main__':
    for nm,kw in(('h32',{}),('h32 ohne synth',dict(sy=0)),('h16',dict(h=16)),('h32 kurz',dict(steps=800)),('h32 viel synth',dict(sy=250)),('nur synth+Nico',None)):
        if kw is None: n=tr([x[1:] for x in F],sy=200); ev(nm,[n]*4); continue
        ev(nm,[tr([R[i][1:] for i in range(10) if i not in te]+[x[1:] for x in F],k,**kw) for k,te in enumerate(folds)])

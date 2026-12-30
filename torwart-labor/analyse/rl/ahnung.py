"""Ahnung: Netz sagt aus der (0,25 s alten) Lage voraus, welche Zone beim Eintreffen des Balls zu ist. Gelernt an vielen Spielen gegen GENAU diesen Torwart."""
import sys,glob,torch,numpy as np; sys.path.insert(0,'/home/claude/tf'); import labana; from env import KD,KMAX,XB,GH,CX,act
BACK=[0,3,6,12,24]; NIN=len(BACK)*2+1+2+7+1
X_=XB.numpy(); KD_=KD.numpy()
def stillzeit(a,t,eps=2.):
    o=np.zeros(len(a)); s=0
    for i in range(1,len(a)):
        if abs(a[i]-a[i-1])>.15: s=i
        o[i]=t[i]-t[s]
    return np.minimum(o,2)
def merkmale(t,g,d,sg,sd,i,tr,lv,lag=15):
    """i: Bildindizes (Tippmoment); alles aus Bildern i-lag und frueher"""
    f=[]; j=np.maximum(i-lag,0); g0,d0=g[j],d[j]; f+= [(g0-CX)/80,(d0-CX)/200]
    for b in BACK[1:]: k=np.maximum(j-b,0); f+=[(g0-g[k])/30,np.clip((d0-d[k])/60,-3,3)]
    ad=act(torch.tensor(d0,dtype=torch.float32)).numpy(); f+=[(ad-CX)/80,sg[j],sd[j]]; ti=np.searchsorted([.05,.3,.6,1.2,2.5,5.],tr,side='right'); f+=list(np.eye(7)[ti].T); f+=[np.full(len(i),lv)]; return np.stack(f,1).astype(np.float32)
def zu(g,d,i):
    ad=act(torch.tensor(d,dtype=torch.float32)).numpy(); o=[]
    for b in range(9): k=np.minimum(i+KD_[b],len(g)-1); o.append((np.abs(g[k]-X_[b])<GH)|(np.abs(ad[k]-X_[b])<GH))
    return np.stack(o,1)
def aus_session(S,schritt=3):
    lv=(S.set['tempoLvl']-1)/11; ready=[e['t']/1000 for e in S.ev if e['type']=='ready']; tap=[e['t']/1000 for e in S.ev if e['type']=='tap']; g,d,t=S.g,S.d1,S.t; sg,sd=stillzeit(g,t),stillzeit(d,t); idx=[];tr=[]
    ends=sorted(tap)
    for r in ready:
        n=[x for x in ends if x>=r-1e-3]; e=n[0] if n else t[-1]; a,b=np.searchsorted(t,r-1e-4),np.searchsorted(t,e+1e-4); q=np.arange(a,b,schritt); idx.append(q); tr.append(t[np.minimum(q,len(t)-1)]-r)
    i=np.concatenate(idx); i_ok=i<len(t)-KMAX-1; tr=np.concatenate(tr)[i_ok]; i=i[i_ok]; return merkmale(t,g,d,sg,sd,i,np.maximum(tr,0),lv),zu(g,d,i)
class Ahnung(torch.nn.Module):
    def __init__(s,h=96): super().__init__(); L=torch.nn.Linear; s.n=torch.nn.Sequential(L(NIN,h),torch.nn.ReLU(),L(h,h),torch.nn.ReLU(),L(h,9))
    def forward(s,x): return s.n(x)      # logit(zu)
def lerne(X,Y,it=2500,lr=2e-3,net=None):
    X,Y=torch.tensor(X),torch.tensor(Y,dtype=torch.float32); net=net or Ahnung(); o=torch.optim.Adam(net.parameters(),lr=lr); n=len(X); te=torch.zeros(n,dtype=torch.bool); te[int(n*.85):]=True; tr=(~te).nonzero()[:,0]
    for k in range(it):
        j=tr[torch.randint(0,len(tr),(1024,))]; l=torch.nn.functional.binary_cross_entropy_with_logits(net(X[j]),Y[j]); o.zero_grad(); l.backward(); o.step()
        if k==int(it*.7): o.param_groups[0]['lr']=lr*.2
    with torch.no_grad(): P=torch.sigmoid(net(X[te])); y=Y[te]; bl=torch.nn.functional.binary_cross_entropy(P,y).item(); m=y.mean(0); b0=torch.nn.functional.binary_cross_entropy(m.expand_as(y),y).item(); best=P.argmin(1); return net,dict(bce=round(bl,3),bce_blind=round(b0,3),beste_zone_offen=round(1-y.gather(1,best[:,None]).mean().item(),3),blind_offen=round(1-y.mean().item(),3))
if __name__=='__main__':
    N={}
    for m,p in (('survival','_E_'),('learn','_k_L_E_'),('robot1','_R_E_')):
        fs=[f for f in glob.glob('/home/claude/tf/sims/*_40m_d?'+p+'11*.json')]; D=[aus_session(labana.load(f)[0]) for f in fs]; r=np.random.RandomState(0)
        X=np.concatenate([d[0] for d in D]);Y=np.concatenate([d[1] for d in D]); net,st=lerne(X,Y); N[m]=net.state_dict(); print(m,len(fs),len(X),st,flush=True)
    torch.save(N,'/home/claude/tf/rl/ahnung.pt')

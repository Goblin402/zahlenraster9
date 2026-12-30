import torch,json,time,math,sys,copy
from env import *
torch.manual_seed(int(sys.argv[1]) if len(sys.argv)>1 else 0); out=sys.argv[2] if len(sys.argv)>2 else 'netz'; MAXMIN=float(sys.argv[3]) if len(sys.argv)>3 else 60
V=torch.tensor(json.load(open('varianten.json'))); B=768; T=600; GAM=math.exp(-1/(60*5)); KA=4; NADV=KA*40     # letzte Tische: Schwachstellen-Sucher
net=Net(); opt=torch.optim.Adam(net.parameters(),lr=1.2e-3); e=Env(B); it0=0
A=V[0].repeat(KA,1).clone()+torch.randn(KA,NF)*.3; mA=torch.zeros_like(A); vA=torch.zeros_like(A); bA=torch.full((KA,),.6); nA=torch.zeros(KA)
grp=torch.full((B,),-1,dtype=torch.long); grp[B-NADV:]=torch.arange(KA).repeat_interleave(40); base=torch.zeros(B,dtype=torch.bool); base[:260]=True
def renew(m):
    n=int(m.sum()); 
    if not n: return
    w=V[0].repeat(B,1).clone(); k=torch.randint(0,len(V),(B,)); v=V[k].clone(); r=torch.randn(B,NF)
    v[:,:9]+=.35*r[:,:9]; v[:,9:19]*=(.7+1.1*torch.rand(B,1)); v[:,19:26]+=.35*r[:,19:26]+.5*torch.randn(B,1); v+= .8*torch.randn(B,1)*torch.cat([(CLS==0).float(),torch.zeros(NF-9)])+.6*torch.randn(B,1)*torch.cat([(CLS==2).float(),torch.zeros(NF-9)]); v[:,28:]+=.5*r[:,28:]
    v=torch.where(base[:,None],w,v); s=grp>=0; v[s]=A[grp[s]]; e.W=torch.where(m[:,None],v,e.W); lag=torch.where(base|s,15,torch.randint(10,21,(B,))); e.lag=torch.where(m,lag,e.lag); e.lv=torch.where(m,torch.where(torch.rand(B)<.4,1.,torch.where(torch.rand(B)<.5,4/11,torch.rand(B))),e.lv); e.reset_mem(m)
renew(torch.ones(B,dtype=torch.bool)); t0=time.time(); it=0; hist=[]; ent_c=.01
while time.time()-t0<MAXMIN*60:
    rec=[]; RW=torch.zeros(T,B); e.log=[]; advS=[[] for _ in range(KA)]; cur={'g':torch.zeros(NADV,NF)}; GA=torch.zeros_like(A); cnt=torch.zeros(KA); pend=torch.zeros(NADV,NF); o0=B-NADV
    def advrec(F,dec,a,sh):
        F=F[o0:]; d=dec[o0:].float(); q=torch.softmax(torch.cat([torch.zeros(NADV,1),(F*e.W[o0:,None]).sum(-1)],1),1)[:,1:]; y=(a[o0:,None]==torch.arange(1,10)).float(); cur['g']+=((y-q)[...,None]*F).sum(1)*d[:,None]
    e.advrec=advrec
    def pol(s,ix,isG,c,ok):
        x=s.ctx(ix); f=s.candf(ix,isG,c); g=torch.full((len(ix),),float(isG)); lo=net.logits(x,f,g); lp=torch.log_softmax(lo,1); a=torch.distributions.Categorical(logits=lo).sample(); a=torch.where(ok,a,0)
        if ok.any(): rec.append((torch.full((int(ok.sum()),),t_),ix[ok],x[ok],f[ok],g[ok],a[ok],lp.gather(1,a[:,None])[:,0][ok],net.value(x,g)[ok])); 
        return a
    with torch.no_grad():
        for t_ in range(T):
            nl=len(e.log); RW[t_]=e.step(pol)
            if len(e.log)>nl:
                ix,own,_,_=e.log[-1]; q=ix>=o0
                for i,o in zip(ix[q].tolist(),own[q].tolist()):
                    k=int(grp[i]); g=0. if o else 1.; GA[k]+=(g-bA[k])*cur['g'][i-o0]; bA[k]+=.02*(g-bA[k]); cur['g'][i-o0]=0; cnt[k]+=1
        x=e.ctx(e.all); last=net.value(x,torch.ones(B))
        G=torch.zeros(T,B); r=last
        for t in range(T-1,-1,-1): r=RW[t]+GAM*r; G[t]=r
        ts,ix,X,F_,Gg,Ac,LP,Va=[torch.cat([q[i] for q in rec]) for i in range(8)]; R=G[ts,ix]; ad=R-Va; adn=(ad-ad.mean())/(ad.std()+1e-6)
        # Sucher aktualisieren (Adam, Anstieg)
        if it>=15:
            g=GA/cnt.clamp(min=1)[:,None]-.002*(A-V[0]); nA+=1; mA.mul_(.9).add_(.1*g); vA.mul_(.99).add_(.01*g*g); A+=.03*(mA/(1-.9**nA[:,None]))/((vA/(1-.99**nA[:,None])).sqrt()+1e-4); A[:]=V[0]+(A-V[0]).clamp(-4,4); s=grp>=0; e.W[s]=A[grp[s]]
    N=len(ts)
    for ep in range(3):
        pm=torch.randperm(N)
        for i in range(0,N,4096):
            j=pm[i:i+4096]; lp=torch.log_softmax(net.logits(X[j],F_[j],Gg[j]),1); l=lp.gather(1,Ac[j][:,None])[:,0]; ra=(l-LP[j]).exp(); pg=-torch.minimum(ra*adn[j],ra.clamp(.8,1.2)*adn[j]).mean(); en=-(lp.exp()*lp).sum(1).mean(); vl=(net.value(X[j],Gg[j])-R[j]).pow(2).mean()
            loss=pg+.3*vl-ent_c*en; opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(),.7); opt.step()
    ix_=torch.cat([l[0] for l in e.log]); ow=torch.cat([l[1] for l in e.log]).float(); q=lambda m:(1-ow[m].mean().item()) if m.any() else float('nan')
    hist.append((q(ix_<260),q((ix_>=260)&(ix_<o0)),q(ix_>=o0),len(ow))); it+=1
    fr=(time.time()-t0)/(MAXMIN*60); ent_c=.01*(1-.9*fr); 
    for pg_ in opt.param_groups: pg_['lr']=1.2e-3*(1-.8*fr)
    renew(torch.rand(B)<.12)
    if it%20==0:
        h=torch.tensor(hist[-20:]); print(it,'min %.1f'%((time.time()-t0)/60),'Tore: Colin %.3f Varianten %.3f Sucher %.3f'%tuple(h[:,:3].nanmean(0).tolist()),'Schuesse',int(torch.tensor(hist)[:,3].sum()),'ent %.2f'%en.item(),'vl %.3f'%vl.item(),'sucher',[round(v,2) for v in bA.tolist()],flush=True); torch.save(dict(net=net.state_dict(),A=A,it=it),out+'.pt')
torch.save(dict(net=net.state_dict(),A=A,it=it),out+'.pt'); print('fertig',flush=True)

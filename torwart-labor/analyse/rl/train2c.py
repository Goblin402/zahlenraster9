import json,time,sys,math; from env2 import *
torch.manual_seed(int(sys.argv[1])); out=sys.argv[2]; MAXMIN=float(sys.argv[3]); init=sys.argv[4] if len(sys.argv)>4 else None
V=torch.tensor(json.load(open('varianten.json'))); W2=torch.tensor(json.load(open('colin2.json'))['w'],dtype=torch.float32); B=768; T=450; GAM=math.exp(-1/(60*4)); e=Env2(B); net=Net2(); q9=Q9(); opt=torch.optim.Adam(net.parameters(),lr=1.5e-3); oq=torch.optim.Adam(q9.parameters(),lr=2e-3)
if init: ck=torch.load(init+'.pt'); net.load_state_dict(ck['net']); q9.load_state_dict(ck['q9'])
SK=torch.tensor([1.,2.,3.,5.,8.]); TT=torch.tensor([0.,.7,1.4,3.,5.]); typ=torch.multinomial(torch.tensor([.12,.24,.32,.2,.02,.1]),B,replacement=True)      # 5 = alter Colin
def renew(m):
    global typ
    nt=torch.multinomial(torch.tensor([.12,.24,.32,.2,.02,.1]),B,replacement=True); typ=torch.where(m,nt,typ); k=typ.clamp(max=4); e.kap[:,0]=torch.where(m,SK[k]*(.8+.4*torch.rand(B)),e.kap[:,0]); e.thr=torch.where(m,TT[k]+.4*torch.randn(B),e.thr); e.wo=torch.where(m[:,None],W2,e.wo)
    p=.5*torch.randn(B,9)+.6*torch.randn(B,1)*(CLS==0).float()+.6*torch.randn(B,1)*(CLS==2).float()+.6*torch.randn(B,3).gather(1,TH.expand(B,9)); e.pref=torch.where(m[:,None],p,e.pref); e.alt=typ==5; v=V[torch.randint(0,len(V),(B,))]; e.W=torch.where(m[:,None],v,e.W); e.lv=torch.where(m,torch.where(torch.rand(B)<.62,1.,torch.where(torch.rand(B)<.5,4/11,torch.rand(B))),e.lv); e.reset_mem(m)
renew(torch.ones(B,dtype=torch.bool)); t0=time.time(); it=0; H=[]
while time.time()-t0<MAXMIN*60:
    rec=[]; e.log=[]; XS=[];DS=[];QS=[];TI=[];SGl=[]; TG=torch.zeros(T,B);TR=torch.zeros(T,B)
    def r_(x,dec,q): XS.append(x);DS.append(dec);QS.append(q);TI.append(t_);SGl.append(e.sg.clone())
    e.rec=r_
    def pol(s,ix,isG,c):
        x=s.ctx(ix,q9); f=s.candf(ix,isG,c); g=torch.full((len(ix),),float(isG)); lo=net.logits(x,f,g); lp=torch.log_softmax(lo,1); a=torch.multinomial(lp.exp(),1)[:,0]; rec.append((torch.full((len(ix),),t_),ix,x,f,g,a,lp.gather(1,a[:,None])[:,0],net.value(x,g))); return a
    with torch.no_grad():
        for t_ in range(T): e.step(pol,q9); TG[t_]=e.g; TR[t_]=e.r
        A_=act(TR); SG=torch.stack(SGl);X=torch.stack(XS);D=torch.stack(DS);Qp=torch.stack(QS); ti=torch.tensor(TI); ok=ti+KMAX<T; X,D,Qp,ti=X[ok],D[ok],Qp[ok],ti[ok]
        cov=torch.stack([((TG[ti+KD[b]-1]-XB[b]).abs()<GH)|((A_[ti+KD[b]-1]-XB[b]).abs()<GH) for b in range(9)],-1)       # Bild t_: Tipp vor der Bewegung, k zaehlt danach hoch
        P=Qp[...,1:]; r=((P*(2*cov.float()-1)).sum(-1))*D; RW=torch.zeros(T,B); RW.index_add_(0,ti+KMAX,r); RW.index_add_(0,ti+KMAX,-.006*(D&(SG[ok]>.6)).float()); last=net.value(e.ctx(torch.arange(B),q9),torch.ones(B)); G=torch.zeros(T,B); z=last
        for t in range(T-1,-1,-1): z=RW[t]+GAM*z; G[t]=z
        ts,ix,Xc,F_,Gg,Ac,LP,Va=[torch.cat([q[i] for q in rec]) for i in range(8)]; R=G[ts,ix]; ad=R-Va; adn=((ad-ad.mean())/(ad.std()+1e-6)).clamp(-4,4)
    xq,yq=X[D],cov[D].float(); fr=(time.time()-t0)/(MAXMIN*60)
    for _ in range(60 if it>10 else 80): j=torch.randint(0,len(xq),(3072,)); lq=torch.nn.functional.binary_cross_entropy_with_logits(q9(xq[j]),yq[j]); oq.zero_grad(); lq.backward(); oq.step()
    N=len(ts); ec=.01*(1-.7*fr)
    for ep in range(2):
        pm=torch.randperm(N)
        for i in range(0,N,6144):
            j=pm[i:i+6144]; lp=torch.log_softmax(net.logits(Xc[j],F_[j],Gg[j]),1); l=lp.gather(1,Ac[j][:,None])[:,0]; ra=(l-LP[j]).exp(); pg=-torch.minimum(ra*adn[j],ra.clamp(.8,1.2)*adn[j]).mean(); en=-(lp.exp()*lp).sum(1).mean(); vl=(net.value(Xc[j],Gg[j])-R[j]).pow(2).mean(); loss=pg+.3*vl-ec*en; opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(),.7); opt.step()
    for g in opt.param_groups: g['lr']=1.2e-3*(1-.85*fr)
    with torch.no_grad(): best=1-yq.gather(1,q9(xq).argmin(1)[:,None]).mean().item()
    ii=torch.cat([l[0] for l in e.log]); ow=torch.cat([l[1] for l in e.log]).float(); tp=typ[ii]; H.append([1-ow[tp==k].mean().item() if (tp==k).any() else float('nan') for k in range(6)]+[best,1-yq.mean().item(),len(ow)]); it+=1; renew(torch.rand(B)<.12)
    if it%25==0:
        h=torch.tensor(H[-25:]).nanmean(0); print(it,'min %.1f'%((time.time()-t0)/60),'x1 %.2f x2 %.2f x3 %.2f x5 %.2f x8 %.2f alt %.2f'%tuple(h[:6].tolist()),'| vorhersehbar %.3f offen %.3f'%tuple(h[6:8].tolist()),'n',int(torch.tensor(H)[:,8].sum()),'ent %.2f vl %.3f'%(en.item(),vl.item()),flush=True); torch.save(dict(net=net.state_dict(),q9=q9.state_dict()),out+'.pt')
torch.save(dict(net=net.state_dict(),q9=q9.state_dict()),out+'.pt'); print('fertig',flush=True)

"""Pruefstand: fester Torwart, eigenes frisches Ahnungsnetz lernt ihn kennen, dann Quote je Konzentration und Schwierigkeit."""
import sys,json,time; from env2 import *
W2=torch.tensor(json.load(open('colin2.json'))['w'],dtype=torch.float32); SK=[1.,2.,3.,5.]; TT=[0.,.7,1.4,3.]
def pruef(polf,lv,secs=70,B=512,seed=3,q_ctx=None):
    torch.manual_seed(seed); e=Env2(B); q9=Q9(); oq=torch.optim.Adam(q9.parameters(),lr=2e-3); typ=torch.arange(B)%4; e.kap[:,0]=torch.tensor(SK)[typ]; e.thr=torch.tensor(TT)[typ]; e.wo=W2.expand(B,-1).clone(); e.lv[:]=lv; t0=time.time(); n=0; bx=None; pol=polf; LG=[]; still=[]
    while time.time()-t0<secs:
        XS=[];DS=[];TI=[];TG=[];TR=[]; e.log=[]; e.rec=lambda x,d,q:(XS.append(x),DS.append(d),TI.append(t_))
        with torch.no_grad():
            for t_ in range(400): e.step(pol,q9); TG.append(e.g.clone()); TR.append(e.r.clone())
            TG=torch.stack(TG);A_=act(torch.stack(TR)); X=torch.stack(XS);D=torch.stack(DS);ti=torch.tensor(TI);ok=ti+KMAX<400;X,D,ti=X[ok],D[ok],ti[ok]; cov=torch.stack([((TG[ti+KD[b]-1]-XB[b]).abs()<GH)|((A_[ti+KD[b]-1]-XB[b]).abs()<GH) for b in range(9)],-1); x,y=X[D],cov[D].float(); vor=1-y.gather(1,q9(x).argmin(1)[:,None]).mean().item()
        late=time.time()-t0>secs*.6
        for _ in range(60): j=torch.randint(0,len(x),(2048,)); l=torch.nn.functional.binary_cross_entropy_with_logits(q9(x[j]),y[j]); oq.zero_grad(); l.backward(); oq.step()
        if late: LG.append((torch.cat([a[0] for a in e.log]),torch.cat([a[1] for a in e.log]).float(),vor)); still.append(((TG[1:]-TG[:-1]).abs()<.05).float().mean().item())
    ii=torch.cat([a[0] for a in LG]);o=torch.cat([a[1] for a in LG]);tp=typ[ii]; return [round(1-o[tp==k].mean().item(),3) for k in range(4)],'vorhersehbar',round(sum(a[2] for a in LG)/len(LG),3),'Torwart steht',round(sum(still)/len(still),2),len(o)
def netpol2(path):
    ck=torch.load(path+'.pt'); n=Net2();n.load_state_dict(ck['net']);q=Q9();q.load_state_dict(ck['q9'])
    def p(s,ix,isG,c): return torch.multinomial(torch.softmax(n.logits(s.ctx(ix,q),s.candf(ix,isG,c),torch.full((len(ix),),float(isG))),1),1)[:,0]
    return p
def zuf(s,ix,isG,c): return torch.zeros(len(ix),dtype=torch.long)
if __name__=='__main__':
    for a in sys.argv[1:]:
        for lv in (1.,4/11): print(a,'lv',round(lv,2),pruef(zuf if a=='zufall' else netpol2(a),lv),flush=True)

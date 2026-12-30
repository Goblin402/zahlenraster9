"""Wie leicht findet ein Sucher Schwaechen? Verteidigung fest, 4 Sucher lernen je N Minuten."""
import torch,json,sys,time; from env import *
def sucher(pol,mins,lv=1.,seed=5,init=None):
    torch.manual_seed(seed); w0=torch.tensor(json.load(open('/home/claude/tf/colin.json'))['w']); K=4;M=96;B=K*M; e=Env(B); e.lv[:]=lv; A=w0.repeat(K,1)+.3*torch.randn(K,NF); grp=torch.arange(K).repeat_interleave(M); m1=torch.zeros_like(A);v1=torch.zeros_like(A); b=torch.full((K,),.6); n=0; g_=torch.zeros(B,NF); t0=time.time(); H=[]
    def rec(F,dec,a,sh): q=torch.softmax(torch.cat([torch.zeros(B,1),(F*e.W[:,None]).sum(-1)],1),1)[:,1:]; y=(a[:,None]==torch.arange(1,10)).float(); g_.add_(((y-q)[...,None]*F).sum(1)*dec.float()[:,None])
    e.advrec=rec; e.W=A[grp]
    with torch.no_grad():
        while time.time()-t0<mins*60:
            GA=torch.zeros_like(A);c=torch.zeros(K); e.log=[]
            for _ in range(300):
                nl=len(e.log); e.step(pol)
                if len(e.log)>nl:
                    ix,own,_,_=e.log[-1]
                    for i,o in zip(ix.tolist(),own.tolist()): k=int(grp[i]); r=0. if o else 1.; GA[k]+=(r-b[k])*g_[i]; b[k]+=.02*(r-b[k]); g_[i]=0; c[k]+=1
            n+=1; g=GA/c.clamp(min=1)[:,None]; m1=.9*m1+.1*g; v1=.99*v1+.01*g*g; A+=.04*(m1/(1-.9**n))/((v1/(1-.99**n)).sqrt()+1e-4); A=w0+(A-w0).clamp(-4,4); e.W=A[grp]; r,cn=rate(e.log) if e.log else (float('nan'),0); H.append((r,cn,torch.cat([l[3] for l in e.log]).float().mean().item()*DT))
    h=torch.tensor(H[-25:]); return [round(v,3) for v in h.nanmean(0).tolist()],A
def netpol(path):
    net=Net(); net.load_state_dict(torch.load(path)['net'])
    def p(s,ix,isG,c,ok): return torch.distributions.Categorical(logits=net.logits(s.ctx(ix),s.candf(ix,isG,c),torch.full((len(ix),),float(isG)))).sample()
    return p
def messen(pol,W,lv,n=3000,B=512,lag=15):
    e=Env(B); e.lv[:]=lv; e.W[:]=W; e.lag[:]=lag
    with torch.no_grad():
        for _ in range(n): e.step(pol)
    return rate(e.log)[0]
if __name__=='__main__':
    print('Zufallsverteidigung',sucher(rnd_policy,2.5)[0],flush=True); print('Netz',sucher(netpol(sys.argv[1]+'.pt'),4)[0],flush=True)

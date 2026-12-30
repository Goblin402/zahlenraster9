"""Schneller Kickertisch (viele Tische gleichzeitig). Gleiche Masse, Tempi und Fahrten wie das Labor; Schuetze = digitaler Colin (Gewichte je Tisch)."""
import torch, math, json, sys
sys.path.insert(0,'/home/claude/tf')
UMM=220/205; GL=220.; GR=440.; CX=330.; BALLR=17.5*UMM; FOOT=11*UMM; GH=FOOT+BALLR; S=232*UMM; COVER=BALLR+GH-1.5
GMIN=GL+COVER; GMAX=GR-COVER; GKMIN=CX-91.5*UMM; GKMAX=CX+91.5*UMM; RDMIN=CX-301*UMM; RDMAX=CX+69*UMM; VPEAK=2000*UMM; AIML=GL+BALLR; AIMR=GR-BALLR
SHV=.72*1000*UMM; SHA=9600*UMM; DT=1/60; NB=9; HL=48; NC=16; TAU=[.15,.4,.7,1.1,1.6]; RESET=120; CLOCK=900
BINS=torch.tensor([.0,.08,.2,.35,.5,.65,.8,.92,1.]); XB=AIML+(AIMR-AIML)*BINS; CLS=torch.tensor([0,0,1,1,2,1,1,0,0]); TH=torch.tensor([0,0,0,1,1,1,2,2,2]); TB=torch.tensor([.05,.3,.6,1.2,2.5,5.])
C1=torch.nn.functional.one_hot(CLS,3).float(); I9=torch.eye(9); TH1=torch.nn.functional.one_hot(TH,3).float(); NF=30
def ease(u): return torch.where(u<.5,2*u*u,1-(-2*u+2)**2/2)
def act(d1):
    d2=d1+S; l=(d1>=GL-1)&(d1<=GR+1); r=(d2>=GL-1)&(d2<=GR+1); nl=(d1-CX).abs()<(d2-CX).abs()
    return torch.where(l&~r,d1,torch.where(r&~l,d2,torch.where(nl,d1,d2)))
_d=(XB-CX).abs(); _r=SHV*SHV/(2*SHA); TS=torch.clamp(torch.where(_d<_r,torch.sqrt(2*_d/SHA),SHV/SHA+(_d-_r)/SHV),min=.06); KD=(torch.ceil(TS/DT-1e-6)+2).long(); KMAX=int(KD.max())
class Env:
    def __init__(s,B,seed=0):
        s.B=B; s.g=torch.full((B,),CX); s.r=torch.full((B,),CX); z=lambda v=0.:torch.full((B,),float(v))
        s.gs=[s.g.clone(),s.g.clone(),z(.01),z(),z()]; s.rs=[s.r.clone(),s.r.clone(),z(.01),z(),z()]      # von, nach, dauer, zeit, halt
        s.hg=torch.full((B,HL),CX); s.ha=torch.full((B,HL),CX); s.ph=torch.zeros(B,dtype=torch.long); s.k=torch.zeros(B,dtype=torch.long); s.tr=torch.zeros(B,dtype=torch.long)
        s.lv=torch.rand(B); s.W=torch.zeros(B,NF); s.lag=torch.full((B,),15,dtype=torch.long); s.pz=torch.full((B,),-1,dtype=torch.long); s.pg=torch.zeros(B,dtype=torch.bool)
        s.p=torch.zeros(B,NB); s.z=torch.zeros(B,dtype=torch.long); s.xs=torch.zeros(B); s.blk=torch.zeros(B,NB,dtype=torch.bool); s.own=torch.zeros(B,dtype=torch.bool)
        s.gt=torch.full((B,),CX); s.rt=torch.full((B,),CX); s.all=torch.arange(B); s.f=0; s.reset_mem(torch.ones(B,dtype=torch.bool)); s.log=[]; s.advrec=None
    def reset_mem(s,m):
        if not hasattr(s,'mz'):
            s.mz=torch.zeros(s.B,9); s.mf=torch.zeros(s.B,3); s.mo=torch.zeros(s.B,2); s.mt=torch.zeros(s.B); s.mn=torch.zeros(s.B); s.ml=torch.zeros(s.B,5)
        s.mz[m]=1/9; s.mf[m]=1/3; s.mo[m]=.5; s.mt[m]=.4; s.mn[m]=0; s.ml[m]=0; s.pz=torch.where(m,torch.full_like(s.pz,-1),s.pz)
    def hist(s,arr,lag): return arr.gather(1,((s.f-lag)%HL)[:,None])[:,0]
    def shooter(s):
        """Nutzen je Zone wie in colinmodel.py"""
        def m(l): return (s.hist(s.hg,l)[:,None]-XB).abs()-GH,(s.hist(s.ha,l)[:,None]-XB).abs()-GH
        L=s.lag; g1,d1=m(L); g0,d0=m(L+6); g2,d2=m(L+21); m1=torch.minimum(g1,d1); o=(m1>0).float(); vg=(g1-g0)/.1; vd=(d1-d0)/.1; vd=torch.where(vd.abs()>1500,torch.zeros(()),vd)
        vm=torch.where(g1<d1,vg,vd); ar=torch.minimum(g1+vg*.3,d1+vd*.3); t=s.tr*DT; ti=torch.nn.functional.one_hot(torch.searchsorted(TB,t,right=True),7).float(); B=s.B; e=lambda v:v[...,None]
        F=torch.cat([I9.expand(B,9,9),e(o)*C1,e((m1/30).clamp(-1,1)),e((g1<=0).float()),e((d1<=0).float()),e((vm/600).clamp(-1,1)),e(o*(-vm/600).clamp(0,1)),e((ar/30).clamp(-1,1)),e(o*(torch.minimum(g2,d2)>0)),
            ti[:,None].expand(B,9,7),e((t<.3).float()[:,None]*C1[:,0]),e((t>2.5).float()[:,None]*C1[:,2]),e(((s.pz[:,None]==TH)&s.pg[:,None]).float()),e(((s.pz[:,None]==TH)&~s.pg[:,None]).float())],-1)
        return F,(F*s.W[:,None]).sum(-1),o
    def step(s,policy,rec=None):
        """ein Bild; policy(ctxidx,isG,cands)->Index. Rueckgabe Belohnung je Tisch"""
        B=s.B; s.f+=1; s.hg[:,s.f%HL]=s.g; s.ha[:,s.f%HL]=act(s.r); rew=torch.zeros(B)
        idle=s.ph==0
        dec=idle&(s.tr%3==0)
        if dec.any():
            F,u,o=s.shooter(); q=torch.softmax(torch.cat([torch.zeros(B,1),u],1),1); a=torch.multinomial(q,1)[:,0]; sh=dec&(a>0)
            if s.advrec is not None: s.advrec(F,dec,a,sh)
            if sh.any():
                b=(a-1).clamp(min=0); pn=q[:,1:]/q[:,1:].sum(1,keepdim=True); s.p[sh]=pn[sh]; s.z[sh]=b[sh]; s.ph[sh]=1; s.k[sh]=0; idle=s.ph==0
                w=o.gather(1,b[:,None])[:,0]; n=s.mn; al=torch.maximum(1/(n+2),torch.tensor(.12)); al2=torch.maximum(1/(n+4),torch.tensor(.03)); T1=TH1[b]
                s.mz[sh]+=(al2[:,None]*(I9[b]-s.mz))[sh]; s.mf[sh]+=(torch.maximum(al,torch.tensor(.3))[:,None]*(T1-s.mf))[sh]; s.mo[sh,0]+=(al*(w-s.mo[:,0]))[sh]; s.mt[sh]+=(al*((s.tr*DT/5).clamp(max=1.5)-s.mt))[sh]
                s.ml[sh]=torch.cat([T1,torch.zeros(B,1),(s.tr*DT/5).clamp(max=1.5)[:,None]],1)[sh]; s.mn[sh]+=1
        # Stangen
        frz=(s.ph==3); mv=~frz
        new=[]
        for seg,isG in ((s.gs,True),(s.rs,False)):
            hold=mv&(seg[4]>0); seg[4]=torch.where(hold,seg[4]-DT,seg[4]); go=mv&~hold; seg[3]=torch.where(go,seg[3]+DT,seg[3]); u=(seg[3]/seg[2]).clamp(0,1); pos=seg[0]+(seg[1]-seg[0])*ease(u)
            if isG: s.g=torch.where(go,pos,s.g).clamp(GKMIN,GKMAX)
            else: s.r=torch.where(go,pos,s.r).clamp(RDMIN,RDMAX)
            new.append(go&(u>=1))
        if frz.any():
            w=frz&(s.k>7); tp=2886.
            for nm,tg,sp in (('g',s.gt,tp*.9),('r',s.rt,tp*.8)):
                c=getattr(s,nm); d=(tg-c).clamp(-sp*DT,sp*DT); setattr(s,nm,torch.where(w,c+d,c))
        for isG,nw in ((True,new[0]),(False,new[1])):
            if nw.any():
                ix=nw.nonzero()[:,0]; c=s.cands(ix,isG); j=policy(s,ix,isG,c,(s.ph[ix]!=1)); ch=c[torch.arange(len(ix)),j]; seg=s.gs if isG else s.rs; cur=s.g if isG else s.r
                seg[0][ix]=cur[ix]; seg[1][ix]=ch[:,0]; seg[2][ix]=ch[:,1]; seg[3][ix]=0.; seg[4][ix]=ch[:,2]
        # Schuss
        s.k+=1; s.tr=torch.where(s.ph==0,s.tr+1,s.tr); ad=act(s.r); on=s.ph==1
        if on.any():
            now=on[:,None]&(s.k[:,None]==KD); hit=((s.g[:,None]-XB).abs()<GH)|((ad[:,None]-XB).abs()<GH); s.blk=torch.where(now,hit,s.blk); fin=on&(s.k>=KMAX)
            if fin.any():
                rew=torch.where(fin,(s.p*(2*s.blk.float()-1)).sum(1),rew); own=s.blk.gather(1,s.z[:,None])[:,0]; s.own=torch.where(fin,own,s.own); s.log.append((fin.nonzero()[:,0],own[fin],s.z[fin],s.tr[fin]))
                s.pz=torch.where(fin,TH[s.z],s.pz); s.pg=torch.where(fin,~own,s.pg); s.ml[fin,3]=(own.float()*2-1)[fin]; s.mo[fin,1]+=(.15*(own.float()-s.mo[:,1]))[fin]
                s.ph=torch.where(fin,torch.where(own,2,3),s.ph); s.k=torch.where(fin,0,s.k); x=XB[s.z]; near=(s.r-x).abs()<=(s.r+S-x).abs(); man=torch.where(near,s.r,s.r+S); aim=man+.6*(x-man)
                s.gt=torch.where(fin,x.clamp(GMIN,GMAX),s.gt); s.rt=torch.where(fin,torch.where(near,aim,aim-S).clamp(RDMIN,RDMAX),s.rt)
        end=(s.ph>=2)&(s.k>=RESET)
        if end.any():
            s.ph=torch.where(end,0,s.ph); s.tr=torch.where(end,0,s.tr)
            for seg,cur in ((s.gs,s.g),(s.rs,s.r)):
                seg[0]=torch.where(end,cur,seg[0]); seg[1]=torch.where(end,cur,seg[1]); seg[2]=torch.where(end,torch.tensor(.01),seg[2]); seg[3]=torch.where(end,0.,seg[3]); seg[4]=torch.where(end,0.,seg[4])
        s.tr=torch.where((s.ph==0)&(s.tr>=CLOCK),0,s.tr)
        return rew
    def cands(s,ix,isG):
        n=len(ix); R=lambda:torch.rand(n,NC); lv=s.lv[ix][:,None]; G=torch.where(R()<.24,torch.where(R()<.5,GMIN,GMAX),GMIN+R()*(GMAX-GMIN))
        if isG:
            cur=s.g[ix][:,None]; df=(G-cur).abs()/220; du=torch.maximum(torch.tensor(.336),(.8+(.336-.8)*lv)*(.55+df*1.05))*(.85+R()*.35); cor=(cur<GMIN+11)|(cur>GMAX-11); ho=torch.where(cor,.35+R()*.55,torch.where(R()<.4,.12+R()*.4,0.)); return torch.stack([G,du,ho],-1)
        cur=s.r[ix][:,None]; to=torch.where(R()<.5,G,G-S); du=torch.maximum(torch.maximum(torch.tensor(.32),2*(to-cur).abs()/VPEAK),(.72+(.32-.72)*lv)*(.6+R()*.6)); ho=torch.where(R()<.35,.15+R()*.4,0.); return torch.stack([to,du,ho],-1)
    # ---------- Eingaben fuer das Netz ----------
    def ctx(s,ix):
        t=s.tr[ix]*DT; idle=(s.ph[ix]==0).float(); pause=torch.where(s.ph[ix]>=2,(RESET-s.k[ix])*DT,0.); ti=torch.nn.functional.one_hot(torch.searchsorted(TB,t,right=True),7).float()*idle[:,None]
        g=s.g[ix]; ad=act(s.r)[ix]; op=torch.minimum((g[:,None]-XB).abs(),(ad[:,None]-XB).abs())-GH; lg=s.hist(s.hg,torch.full((s.B,),15))[ix]; la=s.hist(s.ha,torch.full((s.B,),15))[ix]; ol=torch.minimum((lg[:,None]-XB).abs(),(la[:,None]-XB).abs())-GH
        return torch.cat([idle[:,None],(t/5).clamp(max=2)[:,None],pause[:,None]/2,ti,s.lv[ix][:,None],((g-CX)/80)[:,None],((ad-CX)/80)[:,None],((s.r[ix]-CX)/200)[:,None],(op/15).clamp(-1,1),(ol/15).clamp(-1,1),
            s.mz[ix]*4,s.mf[ix]*2,s.mo[ix],s.mt[ix][:,None],(s.mn[ix]/20).clamp(max=1)[:,None],s.ml[ix]],1)
    def candf(s,ix,isG,c):
        def path(seg,cur,ho,T): # c-Form: [n,k]
            fr,to,du,el=seg; return [ (fr+(to-fr)*ease(((tau-ho+el)/du).clamp(0,1))) for tau in T]
        n,k,_=c.shape; o=s.rs if isG else s.gs; oc=[v[ix][:,None] for v in o]; op=path((oc[0],oc[1],oc[2],oc[3]),None,oc[4].clamp(min=0),TAU)
        cur=(s.g if isG else s.r)[ix][:,None]; mp=path((cur,c[...,0],c[...,1],0.),None,c[...,2],TAU); out=[(c[...,0]-CX)/(80 if isG else 200),c[...,1],c[...,2]]; out=[torch.stack(out,-1)]
        for a,b in zip(mp,op):
            b=b.expand(n,k); g,r=(a,b) if isG else (b,a); ad=act(r); m=torch.minimum((g[...,None]-XB).abs(),(ad[...,None]-XB).abs())-GH; out.append((-m/15).clamp(-1,1))
        return torch.cat(out,-1)
NCTX=1+1+1+7+1+3+9+9+9+3+2+1+1+5; NCF=3+9*len(TAU)
class Net(torch.nn.Module):
    def __init__(s,h=64):
        super().__init__(); L=torch.nn.Linear; s.a1=L(NCTX+NCF+1,h); s.a2=L(h,h); s.a3=L(h,1); s.v1=L(NCTX+1,h); s.v2=L(h,h); s.v3=L(h,1); torch.nn.init.zeros_(s.a3.weight); torch.nn.init.zeros_(s.a3.bias)
    def logits(s,c,f,isG):
        x=torch.cat([c[:,None].expand(-1,f.shape[1],-1),f,isG[:,None,None].expand(-1,f.shape[1],1)],-1); return s.a3(torch.tanh(s.a2(torch.tanh(s.a1(x)))))[...,0]
    def value(s,c,isG): return s.v3(torch.tanh(s.v2(torch.tanh(s.v1(torch.cat([c,isG[:,None]],1))))))[:,0]
def rnd_policy(s,ix,isG,c,ok): return torch.zeros(len(ix),dtype=torch.long)
def rate(log): 
    o=torch.cat([l[1] for l in log]).float(); return 1-o.mean().item(),len(o)
if __name__=='__main__':
    import time; w=torch.tensor(json.load(open('/home/claude/tf/colin.json'))['w'])
    for lv in (4/11,1.):
        e=Env(512); e.W[:]=w; e.lv[:]=lv; t=time.time(); torch.manual_seed(1)
        for _ in range(3600*2): e.step(rnd_policy)
        r=rate(e.log); tt=torch.cat([l[3] for l in e.log])*DT; print('lv',lv,'Quote %.3f n %d'%r,'Zeit median %.2f'%tt.median(),'Rechenzeit',round(time.time()-t,1),'z',torch.bincount(torch.cat([l[2] for l in e.log]),minlength=9)/r[1])

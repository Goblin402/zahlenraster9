"""Runde 2: Schuetze ahnt mit einem staendig nachlernenden Netz voraus (kennt also alle Gewohnheiten des Torwarts). Torwart kennt diese Ahnung selbst (weiss, was der Schuetze erwartet) und faehrt auch waehrend des Schusses blind weiter."""
import env as E; from env import *
BACK=[3,6,12,24]; E.TAU[:]=[.1,.22,.35,.5,.8]; NQ=21; NC2=20; H2=64
class Q9(torch.nn.Module):
    def __init__(s,h=96): super().__init__(); L=torch.nn.Linear; s.n=torch.nn.Sequential(L(NQ,h),torch.nn.ReLU(),L(h,h),torch.nn.ReLU(),L(h,9))
    def forward(s,x): return s.n(x)
class Env2:
    def __init__(s,B):
        s.B=B; z=lambda v=0.:torch.full((B,),float(v)); s.g=z(CX); s.r=z(CX); s.gs=[z(CX),z(CX),z(.01),z(),z()]; s.rs=[z(CX),z(CX),z(.01),z(),z()]; s.hg=torch.full((B,H2),CX); s.hr=torch.full((B,H2),CX); s.hsg=torch.zeros(B,H2); s.hsr=torch.zeros(B,H2); s.sg=z(); s.sr=z()
        s.ph=torch.zeros(B,dtype=torch.long); s.k=torch.zeros(B,dtype=torch.long); s.tr=torch.zeros(B,dtype=torch.long); s.lv=torch.rand(B); s.f=0; s.pz=torch.full((B,),-1,dtype=torch.long); s.pg=torch.zeros(B,dtype=torch.bool)
        s.z=torch.zeros(B,dtype=torch.long); s.blk=torch.zeros(B,9,dtype=torch.bool); s.gt=z(CX); s.rt=z(CX); s.tw=z(); s.tt=z(); s.log=[]; s.kap=torch.ones(B,2); s.wo=torch.zeros(B,24); s.thr=z(); s.W=torch.zeros(B,NF); s.alt=torch.zeros(B,dtype=torch.bool); s.lag=torch.full((B,),15,dtype=torch.long); s.pref=torch.zeros(B,9)
        s.mz=torch.zeros(B,9); s.mf=torch.zeros(B,3); s.mo=torch.zeros(B,2); s.mt=z(); s.mn=z(); s.ml=torch.zeros(B,5); s.reset_mem(torch.ones(B,dtype=torch.bool)); s.rec=None
    def reset_mem(s,m): s.mz[m]=1/9; s.mf[m]=1/3; s.mo[m]=.5; s.mt[m]=.4; s.mn[m]=0; s.ml[m]=0; s.pz=torch.where(m,torch.full_like(s.pz,-1),s.pz)
    def h(s,a,l): return a[:,(s.f-l)%H2]
    def hist(s,arr,lag): return (s.hg if arr==0 else s.hr).gather(1,((s.f-lag)%H2)[:,None])[:,0]
    def sicht(s,off=0):
        """Merkmale wie ahnung.merkmale, Lage 15 Bilder alt"""
        L=15+off; g0,d0=s.h(s.hg,L),s.h(s.hr,L); f=[(g0-CX)/80,(d0-CX)/200]
        for b in BACK: f+=[(g0-s.h(s.hg,L+b))/30,((d0-s.h(s.hr,L+b))/60).clamp(-3,3)]
        f+=[(act(d0)-CX)/80,s.h(s.hsg,L),s.h(s.hsr,L)]; ti=torch.nn.functional.one_hot(torch.searchsorted(TB,s.tr*DT+1e-6,right=True),7).float(); return torch.cat([torch.stack(f,1),ti,s.lv[:,None]],1)
    shooter_alt=E.Env.shooter
    def step(s,policy,q9):
        B=s.B; s.f+=1; i=s.f%H2
        s.sg=torch.where((s.g-s.h(s.hg,1)).abs()>.15,torch.zeros(()),(s.sg+DT).clamp(max=2)); s.sr=torch.where((s.r-s.h(s.hr,1)).abs()>.15,torch.zeros(()),(s.sr+DT).clamp(max=2)); s.hg[:,i]=s.g; s.hr[:,i]=s.r; s.hsg[:,i]=s.sg; s.hsr[:,i]=s.sr
        idle=s.ph==0; dec=idle&(s.tr%3==0)
        if s.f%3==0 or True:
            if dec.any():
                x=s.sicht(); lo=(-q9(x)).clamp(-4,4); t=s.tr*DT; m=torch.minimum((s.h(s.hg,15)[:,None]-XB).abs(),(act(s.h(s.hr,15))[:,None]-XB).abs())-GH; w=s.wo; ti=torch.searchsorted(TB,t+1e-6,right=True)
                u=(s.kap[:,0]*(w[:,0]+(t>2)*w[:,23]))[:,None]*lo+w[:,1:2]*(m>0)+w[:,2:11]+s.pref+w.gather(1,(11+ti)[:,None])+((t<.3)*w[:,18])[:,None]*(CLS==0)+((t>2.5)*w[:,19])[:,None]*(CLS==2)+((s.h(s.hsg,15)>.6)*w[:,22])[:,None]-s.thr[:,None]
                u=u+(s.pz[:,None]==TH)*torch.where(s.pg,w[:,20],w[:,21])[:,None]
                if s.alt.any(): u=torch.where(s.alt[:,None],s.alt_u(),u)
                q=torch.softmax(torch.cat([torch.zeros(B,1),u],1),1); a=torch.multinomial(q,1)[:,0]; sh=dec&(a>0)
                if s.rec is not None: s.rec(x,dec,q)
                if sh.any(): b=(a-1).clamp(min=0); s.z[sh]=b[sh]; s.ph[sh]=1; s.k[sh]=0; s.tw=torch.where(sh,(m.gather(1,b[:,None])[:,0]>0).float(),s.tw); s.tt=torch.where(sh,(t/5).clamp(max=1.5),s.tt)
        frz=s.ph==3; new=[]
        for seg,isG in ((s.gs,True),(s.rs,False)):
            hold=~frz&(seg[4]>0); seg[4]=torch.where(hold,seg[4]-DT,seg[4]); go=~frz&~hold; seg[3]=torch.where(go,seg[3]+DT,seg[3]); u=(seg[3]/seg[2]).clamp(0,1); pos=seg[0]+(seg[1]-seg[0])*ease(u)
            if isG: s.g=torch.where(go,pos,s.g).clamp(GKMIN,GKMAX)
            else: s.r=torch.where(go,pos,s.r).clamp(RDMIN,RDMAX)
            new.append(go&(u>=1))
        if frz.any():
            w=frz&(s.k>7)
            for nm,tg,sp in (('g',s.gt,2886*.9),('r',s.rt,2886*.8)): c=getattr(s,nm); setattr(s,nm,torch.where(w,c+(tg-c).clamp(-sp*DT,sp*DT),c))
        for isG,nw in ((True,new[0]),(False,new[1])):
            if nw.any():
                ix=nw.nonzero()[:,0]; c=s.cands(ix,isG); j=policy(s,ix,isG,c); ch=c[torch.arange(len(ix)),j]; seg=s.gs if isG else s.rs; cur=s.g if isG else s.r
                seg[0][ix]=cur[ix]; seg[1][ix]=ch[:,0]; seg[2][ix]=ch[:,1]; seg[3][ix]=0.; seg[4][ix]=ch[:,2]
        s.k+=1; s.tr=torch.where(s.ph<=1,s.tr+1,s.tr); ad=act(s.r); on=s.ph==1
        if on.any():
            now=on[:,None]&(s.k[:,None]==KD); hit=((s.g[:,None]-XB).abs()<GH)|((ad[:,None]-XB).abs()<GH); s.blk=torch.where(now,hit,s.blk); fin=on&(s.k>=KMAX)
            if fin.any():
                own=s.blk.gather(1,s.z[:,None])[:,0]; b=s.z; s.log.append((fin.nonzero()[:,0],own[fin],b[fin],s.tt[fin])); n=s.mn; al=torch.maximum(1/(n+2),torch.tensor(.12)); al2=torch.maximum(1/(n+4),torch.tensor(.03)); T1=TH1[b]
                s.mz[fin]+=(al2[:,None]*(I9[b]-s.mz))[fin]; s.mf[fin]+=(torch.maximum(al,torch.tensor(.3))[:,None]*(T1-s.mf))[fin]; s.mo[fin,0]+=(al*(s.tw-s.mo[:,0]))[fin]; s.mt[fin]+=(al*(s.tt-s.mt))[fin]; s.ml[fin]=torch.cat([T1,(own.float()*2-1)[:,None],s.tt[:,None]],1)[fin]; s.mn[fin]+=1; s.mo[fin,1]+=(.15*(own.float()-s.mo[:,1]))[fin]
                s.pz=torch.where(fin,TH[b],s.pz); s.pg=torch.where(fin,~own,s.pg); s.ph=torch.where(fin,torch.where(own,2,3),s.ph); s.k=torch.where(fin,0,s.k); x=XB[b]; near=(s.r-x).abs()<=(s.r+S-x).abs(); man=torch.where(near,s.r,s.r+S); aim=man+.6*(x-man); s.gt=torch.where(fin,x.clamp(GMIN,GMAX),s.gt); s.rt=torch.where(fin,torch.where(near,aim,aim-S).clamp(RDMIN,RDMAX),s.rt)
        end=(s.ph>=2)&(s.k>=RESET)
        if end.any():
            s.ph=torch.where(end,0,s.ph); s.tr=torch.where(end,0,s.tr)
            for seg,cur in ((s.gs,s.g),(s.rs,s.r)): seg[0]=torch.where(end,cur,seg[0]); seg[1]=torch.where(end,cur,seg[1]); seg[2]=torch.where(end,torch.tensor(.01),seg[2]); seg[3]=torch.where(end,0.,seg[3]); seg[4]=torch.where(end,0.,seg[4])
        s.tr=torch.where((s.ph==0)&(s.tr>=CLOCK),0,s.tr)
    def alt_u(s):
        class V: pass
        v=V(); v.B=s.B; v.lag=s.lag; v.tr=s.tr; v.W=s.W; v.pz=s.pz; v.pg=s.pg; v.hg=0; v.ha=1; v.hist=lambda a,l: s.hist(0,l) if a==0 else act(s.hist(1,l)); return E.Env.shooter(v)[1]
    def cands(s,ix,isG):
        """Menschliche Grenzen: hoechstens 2 m/s und (Schwer) 15 m/s2, kuerzeste Fahrt 0,18 s; Leicht deutlich traeger"""
        n=len(ix); K=NC2; R=lambda:torch.rand(n,K); lv=s.lv[ix][:,None]; G=torch.where(R()<.24,torch.where(R()<.5,GMIN,GMAX),GMIN+R()*(GMAX-GMIN)); cur=(s.g if isG else s.r)[ix][:,None]; ho=torch.where(R()<.4,R()*.4,0.)
        to=G if isG else torch.where(R()<.5,G,G-S); d=(to-cur).abs(); tmin=torch.maximum(torch.maximum(.42-.24*lv,torch.sqrt(4*d/((4+11*lv)*1000*UMM))),2*d/VPEAK); r=R(); return torch.stack([to,tmin*(1+1.2*r*r),ho],-1)
    candf=E.Env.candf
    def ctx(s,ix,q9):
        x=s.sicht(-14)[ix]; v=s.sicht()[ix]            # eigene letzte Bewegung (frisch) und das, was der Schuetze gerade sieht
        with torch.no_grad(): e=(q9(v)/4).clamp(-1,1)
        t=s.tr[ix]*DT; idle=(s.ph[ix]<=1).float(); pause=torch.where(s.ph[ix]>=2,(RESET-s.k[ix])*DT,0.); g=s.g[ix]; ad=act(s.r)[ix]; op=torch.minimum((g[:,None]-XB).abs(),(ad[:,None]-XB).abs())-GH
        return torch.cat([idle[:,None],(t/5).clamp(max=2)[:,None]*idle[:,None],pause[:,None]/2,x,e,((g-CX)/80)[:,None],((ad-CX)/80)[:,None],((s.r[ix]-CX)/200)[:,None],(op/15).clamp(-1,1),s.mz[ix]*4,s.mf[ix]*2,s.mo[ix],s.mt[ix][:,None],(s.mn[ix]/20).clamp(max=1)[:,None],s.ml[ix]],1)
NCTX2=3+NQ+9+3+9+9+3+2+1+1+5
class Net2(torch.nn.Module):
    def __init__(s,h=96):
        super().__init__(); L=torch.nn.Linear; s.c1=L(NCTX2+1,h); s.f1=L(NCF+1,h); s.a2=L(2*h,h); s.a3=L(h,1); s.v1=L(NCTX2+1,h); s.v2=L(h,h); s.v3=L(h,1); torch.nn.init.zeros_(s.a3.weight); torch.nn.init.zeros_(s.a3.bias)
    def logits(s,c,f,g): 
        a=torch.tanh(s.c1(torch.cat([c,g[:,None]],1)))[:,None].expand(-1,f.shape[1],-1); b=torch.tanh(s.f1(torch.cat([f,g[:,None,None].expand(-1,f.shape[1],1)],-1))); return s.a3(torch.tanh(s.a2(torch.cat([a,b],-1))))[...,0]
    def value(s,c,g): return s.v3(torch.tanh(s.v2(torch.tanh(s.v1(torch.cat([c,g[:,None]],1))))))[:,0]

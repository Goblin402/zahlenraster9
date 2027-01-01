from sch import *
import pickle
from scipy.stats import fisher_exact
SZ=pickle.load(open('sz.pkl','rb')); HB=28.5; rng=np.random.default_rng(1)
def gd(j,T,x,t):
    g=np.interp(t,T,x[0 if j==0 else 5]); d=np.interp(t,T,x[1 if j==0 else 4]); return (g,d) if j==0 else (-g,-d-232)
fr=lambda g,d,x:np.minimum(np.minimum(abs(g-x),abs(d-x)),abs(d+232-x))-HB
ok=0
for j in(0,1):
    nm=('Tony','Nico')[j]; R=[z for z in SZ if z['j']==j]; X=[];print('==',nm)
    for z in R:
        T,x,F,B=szene(z['c']); xb=(z['xb'] if j==0 else -np.sign(0+1)*z['xb']); xb=xb if j==0 else -z['xb']; 
        xt=np.clip(xb,-85,85); g2,d2=gd(j,T,x,z['th']+.02); g3,d3=gd(j,T,x,z['th']+.035); a2=min(abs(d2-xt),abs(d2+232-xt))-HB; a1=abs(g3-xt)-HB; L=[float(fr(*gd(j,T,x,z['t0']-l),xt)) for l in(.3,.2,.1,0)]
        zn='L' if xb<-38 else 'R' if xb>38 else 'M'; z.update(zone=zn,xs=xt,frei=min(a1,a2),L=L); ok+=(min(a1,a2)>-6)==bool(z['tor']); print(f"{z['c']:7.1f} {'Tor ' if z['tor'] else 'halt'} {zn} {xb:+4.0f} 2er {a2:+4.0f} TW {a1:+4.0f} | Luft -.3/-.2/-.1/0 s",*[f'{v:+4.0f}' for v in L],'aus',round(z['back']))
    for q in 'LMR': m=[z for z in R if z['zone']==q]; print(q,sum(z['tor'] for z in m),len(m),'ausholen',[round(z['back']) for z in m])
    of=lambda i:np.mean([z['L'][i]>0 for z in R]); print('offen vor Rollen .2',of(1),'bei Rollbeginn',of(3),'bei Ankunft',np.mean([z['frei']>0 for z in R]),'rollen',np.median([z['th']-z['t0'] for z in R]),'Besitz',np.median([z['tb']-z['a'] for z in R]))
    # Zufall gleiche Ziele in gleicher Szene
    Z=[]
    for z in R:
        T,x,F,B=szene(z['c']); t=np.arange(max(T[0],z['a']),max(T[0]+.5,z['t0']-.05),1/60); Z.append(float((fr(*gd(j,T,x,t),z['xs'])>0).mean()))
    print('Zufall offen',np.mean(Z).round(2))
    # blind: Anteil freier Ziele
    al=[];ec={-85:[],0:[],85:[]}
    for z in R:
        T,x,F,B=szene(z['c']); t=np.arange(z['a'],z['t0'],1/60)
        if len(t)<30: continue
        g,d=gd(j,T,x,t); al.append(np.mean([(fr(g,d,q)>0).mean() for q in np.linspace(-85,85,35)])); [ec[q].append((fr(g,d,q)>0).mean()) for q in ec]
    print('Verteidigung frei gesamt',np.mean(al).round(2),{k:np.mean(v).round(2) for k,v in ec.items()})
print('Mess-Abgleich',ok,len(SZ)); pickle.dump(SZ,open('sz2.pkl','wb'))

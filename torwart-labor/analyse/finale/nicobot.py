"""Nico als Schuetze -> ../st/nico.json. s = Fuss, b = Ball (rollt nur gut halb so weit wie der Fuss). Aus Nicos Sicht (Bild um 180 Grad gedreht)."""
from sch import *
import pickle,json
SZ=[z for z in pickle.load(open('sz2.pkl','rb')) if z['j']==1]; Z={k:[] for k in 'LRM'}; H=[]; X={k:[] for k in 'LRM'}; I=lambda a:[int(round(float(v))) for v in a]; nt=0; sek=0; roll=[]
for z in SZ:
    T,x,F,B=szene(z['c']); s=-x[3]; ok=(B[:,0]==B[:,0])&(abs(B[:,1]-860)<16)&(abs(-B[:,0]-s)<32); th,t0=z['th'],z['t0']
    t=np.arange(t0,th+.004,1/60); m=ok&(T<=th+.001); bt=np.interp(t,T[m],-B[m,0]); st=np.interp(t,T,s); xb=-z['xb']; 
    # Ende: Ball wird am Trefferort losgeschickt
    if abs(bt[-1]-xb)>3: bt+=(xb-bt[-1])*np.linspace(0,1,len(bt))**2
    vb=(bt[-1]-bt[max(0,len(bt)-4)])/(min(3,len(bt)-1)/60); dr=float(np.clip(vb*.033,-32,32)); xg=float(np.clip(xb+dr,-88,88)); k='L' if xg<-38 else 'R' if xg>45 else 'M'; roll.append(len(t)-1); print(f"{z['c']:7.1f} {k} {'Tor' if z['tor'] else '   '} Fuss {st[0]:+.0f}->{st[-1]:+.0f} Ball {bt[0]:+.0f}->{xb:+.0f} ins Tor bei {xg:+.0f} Bilder {len(t)} Bahn {np.abs(np.diff(bt)).max()*.06:.2f} m/s")
    if 6<=len(t)<=16 and np.sign(bt[-1]-bt[0])==np.sign(st[-1]-st[0]): Z[k].append(dict(s=I(st),b=I(bt),t=[],dr=round(dr)))
    X[k].append(xg)
    # Halten
    on=ok&(T>=z['a'])&(T<=t0)&(abs(s)<75); i=np.flatnonzero(on)
    if len(i)<30: continue
    br=np.flatnonzero(np.diff(T[i])>.3)
    for u,w in zip(np.r_[0,br+1],np.r_[br,len(i)-1]):
        a,e=i[u],i[w]
        if T[e]-T[a]<1.2: continue
        t=np.arange(T[a],T[e],1/60); mm=np.flatnonzero(on[a:e+1])+a; S=np.interp(t,T,s); Bb=np.interp(t,T[mm],-B[mm,0]); Bb=np.median(np.stack([np.r_[Bb[0],Bb[:-1]],Bb,np.r_[Bb[1:],Bb[-1]]]),0)
        sek+=len(t)/60; H.append(dict(s=I(S),b=I(Bb),t=[]))
n=len(SZ); out=dict(ver='nico-1',spiele=['Spredeman - Wohlgemuth, Leonhart World Series, Finale'],schuesse=n,tore=sum(z['tor'] for z in SZ),Z={k:dict(anteil=round(len(X[k])/n,3),x=round(float(np.mean(X[k])),1),sd=round(float(np.std(X[k])),1),v=Z[k]) for k in 'LRM'},H=H,V=[])
json.dump(out,open('../st/nico.json','w'),separators=(',',':')); print({k:(v['anteil'],v['x'],v['sd'],len(v['v'])) for k,v in out['Z'].items()},'Halten',len(H),round(sek,1),'s, Umsetzer',nt,round(nt/sek,2),'/s rollen',np.median(roll)/60)

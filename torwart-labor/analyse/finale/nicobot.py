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
    if z['c'] not in(444.6,515.0,1618.0) and 6<=len(t)<=16 and np.sign(bt[-1]-bt[0])==np.sign(st[-1]-st[0]): Z[k].append(dict(s=I(st),b=I(bt),t=[],dr=round(dr)))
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
# ---- Tipper zur Seite: Fuss loest sich, Ball rollt frei, Fuss setzt neu auf ----
def stueck(c,a,e):
    z=[q for q in SZ if q['c']==c][0]; T,x,F,B=szene(c); ok=(B[:,0]==B[:,0])&(abs(B[:,1]-857)<22)&(abs(-B[:,0]+x[3])<75); t=np.arange(z['th']+a,z['th']+e+.004,1/60); S=np.interp(t,T,-x[3]); b=np.interp(t,T[ok],-B[ok,0]); b=np.convolve(np.r_[b[0],b,b[-1]],[.2,.6,.2],'valid'); v=np.abs(np.gradient(b))*60; tp=[]; k=1
    while k<len(v)-1:
        if v[k]>420 and v[k]>=v[max(0,k-4):k+5].max():
            j=k
            while j<len(v)-1 and v[j]>190: j+=1
            tp.append([max(0,j-6),j]); k=j+4
        else: k+=1
    return z,S,b,tp
T_=[]; V_=[]
for c,a in((444.6,-.31),(1618.0,-.29),(515.0,-.36)):                     # Tipper, sofort zurueck Richtung Mitte und Schuss
    z,S,b,tp=stueck(c,a,0); xb=-z['xb']; n_=len(b); b=b+(xb-b[-1])*np.clip((np.arange(n_)-(n_-4))/3,0,1); vb=(b[-1]-b[-5])/4*60; dr=int(round(np.clip(vb*.033,-32,32))); e=len(b)-5
    T_.append(dict(s=I(S),b=I(b),t=[q for q in tp if q[1]<=e][:1],dr=dr)); print('T',c,'Ball',I(b),'Fuss',I(S),'Tipp',T_[-1]['t'],'dr',dr)
for c,a in((409.7,-1.06),(732.9,-1.12),(769.4,-1.2)):                     # Tipper raus, liegen lassen, Tipper zurueck, dann weiter
    z,S,b,tp=stueck(c,a,z_e:=-(([q for q in SZ if q['c']==c][0]['th']-[q for q in SZ if q['c']==c][0]['t0'])+.0)); V_.append(dict(s=I(S),b=I(b),t=tp)); print('V',c,'Ball',I(b)[::3],'Tipp',tp,len(b))
n=len(SZ); out=dict(ver='nico-2',spiele=['Spredeman - Wohlgemuth, Leonhart World Series, Finale'],schuesse=n,tore=sum(z['tor'] for z in SZ),Z={k:dict(anteil=round(len(X[k])/n,3),x=round(float(np.mean(X[k])),1),sd=round(float(np.std(X[k])),1),v=Z[k]) for k in 'LRM'},H=H,V=V_)
nt=sum(1 for q in X['M']); out['Z']['M']['anteil']=.18; out['Z']['T']=dict(out['Z']['M'],v=T_); json.dump(out,open('../st/nico.json','w'),separators=(',',':')); print({k:(v['anteil'],v['x'],v['sd'],len(v['v'])) for k,v in out['Z'].items()},'Halten',len(H),round(sek,1),'s, Umsetzer',nt,round(nt/sek,2),'/s rollen',np.median(roll)/60)

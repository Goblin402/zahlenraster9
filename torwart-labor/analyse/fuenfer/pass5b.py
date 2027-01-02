import numpy as np,pickle
from halte import lade
Z=np.load('x5.npz'); SP=121.5
def kette(T,X,Y,i0,e,dur=1.0):
    """ab i0 nur glaubhafte Folgepunkte (<=6 m/s)"""
    o=[i0]
    for i in range(i0+1,e):
        if T[i]-T[i0]>dur: break
        if X[i]!=X[i]: continue
        d=np.hypot(X[i]-X[o[-1]],Y[i]-Y[o[-1]]); dt=T[i]-T[o[-1]]
        if d<=15+6500*dt and dt<.25: o.append(i)
    return o
EV=[];seen=[]
for k in range(12):
    T,x,q,F,B,S=lade(k); X5=Z[f'x{k}'].astype(float); X,Y=B[:,0],B[:,1]
    for a,e in S:
        for j,(own,opp,tgt) in enumerate(((675,525,375),(525,675,825))):
            s=-1 if j==0 else 1; d=(Y-own)*s; i=a
            while i<e:
                if d[i]==d[i] and 5<d[i]<58:
                    c=kette(T,X,Y,i,e,.75); dc=d[c]
                    # letzter Punkt in der Zone vor dem Abgang
                    u=next((n for n in range(1,len(c)) if dc[n]>=58),None)
                    if u==1:
                        vor=kette(T,X,Y,max(a,i-25),i+1,2) if True else []
                        # Besitz vorher: mind. 5 von 20 Bildern in Zone
                        w=np.arange(max(a,i-20),i+1); bes=np.sum((d[w]>-60)&(d[w]<58))
                        # Tempo ueber die ersten Punkte
                        m=[n for n in range(len(c)) if T[c[n]]-T[i]<=.1]; 
                        if bes>=6 and len(m)>=2:
                            mx=dc.max(); vy=(dc[m[-1]]-dc[0])/(T[c[m[-1]]]-T[i]); key=(round(T[i],1),j)
                            # Querung der Gegnerreihe bei d=150
                            z=next((n for n in range(1,len(c)) if dc[n]>=150),None); xq=None;tq=None
                            if z: f=(150-dc[z-1])/(dc[z]-dc[z-1]); xq=X[c[z-1]]+f*(X[c[z]]-X[c[z-1]]); tq=T[c[z-1]]+f*(T[c[z]]-T[c[z-1]])
                            o=dict(k=k,j=j,i=i,t=T[i],x0=X[i],mx=mx,vy=vy,xq=xq,dtq=None if tq is None else tq-T[i],end=(X[c[-1]],dc[-1]),anz=len(c),bahn=[(round(float(T[n]-T[i]),3),int(X[n]),int(Y[n])) for n in c[:16]])
                            opx=X5[0 if j==0 else 1]; owx=X5[1 if j==0 else 0]
                            o['opp0']=opx[i]; o['oppq']=np.interp(tq,T[a:e],opx[a:e]) if tq else None; o['own0']=owx[i]; w=max(a,i-9); o['vx']=(X[i]-X[w])/(T[i]-T[w]) if X[w]==X[w] and i>w else None
                            dr=[n for n in c if 265<d[n]<350]; o['dr']=bool(len(dr)>=4); o['cat']=X[dr[-1]] if dr else None
                            if not any(abs(o['t']-p['t'])<.4 and p['j']==j and p['k']==k for p in EV[-4:]) and not any(abs(o['t']-p['t'])<.3 and p['k']!=k and p['j']==j for p in EV[-60:]): EV.append(o)
                            i=c[-1]; 
                i+=1
pickle.dump(EV,open('ev5b.pkl','wb'))
f=lambda v:'-' if v is None else f'{v:.0f}'
if __name__=='__main__':
  for j in(0,1):
    E=[o for o in EV if o['j']==j and o['mx']>85]; print('TN'[j],len(E))
    for o in E:
        ab=None if o['xq'] is None else min(abs(o['xq']-(o['oppq']+n*SP)) for n in range(-2,3))
        print(o['k'],f"{o['t']:.2f}",'GEFANGEN' if o['dr'] else 'vorbei' if o['mx']>200 else 'BLOCK' if o['mx']<200 else '', f"x0 {f(o['x0'])} vx {f(o['vx'])} vy {f(o['vy'])} xq {f(o['xq'])} dtq {o['dtq'] and round(o['dtq'],3)} max {o['mx']:.0f} eig {f(o['own0'])} geg {f(o['opp0'])}->{f(o['oppq'])} abst {f(ab)} ende {f(o['end'][0])},{f(o['end'][1])} n{o['anz']}")

"""Ballbesitze beider Schuetzen: Fuss auf dem Ball (Tony: gruener Fuss kurz ueber der Stange; Nico: Ball bei y~861 sichtbar)"""
from halte import *
import pickle,warnings; warnings.filterwarnings('ignore')
def tony(k):
    T,x,q,F,B,S=lade(k); o=[]
    for a,e in S:
        up=F[a:e,0,0]; dn=F[a:e,0,1]; s=x[2,a:e]
        on=(up<=17)&(up>=9)&(dn>=55)&(np.abs(s)<100)          # Fuss fast senkrecht unten auf dem Ball
        fern=(B[a:e,0]==B[a:e,0])&((B[a:e,1]>420)&(B[a:e,1]<880)|(B[a:e,1]>880)&(B[a:e,1]<1000)&(B[a:e,0]>-60)|(B[a:e,1]<300)&(B[a:e,1]>215)&(abs(abs(B[a:e,0])-70)>6))
        on&=~fern; i=np.flatnonzero(on)+a
        if len(i)<20: continue
        br=np.flatnonzero(np.diff(T[i])>.45)
        for u,w in zip(np.r_[0,br+1],np.r_[br,len(i)-1]):
            if T[i[w]]-T[i[u]]>=.9 and on[i[u]-a:i[w]-a+1].mean()>.5: o.append((0,T[i[u]],T[i[w]]))
    return o
R=[]
for k in range(12):
    try: L=[(1,h['ta'],h['te']) for h in besitz(k) if h['j']==1]+tony(k)
    except Exception as ex: print(k,ex); continue
    T,x,q,F,B,S=lade(k)
    for j,a,b in sorted(L,key=lambda z:z[1]):
        r=2 if j==0 else 3; m=(T>b-.1)&(T<b+.45); s=x[r][(T>=a)&(T<=b)]; v=np.nanmax(np.abs(np.gradient(x[r][m],T[m]))) if m.sum()>4 else 0
        sg=[g for g in S if T[g[0]]<=b<=T[g[1]-1]+.01]; rest=T[sg[0][1]-1]-b if sg else 0
        bb=[(round(float(t-b),2),round(float(c[0])),round(float(c[1]))) for t,c in zip(T[m],B[m]) if c[0]==c[0]][:5]
        R.append((j,a,b)); print(('Tony','Nico')[j],f'{a:7.2f} {b:7.2f} {b-a:5.1f}s','s',np.nanpercentile(s,[2,50,98]).round().astype(int).tolist(),'vmax',round(float(v)),'Rest',round(float(rest),1),bb)
pickle.dump(R,open('such.pkl','wb')); print(len([r for r in R if r[0]==0]),len([r for r in R if r[0]==1]))

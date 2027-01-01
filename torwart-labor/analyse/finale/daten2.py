from sch import *
import pickle,json
SZ=[z for z in pickle.load(open('sz2.pkl','rb')) if z['j']==0]; R=lambda a:[round(float(v),1) for v in a]; TP=[]
def taps(z):
    """Fuss sicher oben: >=4 Bilder ueber 20 (Luecke 1 Bild ok) und die Stange bewegt sich dabei (>=7 mm); sonst ist es Messrauschen"""
    T,x,F,B=szene(z['c']); m=np.flatnonzero((T>=z['a'])&(T<=z['th'])); up=F[m,0,0]; t=T[m]; s=x[2][m]; L=(up>=20); i=0; o=[]
    while i<len(t):
        if L[i]:
            k=i
            while k<len(t) and (L[k] or (k+1<len(t) and L[k+1])): k+=1
            w=s[max(0,i-3):k+3]
            if k<len(t) and t[k]<z['th']-.05 and k-i>=4 and .05<t[k]-t[i]<.5 and np.ptp(w)>=7 and np.median(up[i:k])>=21 and np.max(abs(w))<80: o.append((t[i],t[k],s[max(0,i-2)],s[min(k+1,len(s)-1)],int(up[i:k].max())))
            i=k
        else: i+=1
    return o
for z in SZ: z['taps']=taps(z)
def st(z,a,e):
    T,x,F,B=szene(z['c']); t=np.arange(a,e+.004,1/60); return dict(s=R(np.interp(t,T,x[2])),t=[[int(round((p[0]-a)*60)),int(round((p[1]-a)*60))] for p in z['taps'] if p[0]>=a-.01 and p[1]<=e+.01])
if __name__=='__main__':
    sh=[];ho=[]
    for z in SZ:
        zn=z['zone']; tb,t0,th=z['tb'],z['t0'],z['th']
        o=dict(clip=f"fin{z['c']:.0f}",zone=zn,x=round(z['xb']),tor=bool(z['tor']),kurz=st(z,t0,th),ganz=st(z,tb,th)); lim=tb if zn!='L' else t0
        q=sorted([p[0] for p in z['taps'] if p[1]<=lim+.01 and th-p[1]<1.75])
        if q and zn!='M': o['vor']=st(z,max(z['a'],q[0]-.12),tb if zn=='R' else t0)
        sh.append(o); print(round(z['c'],1),zn,z['tor'],'kurz',len(o['kurz']['s']),'ganz',len(o['ganz']['s']),'vor',len(o['vor']['s']) if 'vor' in o else None,'Tipper',[(round(p[1]-th,2),round(p[2]),round(p[3])) for p in z['taps']])
        # Halten: ab wirklich unter dem Fuss
        a=z['a']; T,x,F,B=szene(z['c']); i=int(np.argmin(abs(T-a)))
        while T[i]<tb-.5 and not(np.all(F[i:i+12,0,0]<19) and abs(x[2][i])<95): i+=1
        if tb-T[i]>=1: ho.append(dict(clip=o['clip'],**st(z,T[i],tb)))
    json.dump(dict(spiel='Spredeman - Wohlgemuth, Leonhart World Series, Finale',schuesse=sh,halten=ho),open('wohlgemuth.json','w'),separators=(',',':')); print(len(sh),'Halten',len(ho),sum(len(h['s']) for h in ho)/60,'s Tipper',sum(len(h['t']) for h in ho), max(max(map(abs,h['s'])) for h in ho))

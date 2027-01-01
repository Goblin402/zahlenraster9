"""Tipper: Fuss hebt ab, Ball rollt, Fuss setzt wieder auf. Aus dem Bild (fuss.pkl), Klang aus der Tonspur (Ton laeuft ca. 45 ms nach)"""
import pickle,numpy as np
from stat_ import *
from ton import au,env
F=pickle.load(open('fuss.pkl','rb'))
def taps():
    out=[]
    for c,a,b,n,x in HO:
        f=[r[2] for r in F if r[0]==c and r[2][0,0]<=a+.3 and r[2][-1,0]>=b-.3][0]; m=(f[:,0]>=a)&(f[:,0]<=(Q[n]['th'] if n is not None else b)); t,up=f[m,0],f[m,1]; L=up>=18; i=0
        while i<len(t):
            if L[i]:
                k=i
                while k<len(t) and L[k]: k+=1
                if k<len(t) and (n is None or t[k]<Q[n]['th']-.05):
                    s0=float(np.interp(t[i]-.03,x['t'],x['s'])); s1=float(np.interp(t[k]+.02,x['t'],x['s'])); out.append(dict(clip=c,n=n,t0=float(t[i]),t1=float(t[k]),s0=round(s0),s1=round(s1),hoch=int(up[i:k].max()),rest=None if n is None else float(Q[n]['th']-t[k]),x=None if n is None else AB[n],a=a))
                i=k
            else: i+=1
    return out
if __name__=='__main__':
    T=taps(); pickle.dump(T,open('tipp.pkl','wb')); hz=sum(b-a for _,a,b,_,_ in HO); print(len(T),'Tipper in',round(hz),'s')
    for c,a,b,n,x in HO:
        q=[z for z in T if z['clip']==c and z['a']==a]; e=Q[n]['th'] if n is not None else b; print(c,n,AB[n] if n is not None else '-',f'{e-a:.1f}s',' '.join(f"{z['t1']-e:+.2f}({z['s0']}>{z['s1']})" for z in q))
    # Klang: Hochton-Huellkurve ausgerichtet am Aufsetzen
    for hb in((2000,12000),(300,2000)):
        M=[]
        for z in T:
            e=env(au(z['clip']),*hb); i=int(round(z['t1']/.005)); 
            if i>40 and i+60<len(e): M.append(e[i-40:i+60]-np.median(e[i-40:i]))
        M=np.array(M); print(hb,len(M),'Median-Huellkurve je 10 ms ab -50ms',np.median(M,0)[30:70:2].round(1))

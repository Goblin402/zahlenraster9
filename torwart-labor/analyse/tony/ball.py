import cv2,numpy as np,pickle
from fr import stream
from cal import proj
from scipy.optimize import least_squares
import seg
Q=np.load('calT.npy')
# clip, Trefferbild (ca.), Ausgang
S=[('t01',6.180,'Tor'),('t02',10.607,'Tor'),('t03',2.893,'Tor'),('t04',4.043,'Tor'),('t05',3.226,'Tor'),('t07',16.202,'Zweierreihe'),('t08',5.980,'Tor'),('t09',1.927,'Tor'),('t10',4.712,'Torwart'),('t10',9.313,'Torwart'),('t10',25.845,'Tor'),('t12',3.390,'Tor'),('t13',2.210,'Tor'),('t14',4.060,'Tor'),('t15',2.027,'Tor'),('t16',2.510,'Tor'),('t17',9.045,'Tor'),('t18',22.070,'Zweierreihe'),('t19',5.472,'Zweierreihe'),('t20',6.578,'Tor')]
def floor(u,v,z=17.5): return least_squares(lambda p:proj(Q,[(p[0],p[1],z)])[0]-[u,v],[0,300],x_scale=100).x
Dd={}
for x in seg.data(): Dd.setdefault(x['clip'],[]).append(x)
def ser(c,t):
    return min(Dd[c],key=lambda x:0 if x['t'][0]-.01<=t<=x['t'][-1]+.01 else 9)
if __name__=='__main__':
    out=[]
    for n,(c,th,aus) in enumerate(S):
        fr=[(t,f[80:400,980:1600]) for t,f in stream(c,th-.06,th+.16)]; bg=np.median(np.stack([f for t,f in fr]),0).astype(int); L=[]
        for t,f in fr:
            g=f.astype(int); d=(g-bg).sum(2); col=g.max(2)-g.min(2); green=(g[:,:,1]-g[:,:,2]>45)
            m=((d>60)&(g.min(2)>95)&(~green)).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); k,l,st,ce=cv2.connectedComponentsWithStats(m)
            b=[(st[i,4],i) for i in range(1,k) if st[i,4]>90 and 9<st[i,2]<70]
            r=None
            if b:
                a,i=max(b); ys,xs=np.where(l==i); y0,y1=ys.min(),ys.max(); top=xs[ys<=y0+4].mean();bot=xs[ys>=y1-4].mean()
                p,q=floor(top+980,y0+10+80),floor(bot+980,y1-10+80); r=(round(float(p[0])),round(float(p[1])),round(float(q[0])),round(float(q[1])))
            L.append((round(float(t),3),r))
        s=ser(c,th); print(n,c,aus,'3er bei Treffer',round(float(np.interp(th,s['t'],s['s']))),[z for z in L if z[1] and z[0]>th-.02][:7]); out.append(L)
    pickle.dump(out,open('ball.pkl','wb'))

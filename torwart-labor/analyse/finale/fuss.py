"""Ballnaehe und Fuss: fuer die Dreierreihe Tony (gruen, y=375) und Nico (schwarz, y=825) je Bild: Fuss hoch (gruen/dunkel oberhalb der Stange), Ball (weiss) in Zone um die Reihe"""
import sys,os; from tr import *
def one(k):
    z=np.load(W+f'/pos{k:02d}.npz'); T,x=z['T'],z['x']; v=cv2.VideoCapture(W+f'/v/f{k:02d}.mp4'); F=np.full((len(T),2,3),np.nan,np.float32); B=np.full((len(T),3),np.nan,np.float32)
    # Spielfeld entzerren: Boden z=17.5 -> Draufsicht 1 px = 2 mm, x -340..340, y 0..1200
    gx,gy=np.meshgrid(np.arange(-340,341,2.),np.arange(0,1201,2.)); M=P(np.c_[gx.ravel(),gy.ravel(),np.full(gx.size,17.5)]).astype(np.float32); MX2,MY2=M[:,0].reshape(gx.shape),M[:,1].reshape(gx.shape); n=0; prev=None
    while True:
        ok,f=v.read()
        if not ok: break
        if not np.isnan(x[0,n]):
            for j,(r,yr,far) in enumerate(((2,375,0),(3,825,1))):
                a=[]
                for q in(-186,0,186):
                    u=P([(x[r,n]+q,yr,Q[7])])[0]; cu,cv=int(round(u[0])),int(round(u[1])); h=70; b=f[max(0,cv-h):cv+h+1,max(0,cu-14):cu+15].astype(int)
                    if b.shape[0]<2*h+1 or b.shape[1]<20: a.append((0,0,0)); continue
                    m=(b[:,:,1]-b[:,:,2]>28)&(b[:,:,1]-b[:,:,0]>18)&(b[:,:,1]>110) if j==0 else b.max(2)<62
                    s=m.sum(1)>=6; z_=np.flatnonzero(s); a.append((h-z_.min() if len(z_) else 0,z_.max()-h if len(z_) else 0,s.sum()))
                F[n,j]=np.median(a,0)
            d=cv2.remap(f,MX2,MY2,cv2.INTER_LINEAR).astype(int); w=((d.min(2)>165)&(d.max(2)-d.min(2)<45)).astype(np.uint8); w=cv2.morphologyEx(w,cv2.MORPH_OPEN,np.ones((6,6),np.uint8)); c,l,st,ce=cv2.connectedComponentsWithStats(w); best=None
            for i in range(1,c):
                if 110<st[i,4]<520 and 7<st[i,2]<32 and 7<st[i,3]<32 and st[i,4]>.55*st[i,2]*st[i,3]:
                    X,Y=ce[i][0]*2-340,ce[i][1]*2
                    if abs(X)<325 and 20<Y<1180 and (best is None or st[i,4]>best[2]): best=(X,Y,st[i,4])
            if best: B[n]=best
        n+=1
    np.savez(W+f'/fb{k:02d}.npz',F=F,B=B); print(k,'Ball gesehen',round(float((~np.isnan(B[~np.isnan(x[0])][:,0])).mean()),2),flush=True)
if __name__=='__main__': one(int(sys.argv[1]))

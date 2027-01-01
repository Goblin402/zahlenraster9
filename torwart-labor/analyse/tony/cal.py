import numpy as np
from scipy.optimize import least_squares
W2=340.
def proj(p,X):
    f,rx,ry,rz,tx,ty,tz=p[:7]; X=np.asarray(X,float)*[1,-1,1]
    import cv2; R,_=cv2.Rodrigues(np.array([rx,ry,rz])); Y=X@R.T+np.array([tx,ty,tz]); return np.c_[f*Y[:,0]/Y[:,2]+1266,f*Y[:,1]/Y[:,2]+585]
# x: links->rechts im Bild, y: von der Torlinie zur Kamera, z: nach oben; Stange i bei y=75+150*i
def pts(d,H):
    X=[];U=[]
    for (k,u) in d:
        if k[0]=='rl': X.append((-W2,75+150*k[1],H))
        elif k[0]=='rr': X.append((W2,75+150*k[1],H))
        else: X.append(k)
        U.append(u)
    return np.array(X,float),np.array(U,float)
A=[(('rl',0),(1026.7,157.7)),(('rl',1),(1018.3,251.7)),(('rl',2),(1009.3,348.3)),(('rl',3),(1000,450.7)),(('rl',4),(990.7,558.3)),
   (('rr',0),(1566,155)),(('rr',1),(1570.7,248.3)),(('rr',2),(1576.7,346)),(('rr',3),(1581.7,449)),(('rr',4),(1587.3,557.3)),((-W2,0,0),(1035,179.3)),((W2,0,0),(1560,177.3)),((0,600,0),(1292.3,545.4))]
def fit(d):
    def r(q):
        X,U=pts(d,q[7]); return (proj(q,X)-U).ravel()
    best=None
    for f0 in(2500,4500):
        for a in(-1.9,-2.3,-2.7,1.9,2.4,3.0):
            s=least_squares(r,[f0,a,0,0,0,200*(1 if a<0 else 1),f0*.65,80],x_scale=[1000,.1,.1,.1,100,100,1000,10],loss='soft_l1',max_nfev=4000)
            if best is None or s.cost<best.cost: best=s
    return best
def xrod(q,i,u,H=None):
    """Bildspalte u auf Stange i -> x in mm"""
    H=q[7] if H is None else H; g=np.linspace(-420,420,1681); P=proj(q,np.c_[g,np.full(len(g),75+150*i),np.full(len(g),H)]); return np.interp(u,P[:,0],g)
if __name__=='__main__':
    s=fit(A); X,U=pts(A,s.x[7]); e=proj(s.x,X)-U; print(np.round(s.x,3),'rms',np.sqrt((e**2).mean()).round(2)); print(np.round(e,1).tolist()); q=s.x; np.save('calT.npy',q)
    c=lambda a:900+np.array(a)/2.6
    print('5er schwarz',np.diff(xrod(q,3,c([605,870,1138,1410,1682]))),'5er gruen',np.diff(xrod(q,4,c([338,612,888,1162,1437]))),'2er',np.diff(xrod(q,1,c([487,972]))),'3er',np.diff(xrod(q,2,c([660,1062,1466]))))
    print('px je mm Torwartstange',(proj(q,[(50,75,q[7])])-proj(q,[(-50,75,q[7])]))[0]/100)
    print('Tormitte: Pfosten innen', xrod(q,0,c([820,1245])), 'Anstosspunkt',)

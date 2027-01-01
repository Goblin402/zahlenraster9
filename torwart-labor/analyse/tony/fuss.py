"""Fuss hoch/runter: gruene Flaeche der 3 Stuermer oberhalb (zum Tor) und unterhalb der Stange, je Bild"""
import numpy as np,cv2,pickle
from multiprocessing import Pool
from fr import stream
from cal import proj
import seg
Q=np.load('calT.npy'); D=seg.data()
def one(k):
    x=D[k]; o=[]; it=0; T=x['t']
    for t,f in stream(x['clip'],T[0]-.002,T[-1]+.002):
        i=int(np.argmin(abs(T-t))); s=x['s'][i]; a=[]
        for q in(-186,0,186):
            u,v=proj(Q,[(s+q,375,Q[7])])[0]; u,v=int(round(u)),int(round(v)); b=f[v-62:v+63,u-20:u+21].astype(int); g=(b[:,:,1]-b[:,:,2]>28)&(b[:,:,1]-b[:,:,0]>18); r=g.sum(1)
            z=np.where(r>=6)[0]; a.append((62-z.min() if len(z) else 0, z.max()-62 if len(z) else 0, r[:44].sum(), r[81:].sum()))
        o.append((T[i],*np.median(a,0)))
    return x['clip'],T[0],np.array(o)
if __name__=='__main__':
    with Pool(2) as p: R=p.map(one,range(len(D)),chunksize=1)
    pickle.dump(R,open('fuss.pkl','wb')); print([len(r[2]) for r in R])

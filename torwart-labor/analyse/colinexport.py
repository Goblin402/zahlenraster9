import json,sys,numpy as np,labana
from colinmodel import *
def export(path,skip=None,lag=.25,l2=2.):
    L=labana.load('all.json'); use=[i for i in (4,5,6,7,8,9,10) if i!=skip]; D=[data(L[i],lag) for i in use]
    X=np.concatenate([d[0] for d in D]); Y=np.concatenate([d[1] for d in D]); w=fit(X,Y,l2)
    off=[[] for _ in range(NB)]
    for d in D:
        for n,tr,b,o in d[2]: off[b].append(round(float(o),3))
    json.dump(dict(w=[round(float(v),4) for v in w],lag=lag,bins=BINS.tolist(),cls=CLS.tolist(),th=TH.tolist(),tb=TB,off=off,names=NAMES),open(path,'w')); return w
if __name__=='__main__':
    w=export('colin.json'); 
    for n,v in sorted(zip(NAMES,w),key=lambda a:-abs(a[1])): print(f'{n:18s}{v:6.2f}')

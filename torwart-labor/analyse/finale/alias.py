import numpy as np,pickle
from halte import *
import warnings; warnings.filterwarnings('ignore')
SZ=pickle.load(open('sz2.pkl','rb'))
def segs(T,d,q):
    """Spruenge: >150 mm in 4 Bildern"""
    n=len(d); j=np.zeros(n,bool); D=np.abs(d[4:]-d[:-4]); k=np.flatnonzero(D>150)+2; c=[]
    for i in k:
        if c and i-c[-1][-1]<=2: c[-1].append(i)
        else: c.append([i])
    m=[int(np.mean(g)) for g in c]; b=[0]+m+[n]; return [(b[i],b[i+1]) for i in range(len(b)-1)]
if __name__=='__main__':
    for z in SZ:
        k=int(z['c']//180); T,x,q,F,B,S=lade(k); r=1 if z['j']==0 else 4; m=np.flatnonzero((T>=z['a'])&(T<=z['th']+.03)); s=segs(T[m],x[r][m],q[r][m])
        if len(s)>1: print(('NicoV','TonyV')[z['j']],z['c'],[(round(float(T[m[b-1]]-T[m[a]]),2),int(np.median(x[r][m[a:b]])),int(x[r][m[a]]),int(x[r][m[b-1]]),round(float(np.median(q[r][m[a:b]])),2)) for a,b in s])

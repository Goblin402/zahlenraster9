from halte import *
import warnings; warnings.filterwarnings('ignore')
t=np.arange(0,2062,1/30); X=np.full((6,len(t)),np.nan)
for k in range(12):
    T,x,q,F,B,S=lade(k)
    for a,e in S:
        m=(t>=T[a])&(t<=T[e-1])
        for i in range(6): X[i,m]=np.interp(t[m],T[a:e],x[i,a:e])
def suche(a,b,rate=1.):
    u=np.arange(a,b,1/30)
    best=[]
    for r in (1,.5,.75,.8,2/3.):
        n=int((b-a)*30*r); tt=a+np.arange(n)/30/r; Y=np.stack([np.interp(tt,t,np.nan_to_num(X[i])) for i in range(6)])
        W=np.lib.stride_tricks.sliding_window_view(np.nan_to_num(X,nan=999),n,axis=1); d=np.zeros(W.shape[1])
        for i in range(6): d+=np.abs(W[i]-Y[i]).mean(1)/6
        d[max(0,int((a-3)*30)):int((b+3)*30)]=999; j=int(d.argmin()); best.append((round(float(d[j]),1),r,round(j/30,1)))
    return min(best)
if __name__=='__main__':
    for a,b in((247.5,249.4),(200.3,202),(203.3,204.8),(241.3,243.1),(605.6,607.2),(771.8,773.5),(876.1,878.1),(880,881.3),(1165.4,1167),(1232.8,1234.5),(1376.1,1377.3),(1532.9,1534.8),(1651,1652.3),(1928,1930),(1960.3,1964.3),(1991.4,1993.6),(1997.5,1999.7),(1988.5,1990.2),(2011.2,2016.8),(2036.6,2041),(1919.5,1926),(95.4,96.3),(177,178.5),(1187-2,1187.2),(1612.8,1618),(1645,1651),(1157.1,1163)): print(a,b,*suche(a,b))

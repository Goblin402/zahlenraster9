from halte import *
import warnings; warnings.filterwarnings('ignore')
TY=[(78.117,0),(115.034,1),(178.567,1),(233.55,1),(358.40,0),(378.19,0),(393.484,1),(427.33,1),(556.583,0),(571.134,1),(715.55,1),(791.93,1),(853.1,1),(1136.48,1),(1187.25,0),(1328.13,1),(1648.99,1)]
NI=[(25.5,1),(62.1,1),(96.3,1),(133.7,1),(342.9,0),(409.7,1),(444.6,0),(481.7,1),(515.0,0),(657.15,0),(678.2,1),(732.9,0),(746.1,0),(769.4,1),(817.05,0),(831.5,1),(914.1,1),(976.9,1),(1163.0,1),(1250.3,0),(1309.4,1),(1499.0,1),(1593.7,1),(1618.0,1),(1926.1,1)]
CH={}
def szene(t):
    k=int(t//180)
    if k not in CH: CH[k]=lade(k)
    T,x,q,F,B,S=CH[k]; a,e=[z for z in S if T[z[0]]-.01<=t<=T[z[1]-1]+.01][0]; return T[a:e],x[:,a:e],F[a:e],B[a:e]
def treffer(j,c):
    """Trefferzeit genau, Ball-x beim Treffer, Rollbeginn, Ausholen"""
    T,x,F,B=szene(c); s=x[2 if j==0 else 3]; v=np.gradient(s,T)
    if j==0:
        m=np.flatnonzero((T>c-.07)&(T<c+.06)); up=F[m,0,0]; h=[i for i,u in zip(m,up) if u>=43]; i=h[0] if h else m[np.argmin(abs(T[m]-c))]; th=T[min(i+1,len(T)-1)]
        if c in(1328.13,1648.99): p=np.flatnonzero((T>c-.12)&(T<c+.08)); th=T[p[np.argmax(abs(s[p]))]]
    else:
        m=np.flatnonzero((T>c-.25)&(T<c+.2)); on=[i for i in m if B[i,0]==B[i,0] and 830<B[i,1]<872 and abs(B[i,0]-s[i])<32]; 
        i=on[-1]; th=T[min(i+1,len(T)-1)]
    ih=int(np.argmin(abs(T-th))); k=np.flatnonzero((T>th-.2)&(T<=th)); pk=k[np.argmax(abs(s[k]))] if abs(s[ih])>40 else k[-1]; k=k[k<=pk]; z=k[np.argmax(abs(v[k]))]; sg=np.sign(v[z]); i=z
    while i>0 and v[i]*sg>100: i-=1
    a=i
    while a>0 and abs(v[a])<100 and T[i]-T[a]<.05: a-=1
    b=a
    while b>0 and v[b]*sg<-60: b-=1
    back=(s[b]-s[i])*sg; xb=float(s[ih]) if j==0 else float(np.nanmedian(B[max(0,ih-2):ih,0]))
    return dict(th=float(th),t0=float(T[i]),tb=float(T[b]) if back>8 else float(T[i]),s0=float(s[i]),sh=float(s[ih]),xb=xb,back=float(back),v=float(abs(v[z])/1000),sg=int(sg))
def start(j,c,t0):
    """Anfang des Ballbesitzes: rueckwaerts bis Ball woanders oder Stange am Rand"""
    T,x,F,B=szene(c); s=x[2 if j==0 else 3]; i=int(np.argmin(abs(T-t0))); n=0; y0=345 if j==0 else 861
    while i>0:
        b=B[i]; d=np.min(np.abs(b[0]-(s[i]+np.array([-186,0,186])))) if b[0]==b[0] else 0
        st=b[0]!=b[0] or (880<b[1]<930) or b[1]<140 or b[1]>1035 or abs(b[1]-270)<5
        weg=(not st and not(abs(b[1]-y0)<26 and d<48)) if j==0 else (b[0]!=b[0] or not(abs(b[1]-y0)<28 and d<48) )
        if j==1 and st and b[0]==b[0]: weg=True
        n=n+1 if weg or abs(s[i])>95 else 0
        if n>=(4 if j==0 else 12): return float(T[i+n])
        i-=1
    return float(T[0])
if __name__=='__main__':
    for j,L in((0,TY),(1,NI)):
        for c,g in L:
            r=treffer(j,c); a=start(j,c,r['tb']); sz=1 if j==0 else -1
            print(('Tony','Nico')[j],f"{c:7.1f} {'Tor ' if g else 'halt'} th {r['th']:.3f} Ballbesitz {r['tb']-a:4.1f}s  Start {sz*r['s0']:+4.0f} -> Ball {sz*r['xb']:+4.0f} (3er {sz*r['sh']:+4.0f}) rollen {1000*(r['th']-r['t0']):3.0f} ms aus {r['back']:+3.0f} v {r['v']:.1f}")

from shots import *
rng=np.random.default_rng(2)
Q=[start(n) for n in range(20)]
def holds():
    out=[]
    for h in HOLD:
        c,a,n=h[:3]; b=Q[n]['tb']-.02 if n is not None else h[3]; x=ser(c,a+.05); out.append((c,a,b,n,x))
    return out
HO=holds()
def P(x,t): return [np.interp(t,x['t'],x[k]) for k in 'gds']
def fv(g,d,x): return np.minimum(np.minimum(abs(g-x),abs(d-x)),abs(d+232-x))-HB
if __name__=='__main__':
    print('Haltezeit gesamt',sum(b-a for c,a,b,n,x in HO),'laengste',max(b-a for c,a,b,n,x in HO))
    lags=np.arange(.8,-.2,-.05); A=np.full((20,len(lags)),np.nan)
    for n in range(20):
        c,th,_=S[n];x=ser(c,th)
        for j,l in enumerate(lags):
            t=Q[n]['t0']-l
            if t<x['t'][0]: continue
            g,d,_=P(x,t); A[n,j]=fv(g,d,AB[n])
    op=(A>0).astype(float); op[np.isnan(A)]=np.nan
    # Zufall: gleiche Ziele, beliebige Momente
    T=[];W=[]
    for c,a,b,n,x in HO:
        t=np.arange(a,b,1/60); T.append((x,t))
    def base(xb): return np.concatenate([fv(*P(x,t)[:2],xb) for x,t in T])
    B={xb:base(xb) for xb in set(AB)}; bo=np.mean([ (B[xb]>0).mean() for xb in AB]); print('Zufall offen',bo.round(2),'mittlere Luft',np.mean([B[x].mean() for x in AB]).round(1))
    R=np.array([[ (rng.choice(B[xb])>0) for xb in AB] for _ in range(4000)]).mean(1); print('Zufall 5-95%',np.percentile(R,[5,95]))
    for j,l in enumerate(lags): print(f'{-l:+.2f}s offen {np.nanmean(op[:,j]):.2f} Luft {np.nanmean(A[:,j]):+.0f} | L {np.nanmean(op[[i for i in range(20) if AB[i]<-50],j]):.2f} R {np.nanmean(op[[i for i in range(20) if AB[i]>50],j]):.2f}')
    # offen links/rechts/Mitte insgesamt
    for xb in(-78,-40,0,40,68): b=base(xb); print('Ziel',xb,'offen',(b>0).mean().round(2))
    # bedingt: offen -> wie lange bleibt offen
    for xb in(-78,0,68):
        L=[]
        for x,t in T:
            o=fv(*P(x,t)[:2],xb)>0; i=0
            while i<len(o):
                if o[i]:
                    k=i
                    while k<len(o) and o[k]: k+=1
                    if i>0 and k<len(o): L.append((k-i)/60)
                    i=k
                else: i+=1
        L=np.array(L); print('Luecke bei',xb,'Anzahl',len(L),'Dauer median',np.median(L).round(2),'>0,2s',(L>.2).mean().round(2),'>0,4',(L>.4).mean().round(2))
    # Alter der Luecke beim Start
    print('Alter der Luecke bei Ballstart (s), Rest nach Start, n: ')
    for n in range(20):
        c,th,_=S[n];x=ser(c,th);t0=Q[n]['t0'];t=np.arange(max(x['t'][0],t0-3),t0+.25,1/60);o=fv(*P(x,t)[:2],AB[n])>0; i=int(np.argmin(abs(t-t0)))
        k=i
        if o[i]:
            while k>0 and o[k-1]: k-=1
            m=i
            while m<len(t)-1 and o[m+1]: m+=1
            print(n,c,AB[n],'offen seit',round(t0-t[k],2),'bis',round(t[m]-t0,2))
        else:
            m=i
            while m<len(t)-1 and not o[m]: m+=1
            print(n,c,AB[n],'ZU, geht auf in',round(t[m]-t0,2))

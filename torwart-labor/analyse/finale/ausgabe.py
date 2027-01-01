from sch import *
import json,pickle
SU=pickle.load(open('such2.pkl','rb'))
def anf(j,c,r):
    a=start(j,c,r['tb'])
    for jj,u,w in SU:
        if jj==j and u<r['tb'] and w>r['tb']-1.2 and u<a: a=u
    T,*_=szene(c); return max(a,float(T[0]))
def med(v): 
    w=np.pad(v,1,mode='edge'); return np.median(np.stack([w[:-2],w[1:-1],w[2:]]),0)
def rhy(name,k,c,j,a,b):
    T,x,F,B=szene(c); t=np.arange(a,b,1/60); g=np.interp(t,T,med(x[0 if j==0 else 5])); d=np.interp(t,T,med(x[1 if j==0 else 4]))
    if j==1: g,d=-g,-d-232
    g=np.clip(g,-77,77); d=np.clip(d,-301,69); f=lambda v:[int(round((q*1.0731707+330)*10)) for q in v]
    return dict(id=k,name=name,dur=len(t)/60,imported=True,t=[int(round(i*1000/60)) for i in range(len(t))],g=f(g),d=f(d))
OUT={}
SZ=[]
for j,L,who,pre in((0,TY,'Nico gegen Tony','nt'),(1,NI,'Tony Torwart','tn')):
    R=[];n=0
    for c,g in L:
        r=treffer(j,c); a=anf(j,c,r); SZ.append(dict(j=j,c=c,tor=g,a=a,**r)); b=r['th']+.03
        if b-a<3: continue
        n+=1; R.append(rhy(f"{who} {n} vor {'Tor' if g else 'Parade'}",f'{pre}{n}',c,j,a,b))
    OUT[j]=R; print(who,[(r['name'].split(' ',3)[-1] if j==0 else r['name'],round(r['dur'],1),min(r['g']),max(r['g']),min(r['d']),max(r['d'])) for r in R])
pickle.dump(SZ,open('sz.pkl','wb')); json.dump(OUT[0],open('nico_rhy.json','w')); json.dump(OUT[1],open('tony_rhy.json','w'))

"""Verteidigungsspuren in mm um die Tormitte, 60 Hz. d = linke Zweier-Puppe, rechte = d+232."""
import json,numpy as np,sys
U=220/205; GM=77.; DMIN,DMAX=-301.,69.
def _r(r):
    t=np.arange(0,r['t'][-1]/1000,1/60); T=np.array(r['t'])/1000
    return np.clip((np.interp(t,T,np.array(r['g'])/10)-330)/U,-GM,GM),np.clip((np.interp(t,T,np.array(r['d'])/10)-330)/U,DMIN,DMAX)
def load():
    R=json.load(open('/home/claude/tf/rhy.json')); F=json.load(open('/home/claude/tf/nico/finale.json'))
    return [(r['name'].strip(),)+_r(r) for r in R],[(r['name'],)+_r(r) for r in F]
# ---- Schuss wie im Labor: Ziehen bis 0,72 m/s mit 9,6 m/s², mind. 0,06 s; Flug 5200 Einheiten/s
VP,ACC,TMIN=720.,9600.,.06
def slide(dx):
    d=np.abs(dx); r=VP*VP/(2*ACC); return np.maximum(TMIN,np.where(d<r,np.sqrt(2*d/ACC),VP/ACC+(d-r)/VP))
HB=28.5; AIM=85.; NB=31; XB=np.linspace(-AIM,AIM,NB)
def synth(rng,T=20.):
    """zufaellige Daumenfahrten: Zuege mit Pausen, mal Zappeln, mal Koeder-Stillstand"""
    n=int(T*60); out=[]
    for lo,hi in((-GM,GM),(DMIN,DMAX)):
        x=[rng.uniform(max(lo,-150),hi)]; sty=rng.integers(3)
        while len(x)<n:
            if rng.random()<.25: sty=rng.integers(3)
            c=x[-1]
            if lo==DMIN and rng.random()<.12: to=c-232 if c>-60 else c+232
            elif sty==0: to=c+rng.normal(0,35)
            else: to=rng.uniform(-GM,GM)+(-232 if lo==DMIN and c<-150 else 0) if rng.random()<.8 else rng.choice([lo,hi])
            to=float(np.clip(to,lo,hi)); v=rng.uniform(300,1500)*(1.3 if sty==0 else 1); m=max(3,int(60*abs(to-c)/v*1.5)); u=np.arange(1,m+1)/m; x+=list(c+(to-c)*(u*u*(3-2*u)))
            if rng.random()<(.15 if sty==0 else .5): x+=[x[-1]]*int(60*rng.exponential(.25 if sty!=2 else .5))
        out.append(np.array(x[:n]))
    return out
def warp(x,f): n=len(x); return np.interp(np.arange(0,n-1,f),np.arange(n),x)
def mirror(g,d): return -g,-(d+232)

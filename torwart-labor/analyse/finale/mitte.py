import cv2,numpy as np,subprocess,sys
from sch import *
def frames(t0,t1):
    k=int(t0//180); import os
    f=f'v/f{k:02d}.mp4' if k==0 else f'c/c{k:02d}.mp4'
    p=sorted(float(x.strip(',')) for x in subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','packet=pts_time','-of','csv=p=0',f],capture_output=True,text=True).stdout.split()); v=cv2.VideoCapture(f); o=[]
    for t in p:
        ok,im=v.read()
        if not ok: break
        if t0<=t+180*k<=t1: o.append((t+180*k,im))
    return o
def zeile(j,c,n=15,dt=(-.2,.06)):
    r=treffer(j,c); th=r['th']; o=frames(th+dt[0],th+dt[1]); T,x,F,B=szene(c); R=[]
    for t,im in o[-n:]:
        i=int(np.argmin(abs(T-t))); u=540+0; xm=None
        cx={0:int(430+x[2][i]*0),1:430}[j]; y=(215,370) if j==0 else (600,745); a=im[y[0]:y[1],300:560]; a=cv2.resize(a,(195,int((y[1]-y[0])*.75))); cv2.putText(a,f'{(t-th)*1000:+.0f}',(3,13),0,.42,(0,255,255),1); R.append(a)
    while len(R)<n: R.append(R[0]*0)
    cv2.putText(R[0],f'{"TN"[j]} {c:.0f}',(3,30),0,.42,(0,255,255),1); return np.hstack(R[:n])
if __name__=='__main__':
    for nm,L in(('T',[(0,115.034),(0,378.19),(0,556.583),(0,178.567)]),('N',[(1,25.5),(1,133.7),(1,817.05),(1,976.9),(1,1250.3),(1,96.3)])):
        Z=[]
        for j,c in L:
            try: Z.append(zeile(j,c,13))
            except Exception as e: print(j,c,e)
        cv2.imwrite(f'/tmp/mi{nm}.jpg',np.vstack(Z))

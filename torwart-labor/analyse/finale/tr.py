"""Streifen je Stange (0 TW Nico,1 2er Nico,2 3er Tony,5 3er Nico,6 2er Tony,7 TW Tony) + Spielkamera ja/nein + grobe Ballsuche"""
import sys,os; W=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,W)
import numpy as np,cv2,pickle,subprocess
from cal import proj
Q=np.load(W+'/calT.npy'); H=np.load(W+'/H.npy'); ROD=[0,1,2,5,6,7]; XG=np.arange(-335,336,1.0)
def P(X): return cv2.perspectiveTransform(proj(Q,X).astype(np.float64)[:,None],H)[:,0]
MAP=[P(np.c_[XG,np.full(len(XG),75+150*i),np.full(len(XG),Q[7])]).astype(np.float32) for i in ROD]
HALF=[4.5 if k<3 else 6 for k in range(6)]
MX=np.stack([np.stack([m[:,0] for _ in range(7)]) for m in MAP]).reshape(-1,671); MY=np.stack([np.stack([m[:,1]+d for d in np.linspace(-h,h,7)]) for m,h in zip(MAP,HALF)]).reshape(-1,671).astype(np.float32)
ref=cv2.cvtColor(cv2.imread(W+'/a.png'),cv2.COLOR_BGR2GRAY)
PA=[(930,60,60,200),(930,520,60,200),(905,290,55,220),(85,330,40,170)]
def good(g):
    r=[]
    for y,x,h,w in PA: a=g[y:y+h,x:x+w].astype(float).ravel();b=ref[y:y+h,x:x+w].astype(float).ravel(); r.append(np.corrcoef(a,b)[0,1] if a.std()>1 else 0)
    return float(np.median(r))
def one(k):
    f=W+f'/v/f{k:02d}.mp4'; o=W+f'/raw{k:02d}.npz'
    if os.path.exists(o): return k
    pts=np.array(sorted(float(x.strip(',')) for x in subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','packet=pts_time','-of','csv=p=0',f],capture_output=True,text=True).stdout.split()))
    v=cv2.VideoCapture(f); T=[];S=[];G=[]; i=0
    while True:
        ok,im=v.read()
        if not ok: break
        q=good(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)); G.append(q)
        s=cv2.remap(im,MX,MY,cv2.INTER_LINEAR).reshape(6,7,671,3).astype(np.float32).mean(1); b,g,r=s[...,0],s[...,1],s[...,2]
        S.append(np.stack([(b+g+r)/3,np.clip(g-(r+b)/2+100,0,255)],-1).round().astype(np.uint8)); T.append(pts[i]+180*k); i+=1
    np.savez(o,T=np.array(T),S=np.array(S),G=np.array(G)); print(k,len(T),len(pts),'Spielkamera',round(float((np.array(G)>.8).mean()),2),flush=True); return k
if __name__=='__main__':
    import time; t=time.time(); one(int(sys.argv[1])); print(round(time.time()-t),'s')

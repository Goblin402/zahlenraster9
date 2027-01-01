import numpy as np,cv2,sys,pickle
sys.path.insert(0,'/home/claude/tf/tony')
from cal import proj,xrod
from fr import stream
from multiprocessing import Pool
Q=np.load('/home/claude/tf/tony/calT.npy'); XG=np.arange(-335,336,1.0)
MAP=[proj(Q,np.c_[XG,np.full(len(XG),75+150*i),np.full(len(XG),Q[7])]).astype(np.float32) for i in range(3)]
def strip(f,i,half=6):
    P=MAP[i]; return np.mean([cv2.remap(f,P[:,0][None],(P[:,1]+d)[None].astype(np.float32),cv2.INTER_LINEAR)[0] for d in np.linspace(-half,half,7)],0)
def feat(s): b,g,r=s.T; gray=(b+g+r)/3; return np.stack([gray,1.5*(g-(r+b)/2)],1)
ref=cv2.cvtColor(cv2.imread('/home/claude/tf/tony/ref.png'),cv2.COLOR_BGR2GRAY)
PA=[(560,1000,60,80),(95,985,60,50),(560,1560,60,60),(95,1200,40,200)]
def good(f):
    g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); r=[]
    for y,x,h,w in PA: a=g[y:y+h,x:x+w].astype(float).ravel();b=ref[y:y+h,x:x+w].astype(float).ravel(); r.append(np.corrcoef(a,b)[0,1] if a.std()>1 else 0)
    return float(np.median(r)),float(g[300:1000,1000:1560].mean())
def one(c):
    T=[];S=[];G=[];pr=None;D=[]
    for t,f in stream(c):
        T.append(t);S.append(np.stack([feat(strip(f,i)) for i in range(3)]).astype(np.float32));G.append(good(f))
        q=cv2.resize(f[80:1160,960:1620],(165,270),interpolation=cv2.INTER_AREA).astype(np.int16); D.append(0 if pr is None else float(np.abs(q-pr).mean())); pr=q
    return c,np.array(T),np.array(S),np.array(G),np.array(D)
if __name__=='__main__':
    with Pool(4) as p: R=p.map(one,[f't{i:02d}' for i in range(1,21)],chunksize=1)
    pickle.dump(R,open('raw.pkl','wb'))
    for c,T,S,G,D in R:
        ok=(G[:,0]>.75); k=np.where(np.diff(np.r_[0,ok*1,0]))[0]; print(c,len(T),[(round(T[a],2),round(T[b-1],2)) for a,b in zip(k[::2],k[1::2]) if b-a>10],'dup',round(float((D<.05).mean()),2),'hell',np.percentile(G[:,1],[5,50]).round())

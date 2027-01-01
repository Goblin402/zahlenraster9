import pickle,numpy as np,os
os.chdir('/home/claude/tf/tony')
SEG,tt,sg,out=pickle.load(open('pos.pkl','rb')); OFF=(8,6,.5)
def data():
    D=[]
    for n,(c,a,b) in enumerate(SEG):
        k=sg==n; D.append(dict(clip=c,t=tt[k],g=out[0][0][k]+OFF[0],d=out[1][0][k]+OFF[1],s=out[2][0][k]+OFF[2],q=np.stack([out[i][1][k] for i in range(3)])))
    return D
if __name__=='__main__':
    for x in data():
        v=np.abs(np.gradient(x['s'],x['t'])); f=np.where(v>700)[0]; gr=np.split(f,np.where(np.diff(f)>6)[0]+1) if len(f) else []
        print(x['clip'],[(float(x['t'][h[0]].round(2)),round(float(x['s'][h[0]])),round(float(x['s'][h[-1]]))) for h in gr])

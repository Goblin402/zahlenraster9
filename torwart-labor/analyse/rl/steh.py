import sys; sys.path.insert(0,'/home/claude/tf')
import glob,numpy as np,pandas as pd; from ahnung import *; import labana
R=[];ST=[]
for f in glob.glob(sys.argv[1]):
    S=labana.load(f)[0]; t=labana.shots_table(S); sg=stillzeit(S.g,S.t); sd=stillzeit(S.d1,S.t); i=np.searchsorted(S.t,t.t.values)-1; t['sg']=sg[i]; t['sd']=sd[i]; R.append(t); ST.append([(sg>.5).mean(),(sg>1).mean(),(np.minimum(sg,sd)>.3).mean(),(S.g>385).mean(),(S.g<275).mean()])
R=pd.concat(R); print('Anteil Zeit: Torwart steht>.5s, >1s, beide>.3s, rechts, links',np.mean(ST,0).round(2))
for a,b in ((0,.05),(.05,.3),(.3,.6),(.6,1),(1,3)): q=R[(R.sg>=a)&(R.sg<b)]; p=R[(R.sd>=a)&(R.sd<b)]; print(f'Torwart steht {a}-{b}: {len(q)} {q.goal.mean():.2f} | Zweier steht: {len(p)} {p.goal.mean():.2f}')
fz=np.array([0,.08,.2,.35,.5,.65,.8,.92,1.]); z=np.abs(R.fx.values[:,None]-fz).argmin(1); print('Zone Anteil',np.bincount(z,minlength=9),'Quote',[round(R.goal.values[z==k].mean(),2) for k in range(9)])

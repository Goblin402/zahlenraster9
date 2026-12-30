import glob,labana,numpy as np,pandas as pd
from vergleich import R,stats
def ld(p):
    f=sorted(glob.glob(p)); assert f,p; return pd.concat([labana.shots_table(labana.load(x)[0]).assign(s=x) for x in f],ignore_index=True)
Z=ld('sims/zufall_40m_d0_k_L_E_70?.json'),ld('sims/zufall_40m_d2_k_L_E_71?.json')
ks=['Quote','Anteil ecke','Anteil mitte','offen beim Tippen','<0.6s','t50','gleiche Seite n Parade']; E=[];Ez=[];W=[]
for i in (6,7,8,9,10):
    a=stats(R[R.s==i]); b=stats(ld(f'sims/dc_40m_d{0 if i<9 else 2}_k_L_E_{i}0[12].json')); c=stats(Z[0 if i<9 else 1]); print(i,a['Schuesse'],' | '.join(f"{k} {a[k]:.2f}/{b[k]:.2f}" for k in ks)); E.append([b[k]-a[k] for k in ks]);Ez.append([c[k]-a[k] for k in ks]);W.append([a['Quote'],b['Quote'],c['Quote'],a['Schuesse']])
W=np.array(W);n=W[:,3];print('Quote gewichtet echt %.3f digital(ungesehen) %.3f zufall %.3f'%tuple((W[:,j]*n).sum()/n.sum() for j in range(3))); print('mittl. Abweichung digital',dict(zip(ks,np.abs(E).mean(0).round(2))));print('zufall',dict(zip(ks,np.abs(Ez).mean(0).round(2))))

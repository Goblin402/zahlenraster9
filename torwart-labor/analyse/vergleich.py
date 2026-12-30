import glob,labana,labstats,numpy as np,pandas as pd,json
R=pd.read_pickle('R.pkl'); R['goal']=R.goal2
def ld(p): return pd.concat([labana.shots_table(labana.load(f)[0]).assign(s=f) for f in sorted(glob.glob(p))],ignore_index=True)
B={'leicht':ld('sims/dc_40m_d0_k_L_E_30?.json'),'schwer':ld('sims/dc_40m_d2_k_L_E_40?.json')}
A={'leicht':R[R.s<9],'schwer':R[R.s>=9]}
z=lambda f:np.select([f<1/3,f<2/3],[0,1],2)
def stats(D):
    e=(D.fx<.02)|(D.fx>.98); m=(D.fx>.33)&(D.fx<.67); h=~e&~m&((D.fx>.12)&(D.fx<.88)); D=D.copy(); D['z']=z(D.fx); D['pz']=D.groupby('s').z.shift(); D['pg']=D.groupby('s').goal.shift(); q=D[(D.pg==False)&D.pz.notna()]; g=D[(D.pg==True)&D.pz.notna()]
    return {'Schuesse':len(D),'Quote':D.goal.mean(),'Quote ecke':D.goal[e].mean(),'Quote mitte':D.goal[m].mean(),'Quote dazw':D.goal[~e&~m].mean(),'Anteil ecke':e.mean(),'Anteil mitte':m.mean(),'Anteil links':(D.z==0).mean(),'Anteil rechts':(D.z==2).mean(),'offen beim Tippen':D.open_at_tap.mean(),'Quote offen':D.goal[D.open_at_tap].mean(),'Quote zu':D.goal[~D.open_at_tap].mean(),'<0.6s':(D.t_ready<.6).mean(),'t25':D.t_ready.quantile(.25),'t50':D.t_ready.median(),'t75':D.t_ready.quantile(.75),'gleiche Seite n Parade':(q.z==q.pz).mean(),'gleiche Seite n Tor':(g.z==g.pz).mean()}
T={}
for k in A: T['echt '+k]=stats(A[k]); T['digital '+k]=stats(B[k])
w=[len(A['leicht']),len(A['schwer'])]; T['echt']=stats(R); T['digital']={k:(T['digital leicht'][k]*w[0]+T['digital schwer'][k]*w[1])/sum(w) for k in T['echt']}; T=pd.DataFrame(T); print(T.round(2).to_string()); T.to_pickle('vgl.pkl')

"""Ein Spiel -> daten/<name>.json (Rohdaten von Tony: Schuesse, Haltezeiten, Tipper; 60 Bilder/s, mm um die Tormitte).
Neue Clips: track, run2, ball, shots, fuss, tipp laufen lassen, hier exportieren, dann mkbot.py."""
from stat_ import *
import json,pickle
TP=pickle.load(open('tipp.pkl','rb')); R=lambda a:[round(float(v),1) for v in a]
def stueck(c,x,a,e):
    t=np.arange(a,e+.004,1/60); return dict(s=R(np.interp(t,x['t'],x['s'])),t=[[int(round((z['t0']-a)*60)),int(round((z['t1']-a)*60))] for z in TP if z['clip']==c and z['t0']>=a-.01 and z['t1']<=e+.01])
sh=[];ho=[]
for n in range(20):
    c,th,aus=S[n];x=ser(c,th);tb,t0=Q[n]['tb'],Q[n]['t0']; z='L' if AB[n]<-50 else 'R' if AB[n]>50 else 'M'
    o=dict(clip=c,zone=z,x=AB[n],tor=aus=='Tor',kurz=stueck(c,x,t0,th),ganz=stueck(c,x,tb,th))
    q=sorted([v['t0'] for v in TP if v['clip']==c and v['n']==n and v['t1']<=(tb if z!='L' else t0)+.01 and th-v['t1']<1.75])
    if q and z!='M': o['vor']=stueck(c,x,max(x['t'][0],q[0]-.12),tb if z=='R' else t0)
    sh.append(o)
for c,a,b,n,x in HO:
    if b-a>=1: ho.append(dict(clip=c,**stueck(c,x,a,b)))
json.dump(dict(spiel='Spredeman - Salzgeber, Leonhart World Series, Viertelfinale',schuesse=sh,halten=ho),open('daten/salzgeber.json','w'),separators=(',',':'))
print(len(sh),'Schuesse, Tipper in Haltezeiten',sum(len(h['t']) for h in ho),'Vorlauf',[(o['clip'],o['zone'],len(o['vor']['s']),o['vor']['t']) for o in sh if 'vor' in o],'M',[(o['ganz']['t'],len(o['ganz']['s'])) for o in sh if o['zone']=='M'])

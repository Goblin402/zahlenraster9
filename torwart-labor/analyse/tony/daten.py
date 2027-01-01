"""Ein Spiel -> daten/<name>.json (Rohdaten von Tony: Schuesse und Haltezeiten, 60 Bilder/s, mm um die Tormitte).
Neue Clips: Pipeline (track, run2, ball, shots) laufen lassen, hier exportieren, dann mkbot.py."""
from stat_ import *
import json
R=lambda a:[round(float(v),1) for v in a]
sh=[];ho=[]
for n in range(20):
    c,th,aus=S[n];x=ser(c,th);tb,t0=Q[n]['tb'],Q[n]['t0']; f=lambda a:R(np.interp(np.arange(a,th+.004,1/60),x['t'],x['s']))
    z='L' if AB[n]<-50 else 'R' if AB[n]>50 else 'M'; sh.append(dict(clip=c,zone=z,x=AB[n],tor=aus=='Tor',s=f(t0),ganz=f(tb)))
for c,a,b,n,x in HO:
    if b-a<1: continue
    v=np.interp(np.arange(a,b,1/60),x['t'],x['s']); ho.append(dict(clip=c,s=R(v)))
json.dump(dict(spiel='Spredeman - Salzgeber, Leonhart World Series, Viertelfinale',schuesse=sh,halten=ho),open('daten/salzgeber.json','w'),separators=(',',':'))
print(len(sh),len(ho),sum(len(h['s']) for h in ho)/60)

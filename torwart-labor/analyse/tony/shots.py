import sys; sys.path.insert(0,'/home/claude/tf/tony')
import numpy as np,seg
from ball import S
TZ=[-83,75,90,23,76,-105,-74,89,-81,75,-87,4,71,81,-91,-79,-81,40,-150,-84]
AB=[-77,68,84,25,71,-64,-68,70,-77,62,-78,-3,64,65,-87,-77,-76,-3,-82,-78]   # Ball-x direkt nach dem Treffer (Abschusslinie)
HOLD=[('t01',1.0,0),('t02',3.1,1),('t03',.95,2),('t04',2.45,3),('t05',0,4),('t06',.95,None,11.15),('t07',2.3,None,4.3),('t07',9.9,5),('t08',.95,6),('t09',0,7),('t10',0,8),('t10',6.9,9),('t10',16.95,10),('t12',2.05,11),('t13',0,12),('t14',.4,13),('t15',0,14),('t16',.15,15),('t17',.3,None,.77),('t17',4.7,16),('t18',0,None,11.5),('t18',16.2,17),('t19',0,18),('t20',1.45,19)]
HB=28.5
Dd={}
for x in seg.data(): Dd.setdefault(x['clip'],[]).append(x)
def ser(c,t): return min(Dd[c],key=lambda x:0 if x['t'][0]-.01<=t<=x['t'][-1]+.01 else 9)
def pos(c,t): x=ser(c,t); return tuple(float(np.interp(t,x['t'],x[k])) for k in 'gds')
def frei(g,d,x): return min(abs(g-x),abs(d-x),abs(d+232-x))-HB
def wer(g,d,x): return ['TW','2L','2R'][int(np.argmin([abs(g-x),abs(d-x),abs(d+232-x)]))]
def start(n):
    """letzte Umkehr vor dem Treffer = Ball rollt Richtung Ziel; Ausholen = Umkehr davor, falls Gegenbewegung >8 mm in <0,2 s"""
    c,th,_=S[n]; x=ser(c,th); m=(x['t']>th-.9)&(x['t']<=th+.001); t,s=x['t'][m],x['s'][m]; v=np.gradient(s,t); z=AB[n]
    # Seitenbewegung: schnellstes Stueck in den letzten 0,16 s
    k=np.where(t>th-.16)[0]; j=k[np.argmax(np.abs(v[k]))]; sg=np.sign(v[j]); i=j
    while i>0 and v[i]*sg>100: i-=1
    t0=t[i]; s0=s[i]; e=j
    while e<len(t)-1 and v[e]*sg>150: e+=1
    # Ausholen
    a=i
    while a>0 and (v[a]*sg<100 and v[a]*sg>-90) and t0-t[a]<.05: a-=1
    b=a
    while b>0 and v[b]*sg<-60: b-=1
    back=(s[b]-s0)*sg; return dict(t0=t0,s0=s0,th=th,ts=t[e],vmax=float(np.abs(v[k]).max()/1000),sg=int(sg),back=float(back) if a!=b else 0.,tb=t[b] if (a!=b and back>8) else t0)
if __name__=='__main__':
    for n,(c,th,aus) in enumerate(S):
        q=start(n); h=[z for z in HOLD if z[2]==n][0]; L=[]
        for lag in(.5,.4,.3,.25,.2,.1,0): 
            try: g,d,s=pos(c,q['t0']-lag); L.append(f"{frei(g,d,np.clip(TZ[n] if abs(TZ[n])<95 else AB[n],-85,85)):+.0f}{wer(g,d,AB[n])}")
            except Exception as e: L.append('?')
        g,d,_=pos(c,th+.017);g2,d2,_=pos(c,th+.035)
        print(f"{n:2} {c} {aus:11} Start {q['s0']:+4.0f} -> {AB[n]:+4d} warten {q['t0']-h[1]:4.1f}s  rollen {1000*(th-q['t0']):3.0f} ms  seitlich {1000*(q['ts']-q['t0']):3.0f}  vmax {q['vmax']:.1f}  ausholen {q['back']:+3.0f} mm {1000*(q['t0']-q['tb']):3.0f} ms | Luft {' '.join(L)} | an 2er {min(abs(d-AB[n]),abs(d+232-AB[n]))-HB:+.0f} an TW {abs(g2-TZ[n])-HB:+.0f}")

"""Alle Spiele in daten/*.json -> ../st/tony.json (das, was der Bot benutzt). Mehr Spiele = Dateien dazulegen und neu laufen lassen."""
import json,glob,numpy as np,os
os.chdir(os.path.dirname(os.path.abspath(__file__))); SH=[];HO=[];sp=[]
for f in sorted(glob.glob('daten/*.json')): o=json.load(open(f)); SH+=o['schuesse']; HO+=o['halten']; sp.append(o['spiel'])
I=lambda d:dict(s=[int(round(v)) for v in d['s']],t=d['t'])
Z={}
for z,nm,art in(('L','L','kurz'),('R','R','kurz'),('R','G','ganz'),('M','M','ganz')):
    q=[s for s in SH if s['zone']==z and (nm!='G' or len(s['ganz']['s'])>len(s['kurz']['s'])+2)]; x=[s['x'] for s in SH if s['zone']==z]
    Z[nm]=dict(anteil=round(len(x)/len(SH),3),x=round(float(np.mean(x)),1),sd=round(float(np.std(x)),1),v=[I(s[art]) for s in q])
H=[]
for h in HO:
    s=np.array(h['s'])
    if np.ptp(s)<15: continue
    k=np.ones(len(s),bool); i=0                       # Stillstand ueber 1,2 s kuerzen
    while i<len(s):
        j=i
        while j<len(s) and abs(s[j]-s[i])<4: j+=1
        if j-i>72: k[i+72:j]=False
        i=max(j,i+1)
    m=np.cumsum(k)-1; H.append(dict(s=[int(round(v)) for v in s[k]],t=[[int(m[a]),int(m[min(b,len(m)-1)])] for a,b in h['t']]))
V=[I(s['vor']) for s in SH if 'vor' in s]
n=len(SH); json.dump(dict(ver='tony-2',spiele=sp,schuesse=n,tore=sum(s['tor'] for s in SH),Z=Z,H=H,V=V),open('../st/tony.json','w'),separators=(',',':'),ensure_ascii=False)
print(n,{z:(v['anteil'],v['x'],v['sd'],len(v['v'])) for z,v in Z.items()},'Stuecke',len(H),'Vorlaeufe',len(V),os.path.getsize('../st/tony.json'))

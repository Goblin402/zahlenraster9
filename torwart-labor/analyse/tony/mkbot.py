"""Alle Spiele in daten/*.json -> ../st/tony.json (das, was der Bot benutzt). Mehr Spiele = Dateien dazulegen und neu laufen lassen."""
import json,glob,numpy as np,os
os.chdir('/home/claude/tf/tony'); SH=[];HO=[];sp=[]
for f in sorted(glob.glob('daten/*.json')): o=json.load(open(f)); SH+=o['schuesse']; HO+=o['halten']; sp.append(o['spiel'])
Z={}
for z in 'LRM':
    q=[s for s in SH if s['zone']==z]; x=[s['x'] for s in q]; Z[z]=dict(anteil=round(len(q)/len(SH),3),x=round(float(np.mean(x)),1),sd=round(float(np.std(x)),1),t=round(float(np.mean([len(s['s' if z!='M' else 'ganz'])-1 for s in q]))/60,3),v=[[round(v) for v in s['s' if z!='M' else 'ganz']] for s in q])
# Haltezeiten: ruhige Randstuecke ueber 1,2 s Stillstand kuerzen, damit der Ball lebt; Bereich fuer den Ball -75..60
H=[]
for h in HO:
    s=np.array(h['s']); 
    if np.ptp(s)<15: continue
    k=np.ones(len(s),bool); i=0
    while i<len(s):
        j=i
        while j<len(s) and abs(s[j]-s[i])<4: j+=1
        if j-i>72: k[i+72:j]=False
        i=max(j,i+1)
    H.append([int(round(v)) for v in s[k]])
n=len(SH); json.dump(dict(ver='tony-1',spiele=sp,schuesse=n,tore=sum(s['tor'] for s in SH),sek=round(sum(map(len,H))/60),Z=Z,H=H),open('../st/tony.json','w'),separators=(',',':'),ensure_ascii=False)
print(n,'Schuesse',{z:(v['anteil'],v['x'],v['sd'],v['t'],[len(a) for a in v['v']]) for z,v in Z.items()},len(H),'Stuecke',os.path.getsize('../st/tony.json'))

import numpy as np
from alias import segs
tot=0
for k in range(12):
    z=dict(np.load(f'roh/pos{k:02d}.npz')); T,x,L=z['T'],z['x'],z['L']
    for a,e in L:
        for r in (1,4):
            d=x[r,a:e].copy(); s=segs(T[a:e],d,None)
            if len(s)<2: continue
            # Versatz je Stueck aus -232/0/+232 so, dass die Uebergaenge glatt sind und alles in -305..75 bleibt
            K=[0,232,-232]; med=[np.median(d[u:w]) for u,w in s]; lo=[np.percentile(d[u:w],2) for u,w in s]; hi=[np.percentile(d[u:w],98) for u,w in s]
            en=[np.median(d[max(u,w-6):max(u+1,w-3)]) for u,w in s]; an=[np.median(d[min(u+3,w-1):min(w,u+6)]) for u,w in s]
            C=[[ (w-u)/60*.0+ (0 if K[i]==0 else 25) + 3*max(0,hi[n]+K[i]-75)+3*max(0,-308-lo[n]-K[i]) for i in range(3)] for n,(u,w) in enumerate(s)]; D=[C[0]];P=[]
            for n in range(1,len(s)):
                row=[];pr=[]
                for i in range(3):
                    c=[D[-1][q]+min(400,abs(an[n]+K[i]-en[n-1]-K[q]))*2 for q in range(3)]; q=int(np.argmin(c)); row.append(c[q]+C[n][i]);pr.append(q)
                D.append(row);P.append(pr)
            i=int(np.argmin(D[-1])); idx=[i]
            for pr in P[::-1]: i=pr[i]; idx.append(i)
            idx=idx[::-1]; 
            if any(idx):
                tot+=1
                for (u,w),i in zip(s,idx): d[u:w]+=K[i]
                for (u,w) in s[1:]:
                    l,h=max(0,u-4),min(len(d)-1,u+4); d[l:h+1]=np.linspace(d[l],d[h],h-l+1)
                x[r,a:e]=d
            j=np.abs(d[4:]-d[:-4]).max()
            if j>150: print(k,r,round(float(T[a]),1),'Rest-Sprung',round(float(j)), [(round(float(T[a+u]),2),int(m),K[i]) for (u,w),m,i in zip(s,med,idx)][:12])
    z['x']=x; np.savez(f'pos{k:02d}.npz',**z)
print('repariert',tot)

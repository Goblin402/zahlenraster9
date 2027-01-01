"""Ballbesitz auf der Dreierreihe und Schuesse finden. Koordinaten einheitlich aus Sicht des Schuetzen? Nein: Bild-mm, x links->rechts; Nico (j=1) schiesst nach unten (y waechst), Tony (j=0) nach oben."""
import numpy as np,sys
OFF=np.array([0,0,-.5,1.5,9,6.])
def lade(k):
    z=np.load(f'pos{k:02d}.npz');b=np.load(f'fb{k:02d}.npz'); x=z['x']+OFF[:,None]; B=b['B'].copy(); X,Y=B[:,0],B[:,1]
    st=((Y>1035)&(X>95)&(X<165))|((Y<40))|((abs(X)>85)&(abs(X)<150)&(Y<215)&(Y>125)&False); B[st]=np.nan; return z['T'],x,z['q'],b['F'],B,z['L']
def besitz(k):
    T,x,q,F,B,S=lade(k); out=[]
    for j,(y,r) in enumerate(((340,2),(861,3))):
        on=(abs(B[:,1]-y)<22)
        # Ball muss bei einer Puppe liegen
        dx=np.nanmin(np.abs(B[:,0][None]-(x[r][None]+np.array([-186,0,186])[:,None])),0); on&=dx<45
        for a,e in S:
            i=np.flatnonzero(on[a:e])+a
            if len(i)<20: continue
            br=np.flatnonzero(np.diff(T[i])>.7); 
            for u,w in zip(np.r_[0,br+1],np.r_[br,len(i)-1]):
                i0,i1=i[u],i[w]
                if T[i1]-T[i0]<.8: continue
                # danach: wohin?
                n=range(i1,min(i1+40,e)); out.append(dict(k=k,j=j,a=i0,e=i1,ta=T[i0],te=T[i1],cov=on[i0:i1+1].mean(),bahn=[(round(float(T[m]-T[i1]),3),round(float(B[m,0])),round(float(B[m,1]))) for m in n if B[m,0]==B[m,0]][:9]))
    return sorted(out,key=lambda o:o['ta'])
if __name__=='__main__':
    for k in map(int,sys.argv[1:]):
        for o in besitz(k): print('NT'[1-o['j']] if 0 else ('Tony','Nico')[o['j']],round(o['ta'],2),round(o['te'],2),f"{o['te']-o['ta']:.1f}s",round(o['cov'],2),o['bahn'])

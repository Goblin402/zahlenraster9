"""Formtage: je Session ein eigener Colin (nah am Gesamt-Colin gehalten)."""
import sys,json,numpy as np; sys.path.insert(0,'/home/claude/tf')
import labana; from colinmodel import *
L=labana.load('/home/claude/tf/all.json'); w0=np.array(json.load(open('/home/claude/tf/colin.json'))['w']); V=[w0.tolist()]
for i in (4,6,7,8,9,10):
    X,Y,_=data(L[i],.25); R=np.zeros((len(Y),NB)); R[Y>0,Y[Y>0]-1]=1
    def f(w): l,P=ll(w,X,Y); d=w-w0; return -l.sum()+.5*3*(d*d).sum(), -np.einsum('ij,ijk->k',R-P,X)+3*d
    w=minimize(f,w0.copy(),jac=True,method='L-BFGS-B').x; V.append(w.tolist()); print(i,np.round(w-w0,2)[[0,4,8,9,11,12,13,14,19,20,24,25,28]])
json.dump(V,open('/home/claude/tf/rl/varianten.json','w'))

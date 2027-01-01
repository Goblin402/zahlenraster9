import eqt; from eqt import *; import sys,json,time
from data import _r
lo,hi,nm,inc=float(sys.argv[1]),float(sys.argv[2]),sys.argv[3],int(sys.argv[4]); eqt.RR=(lo,hi); torch.set_num_threads(1)
Pa=[_r(r) for q in(['tony/pascal_rhy.json']+(['fin/nico_rhy.json','fin/tony_rhy.json'] if inc==1 else ['fin/tony_rhy.json'] if inc==2 else [])) for r in json.load(open('/home/claude/tf/'+q))]
pool=[x[1:] for x in R]+[x[1:] for x in F]+(Pa if inc else []); t=time.time(); net=tr(pool,7,steps=4000,sy=60)
r=lambda a:[round(float(v),4) for v in a.detach().numpy().ravel()]; h=32; A=torch.cat([net.a.weight,torch.zeros(h,4)],1)
json.dump(dict(ver=nm,h=h,n=NF+4,a=r(A),ab=r(net.a.bias),b=r(net.b.weight),bb=r(net.b.bias),c=r(net.c.weight),cb=r(net.c.bias),FD=round(FD,5),FG=round(FG,5)),open(nm+'.json','w'),separators=(',',':')); print(nm,round(time.time()-t))

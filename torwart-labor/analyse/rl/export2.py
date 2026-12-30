import torch,json,sys
c=torch.load(sys.argv[1]+'.pt'); f=lambda t:[[round(float(v),4) for v in r] for r in t] if t.dim()>1 else [round(float(v),4) for v in t]; n,q=c['net'],c['q9']; o=dict(ver=sys.argv[2])
for k in ('c1','f1','a2','a3'): o[k+'w']=f(n[k+'.weight']); o[k+'b']=f(n[k+'.bias'])
for k,i in (('q1',0),('q2',2),('q3',4)): o[k+'w']=f(q[f'n.{i}.weight']); o[k+'b']=f(q[f'n.{i}.bias'])
json.dump(o,open('/home/claude/tf/robot.json','w'),separators=(',',':'))

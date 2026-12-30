import torch,json,sys; from env import *
c=torch.load(sys.argv[1]+'.pt'); n=c['net']; f=lambda t:[[round(float(v),4) for v in r] for r in t] if t.dim()>1 else [round(float(v),4) for v in t]
json.dump(dict(ver=sys.argv[2],a1w=f(n['a1.weight']),a1b=f(n['a1.bias']),a2w=f(n['a2.weight']),a2b=f(n['a2.bias']),a3w=f(n['a3.weight']),a3b=f(n['a3.bias'])),open('/home/claude/tf/robot.json','w'),separators=(',',':'))

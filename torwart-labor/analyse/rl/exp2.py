import torch,json,sys; sys.path.insert(0,'/home/claude/tf')
A=torch.load('/home/claude/tf/rl/ahnung.pt') if len(sys.argv)<2 else torch.load(sys.argv[1]); f=lambda t:[[round(float(v),4) for v in r] for r in t] if t.dim()>1 else [round(float(v),4) for v in t]
M=json.load(open('/home/claude/tf/rl/colin2.json')); N={k:dict(w1=f(n['n.0.weight']),b1=f(n['n.0.bias']),w2=f(n['n.2.weight']),b2=f(n['n.2.bias']),w3=f(n['n.4.weight']),b3=f(n['n.4.bias'])) for k,n in A.items()}
s=open('/home/claude/tf/colin2bot.js').read()+'\n(()=>{const M='+json.dumps(M)+',N='+json.dumps(N)+';\nfor(const k in N) for(const [n,s,t] of [["",1,0],["x2",2,.7],["x3",3,1.4],["x5",5,3]]) window.__bots["c2_"+k+n]=__mkColin2(M,N[k],s,t); })();0'
open('/home/claude/tf/colin2all.js','w').write(s)

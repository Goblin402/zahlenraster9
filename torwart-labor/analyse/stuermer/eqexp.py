from eq import *; import pickle
r=lambda a:[round(float(v),4) for v in a.detach().numpy().ravel()]
def dump(net,fn):
    h=net.a.weight.shape[0]; A=torch.cat([net.a.weight,torch.zeros(h,4)],1); json.dump(dict(ver='stuermer-2',h=h,n=NF+4,a=r(A),ab=r(net.a.bias),b=r(net.b.weight),bb=r(net.b.bias),c=r(net.c.weight),cb=r(net.c.bias),FD=round(FD,5),FG=round(FG,5)),open(fn,'w'),separators=(',',':'))
for k,n in enumerate(pickle.load(open('eqcv.pkl','rb'))): dump(n,f'cv{k}.json')
n=tr([x[1:] for x in R]+[x[1:] for x in F],5,steps=4000,sy=60); dump(n,'stuermer.json'); torch.save(n.state_dict(),'basis2.pt')
g,d=R[3][1:];i=np.arange(80,800,90);x=rel(base_feats(g,d,i-12),np.repeat(XB[None],len(i),0)); json.dump(dict(g=g.tolist(),d=d.tolist(),i=i.tolist(),x=x.tolist(),p=torch.sigmoid(n(torch.tensor(x))).tolist(),y=label(g,d,i).tolist()),open('probe.json','w'))

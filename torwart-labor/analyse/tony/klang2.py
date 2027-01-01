"""Zweite Fassung der Klaenge: heller, laenger, weniger weggefiltert. Den Hall macht die App live (klang.js)."""
import numpy as np,scipy.signal as sg,json,base64,pickle,os,scipy.io.wavfile as wf
from halt import au
import ton
FS=48000; OUT=32000
def eq(y):
    Y=np.fft.rfft(y,2*len(y)); f=np.fft.rfftfreq(2*len(y),1/FS)+1
    db=-5*np.exp(-(np.log2(f/210)/.9)**2)-2.5*np.exp(-(np.log2(f/480)/.7)**2)+6*np.exp(-(np.log2(f/2300)/.9)**2)+13/(1+(3300/f)**2)   # Mulm weg, Snap und Hoehen rauf
    y=np.fft.irfft(Y*10**(db/20))[:len(y)]; h=sg.sosfilt(sg.butter(2,3000,'high',fs=FS,output='sos'),y); e=np.tanh(5*h/abs(h).max()); e=sg.sosfilt(sg.butter(2,[5500,15000],'band',fs=FS,output='sos'),e); return y+.22*abs(y).max()*e/abs(e).max()
def putz(x,i,ms,stark):
    i0=i-int(.003*FS); a=max(0,i0-4800); seg=x[a:i0+14400]; off=i0-a; N=512; F,T,Z=sg.stft(seg,FS,nperseg=N,noverlap=N*3//4); M=abs(Z); q=T*FS<off-300
    if q.sum()<8: q=T*FS>off+9000
    n=np.median(M[:,q],1)[:,None]; G=np.clip(1-(stark*n/(M+1e-9))**2,.02,1); G=sg.medfilt2d(G,(3,3)); _,y=sg.istft(Z*G,FS,nperseg=N,noverlap=N*3//4); return y[off:off+int((ms+3)*48)]
def fertig(y,ms,rms):
    t=np.arange(len(y))/48-3; y=y*np.where(t<-1.5,0,1)*np.where(t<ms*.6,1,np.exp(-(t-ms*.6)/(ms*.14))); y[:20]*=np.linspace(0,1,20); y[-300:]*=np.linspace(1,0,300); y=eq(y); y/=abs(y).max(); y=np.tanh(1.5*y)/np.tanh(1.5); z=sg.resample_poly(y,2,3); r=np.sqrt((z[:1280]**2).mean()); return z*min(.97/abs(z).max(),rms/r)
S=lambda z:base64.b64encode((z*32767).astype('<i2').tobytes()).decode()
def mitte(z): P=abs(np.fft.rfft(z[:2560],8192))**2; f=np.fft.rfftfreq(8192,1/OUT); return (P*f).sum()/P.sum(), 10*np.log10(P[f>3000].sum()/P.sum())
def alt(d,hz): q=np.frombuffer(base64.b64decode(d),'<i2')/32768; return sg.resample_poly(q,OUT,hz)
from haltton_k import K
al=json.load(open('../st/halt.json')); at=json.load(open('../st/tipp.json')); out=dict(hz=OUT,ZR=[],TW=[],PF=[]); W=[]
for c,t,g,ms in K:
    x=sg.sosfiltfilt(sg.butter(2,70,'high',fs=FS,output='sos'),au(c)); h=sg.sosfiltfilt(sg.butter(4,[2000,15000],'band',fs=FS,output='sos'),x); a=max(0,int((t-.06)*FS)); w=abs(h[a:a+int(.16*FS)]); i=a+int(np.argmax(w>.35*w.max())); z=fertig(putz(x,i,ms,1.35),ms,.24); out[g].append(S(z)); W.append(z)
print('gehalten: Schwerpunkt Hz / Anteil ueber 3 kHz dB  vorher',np.mean([mitte(alt(d,al['hz'])) for g in('ZR','TW') for d in al[g]],0).round(1),'jetzt',np.mean([mitte(z) for z in W],0).round(1))
R=pickle.load(open('klick.pkl','rb')); G=[r for r in R if r[0]>20 and r[4]>17.5][:6]; tp=dict(hz=OUT,v=[])
TT=[]
for r in G[:5]:
    x=sg.sosfiltfilt(sg.butter(2,70,'high',fs=FS,output='sos'),ton.au(r[1])); z=fertig(putz(x,r[6],75,1.35),75,.15); tp['v'].append(S(z)); TT.append(z)
print('tipp: vorher',np.mean([mitte(alt(d,at['hz'])) for d in at['v']],0).round(1),'jetzt',np.mean([mitte(z) for z in TT],0).round(1))
json.dump(out,open('../st/halt2.json','w'),separators=(',',':')); json.dump(tp,open('../st/tipp2.json','w'),separators=(',',':')); print([os.path.getsize('../st/'+f) for f in('halt2.json','tipp2.json')])
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
f,ax=plt.subplots(2,6,figsize=(26,8))
for a,(n,z) in zip(ax.T,[('ZR alt',alt(al['ZR'][0],24000)),('ZR neu',W[0]),('TW alt',alt(al['TW'][0],24000)),('TW neu',W[5]),('Tipp alt',alt(at['v'][0],24000)),('Tipp neu',TT[0])]):
    a[0].plot(np.arange(len(z))/32,z,lw=.5); a[0].set_xlim(0,130); a[0].set_title(n); F,T,Z=sg.spectrogram(z,OUT,nperseg=128,noverlap=112); a[1].pcolormesh(T*1000,F/1000,10*np.log10(Z+1e-12),vmin=-95,vmax=-40,cmap='magma'); a[1].set_xlim(0,130)
f.tight_layout(); f.savefig('klang2.png',dpi=50)

import pickle,numpy as np,scipy.signal as sg
from ton import au,env
T=pickle.load(open('tipp.pkl','rb')); R=[]
for z in T:
    x=au(z['clip']); h=sg.sosfiltfilt(sg.butter(4,[1500,15000],'band',fs=48000,output='sos'),x); i0=int((z['t1']+.0)*48000); w=h[i0:i0+int(.1*48000)]
    if len(w)<4800: continue
    p=i0+int(np.argmax(abs(w))); pre=h[p-2400:p-300]; post=h[p+1900:p+4300]; c=20*np.log10(abs(h[p])/(np.sqrt((pre**2).mean())+1e-9)); full=x[p-2400:p-300]; l=20*np.log10(abs(x[p-50:p+200]).max()/np.sqrt((full**2).mean()))
    R.append((c,z['clip'],round(z['t1'],2),round(p/48000-z['t1'],3),round(l,1),round(float(abs(h[p])),3),p))
R.sort(reverse=True)
for r in R[:22]: print([round(r[0],1)]+list(r[1:6]))
g=[r for r in R if r[0]>20]; print('Versatz Median',np.median([r[3] for r in g]),len(g)); pickle.dump(R,open('klick.pkl','wb'))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
f,ax=plt.subplots(3,8,figsize=(26,9))
for k,r in enumerate(R[:8]):
    x=au(r[1]);p=r[6]; w=x[p-960:p+3840]; t=np.arange(len(w))/48-20; ax[0,k].plot(t,w,lw=.6); ax[0,k].set_title(f'{r[1]} {r[2]}')
    F,TT,Z=sg.spectrogram(x[p-2400:p+6000],48000,nperseg=256,noverlap=224); ax[1,k].pcolormesh(TT*1000-50,F/1000,10*np.log10(Z+1e-12),vmin=-95,vmax=-45,cmap='magma'); ax[1,k].set_ylim(0,16)
    q=lambda a:np.abs(np.fft.rfft(a*np.hanning(len(a)),4096))**2; ax[2,k].semilogx(np.fft.rfftfreq(4096,1/48000),10*np.log10(q(x[p-100:p+1000])+1e-9)); ax[2,k].semilogx(np.fft.rfftfreq(4096,1/48000),10*np.log10(q(x[p-1400:p-300])+1e-9),alpha=.6); ax[2,k].set_xlim(80,16000)
f.tight_layout(); f.savefig('klick.png',dpi=65)

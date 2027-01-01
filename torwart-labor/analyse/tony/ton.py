import numpy as np, scipy.signal as sg, scipy.io.wavfile as wf
from stat_ import *
def au(c): r,x=wf.read('a'+c[1:]+'.wav'); return x.astype(float)/32768
def env(x,lo,hi,h=240):      # 5 ms Raster
    b=sg.sosfiltfilt(sg.butter(4,[lo,hi],'band',fs=48000,output='sos'),x); n=len(b)//h; return 10*np.log10((b[:n*h].reshape(n,h)**2).mean(1)+1e-10)
def onset(x,lo=2500,hi=12000):
    e=env(x,lo,hi); k=np.array([np.median(e[max(0,i-30):i+1]) for i in range(len(e))]); pre=np.array([e[max(0,i-5):max(1,i-1)].max() if i>1 else e[0] for i in range(len(e))]); return e,e-np.maximum(k,pre)
if __name__=='__main__':
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    f,ax=plt.subplots(10,1,figsize=(22,40)); j=0
    for n in(0,1,4,5,7,10,12,13,18,19):
        c,th,_=S[n];x=ser(c,th); a=au(c); e,o=onset(a); t=np.arange(len(e))*.005; A=ax[j]; j+=1; w=(t>th-5)&(t<th+.5)
        F,T,Z=sg.spectrogram(a,48000,nperseg=512,noverlap=384); m=(T>th-5)&(T<th+.5); A.pcolormesh(T[m],F/1000,10*np.log10(Z[:,m]+1e-12),vmin=-100,vmax=-40,cmap='magma',shading='auto'); A.set_ylim(0,16)
        B=A.twinx(); k=(x['t']>th-5)&(x['t']<th+.5); B.plot(x['t'][k],x['s'][k],color='cyan',lw=1.3); B.axvline(th,color='lime'); B.set_ylim(-130,130); A.set_title(f'{n} {c} {AB[n]}'); A.set_xlim(max(0,th-5),th+.5)
    f.tight_layout(); f.savefig('spek.png',dpi=70)
    for n in range(20):
        c,th,_=S[n]; e,o=onset(au(c)); t=np.arange(len(e))*.005; p,_=sg.find_peaks(o,height=8,distance=10); print(n,c,AB[n],'Treffer',round(th,2),'Klicks rel. (s:dB)',' '.join(f'{t[i]-th:+.2f}:{o[i]:.0f}' for i in p if th-4<t[i]<th+.4))

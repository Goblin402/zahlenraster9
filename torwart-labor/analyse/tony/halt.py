import numpy as np,scipy.signal as sg,scipy.io.wavfile as wf
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
K=[('a07',16.202,'ZR'),('a18',22.070,'ZR'),('a19',5.472,'ZR'),('a10',4.712,'TW'),('a10',9.313,'TW'),('a11',4.735,'TW'),('n02',8.712,'ZR'),('n07',.456,'ZR'),('n09',1.072,'ZR'),('n13',2.942,'ZR'),('n06',9.893,'TW'),('n10',2.975,'TW'),('n11',8.605,'TW'),('n12',9.378,'TW')]
def au(c): r,x=wf.read(c+'.wav'); return x.astype(float)/32768
if __name__=='__main__':
    f,ax=plt.subplots(7,4,figsize=(30,34))
    for k,(c,t,w) in enumerate(K):
        x=au(c); i=int((t-.05)*48000); i=max(i,0); y=x[i:i+int(.45*48000)]; T=np.arange(len(y))/48-50; a=ax[k//2,(k%2)*2]; a.plot(T,y,lw=.5); a.set_title(f'{k} {c} {t} {w}'); a.set_xticks(range(-50,400,25)); a.grid(alpha=.4)
        F,TT,Z=sg.spectrogram(y,48000,nperseg=256,noverlap=208); b=ax[k//2,(k%2)*2+1]; b.pcolormesh(TT*1000-50,F/1000,10*np.log10(Z+1e-12),vmin=-95,vmax=-40,cmap='magma'); b.set_ylim(0,16); b.set_xticks(range(-50,400,25))
        h=sg.sosfiltfilt(sg.butter(4,[2000,15000],'band',fs=48000,output='sos'),y); e=np.sqrt(np.convolve(h**2,np.ones(96)/96,'same')); p,_=sg.find_peaks(e,height=e.max()*.12,distance=300); print(k,c,w,'Klicks ms nach Treffer:',[(round(T[q]),round(20*np.log10(e[q]/np.median(e[:1500])))) for q in p][:12],'max',round(abs(y).max(),2))
    f.tight_layout(); f.savefig('halt.png',dpi=55)

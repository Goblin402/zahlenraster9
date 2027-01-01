"""Gehalten-Geraeusche fuer die App: echte gehaltene Schuesse aus den Clips (Treffer und Aufprall liegen nur 10-25 ms auseinander, das ist der Klang).
ZR = Zweierreihe, TW = Torwart, PF = Pfosten. Rauschen und Stimmen werden ueber die Stille davor/danach herausgerechnet."""
import numpy as np,scipy.signal as sg,json,base64,os,scipy.io.wavfile as wf
from halt import au
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
# Datei, Treffer laut Video, Gruppe, Laenge in ms bis zum naechsten fremden Geraeusch
K=[('n13',2.942,'ZR',120),('n09',1.072,'ZR',120),('n02',8.712,'ZR',112),('n07',.456,'ZR',78),('a18',22.07,'ZR',92),('n12',9.378,'TW',110),('n06',9.893,'TW',110),('n10',2.975,'TW',102),('a10',4.712,'TW',110),('a11',4.735,'TW',58),('n05',4.508,'PF',120)]
out=dict(hz=24000,ZR=[],TW=[],PF=[]); f,ax=plt.subplots(len(K),3,figsize=(20,3*len(K))); alle=[]
for k,(c,t,g,ms) in enumerate(K):
    x=au(c); x=sg.sosfiltfilt(sg.butter(2,50,'high',fs=48000,output='sos'),x); h=sg.sosfiltfilt(sg.butter(4,[2000,15000],'band',fs=48000,output='sos'),x); a=max(0,int((t-.06)*48000)); w=h[a:a+int(.16*48000)]; e=abs(w); i=a+int(np.argmax(e>.35*e.max()))   # Einsatz
    i0=i-int(.003*48000); seg=x[max(0,i0-4800):i0+12000]; off=i0-max(0,i0-4800)
    N=512; F,T,Z=sg.stft(seg,48000,nperseg=N,noverlap=N*3//4); M=abs(Z); tt=T*48000
    ruhe=tt<off-300; 
    if ruhe.sum()<8: ruhe=tt>off+9000
    n=np.median(M[:,ruhe],1)[:,None]*1.1; G=np.clip(1-(1.9*n/(M+1e-9))**2,.03,1); G=sg.medfilt2d(G,(3,1)); _,y=sg.istft(Z*G,48000,nperseg=N,noverlap=N*3//4); y=y[off:off+int((ms+3)*48)]
    tm=np.arange(len(y))/48-3; L=min(ms,170); env=np.where(tm<-1.5,0,1)*np.where(tm<L*.45,1,np.exp(-(tm-L*.45)/(L*.16))); y=y*env; y[:24]*=np.linspace(0,1,24); y[-240:]*=np.linspace(1,0,240)
    y/=abs(y).max(); y=np.tanh(1.7*y)/np.tanh(1.7); z=sg.resample_poly(y,1,2); r=np.sqrt((z[:1440]**2).mean()); z*=min(.97/abs(z).max(),.24/r); alle.append(np.r_[z,np.zeros(8000)]); out[g].append(base64.b64encode((z*32767).astype('<i2').tobytes()).decode()); print(c,g,'Einsatz',round((i/48000-t)*1000),'ms  Laenge',round(len(z)/24),'rms',round(np.sqrt((z[:1440]**2).mean()),2),'peak',round(abs(z).max(),2))
    ax[k,0].plot(np.arange(-480,int(.2*48000))/48,x[i0-480+0:i0+int(.2*48000)] if i0>=480 else np.zeros(480+9600),lw=.5); ax[k,0].set_title(f'{c} {g} roh'); ax[k,1].plot(np.arange(len(z))/24,z,lw=.5); ax[k,1].set_xlim(-10,200)
    q,s_,S_=sg.spectrogram(z,24000,nperseg=128,noverlap=112); ax[k,2].pcolormesh(s_*1000,q/1000,10*np.log10(S_+1e-12),vmin=-95,vmax=-40,cmap='magma'); ax[k,2].set_xlim(0,200)
f.tight_layout(); f.savefig('haltton.png',dpi=45); wf.write('halt_alle.wav',24000,(np.concatenate(alle)*32767).astype(np.int16)); json.dump(out,open('../st/halt.json','w'),separators=(',',':')); print(os.path.getsize('../st/halt.json'))

"""Tipp-Geraeusche fuer die App: 5 Varianten aus den saubersten echten Tippern. Tiefer Teil = Mittel aus 9 (Kommentar mittelt sich weg), Klick = je ein echter."""
import pickle,json,base64,numpy as np,scipy.signal as sg,scipy.io.wavfile as wf
from ton import au
R=pickle.load(open('klick.pkl','rb')); G=[r for r in R if r[0]>20 and r[4]>17.5][:10]; n0,n1=240,5040; W=[]
for r in G: x=au(r[1]); x=sg.sosfiltfilt(sg.butter(2,45,'high',fs=48000,output='sos'),x); W.append(x[r[6]-480-n0:r[6]+n1+480]/abs(x[r[6]-50:r[6]+600]).max())
ref=W[0]; A=[]
for w in W:
    c=[(ref[480:-480]*w[480+k:len(w)-480+k]).sum() for k in range(-90,91)]; k=int(np.argmax(c))-90; A.append(w[480+k:len(w)-480+k])
A=np.array(A); cc=[np.corrcoef(a,A.mean(0))[0,1] for a in A]; print('Aehnlichkeit',np.round(cc,2),len(A))
lo=sg.butter(3,900,'low',fs=48000,output='sos');hi=sg.butter(3,900,'high',fs=48000,output='sos'); m=sg.sosfiltfilt(lo,A.mean(0)); t=(np.arange(A.shape[1])-n0)/48000
envl=np.where(t<-.002,0,np.where(t<.045,1,np.exp(-(t-.045)/.012))); envh=np.where(t<-.0015,0,np.where(t<.014,1,np.exp(-(t-.014)/.005))); out=[]
for j in np.argsort(cc)[::-1][:5]:
    h=sg.sosfiltfilt(hi,A[j]); y=(.55*m+.45*sg.sosfiltfilt(lo,A[j]))*envl+1.9*h*envh      # Handy-Lautsprecher: Klick etwas anheben
    y=y[100:100+int(.1*48000)]; y*=np.r_[np.linspace(0,1,40),np.ones(len(y)-240),np.linspace(1,0,200)]; z=sg.resample_poly(y,1,2); z/=abs(z).max()*1.05; out.append(z)
wf.write('tipp.wav',24000,(np.concatenate([np.r_[z,np.zeros(6000)] for z in out])*32767).astype(np.int16))
json.dump(dict(hz=24000,v=[base64.b64encode((z*32767).astype('<i2').tobytes()).decode() for z in out]),open('../st/tipp.json','w'),separators=(',',':')); import os; print(len(out),len(out[0]),os.path.getsize('../st/tipp.json'))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
f,ax=plt.subplots(1,5,figsize=(20,3)); [a.plot(np.arange(len(z))/24,z,lw=.7) for a,z in zip(ax,out)]; f.savefig('tipp.png',dpi=60)

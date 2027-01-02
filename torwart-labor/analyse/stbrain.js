/* =====================================================================
   STUERMER-HIRN. Sieht die Stangen nur verspaetet (menschliche Reaktionszeit), schaetzt fuer 31 Stellen im Tor
   die Chance, dass sie frei ist, wenn der Ball ankommt, und lernt beim Zuschauen weiter.
   Rechnet in mm um die Tormitte, 60 Bilder/s. d = linke Zweier-Puppe, die rechte steht bei d+232.
   ===================================================================== */
window.__mkStuermer=function(J){
  const NB=31, AIM=85, HB=28.5, GM=77, DMIN=-301, DMAX=69, HZ=60, LAG=[0,3,6,10,16,26,42], NL=7, VP=720, ACC=9600, TMIN=.06;
  const H=J.h, NI=J.n, XB=Array.from({length:NB},(_,i)=>-AIM+2*AIM*i/(NB-1)), cl=(v,a,b)=>v<a?a:v>b?b:v;
  const LEV=[ {name:'Leicht',rt:.36,js:.06,aim:15,temp:.25,qs:.3,lr:3e-4,an:3e-4,mb:.6,bs:20},{name:'Mittel',rt:.25,js:.03,aim:8,temp:.07,qs:.6,lr:1.5e-3,an:3e-4,mb:.4,bs:20},{name:'Schwer',rt:.19,js:.017,aim:3,temp:.02,qs:.7,lr:3e-3,an:3e-4,mb:.3,bs:20},
    {name:'Tony',rt:.11,js:.017,aim:6,hand:3,temp:.03,qs:.965,qv:.8,mix:.3,lr:3e-3,an:3e-4,mb:.5,bs:20},
    {name:'Nico',rt:.11,js:.017,aim:6,hand:4,temp:.03,qs:.965,qv:.8,mix:.3,lr:3e-3,an:3e-4,mb:.5,bs:20} ];
  const slideT=x=>{ const d=Math.abs(x), r=VP*VP/(2*ACC); return Math.max(TMIN,d<r?Math.sqrt(2*d/ACC):VP/ACC+(d-r)/VP); };
  const SL=XB.map(slideT), KEYS=['a','ab','b','bb','c','cb'];
  const base={}; for(const k of KEYS) base[k]=Float32Array.from(J[k]);
  const gauss=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(2*Math.PI*Math.random());
  /* ---- Gedaechtnis: gleichmaessiges 60-Hz-Raster ---- */
  function track(){ return {g:[],d:[],ok:[],t0:null}; }
  function push(T,ms,g,d,ok){ if(T.t0===null){ T.t0=ms; T.lg=g; T.ld=d; T.lt=ms; } const n0=T.g.length; let k=n0; 
    for(;;){ const tt=T.t0+k*1000/HZ; if(tt>ms) break; const u=ms>T.lt?cl((tt-T.lt)/(ms-T.lt),0,1):1; T.g.push(T.lg+(g-T.lg)*u); T.d.push(T.ld+(d-T.ld)*u); T.ok.push(ok?1:0); k++; }
    T.lg=g; T.ld=d; T.lt=ms; return k-n0; }
  const at=(a,f)=>{ const n=a.length; if(f<=0) return a[0]; if(f>=n-1) return a[n-1]; const i=Math.floor(f); return a[i]+(a[i+1]-a[i])*(f-i); };
  /* Merkmale fuer EINE Zielstelle: Lage und Bewegung der Puppen relativ zu ihr. Dieselbe Regel gilt fuer jede Stelle. */
  const S={G:new Float32Array(NL),D:new Float32Array(NL)};
  function look(g,d,i){ const n=g.length; i=cl(i,0,n-1); for(let k=0;k<NL;k++){ const q=Math.max(0,i-LAG[k]); S.G[k]=g[q]; S.D[k]=d[q]; }
    const still=a=>{ let o=0; for(let q=1;q<46;q++){ if(Math.abs(a[Math.max(0,i-q)]-a[i])<2.5) o++; else break; } return o/45; }; S.sg=still(g); S.sd=still(d); S.vg=(S.G[0]-S.G[1])*20; S.vd=(S.D[0]-S.D[1])*20; }
  function feats(x,ctx,f){ f=f||new Float32Array(NI); let k=0; const c=v=>cl(v,-150,150)/50, m=v=>cl(v-HB,-30,60)/40, A=Math.abs, D2=e=>Math.min(A(e-x),A(e+232-x));
    for(let j=0;j<NL;j++) f[k++]=c(S.G[j]-x); for(let j=0;j<NL;j++) f[k++]=c(S.D[j]-x); for(let j=0;j<NL;j++) f[k++]=c(S.D[j]+232-x);
    f[k++]=S.vg/600; f[k++]=S.vd/600; f[k++]=S.sg; f[k++]=S.sd; f[k++]=x/85; f[k++]=A(x)/85; f[k++]=m(A(S.G[0]-x)); f[k++]=m(D2(S.D[0]));
    for(const q of [.15,.3]) f[k++]=m(A(cl(S.G[0]+S.vg*q,-GM,GM)-x)); for(const q of [.15,.3]) f[k++]=m(D2(cl(S.D[0]+S.vd*q,DMIN,DMAX)));
    for(let j=0;j<4;j++) f[k++]=ctx?ctx[j]:0; return f; }
  /* ---- war jede Stelle frei, wenn im Bild i (echte Zeit) geschossen worden waere? ---- */
  function free(g,d,i,j){ const f=i+1+SL[j]*HZ, dd=at(d,f+J.FD*HZ), gg=at(g,f+J.FG*HZ), x=XB[j]; return (Math.min(Math.abs(dd-x),Math.abs(dd+232-x))>=HB&&Math.abs(gg-x)>=HB)?1:0; }
  function label(g,d,i){ const y=new Float32Array(NB); for(let j=0;j<NB;j++) y[j]=free(g,d,i,j); return y; }
  /* ---- Netz ---- */
  function fresh(){ const W={}; for(const k of KEYS) W[k]=Float32Array.from(base[k]); return {W,m:null,v:null,step:0,seen:0,shots:0,rounds:0}; }
  const h1=new Float32Array(H), h2=new Float32Array(H), fx=new Float32Array(NI);
  function fwd(W,x){ for(let i=0;i<H;i++){ let s=W.ab[i], o=i*NI; for(let j=0;j<NI;j++) s+=W.a[o+j]*x[j]; h1[i]=Math.tanh(s); }
    for(let i=0;i<H;i++){ let s=W.bb[i], o=i*H; for(let j=0;j<H;j++) s+=W.b[o+j]*h1[j]; h2[i]=Math.tanh(s); }
    let s=W.cb[0]; for(let j=0;j<H;j++) s+=W.c[j]*h2[j]; return 1/(1+Math.exp(-s)); }
  function all(W,g,d,i,ctx,out){ look(g,d,i); for(let j=0;j<NB;j++) out[j]=fwd(W,feats(XB[j],ctx,fx)); return out; }
  const gr={}; for(const k of KEYS) gr[k]=new Float32Array(base[k].length); const e1=new Float32Array(H), e2=new Float32Array(H);
  /* ein Lernschritt: B = Liste [Bild, Stelle, Situation]; Bild = echte Zeit, gesehen wurde lag Bilder vorher */
  function train(M,g,d,B,lag,lr,anchor){ const W=M.W; if(!M.m){ M.m={};M.v={}; for(const k of KEYS){ M.m[k]=new Float32Array(W[k].length); M.v[k]=new Float32Array(W[k].length); } }
    for(const k of KEYS) gr[k].fill(0); const sc=1/B.length;
    for(const [i,js,ctx] of B){ look(g,d,i-lag); for(const q of js){ const x=feats(XB[q],ctx,fx), p=fwd(W,x), e=(p-free(g,d,i,q))*sc/js.length; gr.cb[0]+=e;
      for(let j=0;j<H;j++){ gr.c[j]+=e*h2[j]; e2[j]=e*W.c[j]*(1-h2[j]*h2[j]); } e1.fill(0);
      for(let a=0;a<H;a++){ const u=e2[a], o=a*H; gr.bb[a]+=u; for(let j=0;j<H;j++){ gr.b[o+j]+=u*h1[j]; e1[j]+=u*W.b[o+j]; } }
      for(let a=0;a<H;a++){ const u=e1[a]*(1-h1[a]*h1[a]), o=a*NI; gr.ab[a]+=u; for(let j=0;j<NI;j++) gr.a[o+j]+=u*x[j]; } } }
    M.step++; const c1=1-Math.pow(.9,M.step), c2=1-Math.pow(.999,M.step);
    for(const k of KEYS){ const w=W[k], G=gr[k], m=M.m[k], v=M.v[k], b=base[k]; for(let i=0;i<w.length;i++){ m[i]=.9*m[i]+.1*G[i]; v[i]=.999*v[i]+.001*G[i]*G[i]; w[i]-=lr*(m[i]/c1)/(Math.sqrt(v[i]/c2)+1e-8); w[i]+=anchor*(b[i]-w[i]); } } }
  /* ---- eigene Streuung einrechnen ---- */
  function kern(sd){ const K=[], es=[]; for(let q=0;q<27;q++) es.push(-2.6+5.2*q/26); const w=es.map(e=>Math.exp(-e*e/2)), S=w.reduce((a,b)=>a+b,0), st=XB[1]-XB[0];
    for(let i=0;i<NB;i++){ const r=new Float32Array(NB); es.forEach((e,q)=>{ const y=XB[i]+e*sd; if(Math.abs(y)>AIM+6.8) return; const f=(cl(y,-AIM,AIM)+AIM)/st, j=Math.min(NB-2,Math.floor(f)); r[j]+=w[q]/S*(1-f+j); r[j+1]+=w[q]/S*(f-j); }); K.push(r); } return K; }
  /* ---- Spieler ---- */
  function player(M,lv){ const L=LEV[lv], K=kern(L.aim), P={T:track(),M,L,buf:[],imp:[],rec:[],cx:[],ctx:[0,0,0,0],last:null,pr:0,done:0,mw:1,p:new Float32Array(NB),r:new Float32Array(NB),b:new Float32Array(NB)};
    const q=(a,f)=>{ const s=Float32Array.from(a).sort(); return s[Math.floor(cl(f,0,1)*(s.length-1))]; };
    P.ready=()=>{ P.mw=Math.min(8,.8-1.05*Math.log(1-Math.random())); };
    P.ready();
    /* jedes Bild: merken, lernen; im Zustand "bereit" auch entscheiden */
    P.see=(ms,g,d,live,w)=>{ const n=push(P.T,ms,g,d,live), N=P.T.g.length; const c=live?[P.pr,P.pr*Math.exp(-w),Math.exp(-w),(P.last||0)/85]:[0,0,0,0]; for(let k=0;k<n;k++) P.cx.push(c);
      const hi=N-27, lo=Math.max(64,hi-5400); if(n&&hi-lo>60&&(P.odd=!P.odd)){ const B=[]; for(let k=0;k<L.bs;k++){ let i=lo+Math.floor(Math.random()*(hi-lo)); if(k*8<L.bs&&P.imp.length) i=P.imp[Math.floor(Math.random()*P.imp.length)]; if(i>=hi||!P.T.ok[i]) continue;
        const o=Math.floor(Math.random()*NB); B.push([i,[o,(o+8)%NB,(o+16)%NB,(o+24)%NB],P.cx[i]]); } if(B.length>L.bs/3){ train(M,P.T.g,P.T.d,B,Math.round(L.rt*HZ),L.lr,L.an); M.seen++; } } };
    P.chance=()=>{ /* Reaktionszeit gilt vom gesehenen Bild bis zum Losschiessen, die Fingerzeit steckt also mit drin */
      const N=P.T.g.length, r=all(M.W,P.T.g,P.T.d,N-1-Math.round((L.rt-L.js)*HZ-1),P.cx[N-1],P.r); if(L.mb){ all(base,P.T.g,P.T.d,N-1-Math.round((L.rt-L.js)*HZ-1),null,P.b); for(let i=0;i<NB;i++) P.r[i]=L.mb*P.b[i]+(1-L.mb)*P.r[i]; }; for(let i=0;i<NB;i++){ let s=0; const k=K[i]; for(let j=0;j<NB;j++) s+=k[j]*r[j]; P.p[i]=s; } return P.p; };
    P.decide=(w,clock)=>{ if(P.T.g.length<50) return null; const p=P.chance(); let mx=0; for(const v of p) if(v>mx) mx=v; P.rec.push(mx); if(P.rec.length>1200) P.rec.shift();
      if(w<clock-.6){ if(w<P.mw||P.rec.length<40) return null; if(mx<q(P.rec,L.qs*Math.max(0,1-(w/clock)**2))) return null; }
      const c=Array.from(p,(v,i)=>Math.exp((v-mx)/L.temp)*(P.last===null?1:1-.25*Math.exp(-(((XB[i]-P.last)/18)**2)))); let r=Math.random()*c.reduce((a,b)=>a+b,0), j=0; while(j<NB-1&&(r-=c[j])>0) j++;
      P.imp.push(P.T.g.length-1); P.last=XB[j]; M.shots++; return {x:XB[j]+gauss()*L.aim, want:XB[j], p:p[j], delay:Math.max(0,L.js*(1+gauss())) }; };
    P.result=goal=>{ P.pr=goal?1:-1; P.ready(); };
    return P; }
  /* ---- Tony Spredeman, nachgebaut aus seinen gemessenen Bewegungen (TD = tony.json) ----
     Ball schwingt wie in seinen echten Haltezeiten, mit seinen echten Tippern (t = [Fuss hoch, Fuss auf] je Stueck).
     Vor vielen Schuessen laeuft ein echter Vorlauf (Tipp, Tipp, Schuss). Geschossen wird auf einer seiner echten Bahnen
     in eine seiner drei Zonen; er schaut, was bei Ankunft frei sein wird, nicht was gerade frei ist. */
  function tony(M,TD,lv=3){ const NI=!!TD.H[0].b, P=player(M,lv), L=P.L, R=Math.random, q=(a,f)=>{ const s=Float32Array.from(a).sort(); return s[Math.floor(cl(f,0,1)*(s.length-1))]; }, KT=kern(L.hand);
    const Z=(NI?[['L','L',1],['R','R',1],['M','M',.9],['T','M',.9]]:[['L','L',1],['R','R',1],['G','R',.8],['M','M',.85]]).map(([k,n,f])=>{ const z=TD.Z[k], b=[]; XB.forEach((x,j)=>{ if(Math.abs(x-z.x)<z.sd*1.5+1) b.push(j); }); return {k,n,z,b,sl:slideT(z.x),f,q:k==='T'?'T':n}; });      // T = Nico: Tipper zur Seite, sofort zurueck Richtung Mitte und Schuss
    const zahl={L:6*TD.Z.L.anteil,R:6*TD.Z.R.anteil,M:6*TD.Z.M.anteil,T:NI?6*TD.Z.T.anteil:0}, anteil=n=>zahl[n]/(zahl.L+zahl.R+zahl.M+zahl.T), sw={q:null,i0:0,t0:0,off:0,art:'H'}; let vAt=0, heiss=-1, ruhe=0;
    P.s=0; P.b=0; P.v=0; P.hub=0; P.tipps=0;
    const setze=(ms,o,i,art)=>{ sw.q=o; sw.i0=i; sw.t0=ms; sw.off=P.s-o.s[i]; if(NI) sw.ob=P.b-o.b[i]; sw.art=art; sw.f=i; }, frei=(o,i)=>!o.t.some(t=>i>=t[0]-3&&i<=t[1]+2);
    const next=ms=>{ const NV=NI?400:50; for(let k=0;k<NV;k++){ const h=TD.H[Math.floor(R()*TD.H.length)], i=Math.floor(R()*Math.max(1,h.s.length-60)); if(k>NV-4||(frei(h,i)&&Math.abs(h.s[i]-P.s)<7&&(h.s[i+2]-h.s[i])*P.v>=0)) return setze(ms,h,i,'H'); } };
    /* Bewegung bis zum Schuss; P.hub = Fuss hebt sich (0..1), P.tipps zaehlt jedes Aufsetzen */
    P.swing=(ms,w)=>{ if(!sw.q) next(ms); let f=sw.i0+(ms-sw.t0)*HZ/1000; if(f>=sw.q.s.length-1){ if(sw.art==='V'){ heiss=ms+520; vAt=NI?1e9:w+(R()<.35?.1+R()*.5:1.5+2*-Math.log(1-R())); } next(ms); f=sw.i0; }
      if(TD.V.length&&sw.art==='H'&&w>=vAt&&frei(sw.q,Math.floor(f))&&(NI||Math.abs(P.s)<34)){ const v=NI?TD.V.find(v=>weit(v)<18&&P.v*Math.sign(v.s[6]-v.s[0])>-420):TD.V[Math.floor(R()*TD.V.length)]; if(v){ setze(ms,v,0,'V'); f=0; } }
      P.hub=0; for(const t of sw.q.t){ if(sw.f<t[1]&&f>=t[1]){ P.tipps++; ruhe=ms+45; } if(f>t[0]-1&&f<t[1]) P.hub=Math.max(P.hub,Math.sin(Math.PI*cl((f-t[0]+1)/(t[1]-t[0]+1),0,1))); } sw.f=f;
      const s=at(sw.q.s,f)+sw.off*Math.exp(-(ms-sw.t0)/110), dt=Math.max(1,ms-(P.lm||ms-16)); P.v=(s-P.s)/dt*1000; P.s=s; P.lm=ms; if(!NI) return s; P.b=at(sw.q.b,f)+sw.ob*Math.exp(-(ms-sw.t0)/110); return P.b; };
    P.still=(ms,s)=>{ P.s=s; P.b=s; P.v=0; P.lm=ms; P.hub=0; sw.q=null; heiss=-1; };
    P.ready=()=>{ P.mw=Math.min(9,1.5-2.5*Math.log(1-R())); vAt=NI&&R()>(TD.vp||.25)?1e9:P.mw*(.7+.8*R()); }; P.ready();
    /* Nico schiesst aus dem Pendeln heraus: nur wenn Fuss und Ball dort sind, wo eine echte Bahn beginnt */
    const weit=v=>Math.abs(v.s[0]-P.s)+Math.abs(v.b[0]-P.b), reach=k=>NI?TD.Z[k].v.some(v=>weit(v)<16&&P.v*Math.sign(v.s[v.s.length-1]-v.s[0])>-420):k==='L'?P.s>-48&&P.s<30&&P.v<60:k==='R'?P.s<-14&&P.v<120:k==='G'?P.s>-13&&P.s<30:true;
    const wahl=k=>{ let b=null, m=1e9; for(const v of TD.Z[k].v){ const e=NI?weit(v):Math.abs(v.s[0]-P.s); if(e<m){ m=e; b=v; } } return b; };
    P.decide=(w,clock)=>{ const N=P.T.g.length, ms=P.lm; if(N<50||P.hub>0||ms<ruhe||(sw.art==='V'&&sw.q&&sw.q.t.some(t=>sw.f<t[1]))) return null; let best=null;
      for(const o of Z){ if(!reach(o.k)) continue; const bahn=wahl(o.k), i=N-1-Math.max(0,Math.round((L.rt-L.js-o.sl)*HZ)+bahn.s.length-2); look(P.T.g,P.T.d,i);
        /* sieht die ganze Ecke und nimmt die beste Stelle darin, die eigene Hand streut ein paar mm */
        let p=-1, jj=0; const c0=Math.max(0,o.b[0]-2), c1=Math.min(NB-1,o.b[o.b.length-1]+2); for(let j=c0;j<=c1;j++) P.r[j]=(L.mb?L.mb*fwd(base,feats(XB[j],null,fx)):0)+(1-L.mb)*fwd(M.W,feats(XB[j],P.cx[N-1],fx));
        for(const j of o.b){ let v=0; for(let u=c0;u<=c1;u++) v+=KT[j][u]*P.r[u]; if(v>p){ p=v; jj=j; } } p=.45+(p-.45)*o.f; const v=p+L.mix*(o.z.anteil-anteil(o.q)); if(!best||v>best.v) best={o,p,v,bahn,j:jj}; }
      if(!best) return null; P.rec.push(best.v); if(P.rec.length>1200) P.rec.shift();
      if(w<clock-.6){ if(w<P.mw*.75||P.rec.length<40||best.v<q(P.rec,(ms<heiss?L.qv:L.qs)*Math.max(0,1-(w/clock)**2))) return null; }
      const x=cl(XB[best.j]+cl(gauss(),-2.2,2.2)*L.hand,-91,91); P.imp.push(N-1); P.last=XB[best.j]; for(const k in zahl) zahl[k]*=.9; zahl[best.o.q]++; M.shots++; return {x,want:XB[best.j],p:best.p,zone:best.o.n,bahn:best.bahn,nachTipp:ms<heiss,delay:Math.max(0,L.js*(1+gauss()))}; };
    /* war er reingelegt, lernt er aus dieser Situation doppelt */
    const res=P.result; P.result=goal=>{ if(!goal&&P.imp.length) for(let k=0;k<3;k++) P.imp.push(P.imp[P.imp.length-1]); res(goal); };
    /* echte Bahn, an Start und Ziel angepasst: p in mm, 60 Bilder/s, t = Tipper darin */
    P.path=pl=>{ if(NI){ const v=pl.bahn, n=v.b.length-1, x=pl.x-v.dr, zieh=(a,von,auf)=>a.map((q,i)=>{ const u=i/n; return q+(von-a[0])*(1-u)**2+(auf-a[n])*u*u*(3-2*u); }); return {t:v.t,p:zieh(v.b,P.b,x),s:zieh(v.s,P.s,v.s[n]+(x-v.b[n])),dr:v.dr}; }
      const c=pl.bahn.s, n=c.length-1; return {t:pl.bahn.t,p:c.map((v,i)=>{ const u=i/n; return v+(P.s-c[0])*(1-u)**2+(pl.x-c[n])*u*u*(3-2*u); })}; };
    return P; }
  /* ---- Speichern (nur der Unterschied zur Basis, 3 Stellen) ---- */
  const pack=M=>({v:J.ver,seen:M.seen,shots:M.shots,rounds:M.rounds,D:KEYS.map(k=>Array.from(M.W[k],(v,i)=>Math.round((v-base[k][i])*1000)))});
  function unpack(o){ const M=fresh(); if(!o||o.v!==J.ver) return M; try{ KEYS.forEach((k,q)=>{ if(o.D[q].length!==base[k].length) throw 0; for(let i=0;i<base[k].length;i++) M.W[k][i]=base[k][i]+o.D[q][i]/1000; }); M.seen=o.seen||0; M.shots=o.shots||0; M.rounds=o.rounds||0; return M; }catch(_){ return fresh(); } }
  return {NB,XB,AIM,HB,GM,DMIN,DMAX,HZ,LEV,all,label,train,fresh,player,tony,pack,unpack,slideT,at,base};
};

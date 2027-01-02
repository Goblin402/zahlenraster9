/* =====================================================================
   ECHTE KLAENGE (alle Labore): gehaltene Schuesse, Pfosten und Tipper, aus Turnier-Clips herausgeloest.
   __HALT = {hz, ZR:[..], TW:[..], PF:[..]}, __TIPP = {hz, v:[..]} (base64, 16 bit)
   ===================================================================== */
window.KLANG=(()=>{
  const K={c:null,b:{},sack:{},letzt:{},log:[]};
  const lies=(D,l)=>l.map(b=>{ const r=atob(b), n=r.length/2, a=K.c.createBuffer(1,n,D.hz), d=a.getChannelData(0); for(let i=0;i<n;i++){ const x=r.charCodeAt(2*i)|(r.charCodeAt(2*i+1)<<8); d[i]=(x>32767?x-65536:x)/32768; } return a; });
  /* Raum: Tischkasten klingt kurz nach (gedaempfte Eigentoene), dann heller Hall einer Halle. Alles in einer Impulsantwort */
  const RAUM={ hall:.55, tisch:.16, nass:{ZR:3.2,TW:3.2,PF:3.4,tipp:2.6} };
  function raum(c){ const sr=c.sampleRate, n=Math.floor(sr*.75), b=c.createBuffer(2,n,sr); let z=7; const R=()=>(z=(z*16807)%2147483647)/2147483647;
    const M=Array.from({length:26},(_,i)=>{ const f=380*Math.pow(15,i/25)*(.94+.12*R()); return [2*Math.PI*f/sr, 6.9/((RAUM.tisch*Math.pow(900/Math.max(900,f),.35))*sr), R()*6.3, .8+.4*R()]; }), E=[[.0071,.5],[.0113,-.42],[.0174,.36],[.0237,-.3],[.0331,.26],[.0437,-.2]];
    for(let k=0;k<2;k++){ const d=b.getChannelData(k); let lp=0; for(let i=0;i<n;i++){ const t=i/sr; let v=0; if(t<.3) for(const [w,a,p,g] of M) v+=g*Math.exp(-a*i)*Math.sin(w*i+p+k*.7)*.05; const e=Math.min(1,t/.012)*Math.exp(-6.9*t/RAUM.hall); const q=Math.min(.95,.25+1.1*t); lp+=(1-q)*((R()*2-1)-lp); d[i]=v+lp*e*.34; } E.forEach(([t,g],i)=>{ const j=Math.floor((t+k*.0009*(i%3))*sr); d[j]+=g*.5; }); }
    return b; }
  function netz(c,ziel){ const ein={}, f=c.createConvolver(), hp=c.createBiquadFilter(); f.normalize=true; f.buffer=raum(c); hp.type='highpass'; hp.frequency.value=260; hp.connect(f); f.connect(ziel); ein.dry=ziel; ein.wet=hp; return ein; }
  function an(){ try{ if(!K.c){ const AC=window.AudioContext||window.webkitAudioContext; K.c=new AC(); K.aus=K.c.createDynamicsCompressor(); K.aus.threshold.value=-5; K.aus.knee.value=4; K.aus.ratio.value=8; K.aus.attack.value=.002; K.aus.release.value=.09; K.aus.connect(K.c.destination); K.n=netz(K.c,K.aus); const H=window.__HALT, T=window.__TIPP; if(H) for(const g of ['ZR','TW','PF']) K.b[g]=lies(H,H[g]); if(T) K.b.tipp=lies(T,T.v); } if(K.c.state!=='running') K.c.resume(); }catch(_){} }
  /* gemischter Beutel: alle Varianten kommen dran, nie zweimal dieselbe hintereinander */
  function zieh(g){ const n=K.b[g].length; let s=K.sack[g]; if(!s||!s.length){ s=K.sack[g]=Array.from({length:n},(_,i)=>i).sort(()=>Math.random()-.5); if(n>1&&s[s.length-1]===K.letzt[g]) s.unshift(s.pop()); } return K.letzt[g]=s.pop(); }
  function spiel(g,laut){ const a=AUDIO.state; if(!a.sfxOn) return true; if(!K.c||K.c.state!=='running'||!K.b[g]||!K.b[g].length) return false; const i=zieh(g), s=K.c.createBufferSource(), v=K.c.createGain(); K.log.push(g+i); if(K.log.length>200) K.log.shift();
    s.buffer=K.b[g][i]; s.playbackRate.value=.97+Math.random()*.06; v.gain.value=Math.min(1,a.masterVol*a.sfxVol*laut*(.88+Math.random()*.24)); leg(K.c,K.n,s,v,g); s.start(); return true; }
  function leg(c,n,s,v,g){ const w=c.createGain(); w.gain.value=RAUM.nass[g]; s.connect(v); v.connect(n.dry); v.connect(w); w.connect(n.wet); }
  const alt=AUDIO.save;
  /* wer gehalten hat, sagt die Ballposition; klappt etwas nicht, kommt der alte Ton */
  AUDIO.save=function(){ const g=ball.posted?'PF':(ball.y>yGoalie||Math.abs(effDef()-ball.x)<defHalf)?'ZR':'TW'; let ok=false; try{ ok=spiel(g,1.3); }catch(_){} if(!ok) alt(); };
  document.addEventListener('pointerdown',an,true);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&K.c) an(); });
  /* Probe ohne Lautsprecher: rechnet einen Klang fertig aus (fuer Tests) */
  async function probe(g,i,nass){ an(); const c=new OfflineAudioContext(1,48000,48000), n=netz(c,c.destination), s=c.createBufferSource(), v=c.createGain(); s.buffer=K.b[g][i]; const a=RAUM.nass[g]; if(nass!=null) RAUM.nass[g]=nass; leg(c,n,s,v,g); RAUM.nass[g]=a; s.start(); return Array.from((await c.startRendering()).getChannelData(0)); }
  return {an,probe,RAUM,tipp:()=>{ try{ spiel("tipp",1); }catch(_){} },ton:(g,l)=>{ try{ return spiel(g,l); }catch(_){ return false; } },_:K};
})();

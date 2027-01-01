/* =====================================================================
   ECHTE KLAENGE (alle Labore): gehaltene Schuesse, Pfosten und Tipper, aus Turnier-Clips herausgeloest.
   __HALT = {hz, ZR:[..], TW:[..], PF:[..]}, __TIPP = {hz, v:[..]} (base64, 16 bit)
   ===================================================================== */
window.KLANG=(()=>{
  const K={c:null,b:{},sack:{},letzt:{},log:[]};
  const lies=(D,l)=>l.map(b=>{ const r=atob(b), n=r.length/2, a=K.c.createBuffer(1,n,D.hz), d=a.getChannelData(0); for(let i=0;i<n;i++){ const x=r.charCodeAt(2*i)|(r.charCodeAt(2*i+1)<<8); d[i]=(x>32767?x-65536:x)/32768; } return a; });
  function an(){ try{ if(!K.c){ const AC=window.AudioContext||window.webkitAudioContext; K.c=new AC(); const H=window.__HALT, T=window.__TIPP; if(H) for(const g of ['ZR','TW','PF']) K.b[g]=lies(H,H[g]); if(T) K.b.tipp=lies(T,T.v); } if(K.c.state!=='running') K.c.resume(); }catch(_){} }
  /* gemischter Beutel: alle Varianten kommen dran, nie zweimal dieselbe hintereinander */
  function zieh(g){ const n=K.b[g].length; let s=K.sack[g]; if(!s||!s.length){ s=K.sack[g]=Array.from({length:n},(_,i)=>i).sort(()=>Math.random()-.5); if(n>1&&s[s.length-1]===K.letzt[g]) s.unshift(s.pop()); } return K.letzt[g]=s.pop(); }
  function spiel(g,laut){ const a=AUDIO.state; if(!a.sfxOn) return true; if(!K.c||K.c.state!=='running'||!K.b[g]||!K.b[g].length) return false; const i=zieh(g), s=K.c.createBufferSource(), v=K.c.createGain(); K.log.push(g+i); if(K.log.length>200) K.log.shift();
    s.buffer=K.b[g][i]; s.playbackRate.value=.97+Math.random()*.06; v.gain.value=Math.min(1,a.masterVol*a.sfxVol*laut*(.88+Math.random()*.24)); s.connect(v); v.connect(K.c.destination); s.start(); return true; }
  const alt=AUDIO.save;
  /* wer gehalten hat, sagt die Ballposition; klappt etwas nicht, kommt der alte Ton */
  AUDIO.save=function(){ const g=ball.posted?'PF':(ball.y>yGoalie||Math.abs(effDef()-ball.x)<defHalf)?'ZR':'TW'; let ok=false; try{ ok=spiel(g,1.3); }catch(_){} if(!ok) alt(); };
  document.addEventListener('pointerdown',an,true);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&K.c) an(); });
  return {an,tipp:()=>{ try{ spiel('tipp',1); }catch(_){} },_:K};
})();

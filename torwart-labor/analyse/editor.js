/* =====================================================================
   RHYTHMUS-EDITOR – Torwartstangen selbst fahren, aufnehmen, teilen,
   und von einem Bot auf Schwaechen pruefen lassen.
   Basis: unveraenderte TFoos-3D-Szene (1.1 / Build 4).
   ===================================================================== */
(function(){
'use strict';
const ED_VER='editor-1.0';
const MAXREC=15;                       // Sekunden
const HZ=60;
const VMAX=2600;                       // Einheiten/s – so schnell folgt die Stange dem Daumen
const G_MIN=GL, G_MAX=GR, D_MIN=GL-S, D_MAX=GR;
const $=id=>document.getElementById(id);
const lsGet=(k,d)=>{ try{ const v=localStorage.getItem('trhy_'+k); return v==null?d:JSON.parse(v); }catch(_){ return d; } };
const lsSet=(k,v)=>{ try{ localStorage.setItem('trhy_'+k,JSON.stringify(v)); }catch(_){} };

/* ---------------- Perspektiven ---------------- */
const VIEWS={
  B:{ name:'Seite (Torwart-Platz)', pos:[-1.25,1.05,-0.30], look:[0.05,-0.20,-0.30], fov:62 },
  A:{ name:'Hinter dem Tor',       pos:[0,1.18,-1.08],     look:[0,-0.62,-0.12],    fov:50 }
};
let VIEW=lsGet('view','B');

/* ---------------- Zustand ---------------- */
const ST={ mode:'free', rec:null, play:null, cur:null, tg:CX-30, td:CX+40-S, lastT:0, countdown:0 };
goalieX=ST.tg; rodX=ST.td;

/* ---------------- Szene ---------------- */
paused=true;
/* Spiellogik ganz abklemmen: showScreen('game') hebt 'paused' wieder auf, dann fuhr die Zufalls-Verteidigung mit.
   Im Editor bewegen nur die Daumen (oder das Abspielen) die Stangen. */
updatePuppets=function(){}; updateReaction=function(){}; updateBall=function(){};
gameMode='keeper'; try{ setView('td'); }catch(_){ view='td'; }
ball.phase='idle'; ball.x=restX; ball.y=yBar; shooterX=restX; ball.result=null;
window.updCam=function(){ if(!camera) return; const v=VIEWS[VIEW];
  camera.position.set(v.pos[0],v.pos[1],v.pos[2]); camera.lookAt(v.look[0],v.look[1],v.look[2]);
  camera.fov=v.fov; camera.updateProjectionMatrix(); };
function fit(){
  const w=window.innerWidth, h=window.innerHeight, dpr=Math.min(2,window.devicePixelRatio||1);
  cv3.style.cssText='position:fixed;left:0;top:0;width:'+w+'px;height:'+h+'px;display:block;z-index:1;border-radius:0;margin:0';
  const W=Math.round(w*dpr), H=Math.round(h*dpr);
  if(!renderer) init3d();
  renderer.setPixelRatio(1); renderer.setSize(W,H,false);
  camera.aspect=W/H; updCam(); camera.updateMatrixWorld(true);
  layoutPads();
}

/* ---------------- Oberflaeche ---------------- */
const css=`
body.ed #wrap,body.ed #appBg,body.ed #onb{visibility:hidden}
body.ed #cv3d{visibility:visible}
#ed{position:fixed;inset:0;z-index:10;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#e8edf2;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#ed *{box-sizing:border-box}
#edTop{position:absolute;left:0;right:0;top:0;padding:max(12px,env(safe-area-inset-top)) 14px 22px 58px;display:flex;align-items:center;gap:8px;
  background:linear-gradient(#05070ae8,#05070a00);pointer-events:auto}
#edTop .t{font-weight:800;font-size:17px}#edTop .sp{flex:1}
.eb{height:36px;padding:0 12px;border-radius:12px;border:1px solid #ffffff22;background:#0d1218cc;color:#e8edf2;font-weight:700;font-size:13px;pointer-events:auto}
.eb.pri{background:linear-gradient(180deg,#5FC24F,#3f9a36);color:#06210a;border:0}
.eb.rec{background:#ff4d4d;color:#fff;border:0}
#edBottom{position:absolute;left:0;right:0;bottom:0;padding:26px 14px max(16px,env(safe-area-inset-bottom));pointer-events:none;
  background:linear-gradient(#05070a00,#05070af0 30%)}
#edBtns{display:flex;gap:8px;pointer-events:auto}
#edBtns .eb{flex:1;height:48px;font-size:15px;border-radius:14px}
#edStatus{text-align:center;margin:0 0 10px;font-size:14px;font-weight:700;min-height:22px}
#edStatus .bar{height:6px;border-radius:3px;background:#ffffff1f;overflow:hidden;margin:6px 30px 0}
#edStatus .bar i{display:block;height:100%;background:#ff4d4d;width:0}
.pad{position:absolute;pointer-events:auto;border-radius:22px;background:#ffffff0f;border:1px solid #ffffff26;touch-action:none;
  backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}
.pad .pl{position:absolute;left:0;right:0;text-align:center;font-size:12px;font-weight:700;opacity:.85;top:8px}
.pad .tr{position:absolute;background:#ffffff33;border-radius:2px}
.pad .kn{position:absolute;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:#45A83C;box-shadow:0 0 0 6px #45A83C33;transition:box-shadow .15s}
.pad.act .kn{box-shadow:0 0 0 12px #45A83C55}
.pad .post{position:absolute;background:#ffffffaa;border-radius:1px}
#edCount{position:absolute;inset:0;display:none;align-items:center;justify-content:center;font-size:96px;font-weight:900;text-shadow:0 6px 30px #000a;pointer-events:none}
.sheet{position:fixed;left:0;right:0;bottom:0;max-height:86vh;overflow:auto;z-index:30;background:#0b1016f7;border-top:1px solid #ffffff1f;border-radius:22px 22px 0 0;
  padding:18px 16px max(24px,env(safe-area-inset-bottom));display:none;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#e8edf2}
.sheet.on{display:block}.sheet h2{margin:2px 0 10px;font-size:20px}.sheet h3{font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#8b95a1;margin:16px 0 8px}
.sheet p{font-size:14px;line-height:1.45;color:#c4ccd4;margin:6px 0}
.sheet .row{display:flex;gap:8px;align-items:center}
.sheet .it{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid #ffffff12}
.sheet .it .tx{flex:1;font-size:14px}.sheet .it small{color:#8b95a1}
.sheet textarea{width:100%;min-height:90px;border-radius:12px;background:#ffffff0d;color:#e8edf2;border:1px solid #ffffff22;padding:10px;font-size:12px;font-family:ui-monospace,Menlo,monospace}
.seg2{display:flex;gap:8px}.seg2 button{flex:1;padding:12px 6px;border-radius:13px;border:1px solid #ffffff18;background:#ffffff0c;color:#dfe6ec;font-weight:700;font-size:14px}
.seg2 button.on{background:#45A83C2e;border-color:#5FC24F;color:#fff}
#edCanvas{width:100%;height:150px;display:block;border-radius:12px;background:#ffffff08}
.kp{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0}
.kp div{background:#ffffff0a;border:1px solid #ffffff12;border-radius:14px;padding:10px 6px;text-align:center}.kp b{display:block;font-size:20px}.kp span{font-size:11px;color:#8b95a1}
.wk{padding:9px 12px;border-radius:12px;background:#ff6b6b14;border:1px solid #ff6b6b33;margin:6px 0;font-size:14px}
#edToast{position:fixed;left:50%;top:86px;transform:translateX(-50%);background:#0d1218f2;border:1px solid #ffffff22;padding:9px 14px;border-radius:12px;font-size:14px;z-index:40;display:none;
  font-family:-apple-system,Inter,system-ui,sans-serif;color:#e8edf2}
`;
function ui(){
  const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  document.body.classList.add('ed');
  const d=document.createElement('div'); d.id='ed';
  d.innerHTML=`<div id="edTop"><span class="t">Rhythmus-Editor</span><span class="sp"></span>
      <button class="eb" id="edView">Ansicht</button><button class="eb" id="edList">Rhythmen</button></div>
    <div class="pad" id="padG"><div class="pl">Torwart</div><div class="tr"></div><div class="kn"></div></div>
    <div class="pad" id="padD"><div class="pl">Zweierreihe</div><div class="tr"></div><div class="kn"></div></div>
    <div id="edCount"></div>
    <div id="edBottom"><div id="edStatus"><span id="edStT">Frei fahren – oder aufnehmen</span><div class="bar" id="edBar" style="display:none"><i></i></div></div>
      <div id="edBtns"><button class="eb rec" id="edRec">● Aufnehmen</button><button class="eb" id="edPlay" disabled>▶ Abspielen</button><button class="eb" id="edMore" disabled>Bot-Test</button></div></div>`;
  document.body.appendChild(d);
  const s1=document.createElement('div'); s1.className='sheet'; s1.id='shList'; document.body.appendChild(s1);
  const s2=document.createElement('div'); s2.className='sheet'; s2.id='shBot'; document.body.appendChild(s2);
  const s3=document.createElement('div'); s3.className='sheet'; s3.id='shView'; document.body.appendChild(s3);
  const to=document.createElement('div'); to.id='edToast'; document.body.appendChild(to);
  $('edRec').onclick=()=>{ if(ST.mode==='rec'||ST.mode==='count') stopRec(); else startCountdown(); };
  $('edPlay').onclick=()=>{ if(ST.mode==='play') stopPlay(); else startPlay(ST.cur); };
  $('edMore').onclick=()=>openBot(ST.cur);
  $('edList').onclick=openList; $('edView').onclick=openView;
  bindPad('padG','g'); bindPad('padD','d');
  // Tippen ausserhalb schliesst Blaetter
  document.addEventListener('pointerdown',e=>{ document.querySelectorAll('.sheet.on').forEach(sh=>{ if(!sh.contains(e.target) && !e.target.closest('#edTop')) sh.classList.remove('on'); }); },true);
}
function toast(t){ const e=$('edToast'); e.textContent=t; e.style.display='block'; clearTimeout(toast._t); toast._t=setTimeout(()=>e.style.display='none',2200); }

/* ---------------- Pads (absolute Steuerung, Richtung passend zur Ansicht) ---------------- */
let PADS={};
function screenDir(fieldY){
  camera.updateMatrixWorld(true);
  // Bildschirmrichtung, in die eine Puppe auf der Stange 'fieldY' wandert, wenn x waechst
  const a=new THREE.Vector3(fx2w(GL),0.05,dy2z(fieldY)).project(camera);
  const b=new THREE.Vector3(fx2w(GR),0.05,dy2z(fieldY)).project(camera);
  return {dx:b.x-a.x, dy:-(b.y-a.y)};          // Bildschirm: y nach unten
}
function layoutPads(){
  const w=window.innerWidth, h=window.innerHeight, bottom=parseFloat(getComputedStyle($('edBottom')).height)||130;
  const pg=$('padG'), pd=$('padD');
  const dir=screenDir(yGoalie), vertical=Math.abs(dir.dy)>Math.abs(dir.dx);
  PADS.vertical=vertical;
  if(vertical){
    const ph=Math.min(230,h*0.30), pw=92, top=h-bottom-ph-12;
    Object.assign(pg.style,{left:'12px',top:top+'px',width:pw+'px',height:ph+'px'});
    Object.assign(pd.style,{left:(w-pw-12)+'px',top:top+'px',width:pw+'px',height:ph+'px'});
  } else {
    const ph=118, pw=(w-36)/2, top=h-bottom-ph-10;
    Object.assign(pg.style,{left:'12px',top:top+'px',width:pw+'px',height:ph+'px'});
    Object.assign(pd.style,{left:(24+pw)+'px',top:top+'px',width:pw+'px',height:ph+'px'});
  }
  // Richtung: waechst x auf dem Bildschirm nach oben/rechts oder unten/links?
  PADS.sign = vertical ? (dir.dy<0?1:-1) : (dir.dx>0?1:-1);
  for(const [id,k] of [['padG','g'],['padD','d']]){
    const p=$(id), tr=p.querySelector('.tr');
    p.querySelectorAll('.post').forEach(e=>e.remove());
    if(vertical) Object.assign(tr.style,{left:'50%',width:'4px',marginLeft:'-2px',top:'34px',bottom:'18px',height:''});
    else Object.assign(tr.style,{top:'60%',height:'4px',marginTop:'-2px',left:'18px',right:'18px',width:''});
    // Pfosten-Markierungen auf der Spur (wo das Tor beginnt/endet)
    for(const x of [GL,GR]){ const m=document.createElement('div'); m.className='post'; p.appendChild(m);
      const f=valToFrac(k,x), r=padRect(p);
      if(vertical) Object.assign(m.style,{left:'calc(50% - 9px)',width:'18px',height:'2px',top:(r.a+(1-f)*(r.len))+'px'});
      else Object.assign(m.style,{top:'calc(60% - 9px)',height:'18px',width:'2px',left:(r.a+f*r.len)+'px'}); }
  }
  syncPads();
}
function padRect(p){ const r=p.getBoundingClientRect();
  return PADS.vertical?{a:34,len:r.height-52}:{a:18,len:r.width-36}; }
function valToFrac(k,v){ const lo=k==='g'?G_MIN:D_MIN, hi=k==='g'?G_MAX:D_MAX; let f=(v-lo)/(hi-lo); if(PADS.sign<0) f=1-f; return f; }
function fracToVal(k,f){ const lo=k==='g'?G_MIN:D_MIN, hi=k==='g'?G_MAX:D_MAX; if(PADS.sign<0) f=1-f; return lo+clamp(f,0,1)*(hi-lo); }
function syncPads(){
  for(const [id,k] of [['padG','g'],['padD','d']]){
    const p=$(id), kn=p.querySelector('.kn'), r=padRect(p), f=valToFrac(k,k==='g'?goalieX:rodX);
    if(PADS.vertical){ kn.style.left='50%'; kn.style.top=(r.a+(1-f)*r.len)+'px'; }
    else { kn.style.top='60%'; kn.style.left=(r.a+f*r.len)+'px'; }
  }
}
function bindPad(id,k){
  const p=$(id); let pid=null;
  const upd=e=>{ const b=p.getBoundingClientRect(), r=padRect(p);
    let f=PADS.vertical?1-((e.clientY-b.top-r.a)/r.len):((e.clientX-b.left-r.a)/r.len);
    const v=fracToVal(k,f); if(k==='g') ST.tg=v; else ST.td=v; };
  p.addEventListener('pointerdown',e=>{ if(ST.mode==='play') return; pid=e.pointerId; try{ p.setPointerCapture(pid); }catch(_){} p.classList.add('act'); upd(e); e.preventDefault(); });
  p.addEventListener('pointermove',e=>{ if(e.pointerId!==pid) return; upd(e); e.preventDefault(); });
  const end=e=>{ if(e.pointerId!==pid) return; pid=null; p.classList.remove('act'); };
  p.addEventListener('pointerup',end); p.addEventListener('pointercancel',end);
}

/* ---------------- Takt ---------------- */
function frame(now){
  const dt=Math.min(0.05,(now-(ST.lastT||now))/1000); ST.lastT=now;
  if(ST.mode==='play' && ST.play){ playStep(now); }
  else {
    goalieX=moveTo(goalieX,clamp(ST.tg,G_MIN,G_MAX),VMAX,dt);
    rodX=moveTo(rodX,clamp(ST.td,D_MIN,D_MAX),VMAX,dt);
  }
  if(ST.mode==='rec' && ST.rec){
    const t=now-ST.rec.t0; ST.rec.t.push(Math.round(t)); ST.rec.g.push(Math.round(goalieX*10)); ST.rec.d.push(Math.round(rodX*10));
    const f=t/1000/MAXREC; $('edBar').querySelector('i').style.width=(f*100)+'%';
    $('edStT').textContent='Aufnahme '+(t/1000).toFixed(1).replace('.',',')+' / '+MAXREC+' s';
    if(t>=MAXREC*1000) stopRec();
  }
  syncPads();
  requestAnimationFrame(frame);
}

/* ---------------- Aufnahme ---------------- */
function startCountdown(){
  stopPlay(); ST.mode='count'; let n=3; const el=$('edCount'); el.style.display='flex';
  $('edRec').textContent='■ Stopp';
  const step=()=>{ if(ST.mode!=='count') { el.style.display='none'; return; }
    if(n>0){ el.textContent=n; try{ HAPTIC.light(); }catch(_){} n--; setTimeout(step,650); }
    else { el.textContent='Los!'; setTimeout(()=>el.style.display='none',350); startRec(); } };
  step();
}
function startRec(){
  ST.mode='rec'; ST.rec={ v:1, t0:performance.now(), t:[], g:[], d:[] };
  $('edBar').style.display='block'; $('edRec').textContent='■ Stopp';
}
function stopRec(){
  const was=ST.mode; ST.mode='free'; $('edRec').textContent='● Aufnehmen'; $('edBar').style.display='none'; $('edCount').style.display='none';
  if(was!=='rec'||!ST.rec||ST.rec.t.length<30){ $('edStT').textContent='Frei fahren – oder aufnehmen'; ST.rec=null; return; }
  const r=ST.rec; ST.rec=null;
  const rh={ id:'r'+Date.now().toString(36), name:'Rhythmus '+(listRh().length+1), created:Date.now(), view:VIEW, ver:ED_VER,
             dur:r.t[r.t.length-1]/1000, t:r.t, g:r.g, d:r.d };
  saveRh(rh); ST.cur=rh;
  $('edStT').textContent=rh.name+' gespeichert ('+rh.dur.toFixed(1).replace('.',',')+' s)';
  $('edPlay').disabled=false; $('edMore').disabled=false;
  try{ HAPTIC.success(); }catch(_){}
}

/* ---------------- Abspielen ---------------- */
function startPlay(rh){ if(!rh) return; ST.mode='play'; ST.play={rh,t0:performance.now(),i:0}; $('edPlay').textContent='■ Stopp'; }
function stopPlay(){ if(ST.mode!=='play') return; ST.mode='free'; ST.play=null; $('edPlay').textContent='▶ Abspielen'; ST.tg=goalieX; ST.td=rodX; $('edStT').textContent=ST.cur?ST.cur.name:''; }
function playStep(now){
  const P=ST.play, rh=P.rh, t=now-P.t0;
  if(t>rh.t[rh.t.length-1]){ P.t0=now; return; }                 // Endlosschleife
  while(P.i<rh.t.length-2 && rh.t[P.i+1]<t) P.i++;
  const a=P.i, b=a+1, u=clamp((t-rh.t[a])/Math.max(1,rh.t[b]-rh.t[a]),0,1);
  goalieX=(rh.g[a]+(rh.g[b]-rh.g[a])*u)/10; rodX=(rh.d[a]+(rh.d[b]-rh.d[a])*u)/10;
  $('edStT').textContent='▶ '+rh.name+' · '+(t/1000).toFixed(1).replace('.',',')+' s';
}

/* ---------------- Speicher & Teilen ---------------- */
function listRh(){ return lsGet('list',[]); }
function saveRh(rh){ const l=listRh().filter(x=>x.id!==rh.id); l.unshift(rh); lsSet('list',l.slice(0,60)); }
function delRh(id){ lsSet('list',listRh().filter(x=>x.id!==id)); }
/* Code: 30 Bilder/s, ganze Einheiten, Differenzen als Bytes -> base64url. "TRH1." + name + "." + daten */
function encodeRh(rh){
  const step=1000/30, n=Math.max(2,Math.round(rh.t[rh.t.length-1]/step)+1), bytes=[];
  let pg=null, pd=null, i=0;
  const at=(arr,tt)=>{ while(i<rh.t.length-2 && rh.t[i+1]<tt) i++; const u=clamp((tt-rh.t[i])/Math.max(1,rh.t[i+1]-rh.t[i]),0,1); return (arr[i]+(arr[i+1]-arr[i])*u)/10; };
  const gs=[], ds=[];
  for(let k=0;k<n;k++){ const tt=k*step; i=0; gs.push(Math.round(at(rh.g,tt))); }
  for(let k=0;k<n;k++){ const tt=k*step; i=0; ds.push(Math.round(at(rh.d,tt))); }
  const push16=v=>{ v=v&0xffff; bytes.push(v>>8,v&255); };
  push16(n); push16(gs[0]); push16(ds[0]);
  for(let k=1;k<n;k++){ bytes.push(clamp(gs[k]-gs[k-1],-127,127)&255, clamp(ds[k]-ds[k-1],-127,127)&255); }
  let s=''; for(const b of bytes) s+=String.fromCharCode(b);
  const name=encodeURIComponent(rh.name||'Rhythmus').replace(/\./g,'%2E');
  return 'TRH1.'+name+'.'+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decodeRh(code){
  code=(code||'').trim(); const m=code.match(/TRH1\.([^.\s]*)\.([A-Za-z0-9_-]+)/); if(!m) throw new Error('kein Code');
  const name=decodeURIComponent(m[1]); let b=m[2].replace(/-/g,'+').replace(/_/g,'/'); while(b.length%4) b+='=';
  const s=atob(b), by=[...s].map(c=>c.charCodeAt(0));
  const r16=o=>{ let v=(by[o]<<8)|by[o+1]; if(v>32767) v-=65536; return v; };
  const n=r16(0); let g=r16(2), d=r16(4); const t=[0], G=[g*10], D=[d*10];
  for(let k=1;k<n;k++){ const dg=by[6+(k-1)*2], dd=by[7+(k-1)*2]; g+=(dg>127?dg-256:dg); d+=(dd>127?dd-256:dd);
    t.push(Math.round(k*1000/30)); G.push(g*10); D.push(d*10); }
  return { id:'r'+Date.now().toString(36), name, created:Date.now(), imported:true, dur:t[t.length-1]/1000, t, g:G, d:D, ver:ED_VER };
}
async function shareCode(rh){
  const code=encodeRh(rh), text='TFoos-Torwartrhythmus „'+rh.name+'“: '+code;
  try{ if(navigator.share){ await navigator.share({text}); return; } }catch(e){ if(e&&e.name==='AbortError') return; }
  try{ await navigator.clipboard.writeText(code); toast('Code kopiert'); }catch(_){ prompt('Code kopieren:',code); }
}

/* ---------------- Blaetter ---------------- */
function fmt(ms){ const d=new Date(ms), p=n=>String(n).padStart(2,'0'); return p(d.getDate())+'.'+p(d.getMonth()+1)+'. '+p(d.getHours())+':'+p(d.getMinutes()); }
function openList(){
  const sh=$('shList'), l=listRh();
  sh.innerHTML=`<h2>Rhythmen</h2>${l.length?'':'<p>Noch keine. Tippe auf „Aufnehmen“ und fahre bis zu 15 Sekunden.</p>'}
    ${l.map(r=>`<div class="it" data-id="${r.id}"><div class="tx"><b>${r.name}</b>${r.imported?' · <small>importiert</small>':''}<br><small>${fmt(r.created)} · ${r.dur.toFixed(1).replace('.',',')} s</small></div>
      <button class="eb" data-x="sel">Wählen</button><button class="eb" data-x="share">Teilen</button><button class="eb" data-x="ren">✎</button><button class="eb" data-x="del">✕</button></div>`).join('')}
    <p style="font-size:13px;color:#8b95a1">Schießen gegen diese Rhythmen: im Torwart-Labor unter „Verteidigung → Rhythmen“. Ein Freund fügt deinen Code dort oder hier ein.</p>
    <h3>Code von einem Freund einfügen</h3><textarea id="edImp" placeholder="TRH1.…"></textarea>
    <div class="row" style="margin-top:8px"><button class="eb" id="edPaste">Einfügen</button><button class="eb pri" id="edImpGo">Übernehmen</button></div>`;
  sh.classList.add('on');
  sh.querySelectorAll('.it').forEach(it=>{ const r=listRh().find(x=>x.id===it.dataset.id);
    it.querySelector('[data-x="sel"]').onclick=()=>{ ST.cur=r; $('edPlay').disabled=false; $('edMore').disabled=false; sh.classList.remove('on'); startPlay(r); };
    it.querySelector('[data-x="share"]').onclick=()=>shareCode(r);
    it.querySelector('[data-x="ren"]').onclick=()=>{ const n=prompt('Name',r.name); if(n){ r.name=n.slice(0,40); saveRh(r); openList(); } };
    it.querySelector('[data-x="del"]').onclick=()=>{ if(confirm('„'+r.name+'“ löschen?')){ delRh(r.id); openList(); } };
  });
  $('edPaste').onclick=()=>{ try{ navigator.clipboard.readText().then(t=>$('edImp').value=t); }catch(_){ $('edImp').focus(); } };
  $('edImpGo').onclick=()=>{ try{ const r=decodeRh($('edImp').value); saveRh(r); ST.cur=r; $('edPlay').disabled=false; $('edMore').disabled=false; toast('„'+r.name+'“ übernommen'); sh.classList.remove('on'); startPlay(r); }
    catch(_){ toast('Code nicht erkannt'); } };
}
function openView(){
  const sh=$('shView');
  sh.innerHTML=`<h2>Ansicht</h2><div class="seg2"><button data-v="B">Seite<br><small>wo du als Torwart stehst</small></button><button data-v="A">Hinter dem Tor<br><small>Puppen fahren links/rechts</small></button></div>
    <p style="margin-top:12px">Die Steuerfelder passen sich der Ansicht an: Die Puppe bewegt sich immer in die Richtung, in die du den Daumen schiebst.</p>`;
  sh.querySelectorAll('button').forEach(b=>{ b.classList.toggle('on',b.dataset.v===VIEW); b.onclick=()=>{ VIEW=b.dataset.v; lsSet('view',VIEW); fit(); openView(); }; });
  sh.classList.add('on');
}

/* ---------------- Bot-Test: wo ist dein Rhythmus verwundbar? ---------------- */
function rhSampler(rh){
  // Positionen zu beliebiger Zeit (s), ab Ende festhalten
  return t=>{ const ms=t*1000; let lo=0, hi=rh.t.length-1;
    if(ms<=rh.t[0]) return [rh.g[0]/10,rh.d[0]/10]; if(ms>=rh.t[hi]) return [rh.g[hi]/10,rh.d[hi]/10];
    while(hi-lo>1){ const m=(lo+hi)>>1; if(rh.t[m]<=ms) lo=m; else hi=m; }
    const u=(ms-rh.t[lo])/Math.max(1,rh.t[hi]-rh.t[lo]);
    return [(rh.g[lo]+(rh.g[hi]-rh.g[lo])*u)/10,(rh.d[lo]+(rh.d[hi]-rh.d[lo])*u)/10]; };
}
function actDef(d1){ const d2=d1+S, lin=d1>=GL-1&&d1<=GR+1, rin=d2>=GL-1&&d2<=GR+1;
  if(lin&&!rin) return d1; if(rin&&!lin) return d2; return Math.abs(d1-CX)<Math.abs(d2-CX)?d1:d2; }
function gapsAt(g,ad){ const bl=[[g-goalieHalf,g+goalieHalf],[ad-defHalf,ad+defHalf]].sort((a,b)=>a[0]-b[0]); const out=[]; let x=GL;
  for(const b of bl){ if(b[0]>x) out.push([x,Math.min(b[0],GR)]); x=Math.max(x,b[1]); if(x>=GR) break; } if(x<GR) out.push([x,GR]);
  return out.filter(v=>v[1]-v[0]>0.5); }
const SIDE=pxl(5,150,110), SHOT=pxl(5,250,180);   // Standardwerte wie im Labor
function shotGoal(pos,tTap,x){
  // vereinfachte Nachbildung der Spielphysik (ohne Streuung/Pfostenregel/Lese-Parade)
  const ts=Math.abs(x-restX)/SIDE, tDef=tTap+1/60+ts+(yBar-yDef)/SHOT, tGk=tTap+1/60+ts+(yBar-yGoalie)/SHOT;
  const [,d1]=pos(tDef); if(Math.abs(actDef(d1)-x)<defHalf) return false;
  const [g]=pos(tGk); return Math.abs(g-x)>=goalieHalf;
}
function analyzeRh(rh){
  const pos=rhSampler(rh), T=rh.dur, dt=0.05, xs=[]; for(let i=0;i<45;i++) xs.push(GL+1+(goalW-2)*i/44);
  const lat=0.25, flight=0.45, res=[];
  for(let t=0;t<=T-flight;t+=dt){
    const share=xs.filter(x=>shotGoal(pos,t,x)).length/xs.length;
    const [gs,ds]=pos(Math.max(0,t-lat)), gp=gapsAt(gs,actDef(ds));
    const big=gp.length?gp.reduce((a,b)=>(b[1]-b[0]>a[1]-a[0]?b:a)):null;
    const bot=big?shotGoal(pos,t,(big[0]+big[1])/2):false;
    const [g0,d0]=pos(t); const gnow=gapsAt(g0,actDef(d0));
    res.push({t,share,bot,big:big?(big[0]+big[1])/2:null,gaps:gnow});
  }
  // Schwachstellen: >= 0,3 s am Stueck mehr als 60 % des Tores treffbar
  const weak=[]; let s=null;
  res.forEach((r,i)=>{ if(r.share>=0.6){ if(!s) s={a:r.t,b:r.t,xs:[]}; s.b=r.t; s.xs.push(r.big); } else if(s){ if(s.b-s.a>=0.3) weak.push(s); s=null; } });
  if(s&&s.b-s.a>=0.3) weak.push(s);
  // Wiederholung: Autokorrelation der Torwartbewegung
  const n=Math.floor(T/0.05), gser=[]; for(let i=0;i<n;i++) gser.push(pos(i*0.05)[0]);
  const mu=gser.reduce((a,b)=>a+b,0)/Math.max(1,n); let best={lag:0,r:0};
  const v0=gser.reduce((a,b)=>a+(b-mu)*(b-mu),0)||1;
  // echter Takt = Gipfel der Autokorrelation nach einem Tal (nicht nur "bewegt sich langsam")
  const ac=[]; for(let L=0;L<Math.min(n/2,100);L++){ let c=0; for(let i=0;i+L<n;i++) c+=(gser[i]-mu)*(gser[i+L]-mu); ac.push(c/v0*(n/(n-L))); }
  let dipped=false;
  for(let L=2;L<ac.length-1;L++){ if(ac[L]<0.2) dipped=true;
    if(dipped && L*0.05>=0.5 && ac[L]>=ac[L-1] && ac[L]>=ac[L+1] && ac[L]>best.r) best={lag:L*0.05,r:ac[L]}; }
  if(v0/Math.max(1,n)<25) best={lag:0,r:0};      // kaum Bewegung -> kein Takt
  const botRate=res.length?res.filter(r=>r.bot).length/res.length:0, open=res.length?res.reduce((a,r)=>a+r.share,0)/res.length:0;
  return {res,weak,botRate,open,period:best};
}
function sideName(x){ const f=(x-GL)/goalW; return f<0.33?'links':(f>0.67?'rechts':'Mitte'); }
function openBot(rh){
  if(!rh) return; const A=analyzeRh(rh), sh=$('shBot');
  const ref=0.46;   // Survival-Zufallsverteidigung (Mittel), gemessen mit Test-Bots
  sh.innerHTML=`<h2>Bot-Test: „${rh.name}“</h2>
    <p>Ein Bot mit 250 ms Reaktionszeit schießt in jedem Moment in die größte Lücke, die er sieht. Außerdem prüfe ich für jeden Moment, wie viel vom Tor überhaupt treffbar wäre.</p>
    <div class="kp"><div><b>${Math.round(A.botRate*100)} %</b><span>Bot trifft</span></div><div><b>${Math.round(A.open*100)} %</b><span>Tor im Schnitt offen</span></div><div><b>${Math.round(ref*100)} %</b><span>Survival-Torwart</span></div></div>
    <canvas id="edCanvas"></canvas>
    <p style="font-size:12px;color:#8b95a1">Grün = Anteil des Tores, der bei einem Schuss in diesem Moment treffen würde. Rote Striche = der Bot hätte getroffen.</p>
    <h3>Schwachstellen</h3>${A.weak.length?A.weak.map(w=>{ const xs=w.xs.filter(v=>v!=null); const side=xs.length?sideName(xs.reduce((a,b)=>a+b,0)/xs.length):'';
      return `<div class="wk">${w.a.toFixed(1).replace('.',',')}–${(w.b+0.05).toFixed(1).replace('.',',')} s: über 60 % des Tores offen${side?', vor allem '+side:''}</div>`; }).join(''):'<p>Keine längeren Phasen mit weit offenem Tor – stark!</p>'}
    ${A.period.r>0.55?`<h3>Wiederholung</h3><div class="wk">Deine Torwartbewegung wiederholt sich etwa alle ${A.period.lag.toFixed(1).replace('.',',')} s (Ähnlichkeit ${Math.round(A.period.r*100)} %). Ein Stürmer kann den Takt lernen.</div>`:''}
    <div class="row" style="margin-top:12px"><button class="eb" id="edBotClose">Schließen</button><button class="eb pri" id="edBotShare">Rhythmus teilen</button></div>`;
  sh.classList.add('on');
  $('edBotClose').onclick=()=>sh.classList.remove('on'); $('edBotShare').onclick=()=>shareCode(rh);
  const c=$('edCanvas'), dpr=window.devicePixelRatio||1, W=c.clientWidth, H=c.clientHeight; c.width=W*dpr; c.height=H*dpr;
  const x=c.getContext('2d'); x.scale(dpr,dpr); const T=Math.max(0.5,rh.dur);
  x.fillStyle='#ffffff10'; x.fillRect(0,0,W,H);
  x.beginPath(); x.moveTo(0,H); A.res.forEach(r=>x.lineTo(r.t/T*W, H-r.share*(H-14))); x.lineTo(A.res.length?A.res[A.res.length-1].t/T*W:0,H); x.closePath();
  x.fillStyle='#5FC24F55'; x.fill(); x.strokeStyle='#5FC24F'; x.lineWidth=1.5; x.beginPath(); A.res.forEach((r,i)=>{ const px=r.t/T*W, py=H-r.share*(H-14); i?x.lineTo(px,py):x.moveTo(px,py); }); x.stroke();
  x.fillStyle='#ff6b6b'; A.res.forEach(r=>{ if(r.bot) x.fillRect(r.t/T*W-1,2,2,8); });
  x.fillStyle='#8b95a1'; x.font='11px -apple-system,sans-serif'; for(let s=0;s<=T;s+=Math.max(1,Math.round(T/6))) x.fillText(s+' s', s/T*W+2, H-3);
}

/* ---------------- Start ---------------- */
ui();
try{ showScreen('game'); }catch(_){}
fit();
window.addEventListener('resize',()=>setTimeout(fit,60));
requestAnimationFrame(frame);
window.__ed={ ST, encodeRh, decodeRh, analyzeRh, listRh, saveRh, fit, startPlay, VIEWS, setView:v=>{ VIEW=v; fit(); } };
})();

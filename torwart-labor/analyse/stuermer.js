/* =====================================================================
   TORWART-LABOR (Datei stuermer-labor.html; bis 1.1.2027 hiess es Stuermer-Labor): Du faehrst Torwart und Zweierreihe live, ein lernender Stuermer schiesst.
   Ballphysik, Masse und Szene sind dieselben wie in torwart-labor.html (heisst in der App Stürmer-Labor).
   ===================================================================== */
(function(){
'use strict';
const VER='stuermer-1.4', SHOTS=10, CLOCK=window.UHR||15, PAUSE=2000, VMAX=2146;     // Stange hoechstens 2 m/s
const B=window.__mkStuermer(window.__STUERMER), BT=window.__mkStuermer(window.__TONYHIRN);   // Tony hat ein eigenes Netz und merkt sich eigene Gewohnheiten
const G_MIN=CX-77*UMM, G_MAX=CX+77*UMM, D_MIN=RDMIN, D_MAX=RDMAX;          // Torwart stoppt 14 mm vor dem Pfosten, gemessen am Turniertisch
const $=id=>document.getElementById(id), mm=x=>(x-CX)/UMM, px=v=>CX+v*UMM, esc=RHY.esc;
const ls=(k,d)=>{ try{ const v=localStorage.getItem('tstr_'+k); return v==null?d:JSON.parse(v); }catch(_){ return d; } };
const sv=(k,v)=>{ try{ localStorage.setItem('tstr_'+k,JSON.stringify(v)); return true; }catch(_){ return false; } };
const MI=()=>ST.lv>2?ST.lv-2:0, MK=()=>['hirn','hirnT','hirnN'][MI()], PROFI=()=>[null,window.__TONY,window.__NICO][MI()];   // 3 = Tony, 4 = Nico: eigene Bewegungen, eigenes Gedaechtnis
const ST={ mode:'menu', lv:ls('lv',1), tg:CX-30, td:CX-S*.55, MM:[B.unpack(ls('hirn',null)),BT.unpack(ls('hirnT',null)),BT.unpack(ls('hirnN',null))], get M(){ return this.MM[MI()]; }, P:null, R:null, plan:null };
goalieX=ST.tg; rodX=ST.td;

/* ---------- Runden speichern (fuer Analysen) ---------- */
const DB={ open(){ return this.p||(this.p=new Promise((ok,no)=>{ const q=indexedDB.open('stuermerlabor',1); q.onupgradeneeded=()=>q.result.createObjectStore('runden',{keyPath:'id'}); q.onsuccess=()=>ok(q.result); q.onerror=()=>no(q.error); })); },
  put(o){ return this.open().then(d=>new Promise((ok,no)=>{ const t=d.transaction('runden','readwrite'); t.objectStore('runden').put(o); t.oncomplete=ok; t.onerror=()=>no(t.error); })); },
  all(){ return this.open().then(d=>new Promise((ok,no)=>{ const q=d.transaction('runden').objectStore('runden').getAll(); q.onsuccess=()=>ok(q.result); q.onerror=()=>no(q.error); })); } };

/* ---------- Spiel uebernehmen ---------- */
/* echtes Schusstempo, wie in torwart-labor.html */
const TP={vp:.72*1000*UMM,acc:9600*UMM,min:.06,shot:5200,t:0};
sidePx=function(){ return ball.phase==='slide'?Math.min(TP.vp,TP.acc*TP.t):TP.vp; }; shotPx=function(){ return TP.shot; };
window.__slideT=d=>{ if(ST.path) return (ST.path.p.length-1)/60; const r=TP.vp*TP.vp/(2*TP.acc); return Math.max(TP.min,d<r?Math.sqrt(2*d/TP.acc):TP.vp/TP.acc+(d-r)/TP.vp); };
const _updateBall=updateBall;
updateBall=function(dt,now){ if(ball.phase==='slide'){ TP.t+=dt/2; const q=ball.targetX-ball.x;
    /* Tony: seine echte Bahn Bild fuer Bild, dann der Schuss */
    if(ST.path){ const f=(now-ST.path.t0)*.06, p=ST.path.p; for(const t of ST.path.t) if((ST.path.f||0)<t[1]&&f>=t[1]) KLANG.tipp(); ST.path.f=f; window.__hub=0; for(const t of ST.path.t) if(f>t[0]&&f<t[1]) window.__hub=Math.max(window.__hub,Math.sin(Math.PI*(f-t[0])/(t[1]-t[0]))); if(f>=p.length-1){ window.__hub=0; window.__bahn=0; const dr=ST.path.dr||0; if(ST.path.s) window.__fuss=ST.path.s[p.length-1]; ball.x=ball.targetX; shooterX=ball.x; ST.path=null; commitShot(0,0); ball.shotTan=dr*UMM/174; ball.phase='shoot'; kickAnim=KICK; } else { ball.x=px(B.at(p,f)); if(ST.path.s) window.__fuss=B.at(ST.path.s,f); shooterX=ball.x; } return; }
    if(TP.t+dt/2<TP.min-1e-9&&Math.abs(q)<=sidePx()*dt){ ball.x=ball.targetX-(q<0?-.01:.01); shooterX=ball.x; } else _updateBall(dt,now); TP.t+=dt/2; } else { TP.t=0; _updateBall(dt,now); } };
updateReaction=function(){};
updatePuppets=function(dt,now){
  goalieX=moveTo(goalieX,clamp(ST.tg,G_MIN,G_MAX),VMAX,dt); rodX=moveTo(rodX,clamp(ST.td,D_MIN,D_MAX),VMAX,dt); biasG=biasD=biasGT=biasDT=0;
  syncPads(); think(now); };
const _resetBall=resetBall;
resetBall=function(now){ if(ST.mode!=='play'||now-ball.doneAt<PAUSE) return; if(ST.R.shots.length>=SHOTS) return; _resetBall(now); attempt(now); };
const _recordShot=recordShot; let inRound=false;
recordShot=function(res){ const r=res||ball.result; if(ST.mode==='play'&&inRound) result(r); };
/* Haptik aus Sicht des Torwarts: gehalten = gut */
const buzz=ok=>{ try{ ok?_hs():_hf(); }catch(_){} }; const _hs=HAPTIC.success.bind(HAPTIC), _hf=HAPTIC.fail.bind(HAPTIC); try{ HAPTIC.fail=function(){}; }catch(_){}

const merke=()=>sv(MK(),(MI()?BT:B).pack(ST.M));
/* ---------- Ablauf ---------- */
function begin(){
  closeAll(); ST.path=null; window.__hub=0; window.__bahn=0; KLANG.an(); ST.P=MI()?BT.tony(ST.M,PROFI(),ST.lv):B.player(ST.M,ST.lv); window.__fuss=null; ST.R={id:'st'+Date.now().toString(36),start:Date.now(),shots:[],ev:[]}; ST.plan=null;
  ball.phase='idle'; ball.result=null; ball.x=restX; ball.y=yBar; shooterX=restX; ball.posted=0; ST.mode='count'; hud(); document.body.classList.add('run'); layoutPads();
  let n=3; const el=$('stCount'), tick=()=>{ if(ST.mode!=='count') return; if(n){ el.textContent=n--; el.className='on'; setTimeout(tick,700); } else { el.className=''; ST.mode='play'; inRound=true; const now=performance.now(); resetNow(now); } }; tick();
}
function resetNow(now){ _resetBall(now); attempt(now); }
function attempt(now){ ST.t0=now; ST.plan=null; ST.path=null; if(ST.P&&ST.P.still) ST.P.still(now,0); readyStart=now; ball.x=restX; hud(); }
function think(now){
  const P=ST.P; if(!P||(ST.mode!=='play'&&ST.mode!=='count')) return;
  const live=ST.mode==='play'&&ball.phase!=='done', w=live&&ST.t0?(now-ST.t0)/1000:0;
  P.see(now,mm(goalieX),mm(rodX),live,w);
  if(ST.mode!=='play'||ball.phase!=='idle') return;
  if(P.swing){ const n=P.tipps; ball.x=px(P.swing(now,w)); shooterX=ball.x; window.__fuss=PROFI()===window.__NICO&&MI()?P.s:null; window.__hub=P.hub; if(P.tipps>n) KLANG.tipp(); }
  if(!ST.plan){ if((ST.odd=!ST.odd)) return; const q=P.decide(w,CLOCK); if(q){ ST.plan=q; q.at=now+q.delay*1000; q.w=w; } }
  if(ST.plan&&now>=ST.plan.at){ const q=ST.plan; q.i=P.T.g.length-1; spreadOn=false; const bahn=P.path?P.path(q):null; shootAt(px(q.x-(bahn&&bahn.dr||0)),now); if(bahn&&ball.phase==='slide') { ST.path={...bahn,t0:now}; window.__hub=0; const n=bahn.p.length-1; window.__bahn=bahn.p[n]-bahn.p[Math.max(0,n-8)]||1; } }
  const s=Math.floor(w); if(s!==ST.sec){ ST.sec=s; $('stMsg').textContent=s<1?'Ball liegt bereit':'Er wartet … '+s+' s'; $('stMsg').className=''; }
}
function result(r){
  const q=ST.plan, P=ST.P; if(!q) return; const goal=r==='goal', by=goal?(ball.posted?'Innenpfosten':''):ball.posted?'Pfosten':(Math.min(Math.abs(rodX-ball.x),Math.abs(rodX+S-ball.x))<defHalf?'Zweierreihe':'Torwart');
  ST.R.shots.push({i:q.i,w:Math.round(q.w*100)/100,x:Math.round(q.x*10)/10,want:Math.round(q.want),p:Math.round(q.p*100)/100,goal,by,...(q.zone?{zone:q.zone,nachTipp:!!q.nachTipp}:{})}); P.result(goal);
  const m=$('stMsg'); m.textContent=goal?'Tor':by==='Pfosten'?'Pfosten!':'Gehalten!'; m.className=goal?'bad':'good'; ST.sec=-1; buzz(!goal); hud();
  if(ST.R.shots.length>=SHOTS){ inRound=false; setTimeout(finish,1500); }
}
function finish(){
  if(ST.mode!=='play') return; ST.mode='end'; document.body.classList.remove('run'); layoutPads(); hud(); const R=ST.R, T=ST.P.T; ST.M.rounds++;
  R.goals=R.shots.filter(s=>s.goal).length; R.lv=ST.lv; R.ver=VER; R.find=findings(T,R.shots,Math.round(B.LEV[ST.lv].rt*B.HZ));
  const H=ls('hist',[]); H.push({t:R.start,lv:ST.lv,s:SHOTS-R.goals}); sv('hist',H.slice(-60)); merke();
  const i10=a=>a.map(v=>Math.round(v*10)); DB.put({id:R.id,ver:VER,start:R.start,level:B.LEV[ST.lv].name,hz:B.HZ,einheit:'mm x10 um die Tormitte; d = linke Zweier-Puppe, rechte = d+2320',g:i10(T.g),d:i10(T.d),ok:T.ok.join(''),shots:R.shots,seen:ST.M.shots}).catch(()=>{});
  showEnd(R);
}
function abort(){ inRound=false; if(ST.M&&ST.P) merke(); ST.mode='menu'; ST.P=null; ST.path=null; window.__hub=0; window.__bahn=0; window.__fuss=null; $('stCount').className=''; document.body.classList.remove('run'); ball.phase='idle'; ball.result=null; ball.x=restX; ball.y=yBar; layoutPads(); hud(); showMenu(); }

/* ---------- Was hat er gefunden? ---------- */
let UP=1;                                                                 // zeigt +x auf dem Bildschirm nach oben?
const ort=z=>z===1?'in der Mitte':((z===2)===(UP>0)?'oben':'unten');
function findings(T,shots,lag){
  const N=T.g.length, I=[], Y=[]; for(let i=30;i<N-27;i+=3) if(T.ok[i]){ I.push(i); Y.push(B.label(T.g,T.d,i)); }
  const zo=B.XB.map(x=>x<-28.5?0:x>28.5?2:1), avg=a=>a.length?a.reduce((p,c)=>p+c,0)/a.length:0, n=I.length, out=[], frei=B.XB.map((_,j)=>avg(Y.map(y=>y[j])));
  const zone=Y.map(y=>[0,1,2].map(z=>avg(Array.from(y).filter((_,j)=>zo[j]===z)))), Z=[0,1,2].map(z=>avg(zone.map(v=>v[z]))), all=avg(Z), pc=v=>Math.round(v*100)+' %';
  if(n<60) return {frei,list:[],all};
  const z0=Z.indexOf(Math.max(...Z)); if(Z[z0]-all>.05) out.push([Z[z0]-all,'<b>'+(z0===1?'Die Mitte':z0===2===(UP>0)?'Die obere Seite':'Die untere Seite')+' ist dein größtes Loch.</b> Sie war '+pc(Z[z0])+' der Zeit frei.']);
  /* Zusammenhaenge: wo der Torwart stand, als der Stuermer das Bild sah */
  const gz=I.map(i=>{ const g=T.g[i-lag]; return g<-26?0:g>26?2:1; }); let best=null;
  for(let a=0;a<3;a++) for(let z=0;z<3;z++){ const v=zone.filter((_,k)=>gz[k]===a).map(q=>q[z]); if(v.length<40) continue; const m=avg(v), l=m-Z[z]; if(m>.5&&(!best||l>best[0])) best=[l,z,'<b>Steht dein Torwart '+ort(a)+', ist es '+ort(z)+' oft frei.</b> In '+pc(m)+' dieser Momente wäre ein Schuss dort drin gewesen.']; } if(best&&best[0]>.07) out.push(best); else best=null;
  const wirk=d=>Math.max(...[d,d+232].map(p=>Math.max(0,Math.min(85,p+28.5)-Math.max(-85,p-28.5))/57)), leer=avg(I.map(i=>wirk(T.d[i])<.35?1:0)); if(leer>.12) out.push([leer*.7,'<b>Die Zweierreihe steht oft neben dem Tor.</b> In '+pc(leer)+' der Zeit hat sie fast nichts verdeckt.']);
  const rand=avg(I.map(i=>Math.abs(T.g[i])>71?1:0)); if(rand>.2) out.push([rand*.4,'<b>Dein Torwart steht oft ganz am Anschlag</b> ('+pc(rand)+' der Zeit). Zwei Zentimeter früher gestoppt verdeckt er mehr, und der Ball passt am Pfosten trotzdem nicht durch.']);
  const still=i=>{ for(let k=1;k<=18;k++) if(Math.abs(T.g[i-k]-T.g[i])>2.5||Math.abs(T.d[i-k]-T.d[i])>2.5) return false; return true; }, sm=I.map(i=>still(Math.max(18,i-lag))), mx=zone.map(v=>Math.max(...v)), ms=avg(mx.filter((_,k)=>sm[k])), mb=avg(mx.filter((_,k)=>!sm[k])), ns=sm.filter(Boolean).length;
  if(ns>30&&ms-mb>.06) out.push([(ms-mb),'<b>Deine Pausen verraten dich.</b> Stehst du länger als 0,3 s still, ist die größte Lücke zu '+pc(ms)+' echt, sonst zu '+pc(mb)+'.']);
  /* fester Takt? */
  const g=[]; for(let i=0;i<N;i+=3) g.push(T.g[i]); const mu=avg(g), v0=avg(g.map(v=>(v-mu)**2)); let bp=[0,0], dip=false; if(v0>100) for(let L=2;L<Math.min(100,g.length/3);L++){ let c=0; for(let i=0;i+L<g.length;i++) c+=(g[i]-mu)*(g[i+L]-mu); c/=(g.length-L)*v0; if(c<.1) dip=true; if(dip&&L>9&&c>bp[1]) bp=[L/20,c]; }
  if(bp[1]>.45) out.push([bp[1]*.4,'<b>Dein Torwart fährt im Takt.</b> Alle '+bp[0].toFixed(1).replace('.',',')+' s kommt fast dieselbe Bewegung.']);
  out.sort((a,b)=>b[0]-a[0]); const gut=[];
  const offen=(i,x)=>Math.min(Math.abs(T.g[i]-x),Math.abs(T.d[i]-x),Math.abs(T.d[i]+232-x))>28.5, zu=shots.filter(s=>!s.goal&&s.by!=='Pfosten'&&offen(Math.max(0,s.i-lag),clamp(s.x,-85,85))).length; if(zu) gut.push('<b>'+(zu===1?'Einmal':zu+'-mal')+' reingelegt.</b> Er sah eine Lücke, und du warst beim Schuss wieder da.');
  const zg=Z.indexOf(Math.min(...Z)); if(all-Z[zg]>.05&&!(best&&best[1]===zg)) gut.push('<b>'+(zg===1?'Die Mitte':zg===2===(UP>0)?'Die obere Seite':'Die untere Seite')+' hältst du am besten dicht.</b> Nur '+pc(Z[zg])+' der Zeit frei.');
  return {frei:frei.map(v=>Math.round(v*100)/100),all,list:out.slice(0,3).map(v=>v[v.length-1]),gut};
}

/* ---------- Oberflaeche ---------- */
const css=`
body.ed #wrap,body.ed #appBg,body.ed #onb{visibility:hidden}body.ed #cv3d{visibility:visible}
#ed{position:fixed;inset:0;z-index:10;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#e8edf2;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#ed *,.sheet *{box-sizing:border-box}
#edTop{position:absolute;left:0;right:0;top:0;padding:max(12px,env(safe-area-inset-top)) 14px 26px 58px;display:flex;align-items:center;gap:8px;background:linear-gradient(#05070af0,#05070a00)}
#stScore{flex:1;font-weight:800;font-size:16px;font-variant-numeric:tabular-nums;min-height:36px;display:flex;align-items:center;gap:12px;white-space:nowrap}#stScore i{font-style:normal;font-weight:600;font-size:13px;color:#aeb8c2}
.eb{min-height:44px;padding:0 14px;border-radius:13px;border:1px solid #ffffff22;background:#0d1218cc;color:#e8edf2;font-weight:700;font-size:14px;pointer-events:auto}.eb.pri{background:linear-gradient(180deg,#5FC24F,#3f9a36);color:#06210a;border:0}.eb:disabled{opacity:.4}
#stDots{position:absolute;left:0;right:0;top:calc(max(12px,env(safe-area-inset-top)) + 46px);display:flex;justify-content:center;gap:7px}#stDots b{width:13px;height:13px;border-radius:50%;border:2px solid #ffffff45}#stDots b.s{background:#5FC24F;border-color:#5FC24F}#stDots b.g{background:#ff6b6b;border-color:#ff6b6b;border-radius:3px}
#stMsg{position:absolute;left:0;right:0;top:calc(max(12px,env(safe-area-inset-top)) + 70px);text-align:center;font-size:15px;font-weight:700;color:#d5dce3;text-shadow:0 2px 8px #000}#stMsg.good,#stMsg.bad{font-size:34px;font-weight:900;color:#7ddc6d}#stMsg.bad{color:#ff8585}
#stCount{position:absolute;inset:0;display:none;align-items:center;justify-content:center;font-size:96px;font-weight:900;text-shadow:0 6px 30px #000a}#stCount.on{display:flex}
.pad{position:absolute;pointer-events:auto;border-radius:22px;background:#ffffff0f;border:1px solid #ffffff26;touch-action:none;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}.pad .pl{position:absolute;left:0;right:0;text-align:center;font-size:12px;letter-spacing:-.2px;font-weight:700;opacity:.9;top:8px;white-space:nowrap;overflow:hidden}
.pad .tr{position:absolute;left:50%;width:4px;margin-left:-2px;top:34px;bottom:18px;background:#ffffff33;border-radius:2px}.pad .kn{position:absolute;left:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:#45A83C;box-shadow:0 0 0 6px #45A83C33}.pad.act .kn{box-shadow:0 0 0 12px #45A83C55}.pad .post{position:absolute;left:calc(50% - 9px);width:18px;height:2px;background:#ffffffaa}
.sheet{position:fixed;left:0;right:0;bottom:0;max-height:88vh;overflow:auto;z-index:30;background:#0b1016fa;border-top:1px solid #ffffff1f;border-radius:22px 22px 0 0;padding:20px 16px max(24px,env(safe-area-inset-bottom));display:none;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#e8edf2;max-width:560px;margin:0 auto}
.sheet.on{display:block}.sheet h2{margin:0 0 8px;font-size:22px}.sheet h3{font-size:15px;color:#e8edf2;margin:20px 0 8px}.sheet p{font-size:15px;line-height:1.45;color:#c4ccd4;margin:6px 0}.sheet .mu{font-size:13px;color:#8b95a1}
.seg2{display:flex;gap:8px}#stLv{gap:6px}#stLv button{padding:0 2px;font-size:14.5px}.seg2 button{flex:1;min-height:48px;border-radius:13px;border:1px solid #ffffff18;background:#ffffff0c;color:#dfe6ec;font-weight:700;font-size:15px}.seg2 button.on{background:#45A83C2e;border-color:#5FC24F;color:#fff}
.go{width:100%;min-height:54px;font-size:17px;margin-top:14px}.row2{display:flex;gap:8px;margin-top:10px}.row2 .eb{flex:1}
.fd{padding:11px 13px;border-radius:13px;background:#ff6b6b14;border:1px solid #ff6b6b38;margin:8px 0;font-size:15px;line-height:1.4}.fd.ok{background:#5FC24F14;border-color:#5FC24F38}
.big{font-size:44px;font-weight:900;line-height:1}.big small{font-size:17px;font-weight:700;color:#aeb8c2}
.st{display:flex;height:34px;border-radius:8px;overflow:hidden}.st i{flex:1}.sh{position:relative;height:20px}.sh b{position:absolute;top:4px;width:11px;height:11px;margin-left:-5px;border-radius:50%;background:#5FC24F}.sh b.g{background:#ff6b6b;border-radius:2px}.lr{display:flex;justify-content:space-between;font-size:13px;color:#8b95a1}
.hb{display:flex;align-items:flex-end;gap:5px;height:74px}.hb div{flex:1;max-width:30px;text-align:center;font-size:12px;color:#c4ccd4}.hb i{display:block;border-radius:5px 5px 2px 2px;background:#45A83C;margin-top:3px}
#edToast{position:fixed;left:50%;top:110px;transform:translateX(-50%);background:#0d1218f2;border:1px solid #ffffff22;padding:10px 14px;border-radius:12px;font-size:14px;z-index:40;display:none;color:#e8edf2;font-family:-apple-system,Inter,system-ui,sans-serif}`;
function toast(t){ const e=$('edToast'); e.textContent=t; e.style.display='block'; clearTimeout(toast.t); toast.t=setTimeout(()=>e.style.display='none',2400); }
function ui(){
  const s=document.createElement('style'); s.textContent=css; document.head.appendChild(s); document.body.classList.add('ed');
  const d=document.createElement('div'); d.id='ed'; d.innerHTML=`<div id="edTop"><div id="stScore">Torwart-Labor</div><button class="eb" id="stEnd" style="display:none">Beenden</button></div><div id="stDots"></div><div id="stMsg"></div>
    <div class="pad" id="padG"><div class="pl">Torwart</div><div class="tr"></div><div class="kn"></div></div><div class="pad" id="padD"><div class="pl">Zweierreihe</div><div class="tr"></div><div class="kn"></div></div><div id="stCount"></div>`; document.body.appendChild(d);
  for(const id of ['shMenu','shEnd']){ const e=document.createElement('div'); e.className='sheet'; e.id=id; document.body.appendChild(e); } const t=document.createElement('div'); t.id='edToast'; document.body.appendChild(t);
  $('stEnd').onclick=abort; bindPad('padG','tg',G_MIN,G_MAX); bindPad('padD','td',D_MIN,D_MAX);
}
const closeAll=()=>document.querySelectorAll('.sheet').forEach(e=>e.classList.remove('on'));
function hud(){ const R=ST.R, run=ST.mode==='play'||ST.mode==='count'; $('stEnd').style.display=run?'':'none';
  if(!run){ $('stScore').textContent='Torwart-Labor'; $('stDots').innerHTML=''; $('stMsg').textContent=''; $('stMsg').className=''; return; }
  const g=R.shots.filter(s=>s.goal).length, n=R.shots.length; $('stScore').innerHTML='Gehalten '+(n-g)+' <i>Schuss '+Math.min(SHOTS,n+1)+' von '+SHOTS+'</i>'; $('stDots').innerHTML=Array.from({length:SHOTS},(_,i)=>'<b class="'+(R.shots[i]?(R.shots[i].goal?'g':'s'):'')+'"></b>').join(''); }
const wissen=()=>{ const M=ST.M; return M.shots?'Er hat schon '+M.shots+'-mal auf dich geschossen und merkt sich deine Gewohnheiten.':'Er kennt dich noch nicht. Mit jeder Runde lernt er deine Gewohnheiten.'; };
function verlauf(){ const H=ls('hist',[]).filter(h=>h.lv===ST.lv).slice(-12); return H.length<2?'':`<h3>Deine Runden ${ST.lv>2?'gegen':'auf'} ${B.LEV[ST.lv].name}</h3><div class="hb">${H.map(h=>`<div>${h.s}<i style="height:${4+h.s*4.6}px"></i></div>`).join('')}</div><p class="mu">Gehaltene Schüsse von 10, die neueste Runde steht rechts.</p>`; }
const stufen=()=>`<div class="seg2" id="stLv">${B.LEV.map((l,i)=>`<button data-i="${i}" class="${i===ST.lv?'on':''}">${l.name}</button>`).join('')}</div>`;
function bindLv(sh,again){ sh.querySelectorAll('#stLv button').forEach(b=>b.onclick=()=>{ ST.lv=+b.dataset.i; sv('lv',ST.lv); again(); }); }
function showMenu(){ const sh=$('shMenu'); sh.innerHTML=`<h2>Halte 10 Schüsse</h2><p>Du bist der Torwart: Schieb links den Torwart und rechts die Zweierreihe. Der Stürmer sucht deine Lücken und hat höchstens ${CLOCK} Sekunden pro Schuss.</p>
   <h3>Wer schießt?</h3>${stufen()}<p class="mu">${['Reagiert langsam (0,36 s), zielt ungenau und lernt langsam.','Reagiert in 0,25 s und zielt ordentlich.','Reagiert in 0,19 s, zielt auf wenige Millimeter genau und lernt schnell.','Nachgebaut nach Tony Spredeman, aus '+window.__TONY.schuesse+' echten Schüssen gegen Pascal Salzgeber und Nico Wohlgemuth. Er schwingt und tippt wie im Spiel, schießt auf Tonys echten Bahnen und liest, wohin du gleich fährst. Mit Ton spielen!','Nachgebaut nach Nico Wohlgemuth, aus '+window.__NICO.schuesse+' echten Schüssen im Finale gegen Tony. Er pendelt schnell mit dem Fuß über dem Ball, der Ball rollt dabei nur knapp halb so weit mit. Manchmal tippt er den Ball zur Seite und holt ihn zurück. Geschossen wird mitten aus dem Pendeln oder direkt nach dem Tipper. Mit Ton spielen!'][ST.lv]}</p>
   <button class="eb pri go" id="stGo">Runde starten</button>${verlauf()}<h3>Sein Wissen über dich</h3><p>${wissen()}</p><div class="row2"><button class="eb" id="stShare">Runden teilen</button><button class="eb" id="stForget" ${ST.M.shots?'':'disabled'}>Wissen löschen</button></div>`;
  closeAll(); sh.classList.add('on'); bindLv(sh,showMenu); $('stGo').onclick=begin; $('stForget').onclick=vergiss; $('stShare').onclick=teilen; prep(); }
function vergiss(){ if(!confirm('Soll der Stürmer alles über dich vergessen? Deine Runden bleiben erhalten.')) return; ST.MM[MI()]=(MI()?BT:B).fresh(); sv(MK(),null); showMenu(); toast('Er fängt bei null an'); }
function showEnd(R){ const sh=$('shEnd'), F=R.find, sv_=SHOTS-R.goals, cells=UP>0?F.frei.slice().reverse():F.frei, pos=x=>{ const f=(clamp(x,-85,85)+85)/170; return (UP>0?1-f:f)*100; };
  sh.innerHTML=`<div class="big">${sv_} <small>von 10 gehalten · ${B.LEV[R.lv].name}</small></div>
   <h3>Das hat er gefunden</h3>${F.list.length?F.list.map(t=>'<div class="fd">'+t+'</div>').join(''):'<p>Keine klare Schwäche. Stark verteidigt!</p>'}${F.gut&&F.gut.length?'<h3>Das war gut</h3>'+F.gut.map(t=>'<div class="fd ok">'+t+'</div>').join(''):''}
   <h3>So oft war das Tor frei</h3><div class="st">${cells.map(v=>`<i style="background:rgba(255,200,80,${(.06+.94*v*v).toFixed(2)})"></i>`).join('')}</div><div class="sh">${R.shots.map(s=>`<b class="${s.goal?'g':''}" style="left:${pos(s.x).toFixed(1)}%"></b>`).join('')}</div><div class="lr"><span>oben</span><span>Mitte</span><span>unten</span></div><p class="mu">Je heller, desto öfter frei. Darunter seine Schüsse: grün gehalten, rot Tor.</p>${verlauf()}
   <p class="mu">${wissen()}</p><button class="eb pri go" id="stAgain">Nächste Runde</button><div class="row2"><button class="eb" id="stBack">Gegner ändern</button><button class="eb" id="stShare2">Runden teilen</button></div>`;
  closeAll(); sh.classList.add('on'); sh.scrollTop=0; $('stAgain').onclick=begin; $('stBack').onclick=()=>{ ST.mode='menu'; hud(); showMenu(); }; $('stShare2').onclick=teilen; prep(); }
/* Teilen muss direkt im Tipp passieren, darum wird die Datei vorher gebaut */
let DATEI=null; function prep(){ DATEI=null; setTimeout(()=>DB.all().then(a=>{ if(a.length) DATEI=new File([JSON.stringify({schema:'tfoos-stuermer/1',runden:a.sort((p,q)=>p.start-q.start).slice(-40)})],'torwartlabor_runden.json',{type:'application/json'}); }).catch(()=>{}),250); }
function teilen(){ if(!DATEI) return toast('Noch keine Runde gespeichert'); try{ if(navigator.canShare&&navigator.canShare({files:[DATEI]})) return navigator.share({files:[DATEI]}).catch(()=>{}); }catch(_){} const a=document.createElement('a'); a.href=URL.createObjectURL(DATEI); a.download=DATEI.name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },8000); }

/* ---------- Ansicht und Schieber ---------- */
window.updCam=updCam=function(){ if(!camera) return; camera.position.set(-560,640,105); camera.lookAt(-20,-40,105); camera.fov=66; camera.updateProjectionMatrix(); };
function fit(){ const w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio||1); cv3.style.cssText='position:fixed;left:0;top:0;width:'+w+'px;height:'+h+'px;display:block;z-index:1;border-radius:0;margin:0'; if(!renderer) init3d(); renderer.setPixelRatio(1); renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false); camera.aspect=w/h; updCam(); camera.updateMatrixWorld(true); layoutPads(); }
const pads={};
function layoutPads(){ if(!camera) return; const w=innerWidth,h=innerHeight, a=new THREE.Vector3(-85,20,4).project(camera), b=new THREE.Vector3(85,20,4).project(camera); UP=b.y>a.y?1:-1;
  const ph=Math.min(270,h*.33), pw=Math.min(112,w*.28), sb=parseFloat(getComputedStyle($('ed')).getPropertyValue('padding-bottom'))||0, top=h-ph-34-sb; Object.assign($('padG').style,{left:'12px',top:top+'px',width:pw+'px',height:ph+'px'}); Object.assign($('padD').style,{left:(w-pw-12)+'px',top:top+'px',width:pw+'px',height:ph+'px'});
  for(const id in pads){ const q=pads[id], p=$(id); q.len=ph-52; p.querySelectorAll('.post').forEach(e=>e.remove()); for(const x of [GL,GR]){ const f=clamp(fr(q,x),0,1), m=document.createElement('div'); m.className='post'; m.style.top=(34+(1-f)*q.len)+'px'; p.appendChild(m); } } syncPads(); }
const fr=(q,v)=>{ const f=(v-q.lo)/(q.hi-q.lo); return UP>0?f:1-f; }, val=(q,f)=>q.lo+(UP>0?f:1-f)*(q.hi-q.lo);
function syncPads(){ pads.padG.kn.style.top=(34+(1-fr(pads.padG,goalieX))*pads.padG.len)+'px'; pads.padD.kn.style.top=(34+(1-fr(pads.padD,rodX))*pads.padD.len)+'px'; }
function bindPad(id,k,lo,hi){ const p=$(id), q=pads[id]={lo,hi,len:200,kn:p.querySelector('.kn')}; let pid=null,last=0;
  p.addEventListener('pointerdown',e=>{ if(pid!==null) return; pid=e.pointerId; last=e.clientY; try{ p.setPointerCapture(pid); }catch(_){} p.classList.add('act'); e.preventDefault(); });
  p.addEventListener('pointermove',e=>{ if(e.pointerId!==pid) return; const df=(last-e.clientY)/q.len; last=e.clientY; ST[k]=val(q,clamp(fr(q,ST[k])+df,0,1)); e.preventDefault(); });
  const end=e=>{ if(e.pointerId!==pid) return; pid=null; p.classList.remove('act'); }; p.addEventListener('pointerup',end); p.addEventListener('pointercancel',end); p.addEventListener('lostpointercapture',end); }

/* ---------- Start ---------- */
try{ if(CH.active) chQuit(false); }catch(_){}
gameMode='keeper'; view='td'; restX=CX; nudgeTarget=CX; controlMode='tap'; gapMode='open'; spreadOn=false; tlMin=0; tlMax=Infinity; ball.phase='idle'; ball.x=restX; ball.y=yBar; shooterX=restX;
ui(); try{ showScreen('game'); }catch(_){} paused=false; fit(); addEventListener('resize',()=>setTimeout(fit,60));
document.addEventListener('visibilitychange',()=>{ if(document.hidden&&(ST.mode==='play'||ST.mode==='count')){ abort(); toast('Runde abgebrochen'); } });
showMenu(); window.__st={ST,B,findings,begin,finish,UP:()=>UP,startNow(){ $('stCount').className=''; ST.mode='play'; inRound=true; resetNow(performance.now()); }};
})();

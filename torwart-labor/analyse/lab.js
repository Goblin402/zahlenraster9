/* =====================================================================
   TORWART-LABOR – Aufzeichnung fuer die Stuermer-Analyse
   Basis: unveraenderter TFoos-Spielcode (1.1 / Build 4). Dieses Skript
   haengt sich nur an: Survival-Werte setzen, mitschreiben, exportieren.
   ===================================================================== */
(function(){
'use strict';
const LAB_VER='lab-3.3';
const SCHEMA='tfoos-lab/1';
const DIFFN=['leicht','mittel','schwer'], DIFFL=['Leicht','Mittel','Schwer'];
const RESET_DELAY=2000;           // ms Pause nach jedem Schuss, erst dann startet die Uhr
const SHOT_CLOCK=window.UHR||15;              // s pro Versuch, wie in Survival
const FRAME_MS=1000/60;           // Aufzeichnung mit bis zu 60 Bildern pro Sekunde
const FLUSH_MS=10000;             // alle 10 s sichern
const PH={idle:0,slide:1,shoot:2,bounce:3,done:4,hold:5};
const $=id=>document.getElementById(id);
const clk=()=>performance.now();
const r1=v=>Math.round(v*10)/10, i10=v=>Math.round(v*10);
const lsGet=(k,d)=>{ try{ const v=localStorage.getItem('tlab_'+k); return v==null?d:JSON.parse(v); }catch(_){ return d; } };
const lsSet=(k,v)=>{ try{ localStorage.setItem('tlab_'+k,JSON.stringify(v)); }catch(_){} };

/* ---------------- IndexedDB ---------------- */
const DB={ db:null,
  open(){ if(this.db) return Promise.resolve(this.db);
    return new Promise((res,rej)=>{ const q=indexedDB.open('torwartlabor',1);
      q.onupgradeneeded=()=>{ const d=q.result;
        if(!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions',{keyPath:'id'});
        if(!d.objectStoreNames.contains('chunks')) d.createObjectStore('chunks',{keyPath:['sid','k']}); };
      q.onsuccess=()=>{ this.db=q.result; res(this.db); }; q.onerror=()=>rej(q.error); }); },
  tx(store,mode,fn){ return this.open().then(d=>new Promise((res,rej)=>{ const t=d.transaction(store,mode);
      const r=fn(t.objectStore(store)); t.oncomplete=()=>res(r&&r.result); t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error); })); },
  put(store,v){ return this.tx(store,'readwrite',s=>s.put(v)); },
  all(store){ return this.open().then(d=>new Promise((res,rej)=>{ const out=[]; const t=d.transaction(store,'readonly');
      const c=t.objectStore(store).openCursor(); c.onsuccess=()=>{ const cu=c.result; if(cu){ out.push(cu.value); cu.continue(); } else res(out); };
      c.onerror=()=>rej(c.error); })); },
  chunksOf(sid){ return this.open().then(d=>new Promise((res,rej)=>{ const out=[]; const t=d.transaction('chunks','readonly');
      const c=t.objectStore('chunks').openCursor(IDBKeyRange.bound([sid,0],[sid,1e9])); c.onsuccess=()=>{ const cu=c.result; if(cu){ out.push(cu.value); cu.continue(); } else res(out); };
      c.onerror=()=>rej(c.error); })); },
  del(sid){ return this.open().then(d=>new Promise((res,rej)=>{ const t=d.transaction(['sessions','chunks'],'readwrite');
      t.objectStore('sessions').delete(sid); t.objectStore('chunks').delete(IDBKeyRange.bound([sid,0],[sid,1e9]));
      t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); })); }
};

/* ---------------- Zustand ---------------- */
let L=null;                       // laufende Session
const PR={ on:false, p:1/3, deltaFr:0.12, ramp:0.25, plan:null, active:null, appliedG:0, appliedD:0 };
/* Rhythmus-Duell: Verteidigung kommt aus dem Rhythmus-Editor (eigene oder Code von Freunden) */
const RH={ mode:'survival', list:[], queue:[], active:null, perRound:10, per:{}, roundShots:0, roundGoals:0 };
/* Echtes Tempo, gemessen in Colins Video: Schuss 8,6 m/s ueber 300 mm bis zum Tor, Ziehen bis 0,72 m/s mit Anfahren (im Schnitt 0,57).
   Das Spielfeld ist in der Tiefe verkuerzt, darum zaehlt die echte Flugzeit (35 ms). */
const TP={ real:false, vp:.72*1000*UMM, acc:9600*UMM, min:.06, shot:5200 /* = 2 Bilder bei 60/s, ca. 33 ms */, t:0 };
const _sidePx=sidePx, _shotPx=shotPx;
sidePx=function(){ if(!TP.real) return _sidePx(); return ball.phase==='slide'?Math.min(TP.vp,TP.acc*TP.t):TP.vp; };
shotPx=function(){ return TP.real?TP.shot:_shotPx(); };
window.__slideT=d=>{ if(!TP.real) return d/_sidePx(); const r=TP.vp*TP.vp/(2*TP.acc); return Math.max(TP.min,d<r?Math.sqrt(2*d/TP.acc):TP.vp/TP.acc+(d-r)/TP.vp); };
const _updateBall=updateBall;
updateBall=function(dt,now){ if(ball.phase==='slide'){ TP.t+=dt/2; const q=ball.targetX-ball.x;
    /* eine ganze Umdrehung braucht mindestens 0,06 s, auch ohne Weg zur Seite */
    if(TP.real && TP.t+dt/2<TP.min-1e-9 && Math.abs(q)<=sidePx()*dt){ ball.x=ball.targetX-(q<0?-.01:.01); shooterX=ball.x; } else _updateBall(dt,now);
    TP.t+=dt/2; } else { TP.t=0; _updateBall(dt,now); } };
/* Lernender Torwart: Wissen je Auflagepunkt, bleibt auf dem Handy gespeichert */
const SPOS=[[.1,'Ganz links'],[.3,'Links ¾'],[.5,'Mitte'],[.7,'Rechts ¾'],[.9,'Ganz rechts']];
const BR=window.__mkBrain(window.__PRIOR);
const LN={ on:false, m:null, key:'0.5', ctx:{pb:null,pr:null}, tap:null, lastG:null, lastR:null, dec:0, ex:0 };
const RB=window.__ROBOT?window.__mkRobot(window.__ROBOT):null, RL={on:false,m:null};
function lnStore(){ return lsGet('brain2',{}); }
const lnKey=sp=>String(sp)+(TP.real?'e':'');
function lnLoad(sp){ const k=lnKey(sp), st=lnStore()[k]; LN.key=k; LN.m=(st&&st.w&&st.w.length===BR.NF)?st:BR.start(sp); }
function lnSave(){ if(!LN.m) return; const a=lnStore(); a[LN.key]={w:LN.m.w.map(v=>Math.round(v*1e4)/1e4),w0:LN.m.w0,h:LN.m.h.map(v=>Math.round(v*1e3)/1e3),n:LN.m.n}; lsSet('brain2',a); }
/* Zukunft der laufenden Fahrt: dt Sekunden ab jetzt (negativ = Aufzeichnung) */
function segPos(from,to,dur,T,cur){ return dt=>dt<=0?cur:lerp(from,to,easeIO(clamp((T+dt)/Math.max(.001,dur),0,1))); }
function past(arr,bias,dt){ const F=L.fr, n=F.t.length; const i=Math.max(0,n-1+Math.round(dt*60)); return n?(arr[i]+bias[i])/10:null; }
function rbStep(now,newG,newR){                                                    // Trainierter Torwart: waehlt die naechste Fahrt, blind fuer den laufenden Schuss
  if(ball.phase==='done'&&ball.result==='goal') return;
  const s=()=>({idle:ball.phase!=='done',pause:ball.phase==='done'?Math.max(0,(RESET_DELAY-(now-ball.doneAt))/1000):0,lv:(tempoLvl-1)/11,g:goalieX,d:rodX});
  if(newG){ [rdTo,rdDur,rdHold]=RB.decide(RL.m,s(),true,{a:rrFrom,b:rrTo,d:rrDur,e:rrT,h:rodHold}); LN.lastG=rdTo; LN.dec++; }
  if(newR){ [rrTo,rrDur,rodHold]=RB.decide(RL.m,s(),false,{a:rdFrom,b:rdTo,d:rdDur,e:rdT,h:rdHold}); LN.lastR=rrTo; LN.dec++; }
}
function lnStep(now){
  const newG=rdT===0&&rdFrom===goalieX&&rdTo!==LN.lastG, newR=rrT===0&&rrFrom===rodX&&rrTo!==LN.lastR;
  if(newG) LN.lastG=rdTo; if(newR) LN.lastR=rrTo;
  if(!newG&&!newR) return;
  if(RL.on) return rbStep(now,newG,newR);
  if(ball.phase==='slide'||ball.phase==='shoot') return;                         // Schuss laeuft: kein Vorteil aus dem Tipp
  if(ball.phase==='done'&&ball.result==='goal') return;
  const F=L.fr, t0=ball.phase==='done'?-(RESET_DELAY-(now-ball.doneAt))/1000:(now-readyStart)/1000;
  const hist=(f,arr,bias)=>dt=>dt<0?past(arr,bias,dt):f(dt);
  const lv=(tempoLvl-1)/11, R=Math.random;
  if(newG){
    const rod=hist(segPos(rrFrom,rrTo,rrDur,rrT-Math.max(0,rodHold),rodX),F.d,F.bd), c=[[rdTo,rdDur,rdHold]], corner=goalieX<GMIN+11||goalieX>GMAX-11;
    for(let i=1;i<BR.NCAND;i++){ const to=R()<.24?(R()<.5?GMIN:GMAX):GMIN+R()*(GMAX-GMIN), df=Math.abs(to-rdFrom)/goalW;
      c.push([to,Math.max(.336,lerp(.8,.336,lv)*(.55+df*1.05))*(.85+R()*.35),corner?.35+R()*.55:(R()<.4?.12+R()*.4:0)]); }
    // Bewertung bis zum Ende der Fahrt plus typischer naechster Pause, Startpause inklusive
    const sc=c.map(([to,du,ho])=>BR.score(LN.m,LN.ctx,restX,Math.max(t0,-1.9),ho+du+.35,hist(segPos(rdFrom,to,du,-ho,goalieX),F.g,F.bg),rod));
    const k=BR.pick(c,sc); [rdTo,rdDur,rdHold]=c[k.i]; LN.lastG=rdTo; LN.dec++; LN.ex+=k.ex;
  }
  if(newR){
    const gk=hist(segPos(rdFrom,rdTo,rdDur,rdT-Math.max(0,rdHold),goalieX),F.g,F.bg), c=[[rrTo,rrDur,rodHold]];
    for(let i=1;i<BR.NCAND;i++){ const g=R()<.24?(R()<.5?GMIN:GMAX):GMIN+R()*(GMAX-GMIN), to=R()<.5?g:g-S; c.push([to,Math.max(.32,2*Math.abs(to-rrFrom)/VPEAK,lerp(.72,.32,lv)*(.6+R()*.6)),R()<.35?.15+R()*.4:0]); }
    const sc=c.map(([to,du,ho])=>BR.score(LN.m,LN.ctx,restX,Math.max(t0,-1.9),ho+du+.35,gk,hist(segPos(rrFrom,to,du,-ho,rodX),F.d,F.bd)));
    const k=BR.pick(c,sc); [rrTo,rrDur,rodHold]=c[k.i]; LN.lastR=rrTo; LN.dec++; LN.ex+=k.ex;
  }
}
function lnTap(tx){                                                              // nur merken, gelernt wird nach dem Ergebnis
  const F=L.fr, at=dt=>[past(F.g,F.bg,dt),past(F.d,F.bd,dt)], a=at(-BR.LAG), b=at(-BR.LAG-.15), op=[], gr=[];
  for(let i=0;i<BR.NB;i++){ const x=BR.xOf(i); op.push(BR.free(x,a[0],a[1])); gr.push(op[i]-BR.free(x,b[0],b[1])); }
  LN.tap={b:BR.binOf((clamp(tx,AIML,AIMR)-AIML)/(AIMR-AIML)),t:ball.tShoot||0,op,gr};
}
function lnResult(res){ const q=LN.tap; if(!q) return; LN.tap=null;
  const p=BR.learn(LN.m,LN.ctx,q.t,q.op,q.gr,q.b,res); LN.ctx={pb:q.b,pr:res}; lnSave();
  ev('learn',{n:L.cur?L.cur.n:null,p:Math.round(p*1000)/1000,b:q.b}); }
const rhList=()=>RHY.list();
function rhPos(rh,ms){ const T=rh.t; let lo=0, hi=T.length-1;
  if(ms<=T[0]) return [rh.g[0]/10,rh.d[0]/10]; if(ms>=T[hi]) return [rh.g[hi]/10,rh.d[hi]/10];
  while(hi-lo>1){ const m=(lo+hi)>>1; if(T[m]<=ms) lo=m; else hi=m; }
  const u=(ms-T[lo])/Math.max(1,T[hi]-T[lo]); return [(rh.g[lo]+(rh.g[hi]-rh.g[lo])*u)/10,(rh.d[lo]+(rh.d[hi]-rh.d[lo])*u)/10]; }
function rhNext(){ if(!RH.queue.length){ RH.queue=RH.list.slice(); for(let i=RH.queue.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [RH.queue[i],RH.queue[j]]=[RH.queue[j],RH.queue[i]]; } }
  return RH.queue.shift(); }

function newFrames(){ return {t:[],g:[],d:[],bx:[],by:[],ph:[],pg:[],pd:[],bg:[],bd:[]}; }
function relT(now){ return L?Math.round((now-L.t0)*10)/10:0; }
function ev(type,o,now){ if(!L) return; const e=Object.assign({t:relT(now==null?clk():now),type},o||{}); L.ev.push(e); return e; }

/* Lage der Puppen und Luecken (Ballmitte frei zwischen Pfosten und Puppen) */
function freeGaps(g,ad){
  const blocks=[[g-goalieHalf,g+goalieHalf],[ad-defHalf,ad+defHalf]].sort((a,b)=>a[0]-b[0]);
  const out=[]; let x=AIML;
  for(const b of blocks){ if(b[0]>x) out.push([x,Math.min(b[0],AIMR)]); x=Math.max(x,b[1]); if(x>=AIMR) break; }
  if(x<AIMR) out.push([x,AIMR]);
  return out.filter(iv=>iv[1]-iv[0]>0.5).map(iv=>[r1(iv[0]),r1(iv[1])]);
}
function velOf(arr){ const F=L.fr, n=F.t.length; if(n<4) return 0;
  const a=n-1, b=Math.max(0,n-4), dt=(F.t[a]-F.t[b])/1000; return dt>0?r1((arr[a]-arr[b])/10/dt):0; }
function snap(){
  const g=effGoalie(), d1=rodX+biasD, ad=effDef();
  return { g:r1(g), d1:r1(d1), d2:r1(d1+S), ad:r1(ad), gv:L?velOf(L.fr.g):0, dv:L?velOf(L.fr.d):0,
           gaps:freeGaps(g,ad), pr:PR.active?PR.active.gap:null };
}

/* ---------------- Survival-Bedingungen ---------------- */
function applySurvival(d){
  try{ if(CH.active) chQuit(false); }catch(_){}
  chDiff=d; tempoLvl=DIFF_TEMPO[d]; crDiff=DIFF_CR[d];
  gameMode='keeper'; try{ setView('td'); }catch(_){ view='td'; }
  setModeRaw('randomD');
  tlMin=0; tlMax=SHOT_CLOCK;
  sideLvl=5; shotLvl=5; spreadOn=true; controlMode='tap'; gapMode='open'; smartReact=false;
  biasG=biasD=biasGT=biasDT=0; pending=null;
  goals=0; saves=0; missed=0; streak=0; try{ shots.length=0; GAPHIST.length=0; }catch(_){}
  score();
  try{ updVis(); }catch(_){}
}
function settingsSnapshot(){
  return { chDiff, difficulty:DIFFN[chDiff], tempoLvl, crDiff, mode, sideLvl, shotLvl, spreadOn, controlMode, gapMode,
           smartReact, tlMin, tlMax, resetDelayMs:RESET_DELAY,
           speeds:{ tempoPx:tempoPx(), sidePx:TP.real?TP.vp:_sidePx(), shotPx:shotPx(), sideAcc:TP.real?TP.acc:null, minSlide:TP.real?TP.min:0, real:TP.real } };
}
function geometry(){
  return { real:2, aimL:AIML, aimR:AIMR, foot:FOOT, cover:COVER, vpeak:VPEAK, unitsPerMm:UMM, GL, GR, goalW, CX, goalieHalf, defHalf, S, OFFSET, stackMin, BALLR, yGoalie, yDef, yBar, goalTop, goalBottom,
           gapXs:gapXs.slice(), restX, note:'Feldeinheiten der TFoos-Physik; Torbreite = goalW. Zweierreihe: rechte Puppe = d1 + S.' };
}

/* ---------------- Session ---------------- */
function startSession(d,opts){
  applySurvival(d);
  RH.mode=(opts&&opts.rhythms&&opts.rhythms.length)?'rhythm':(opts&&opts.robot&&RB?'robot':opts&&opts.learn?'learn':'survival');
  const sp=(opts&&opts.sp!=null)?opts.sp:.5; restX=GL+goalW*sp; nudgeTarget=restX;
  TP.real=!!(opts&&opts.real); TP.t=0;
  LN.on=RH.mode==='learn'; LN.ctx={pb:null,pr:null}; LN.tap=null; LN.lastG=LN.lastR=null; LN.dec=LN.ex=0; if(LN.on) lnLoad(sp); RL.on=RH.mode==='robot'; RL.m=RL.on?RB.fresh():null;
  RH.list=RH.mode==='rhythm'?opts.rhythms.slice():[]; RH.queue=[]; RH.active=null; RH.roundShots=0; RH.roundGoals=0; RH.per={}; RH.perRound=(opts&&opts.per)||10; ADAPT.start(RH.mode==='rhythm'&&opts.adapt);
  const now=clk();
  L={ id:'s'+Date.now().toString(36), t0:now, wall0:Date.now(), diff:d,
      fr:newFrames(), ev:[], n:0, lastF:-1e9, chunk:0, flF:0, flE:0, lastFlush:now,
      lastMissed:0, lastDefChecked:false, lastActiveDef:null, lastOrder:null, ended:false, playMs:0,
      cur:null, st:{shots:0,goals:0,saveG:0,saveD:0,savePost:0,saveRead:0,timeouts:0,tts:[]} };
  PR.on=LN.on || (RH.mode==='survival' && !!lsGet('probes',false)); PR.p=LN.on?.2:1/3; PR.plan=null; PR.active=null; PR.appliedG=PR.appliedD=0;
  L.meta={ schema:SCHEMA, lab:LAB_VER, tfoos:'1.1 (4)', id:L.id, start:new Date(L.wall0).toISOString(),
    tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||''), ua:navigator.userAgent,
    screen:{w:screen.width,h:screen.height,dpr:devicePixelRatio||1}, settings:settingsSnapshot(), geom:geometry(),
    probes:{on:PR.on,p:PR.p,deltaFr:PR.deltaFr,ramp:PR.ramp,note:'Koeder: eine Luecke wird fuer 1-2 s um deltaFr*Torbreite geweitet'},
    defense:RH.mode, startpos:sp, brain:LN.on?{ver:BR.ver,start:JSON.parse(JSON.stringify(LN.m))}:RL.on?{ver:RB.ver}:null, rhythms:RH.list.map(r=>({id:r.id,name:r.name,dur:r.dur,imported:!!r.imported,t:r.t,g:r.g,d:r.d})), perRound:RH.perRound, adapt:ADAPT.on };
  ev('session_start',{difficulty:DIFFN[d]},now);
  DB.put('sessions',{id:L.id,meta:L.meta,summary:summary(),state:'laeuft',updated:Date.now()}).catch(()=>{});
  resetBall(now);
  paused=false; readyStart=now;
  showGame(true);
  tick();
}
function endSession(){
  if(!L||L.ended) return; L.ended=true;
  if(LN.on){ L.meta.brain.end=JSON.parse(JSON.stringify(LN.m)); L.meta.brain.decisions=LN.dec; L.meta.brain.explored=LN.ex; }
  ev('session_end',{});
  paused=true;
  return flush(true).then(()=>{ const s=L; showEnd(s); });
}
function summary(){
  if(!L) return null; const st=L.st, sh=st.goals+st.saveG+st.saveD+st.savePost+st.saveRead;
  const tts=st.tts.slice().sort((a,b)=>a-b);
  return { shots:sh, goals:st.goals, savesGoalie:st.saveG, savesDef:st.saveD, savesPost:st.savePost, savesRead:st.saveRead,
           timeouts:st.timeouts, rate:sh?Math.round(st.goals/sh*1000)/10:null,
           medianTimeToShot:tts.length?r1(tts[Math.floor(tts.length/2)]):null,
           defense:RH.mode, startpos:L.meta?L.meta.startpos:null,
           playSec:Math.round(L.playMs/1000), difficulty:DIFFN[L.diff] };
}

/* ---------------- Aufzeichnung pro Bild ---------------- */
function sample(now){
  if(!L||L.ended) return;
  if(ball.phase==='idle' && now-L.lastF<FRAME_MS-1) return;   // waehrend eines Schusses jedes Bild, sonst bis 60/s
  if(L.lastF>0){ const dt=now-L.lastF; if(dt<500) L.playMs+=dt; }
  L.lastF=now;
  const F=L.fr;
  F.t.push(relT(now)); F.g.push(i10(goalieX)); F.d.push(i10(rodX));
  F.bg.push(i10(biasG)); F.bd.push(i10(biasD));
  F.bx.push(i10(ball.x)); F.by.push(i10(ball.y)); F.ph.push(PH[ball.phase]!=null?PH[ball.phase]:9);
  F.pg.push(i10(PR.appliedG)); F.pd.push(i10(PR.appliedD));
  /* Zweierreihe: welche Puppe steht im Tor? Wechsel = Puppe faehrt von aussen rein */
  const l=rodX, r=rodX+S, act=(effDef()===l+biasD)?'L':'R';
  if(L.lastActiveDef && act!==L.lastActiveDef) ev('def_switch',{from:L.lastActiveDef,to:act,d1:r1(l)},now);
  L.lastActiveDef=act;
  /* Kreuzen: Torwart und aktiver Verteidiger tauschen die Reihenfolge */
  const ord=(effGoalie()<effDef())?'GD':'DG';
  if(L.lastOrder && ord!==L.lastOrder) ev('cross',{order:ord,g:r1(effGoalie()),ad:r1(effDef()),gv:velOf(F.g),dv:velOf(F.d)},now);
  L.lastOrder=ord;
  /* Ball an der Zweierreihe vorbei */
  if(ball.defChecked && !L.lastDefChecked && L.cur) ev('pass_def',{n:L.cur.n,bx:r1(ball.x),s:snap()},now);
  L.lastDefChecked=!!ball.defChecked;
  /* Zeit abgelaufen (Survival-Uhr) */
  if(missed>L.lastMissed){ L.lastMissed=missed; L.st.timeouts++;
    ev('timeout',{n:L.cur?L.cur.n:null,rhythm:RH.active?RH.active.rh.id:null},readyStart);
    if(RH.mode==='rhythm'){ RH.roundShots++; rhCount(false); if(RH.roundShots>=RH.perRound){ setTimeout(roundDone,300); } }
    newAttempt(readyStart); }
  if(now-L.lastFlush>FLUSH_MS) flush(false);
}

/* ---------------- Koeder-Luecken ---------------- */
function planProbe(now){
  PR.plan=null;
  if(!PR.on) return;
  if(Math.random()<PR.p){
    PR.plan={ at:now+(500+Math.random()*4000), hold:1000+Math.random()*1000, gap:['L','M','R'][Math.floor(Math.random()*3)], n:L.cur.n };
    ev('probe_plan',{n:L.cur.n,inMs:Math.round(PR.plan.at-now),holdMs:Math.round(PR.plan.hold),gap:PR.plan.gap},now);
  } else ev('probe_plan',{n:L.cur.n,none:true},now);
}
function probeStep(now){
  let og=0, od=0;
  if(PR.plan && !PR.active && now>=PR.plan.at && ball.phase==='idle'){
    const g=effGoalie(), ad=effDef(), D=PR.deltaFr*goalW, gLeft=g<ad;
    let dg=0, dd=0;
    if(PR.plan.gap==='L'){ if(gLeft) dg=D; else dd=D; }
    else if(PR.plan.gap==='R'){ if(gLeft) dd=-D; else dg=-D; }
    else { if(gLeft){ dg=-D/2; dd=D/2; } else { dd=-D/2; dg=D/2; } }
    PR.active={ t0:now, hold:PR.plan.hold, gap:PR.plan.gap, dg, dd, n:PR.plan.n };
    ev('probe_on',{n:PR.plan.n,gap:PR.plan.gap,dg:r1(dg),dd:r1(dd),s:snap()},now);
    PR.plan=null;
  }
  if(PR.active){
    const a=PR.active, el=(now-a.t0)/1000, tot=a.hold/1000+2*PR.ramp;
    let k=el<PR.ramp?el/PR.ramp:(el>tot-PR.ramp?(tot-el)/PR.ramp:1); k=clamp(k,0,1); k=easeIO(k);
    og=a.dg*k; od=a.dd*k;
    og=clamp(goalieX+og,GKMIN,GKMAX)-goalieX; od=clamp(rodX+od,RDMIN,RDMAX)-rodX;
    if(el>=tot){ ev('probe_off',{n:a.n},now); PR.active=null; og=od=0; }
  }
  goalieX+=og; rodX+=od; PR.appliedG=og; PR.appliedD=od;
}

/* ---------------- Versuche ---------------- */
function newAttempt(now){
  if(!L) return; L.n++; L.cur={n:L.n,t:now};
  if(RH.mode==='rhythm'){
    const ad=ADAPT.wahl(RH.list,SHOT_CLOCK), rh=ad||RHY.kette(rhNext(),RH.list,SHOT_CLOCK); RH.active={rh,t0:now}; tlMax=SHOT_CLOCK;   // kurze Rhythmen laufen mit passenden Stuecken weiter, immer volle Uhr
    const p=rhPos(rh,0); goalieX=p[0]; rodX=p[1];
    ev('rhythm',{n:L.n,id:rh.id,name:rh.name,dur:rh.echt||rh.dur,...(rh.teile?{teile:rh.teile}:{}),...(ad?{adapt:{w:rh.wert,von:rh.von||0}}:{})},now);
  }
  ev('ready',{n:L.n,s:snap()},now);
  if(PR.active){ ev('probe_off',{n:PR.active.n,reason:'neuer Versuch'},now); PR.active=null; }
  planProbe(now);
}

/* ---------------- Haken ins Spiel ---------------- */
const _updatePuppets=updatePuppets;
updatePuppets=function(dt,now){
  if(L&&!L.ended&&RH.mode==='rhythm'){
    if(RH.active && ball.phase!=='done'){ const p=rhPos(RH.active.rh,now-RH.active.t0); goalieX=clamp(p[0],GKMIN,GKMAX); rodX=clamp(p[1],RDMIN,RDMAX); }
    sample(now); return;
  }
  if(PR.appliedG||PR.appliedD){ goalieX-=PR.appliedG; rodX-=PR.appliedD; PR.appliedG=PR.appliedD=0; }
  if(RL.on&&L&&!L.ended){ if(ball.phase!=='done') RL.m.tr=Math.max(0,(now-readyStart)/1000); RB.push(RL.m,now,goalieX,rodX); }
  _updatePuppets(dt,now); goalieX=clamp(goalieX,GKMIN,GKMAX); rodX=clamp(rodX,RDMIN,RDMAX);   // Puffer an der Wand
  if(L&&!L.ended){ if(LN.on||RL.on) lnStep(now); probeStep(now); sample(now); }
};
const _resetBall=resetBall;
resetBall=function(now){
  /* mindestens 2 s nach dem Schuss, erst dann liegt der Ball wieder bereit und die Uhr startet */
  if(L&&!L.ended&&ball.phase==='done'&&now-ball.doneAt<RESET_DELAY) return;
  _resetBall(now);
  if(L&&!L.ended) newAttempt(now);
};
const _shootAt=shootAt;
shootAt=function(tx,now){
  tx=AIML+clamp((tx-GL)/goalW,0,1)*(AIMR-AIML);              // Leiste = alles, wo der Ball ganz durchpasst
  const was=ball.phase; _shootAt(tx,now);
  if(L&&!L.ended&&was==='idle'&&ball.phase==='slide'){
    L.st.tts.push(ball.tShoot||0);
    if(L.cur) L.cur.tap=now;
    if(LN.on) lnTap(tx); if(RL.on) RB.shot(RL.m,clamp(tx,AIML,AIMR),ball.tShoot||0);
    ev('tap',{n:L.cur?L.cur.n:null,aim:r1(tx),target:r1(ball.targetX),from:r1(ball.slideFrom),tReady:Math.round((ball.tShoot||0)*1000),s:snap(),
              probe:PR.active?{gap:PR.active.gap}:null},now);
    if(PR.plan){ ev('probe_cancel',{n:PR.plan.n,reason:'Schuss vor Koeder'},now); PR.plan=null; }
  }
};
const _commitShot=commitShot;
commitShot=function(dir,lf){
  _commitShot(dir,lf);
  if(L&&!L.ended) ev('release',{n:L.cur?L.cur.n:null,x:r1(ball.targetX),tan:Math.round((ball.shotTan||0)*10000)/10000,forcePost:ball.forcePost||0,s:snap()});
};
let lastRead=null;
const _readSave=readSave;
readSave=function(gi){
  const n=gapStreak(gi), ret=_readSave(gi);
  lastRead={gi,n,ret,phys:Math.abs(effGoalie()-ball.x)<goalieHalf};
  if(L&&!L.ended) ev('read_check',{n:L.cur?L.cur.n:null,gi,streak:n,ret,phys:lastRead.phys});
  return ret;
};
const _postHit=postHit;
postHit=function(side,now){
  if(L&&!L.ended) ev('post',{n:L.cur?L.cur.n:null,side,bx:r1(ball.x),g:r1(effGoalie())},now);
  return _postHit(side,now);
};
const _recordShot=recordShot;
recordShot=function(res){
  const r=res||ball.result;
  _recordShot(res);
  if(!L||L.ended||!r) return;
  let by='goalie';
  if(r==='goal') by=ball.posted?'post_in':'open';
  else if(!ball.posted && !L.lastDefChecked && Math.abs(effDef()-ball.x)<defHalf) by='def';                 // an der Zweierreihe gehalten (Ball noch weit vor der Torlinie)
  else if(ball.posted) by='post';
  else if(lastRead&&lastRead.ret&&!lastRead.phys) by='read';
  if(r==='goal') L.st.goals++; else if(by==='def') L.st.saveD++; else if(by==='post') L.st.savePost++; else if(by==='read') L.st.saveRead++; else L.st.saveG++;
  ev('result',{n:L.cur?L.cur.n:null,res:r,by,bx:r1(ball.x),by_y:r1(ball.y),gi:nearestGapIndex(ball.x),s:snap(),
               rhythm:RH.active?RH.active.rh.id:null});
  lastRead=null;
  if(LN.on) lnResult(r); if(RL.on) RB.result(RL.m,r!=='goal');
  if(RH.mode==='rhythm'&&ADAPT.on&&RH.active){ ADAPT.merk((ball.x-CX)/UMM,(clk()-RH.active.t0)/1000); [900,1150,1400].forEach(ms=>setTimeout(()=>{ if(L&&!L.ended) ADAPT.vor(RH.list,SHOT_CLOCK,7); },ms)); }   // sucht in der Pause den passenden Ablauf
  if(RH.mode==='rhythm'){ RH.roundShots++; if(r==='goal') RH.roundGoals++; rhCount(r==='goal'); if(RH.roundShots>=RH.perRound) setTimeout(roundDone,1200); }
  updLabHud();
};

/* ---------------- Sichern ---------------- */
function sliceFrames(a,b){ const F=L.fr, o={}; for(const k in F) o[k]=F[k].slice(a,b); return o; }
function flush(final){
  if(!L) return Promise.resolve();
  const now=clk(); L.lastFlush=now;
  const nF=L.fr.t.length, nE=L.ev.length;
  const chunk={ sid:L.id, k:L.chunk, fr:sliceFrames(L.flF,nF), ev:L.ev.slice(L.flE,nE) };
  const sess={ id:L.id, meta:L.meta, summary:summary(), chunks:L.chunk+1, state:final?'fertig':'laeuft', updated:Date.now() };
  L.chunk++; L.flF=nF; L.flE=nE;
  return DB.put('chunks',chunk).then(()=>DB.put('sessions',sess)).catch(e=>{ console.warn('Sichern fehlgeschlagen',e); });
}
function assemble(sess){
  return DB.chunksOf(sess.id).then(chs=>{
    chs.sort((a,b)=>a.k-b.k); const fr=newFrames(), evs=[];
    for(const c of chs){ for(const k in fr) if(c.fr[k]) fr[k].push(...c.fr[k]); evs.push(...c.ev); }
    return { schema:SCHEMA, meta:sess.meta, summary:sess.summary, state:sess.state,
             frames:{ cols:Object.keys(fr), scale:'Positionen x10 (Feldeinheiten), t in ms ab Sessionstart', ...fr }, events:evs };
  });
}
function fileName(sess){ const d=new Date(sess.meta?sess.meta.start:Date.now());
  const p=n=>String(n).padStart(2,'0');
  return 'stuermerlabor_'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes())+'_'+((sess.meta&&sess.meta.settings&&sess.meta.settings.difficulty)||'')+'.json'; }
/* iPhone verlangt, dass "Teilen" direkt im Tipp passiert. Darum: erst Datei vorbereiten, dann eigener Tipp auf "Teilen". */
let READY=null;
function prepFile(obj,name){
  const blob=new Blob([JSON.stringify(obj)],{type:'application/json'});
  READY={ blob, name, file:new File([blob],name,{type:'application/json'}) };
  const mb=(blob.size/1048576).toFixed(1).replace('.',',');
  $('labShareInfo').textContent=name+' · '+mb+' MB';
  $('labShareOv').classList.add('on');
  return 'bereit';
}
function doShare(){
  if(!READY) return;
  const f=READY.file;
  try{
    if(navigator.canShare && navigator.canShare({files:[f]})){
      navigator.share({files:[f],title:READY.name}).then(()=>{ $('labShareOv').classList.remove('on'); toast('Geteilt'); })
        .catch(e=>{ if(!(e&&e.name==='AbortError')) toast('Teilen ging nicht – nimm „Speichern“'); });
      return;
    }
  }catch(_){}
  doDownload();
}
function doDownload(){
  if(!READY) return;
  const a=document.createElement('a'); a.href=URL.createObjectURL(READY.blob); a.download=READY.name; document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },8000);
  toast('Datei wird gespeichert');
}
async function exportSession(sid){ const all=await DB.all('sessions'); const s=all.find(x=>x.id===sid); if(!s) return;
  const obj=await assemble(s); return prepFile(obj,fileName(s)); }
async function exportAll(){ const all=(await DB.all('sessions')).sort((a,b)=>a.updated-b.updated);
  if(!all.length){ toast('Noch keine Sessions'); return; }
  const list=[]; for(const s of all) list.push(await assemble(s));
  const d=new Date(), p=n=>String(n).padStart(2,'0');
  return prepFile({schema:SCHEMA+'+multi',sessions:list},'stuermerlabor_alle_'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'.json'); }

/* ---------------- Oberflaeche ---------------- */
const css=`
#labView{position:absolute;right:10px;z-index:5;height:30px;padding:0 10px;border-radius:10px;border:1px solid #ffffff30;background:#0b1016b8;color:#e8edf2;font-size:12px;font-weight:700}
#labTop{display:flex;align-items:center;gap:6px;padding:2px 0 10px 36px;max-width:100%;box-sizing:border-box}
#labTop .lt{font-weight:800;font-size:15px;letter-spacing:.2px;white-space:nowrap}
#labTop .ld{font-size:12px;color:var(--tx3,#8b95a1);padding:3px 8px;border-radius:99px;background:#ffffff10}
#labTop .sp{flex:1}
@media(max-width:420px){#labTop .lt{font-size:0}#labRec{margin-right:0}}
#labTop .lc{font-variant-numeric:tabular-nums;font-size:12px;color:var(--tx2,#c4ccd4);margin-right:2px;white-space:nowrap;text-align:right;line-height:1.25}
#labTop button{height:34px;padding:0 9px;flex:0 0 auto;border-radius:12px;border:1px solid #ffffff1c;background:#ffffff12;color:inherit;font-weight:700;font-size:13px}
#labTop button.end{background:#ff5d5d22;border-color:#ff5d5d55;color:#ffb3b3}
#labRec{display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff4d4d;box-shadow:0 0 8px #ff4d4d;margin-right:6px;animation:labPulse 1.6s infinite}
@keyframes labPulse{50%{opacity:.35}}
.labOv{position:fixed;inset:0;z-index:5000;display:none;align-items:flex-start;justify-content:center;overflow:auto;
  background:radial-gradient(120% 80% at 50% 0%,#14202a 0%,#070a0e 60%);padding:max(58px,calc(env(safe-area-inset-top) + 46px)) 16px 40px;color:#e8edf2;
  font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif}
.labOv.on{display:flex}
#labShareOv{z-index:6500;background:#070a0ef0}
.labCard{width:100%;max-width:460px}
.labCard h1{font-size:28px;margin:10px 0 4px;letter-spacing:.2px}
.labCard .sub{color:#9aa6b2;font-size:14px;line-height:1.45;margin:0 0 18px}
.labBox{background:linear-gradient(180deg,#ffffff0d,#ffffff07);border:1px solid #ffffff14;border-radius:18px;padding:14px;margin:0 0 12px}
.labBox h3{margin:0 0 10px;font-size:13px;letter-spacing:1.2px;text-transform:uppercase;color:#8b95a1;font-weight:700}
.labSeg{display:flex;gap:8px}
.labSeg button{flex:1;padding:12px 6px;border-radius:13px;border:1px solid #ffffff18;background:#ffffff0c;color:#dfe6ec;font-weight:700;font-size:15px}
.labPos{gap:5px}.labPos button{padding:11px 2px;font-size:12px}
#labDefSeg{display:grid;grid-template-columns:1fr 1fr}
.labSeg button small{display:block;font-weight:500;font-size:11px;color:#8b95a1;margin-top:3px}
.labSeg button.on{background:#45A83C2e;border-color:#5FC24F;color:#fff}
.labRow{display:flex;align-items:center;gap:12px}
.labRow .tx{flex:1;font-size:14px;line-height:1.35}.labRow .tx small{display:block;color:#8b95a1;font-size:12px;margin-top:2px}
.labSw{width:52px;height:31px;border-radius:99px;background:#ffffff22;position:relative;border:0;flex:0 0 auto}
.labSw::after{content:'';position:absolute;top:3px;left:3px;width:25px;height:25px;border-radius:50%;background:#fff;transition:left .2s}
.labSw.on{background:#45A83C}.labSw.on::after{left:24px}
.labGo{width:100%;padding:16px;border-radius:16px;border:0;background:linear-gradient(180deg,#5FC24F,#3f9a36);color:#06210a;font-weight:800;font-size:18px;margin:4px 0 14px;box-shadow:0 8px 24px #45A83C40}
.labBtn{padding:10px 12px;border-radius:12px;border:1px solid #ffffff1c;background:#ffffff10;color:#e8edf2;font-weight:700;font-size:13px}
.labList .it{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #ffffff10}
.labList .it:first-child{border-top:0}
.labList .it .tx{flex:1;font-size:13px;line-height:1.35}.labList .it .tx b{font-size:14px}
.labList .it .tx small{color:#8b95a1}
.labKpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.labKpi div{background:#ffffff0a;border:1px solid #ffffff12;border-radius:14px;padding:10px 6px;text-align:center}
.labKpi b{display:block;font-size:22px;font-variant-numeric:tabular-nums}.labKpi span{font-size:11px;color:#8b95a1}
.labRow{display:flex;gap:8px;margin-top:10px}.labRow .labBtn{flex:1;min-height:44px}.labBtn:disabled{opacity:.4}
#labRhHello{display:none;margin:0 0 14px;padding:16px;border-radius:16px;background:#45A83C24;border:1px solid #5FC24F66}#labRhHello b{font-size:18px}#labRhHello p{margin:6px 0 12px;font-size:14px;line-height:1.45;color:#dfe6ec}
.labPer{margin:16px 0 4px;text-align:left;font-size:14px;max-height:34vh;overflow:auto}.labPer>div{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px solid #ffffff14;color:#dfe6ec}.labPer span:last-child{white-space:nowrap}
.labNote{font-size:12px;color:#8b95a1;line-height:1.45}
.labZones{display:flex;align-items:flex-end;gap:6px;height:90px;margin-top:6px}
.labZones div{flex:1;border-radius:8px 8px 3px 3px;background:#45A83C;position:relative;min-height:3px}
.labZones div span{position:absolute;top:-17px;left:0;right:0;text-align:center;font-size:11px;color:#c4ccd4}
#labToast{position:fixed;left:50%;bottom:28px;z-index:7000;transform:translateX(-50%);background:#0d1218f2;border:1px solid #ffffff22;color:#e8edf2;
  padding:10px 14px;border-radius:12px;font-size:14px;z-index:6000;display:none;font-family:-apple-system,Inter,system-ui,sans-serif}
/* TFoos-Huelle ausblenden: nur das Spiel bleibt */
body.lab #homeBtn,body.lab #statsBtn,body.lab #gearBtn,body.lab #chPauseBtn,body.lab #chBar,body.lab #trainReset,
body.lab #game>.topbar,body.lab #onb,body.lab #viewCtrl{display:none!important}
body.lab .screen:not(#game){display:none!important}
`;
function injectUI(){
  const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  document.body.classList.add('lab');
  const top=document.createElement('div'); top.id='labTop';
  top.innerHTML='<span class="lt"><span id="labRec"></span>Labor</span><span class="ld" id="labDiff">Mittel</span><span class="sp"></span>'
    +'<span class="lc" id="labClock">0:00</span><button id="labPause">Pause</button><button class="end" id="labEnd">Ende</button>';
  const g=$('game'); g.insertBefore(top,g.firstChild);
  const ov=document.createElement('div'); ov.className='labOv'; ov.id='labStart';
  ov.innerHTML=`<div class="labCard">
    <h1>Stürmer-Labor</h1>
    <p class="sub">Mit echten Leonhart-Maßen (Tor 205, Ball 35, Fuß 22 mm). Schieß einfach drauf los wie in Survival – nur ohne Leben und ohne Ende. Nach jedem Schuss 2 Sekunden Pause, dann läuft die 15-Sekunden-Uhr. Alles wird mitgeschrieben, am Ende exportierst du die Datei.</p>
    <div id="labRhHello"><b></b><p>Du schießt 10 Schüsse gegen die Rhythmen aus dem Link. Tipp auf die Leiste unter dem Tor, dorthin geht der Ball.</p><button class="labGo" id="labRhHelloGo" style="margin:0">Losschießen</button></div>
    <div class="labBox"><h3>Verteidigung</h3><div class="labSeg" id="labDefSeg">
      <button data-m="survival">Survival<small>Zufall wie in der App</small></button><button data-m="learn">Lernend<small>stellt sich auf dich ein</small></button><button data-m="robot">Trainiert<small>KI, übt gegen dein Ebenbild</small></button><button data-m="rhythm">Rhythmen<small>eigene, Profis, Freunde</small></button></div>
      <div id="labLnBox" style="display:none;margin-top:12px"><p class="labNote" id="labLnTxt" style="margin:0 0 8px"></p><button class="labBtn" id="labLnReset">Gelerntes zurücksetzen</button></div>
      <div id="labRhBox" style="display:none;margin-top:12px"><div id="labRhList" class="labList"></div>
        <div style="margin:14px 0 6px;font-weight:600">Schüsse pro Runde</div><div class="labSeg" id="labPerSeg"><button data-n="5">5</button><button data-n="10">10</button><button data-n="20">20</button></div>
        <div style="margin:14px 0 6px;font-weight:600">Passt sich an</div><div class="labSeg" id="labAdSeg"><button data-a="0">Aus<small>spielt zufällig</small></button><button data-a="1">An<small>merkt sich deine Schüsse</small></button></div>
        <p class="labNote" style="margin:8px 0 0">An: Ab dem 4. Schuss sucht er sich aus den echten Bewegungen die aus, die gegen deine letzten Schüsse am besten passen. In der nächsten Runde fängt er wieder bei null an.</p>
        <div style="margin:16px 0 6px;font-weight:600">Mit Freunden teilen</div>
        <div class="labRow"><button class="labBtn" id="labRhLink">Link schicken</button><button class="labBtn" id="labRhFile">Als Datei</button></div>
        <p class="labNote" id="labRhNote" style="margin:8px 0 0"></p>
        <div style="margin:16px 0 6px;font-weight:600">Rhythmen von Freunden</div>
        <textarea id="labRhCode" placeholder="Code hier einfügen (TRH1.…), auch mehrere auf einmal" style="width:100%;min-height:64px;margin-top:10px;border-radius:12px;background:#ffffff0d;color:#e8edf2;border:1px solid #ffffff22;padding:10px;font-size:12px"></textarea>
        <div class="labRow" style="margin-top:8px"><button class="labBtn" id="labRhAdd">Code übernehmen</button><button class="labBtn" id="labRhOpen">Datei öffnen</button></div>
        <p class="labNote" style="margin:8px 0 0">Jeder Versuch spielt einen zufälligen der gewählten Rhythmen von vorne ab. Du hast immer 15 Sekunden: Ist er kürzer, geht es fließend mit einem anderen weiter, am liebsten aus demselben Ordner.</p></div></div>
    <div class="labBox"><h3>Auflagepunkt</h3><div class="labSeg labPos" id="labPosSeg">${SPOS.map(([v,n])=>`<button data-v="${v}">${n}</button>`).join('')}</div></div>
    <div class="labBox"><h3>Balltempo</h3><div class="labSeg" id="labTpSeg">
      <button data-r="1">Echt<small>31 km/h, wie dein Schuss</small></button><button data-r="0">TFoos<small>langsamer, wie in der App</small></button></div></div>
    <div class="labBox" id="labDiffBox"><h3>Schwierigkeit</h3><div class="labSeg" id="labDiffSeg">
      <button data-d="0">Leicht<small>gemächlich</small></button><button data-d="1">Mittel<small>solides Tempo</small></button><button data-d="2">Schwer<small>schnell</small></button></div></div>
    <div class="labBox"><div class="labRow"><div class="tx">Köder-Lücken<small>Etwa jeder 3. Versuch: eine Lücke geht für 1–2 s etwas weiter auf. Für die erste Session aus lassen.</small></div><button class="labSw" id="labProbeSw" aria-label="Köder-Lücken"></button></div></div>
    <button class="labGo" id="labGo">▶ Session starten</button>
    <div class="labBox"><h3>Gespeicherte Sessions</h3><div class="labList" id="labList"><div class="labNote">Noch keine.</div></div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="labBtn" id="labExpAll">Alle exportieren</button></div></div>
    <p class="labNote">Tipp: Für eine aussagekräftige Auswertung mindestens 150 Schüsse, am besten 20 Minuten am Stück. Pausieren ist kein Problem – Pausen werden herausgerechnet.</p>
  </div>`;
  document.body.appendChild(ov);
  const en=document.createElement('div'); en.className='labOv'; en.id='labEndOv';
  en.innerHTML='<div class="labCard" id="labEndCard"></div>'; document.body.appendChild(en);
  const pv=document.createElement('div'); pv.className='labOv'; pv.id='labPauseOv';
  pv.innerHTML=`<div class="labCard" style="margin-top:18vh;text-align:center"><h1>Pause</h1><p class="sub">Die Aufnahme ist angehalten. Die Pause wird nicht mitgezählt.</p>
    <button class="labGo" id="labResume">▶ Weiter</button><button class="labBtn" id="labEnd2" style="width:100%;padding:14px">Session beenden</button></div>`;
  document.body.appendChild(pv);
  const sv=document.createElement('div'); sv.className='labOv'; sv.id='labShareOv';
  sv.innerHTML=`<div class="labCard" style="margin-top:14vh;text-align:center"><h1>Datei bereit</h1><p class="sub" id="labShareInfo"></p>
    <button class="labGo" id="labShareBtn">Teilen …</button>
    <div style="display:flex;gap:8px"><button class="labBtn" style="flex:1;padding:14px" id="labDlBtn">Speichern</button><button class="labBtn" style="flex:1;padding:14px" id="labShareClose">Schließen</button></div>
    <p class="labNote" style="margin-top:14px">Am einfachsten: „Teilen …“ → Claude oder „In Dateien sichern“, dann hier in den Chat schicken.</p></div>`;
  document.body.appendChild(sv);
  const ro=document.createElement('div'); ro.className='labOv'; ro.id='labRoundOv';
  ro.innerHTML=`<div class="labCard" style="margin-top:16vh;text-align:center"><h1>Runde vorbei</h1><p class="sub" id="labRoundTxt"></p>
    <button class="labGo" id="labRoundNext">Noch eine Runde</button><button class="labBtn" id="labRoundEnd" style="width:100%;padding:14px">Session beenden</button></div>`;
  document.body.appendChild(ro);
  const to=document.createElement('div'); to.id='labToast'; document.body.appendChild(to);

  let selD=lsGet('diff',1);
  const seg=$('labDiffSeg'); const syncSeg=()=>seg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.d===selD));
  seg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; selD=+b.dataset.d; lsSet('diff',selD); syncSeg(); }); syncSeg();
  const sw=$('labProbeSw'); const syncSw=()=>sw.classList.toggle('on',!!lsGet('probes',false));
  sw.addEventListener('click',()=>{ lsSet('probes',!lsGet('probes',false)); syncSw(); }); syncSw();
  let selM=lsGet('defmode','survival'); const sel=new Set(lsGet('rhsel',[]));
  const dseg=$('labDefSeg');
  /* Link vorab bauen: Safari oeffnet das Teilen-Fenster nur direkt nach dem Tippen */
  let shUrl=null, shN=0; const chosen=()=>rhList().filter(r=>sel.has(r.id));
  const shPrep=()=>{ const c=chosen(), n=++shN; shUrl=null; $('labRhLink').disabled=$('labRhFile').disabled=!c.length; $('labRhNote').textContent=c.length?(c.length===1?'„'+c[0].name+'“ ist ausgewählt.':c.length+' Rhythmen sind ausgewählt.'):'Wähle oben aus, welche du teilen willst.';
    if(c.length) RHY.link(c).then(u=>{ if(n!==shN) return; shUrl=u; if(u.length>4000) $('labRhNote').textContent+=' Der Link wird dabei sehr lang. Falls er in deinem Messenger nicht klappt, nimm die Datei.'; }).catch(()=>{}); };
  const says=w=>{ if(w==='kopiert') toast('Link kopiert'); else if(w==='datei') toast('Datei gespeichert'); };
  $('labRhLink').addEventListener('click',()=>{ const c=chosen(); if(c.length) RHY.shareLink(c,shUrl).then(says); });
  $('labRhFile').addEventListener('click',()=>{ const c=chosen(); if(c.length) RHY.shareFile(c).then(says); });
  let per=lsGet('rhper',10); const perSeg=$('labPerSeg'), syncPer=()=>perSeg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.n===per)); perSeg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; per=+b.dataset.n; lsSet('rhper',per); syncPer(); }); syncPer();
  let ada=lsGet('rhadapt',0); const adSeg=$('labAdSeg'), syncAd=()=>adSeg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.a===+ada)); adSeg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; ada=+b.dataset.a; lsSet('rhadapt',ada); syncAd(); }); syncAd();
  /* Paket uebernehmen: genau diese Rhythmen sind danach ausgewaehlt */
  const rhTake=(text,only)=>{ const q=RHY.take(text); toast(RHY.msg(q)); if(!q.ids.length) return q; if(only) sel.clear(); q.ids.forEach(i=>sel.add(i)); lsSet('rhsel',[...sel]); renderRh(); return q; };
  $('labRhOpen').addEventListener('click',()=>RHY.pick(t=>rhTake(t,true)));
  const renderRh=()=>{ const box=$('labRhList');
    if(!rhList().length){ box.innerHTML='<div class="labNote">Noch keine Rhythmen. Fahr welche im Rhythmus-Editor oder füge unten einen Code ein.</div>'; shPrep(); return; }
    RHY.ui(box,{sel,change:()=>{ lsSet('rhsel',[...sel]); if(!rhList().length) renderRh(); else shPrep(); }}); shPrep(); };
  TP.real=!!lsGet('realspeed',true); const tseg=$('labTpSeg');
  const syncTp=()=>{ tseg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',(b.dataset.r==='1')===TP.real)); if(LN.info) LN.info(); };
  tseg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; TP.real=b.dataset.r==='1'; lsSet('realspeed',TP.real); syncTp(); }); syncTp();
  let selP=lsGet('startpos',.5); const pseg=$('labPosSeg');
  const lnInfo=()=>{ const m=lnStore()[lnKey(selP)]; $('labLnTxt').textContent='Gleiches Tempo wie Survival, aber er lernt nach jedem Schuss, wohin und wann du schießt, und testet dich mit Köder-Lücken. '+
    (m&&m.n?'Kennt '+m.n+' Schüsse von diesem Auflagepunkt.':'Startet mit dem Profil aus deiner ersten langen Session.'); };
  const syncPos=()=>{ pseg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.v===selP)); lnInfo(); };
  pseg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; selP=+b.dataset.v; lsSet('startpos',selP); syncPos(); }); syncPos();
  $('labLnReset').addEventListener('click',()=>{ if(confirm('Alles vergessen, was der Torwart im Spiel gelernt hat? Er startet dann wieder mit dem Grundprofil.')){ lsSet('brain2',{}); lnInfo(); toast('Zurückgesetzt'); } });
  LN.info=lnInfo;
  const syncDef=()=>{ dseg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.m===selM));
    $('labRhBox').style.display=selM==='rhythm'?'block':'none'; $('labDiffBox').style.display=selM==='rhythm'?'none':'block';
    $('labProbeSw').closest('.labBox').style.display=selM==='survival'?'block':'none'; $('labLnBox').style.display=selM==='learn'?'block':'none'; if(selM==='rhythm') renderRh(); };
  dseg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; selM=b.dataset.m; lsSet('defmode',selM); syncDef(); }); syncDef();
  $('labRhAdd').addEventListener('click',()=>{ if(rhTake($('labRhCode').value,false).ids.length) $('labRhCode').value=''; });
  /* Link vom Freund geoeffnet: uebernehmen, auswaehlen, 10 Schuesse einstellen */
  const fromLink=()=>RHY.fromHash().then(t=>{ if(t==null) return; history.replaceState(null,'',location.pathname+location.search); if(L&&!L.ended){ rhTake(t,true); return; } const q=rhTake(t,true); if(!q.ids.length) return; selM='rhythm'; lsSet('defmode',selM); per=10; lsSet('rhper',10); syncPer(); syncDef();
      const h=$('labRhHello'); h.style.display='block'; h.querySelector('b').textContent=q.ids.length===1?'Du wurdest herausgefordert!':q.ids.length+' Rhythmen warten auf dich'; $('labStart').scrollTop=0; })
    .catch(e=>{ history.replaceState(null,'',location.pathname+location.search); toast(e&&e.message==='alt'?'Dein Browser ist zu alt für den Link. Lass dir die Datei schicken.':'Der Link ist unvollständig. Lass dir die Datei schicken.'); });
  fromLink(); window.addEventListener('hashchange',fromLink);
  $('labRhHelloGo').addEventListener('click',()=>{ $('labRhHello').style.display='none'; $('labGo').click(); });
  $('labRoundNext').addEventListener('click',nextRound);
  $('labRoundEnd').addEventListener('click',()=>{ $('labRoundOv').classList.remove('on'); endSession(); });
  $('labGo').addEventListener('click',()=>{
    let opts={learn:selM==='learn',robot:selM==='robot'};
    if(selM==='rhythm'){ const l=rhList().filter(r=>sel.has(r.id)); if(!l.length){ toast('Wähle mindestens einen Rhythmus'); return; } opts={rhythms:l,per,adapt:!!+ada}; }
    opts.sp=selP; opts.real=!!lsGet('realspeed',true);
    try{ AUDIO.start(); }catch(_){} $('labStart').classList.remove('on'); startSession(selD,opts); });
  $('labPause').addEventListener('click',()=>pauseLab(true));
  $('labResume').addEventListener('click',()=>pauseLab(false));
  $('labEnd').addEventListener('click',()=>endSession());
  $('labEnd2').addEventListener('click',()=>{ $('labPauseOv').classList.remove('on'); endSession(); });
  $('labExpAll').addEventListener('click',()=>exportAll());
  $('labShareBtn').addEventListener('click',doShare);
  $('labDlBtn').addEventListener('click',doDownload);
  $('labShareClose').addEventListener('click',()=>$('labShareOv').classList.remove('on'));
}
function toast(t){ const e=$('labToast'); e.textContent=t; e.style.display='block'; clearTimeout(toast._t); toast._t=setTimeout(()=>e.style.display='none',2600); }
function pauseLab(on){
  if(!L||L.ended) return;
  if(on){ if(paused) return; paused=true; ev('pause',{}); flush(false); $('labPauseOv').classList.add('on'); }
  else { $('labPauseOv').classList.remove('on'); paused=false; const now=clk(); L.lastF=now;
    ev('resume',{},now);
    if(ball.phase==='idle'){ readyStart=now; newAttempt(now); } }
}
function rhCount(tor){ const a=RH.active&&RH.active.rh; if(!a) return; const q=RH.per[a.id]||(RH.per[a.id]={name:a.name,n:0,g:0}); q.n++; if(tor) q.g++; }
function roundDone(){
  if(!L||L.ended||RH.mode!=='rhythm') return;
  paused=true; ev('round_end',{shots:RH.roundShots,goals:RH.roundGoals}); flush(false);
  const ov=$('labRoundOv');
  $('labRoundTxt').innerHTML=`<b style="font-size:44px">${RH.roundGoals} / ${RH.roundShots}</b><br>Tore gegen ${RH.list.length===1?'„'+RHY.esc(RH.list[0].name)+'“':RH.list.length+' Rhythmen'}`+(RH.list.length>1?'<div class="labPer">'+Object.values(RH.per).sort((a,b)=>a.g/a.n-b.g/b.n).map(q=>`<div><span>${RHY.esc(q.name)}</span><span>${q.g} / ${q.n}</span></div>`).join('')+'</div>':'')+(ADAPT.on&&ADAPT.satz()?'<div style="margin-top:14px;font-size:15px;line-height:1.45;color:#c4ccd4"><b style="color:#e8edf2">Was ihm aufgefallen ist</b><br>'+ADAPT.satz()+'</div>':'');
  ov.classList.add('on');
}
function nextRound(){ $('labRoundOv').classList.remove('on'); RH.roundShots=0; RH.roundGoals=0; RH.per={}; ADAPT.neu(); paused=false; const now=clk(); L.lastF=now; readyStart=now; if(ball.phase==='idle') newAttempt(now); }
function labFit(){ const w=cv3.parentElement.clientWidth||366, h=Math.round(clamp(window.innerHeight-340,250,w*1.25)); cv3.style.width='100%'; cv3.style.height=h+'px'; VZ.resize(w,h); const b=$('labView'); if(b) b.style.top=(cv3.offsetTop+h-40)+'px'; }
window.addEventListener('resize',()=>setTimeout(()=>{ if(L&&!L.ended) labFit(); },80));
function viewBtn(){ if($('labView')) return; const N={normal:'Normal',leicht:'Leicht vorgelehnt',vor:'Vorgelehnt',hoch:'Von oben'}, K=Object.keys(N), b=document.createElement('button'); b.id='labView';
  const w=cv3.parentElement; if(getComputedStyle(w).position==='static') w.style.position='relative';
  VZ.view=K.includes(lsGet('blick','normal'))?lsGet('blick','normal'):'normal'; const sy=()=>{ b.textContent='Blick: '+N[VZ.view]; b.style.top=(cv3.offsetTop+cv3.offsetHeight-40)+'px'; };
  b.onclick=()=>{ VZ.setView(K[(K.indexOf(VZ.view)+1)%K.length]); lsSet('blick',VZ.view); sy(); }; w.appendChild(b); sy(); }
function showGame(on){ try{ showScreen('game'); }catch(_){} $('labDiff').textContent=L?(RH.mode==='rhythm'?'Duell':(LN.on?'Lernend':RL.on?'Trainiert':DIFFL[L.diff])):''; labFit(); viewBtn(); updLabHud(); }
function updLabHud(){ if(!L) return; const s=Math.floor(L.playMs/1000); $('labClock').innerHTML=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'<br>'+(L.st.goals+L.st.saveG+L.st.saveD+L.st.savePost+L.st.saveRead)+' Schüsse'; }
function tick(){ if(!L||L.ended) return; updLabHud(); setTimeout(tick,500); }

function fmtDate(ms){ const d=new Date(ms), p=n=>String(n).padStart(2,'0'); return p(d.getDate())+'.'+p(d.getMonth()+1)+'. '+p(d.getHours())+':'+p(d.getMinutes()); }
async function refreshList(){
  let all=[]; try{ all=await DB.all('sessions'); }catch(_){}
  all.sort((a,b)=>b.updated-a.updated);
  const el=$('labList');
  if(!all.length){ el.innerHTML='<div class="labNote">Noch keine.</div>'; return; }
  el.innerHTML=all.map(s=>{ const m=s.summary||{}; const st=s.meta&&s.meta.settings||{};
    return `<div class="it" data-id="${s.id}"><div class="tx"><b>${fmtDate(new Date(s.meta.start).getTime())}</b> · ${({learn:'Lernend · ',robot:'Trainiert · ',rhythm:'Duell · '})[s.meta.defense]||''}${DIFFL[st.chDiff]||''}${s.state==='laeuft'?' · <span style="color:#ffcf66">unterbrochen</span>':''}<br>
      <small>${m.shots||0} Schüsse · ${m.rate!=null?Math.round(m.rate)+' %':'–'} Tore · ${Math.round((m.playSec||0)/60)} min</small></div>
      <button class="labBtn" data-x="exp">Export</button><button class="labBtn" data-x="del" style="padding:10px">✕</button></div>`; }).join('');
  el.querySelectorAll('.it').forEach(it=>{
    it.querySelector('[data-x="exp"]').onclick=()=>exportSession(it.dataset.id);
    it.querySelector('[data-x="del"]').onclick=()=>{ if(confirm('Diese Session löschen? Exportierte Dateien bleiben erhalten.')) DB.del(it.dataset.id).then(refreshList); };
  });
}
function showStart(){ refreshList(); if(LN.info) LN.info(); $('labStart').classList.add('on'); }
function lnEnd(sess){
  const G=sess.ev.filter(e=>e.type==='result'), h=Math.floor(G.length/2), q=a=>a.length?Math.round(a.filter(e=>e.res==='goal').length/a.length*100)+' %':'–';
  const pr=BR.probs(LN.m,BR.feats({pb:null},2,Array(BR.NB).fill(1),Array(BR.NB).fill(0))), th=[0,0,0]; pr.forEach((v,i)=>th[BR.TH[i]]+=v);
  const k=th.indexOf(Math.max(...th));
  return `<div class="labBox"><h3>Was der Torwart denkt</h3><p style="font-size:14px;line-height:1.5;margin:0">Wäre alles offen, erwartet er dich <b>${['links','in der Mitte','rechts'][k]}</b> (${Math.round(th[k]*100)} %).<br>
    Deine Quote: erste Hälfte ${q(G.slice(0,h))}, zweite Hälfte ${q(G.slice(h))}.</p></div>`;
}
function showEnd(sess){
  const m=summary(); const st=sess.st; const zones=[0,0,0,0,0];
  sess.ev.forEach(e=>{ if(e.type==='result') zones[e.gi]=(zones[e.gi]||0)+1; });
  const mx=Math.max(1,...zones);
  $('labEndCard').innerHTML=`<h1>Session gespeichert</h1>
   <p class="sub">${DIFFL[sess.diff]} · ${Math.round(m.playSec/60)} min gespielt. Exportiere die Datei und schick sie mir in den Chat.</p>
   <div class="labBox"><div class="labKpi">
     <div><b>${m.shots}</b><span>Schüsse</span></div><div><b>${m.goals}</b><span>Tore</span></div><div><b>${m.rate!=null?Math.round(m.rate)+'%':'–'}</b><span>Quote</span></div>
     <div><b>${m.savesGoalie+m.savesRead+m.savesPost}</b><span>Torwart</span></div><div><b>${m.savesDef}</b><span>Zweierreihe</span></div><div><b>${m.timeouts}</b><span>Zeit abgel.</span></div></div></div>
   <div class="labBox"><h3>Wohin geschossen</h3><div class="labZones">${zones.map(z=>`<div style="height:${Math.round(z/mx*100)}%"><span>${z}</span></div>`).join('')}</div>
     <div style="display:flex;justify-content:space-between;font-size:11px;color:#8b95a1;margin-top:4px"><span>links</span><span>Mitte</span><span>rechts</span></div></div>
   ${LN.on?lnEnd(sess):''}
   ${m.shots<150?'<p class="labNote" style="margin:0 0 12px">Hinweis: Unter 150 Schüssen sind viele Muster noch nicht sicher erkennbar. Du kannst später einfach eine weitere Session spielen – ich werte alle zusammen aus.</p>':''}
   <button class="labGo" id="labExpNow">Datei exportieren</button>
   <div style="display:flex;gap:8px"><button class="labBtn" style="flex:1;padding:14px" id="labNew">Neue Session</button></div>`;
  $('labEndOv').classList.add('on');
  $('labExpNow').onclick=()=>exportSession(sess.id);
  $('labNew').onclick=()=>{ $('labEndOv').classList.remove('on'); L=null; showStart(); };
}

/* App im Hintergrund: automatisch pausieren und sichern */
{ // Groessere Tippflaeche: bis zum Bildschirmrand (= ganz aussen) und ein Stueck ueber/unter der Leiste
  const z=document.createElement('div'); z.id='labTipp'; z.style.cssText='position:absolute;left:-100px;right:-100px;top:-31px;bottom:-46px;touch-action:none;-webkit-tap-highlight-color:transparent;'; aimBar.style.overflow='visible'; aimBar.appendChild(z); }
document.addEventListener('visibilitychange',()=>{ if(document.hidden&&L&&!L.ended){ pauseLab(true); ev('hidden',{}); flush(false); } });
window.addEventListener('pagehide',()=>{ if(L&&!L.ended) flush(false); });

/* ---------------- Start ---------------- */
injectUI();
paused=true;
try{ showScreen('game'); }catch(_){}
showStart();

/* fuer Tests */
window.__lab={ aimInv:x=>GL+(x-AIML)/(AIMR-AIML)*goalW, get L(){ return L; }, LN, BR, RH, rhList, doShare, doDownload, get READY(){ return READY; }, startSession, endSession, flush, assemble, DB, PR, freeGaps, snap, summary, exportSession, refreshList };
})();

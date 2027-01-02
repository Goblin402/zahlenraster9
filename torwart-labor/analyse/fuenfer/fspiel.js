/* =====================================================================
   FUENFER-LABOR: Ablauf, Steuerung, Auswertung
   ===================================================================== */
(function(){
'use strict';
const VER='fuenfer-1.0', UHR=window.UHR||15, F=window.FKERN, LIB=F.lies(window.__FUENF), $=id=>document.getElementById(id), cl=(v,a,b)=>v<a?a:v>b?b:v;
const ls=(k,d)=>{ try{ const v=localStorage.getItem('tfl_'+k); return v==null?d:JSON.parse(v); }catch(_){ return d; } }, sv=(k,v)=>{ try{ localStorage.setItem('tfl_'+k,JSON.stringify(v)); }catch(_){} };
const E=Object.assign({art:'pass',lv:0,seite:-1,linie:1,regeln:1,tempo:.8,blick:0,hand:0,ton:1},ls('einst',{})), sichern=()=>sv('einst',E);
const ARTEN={pass:['Passen','Bring den Ball an seiner Fünferreihe vorbei auf deine Dreierreihe.'],block:['Blocken','Er hat den Ball auf der Fünf. Lass ihn nicht durch.'],duell:['Duell','Beides im Wechsel, wer den Ball auf die Drei bringt, bekommt einen Punkt. Es geht bis 5.']};
const LVT=['Bewegt sich langsamer und steht oft still. Gut, um die Pässe zu lernen.','Echte Bewegungen von Tony Spredeman aus dem Finale gegen Nico. Passt auf der oberen Seite.','Echte Bewegungen von Nico Wohlgemuth aus dem Finale gegen Tony. Passt auf der unteren Seite.'];
const GRUND={liegt:'Ball liegt. Erst anschieben, dann passen',gleiche:'Diese Puppe hatte ihn schon. Roll ihn zur nächsten',bande:'Dreimal Bande. Erst quer spielen'};
const ZIEL=x=>{ x=Math.abs(x); return x>=283?'Bande':x>=185?'Bahn':'Innen'; }, NB=10, BIS=5;
const Z={mode:'menu',g:null,R:null,t:0,warte:0,nach:null}; let MK=null;
const merk=()=>new F.Merk(ls('merk'+E.lv,null));

/* ---------- Speicher ---------- */
const DB={ open(){ return this.p||(this.p=new Promise((ok,no)=>{ const q=indexedDB.open('fuenferlabor',1); q.onupgradeneeded=()=>q.result.createObjectStore('runden',{keyPath:'id'}); q.onsuccess=()=>ok(q.result); q.onerror=()=>no(q.error); })); },
  put(o){ return this.open().then(d=>new Promise((ok,no)=>{ const t=d.transaction('runden','readwrite'); t.objectStore('runden').put(o); t.oncomplete=ok; t.onerror=()=>no(t.error); })); },
  all(){ return this.open().then(d=>new Promise((ok,no)=>{ const q=d.transaction('runden').objectStore('runden').getAll(); q.onsuccess=()=>ok(q.result); q.onerror=()=>no(q.error); })); } };
let DATEI=null; function prep(){ DATEI=null; setTimeout(()=>DB.all().then(a=>{ if(a.length) DATEI=new File([JSON.stringify({schema:'tfoos-fuenfer/1',ver:VER,runden:a.sort((p,q)=>p.start-q.start).slice(-40)})],'fuenferlabor_runden.json',{type:'application/json'}); }).catch(()=>{}),250); }
function teilen(){ if(!DATEI) return toast('Noch keine Runde gespeichert'); try{ if(navigator.canShare&&navigator.canShare({files:[DATEI]})) return navigator.share({files:[DATEI]}).catch(()=>{}); }catch(_){} const a=document.createElement('a'); a.href=URL.createObjectURL(DATEI); a.download=DATEI.name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },8000); }

/* ---------- Gefuehl ---------- */
const HP=(()=>{ let lb=null; const vib=typeof navigator.vibrate==='function'; try{ const w=document.createElement('div'); w.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1'; w.innerHTML='<input type="checkbox" id="__hpt" switch style="width:1px;height:1px;margin:0"><label for="__hpt"></label>'; document.body.appendChild(w); lb=w.lastChild; }catch(_){}
  return (pat,n)=>{ if(vib){ try{ navigator.vibrate(pat); }catch(_){} return; } for(let k=0;k<(n||1);k++) setTimeout(()=>{ try{ lb.click(); }catch(_){} },k*45); }; })();
const ton=(g,l)=>{ if(E.ton) KLANG.ton(g,l); };

/* ---------- Ablauf ---------- */
function begin(){ Z.still=false; KLANG.an(); closeAll(); MK=merk(); const g=Z.g=new F.Spiel({lib:LIB,lv:E.lv,uhr:UHR,regeln:E.regeln,merk:MK}); g.b.st='aus'; Z.R={id:'fl'+Date.now().toString(36),start:Date.now(),ver:VER,art:E.art,lv:E.lv,uhr:UHR,regeln:E.regeln,baelle:[],punkte:[0,0],deck:new Array(34).fill(0),dn:0,meind:new Array(34).fill(0),mn:0,folge:[]};
  Z.seq=0; document.body.classList.add('run'); layout(); neuerBall(E.art==='block'?1:0); }
/* team 0 = ich habe den Ball */
function neuerBall(team,text){ const g=Z.g; Z.team=team; Z.nach=null; FSZENE.weg(); g.pass=null; g.sw=null; const s=E.seite||(Z.seq++%2?1:-1);
  if(team===0){ g.halt={k:s<0?1:3,s}; g.ziel=cl(g.R[3].x,-25,25); pad.neu(); g.meiner(g.halt.k,s); } else { g.halt={}; g.seiner(null); }
  Z.B={art:team?'block':'pass',t0:Date.now(),spur:[],ab:0}; Z.mode='bereit'; Z.warte=.95; sag(text||(team?'Er hat den Ball':'Dein Ball'),''); hud(); }
function los(){ Z.mode='spiel'; Z.g.halt=null; Z.B.g0t=Z.g.t; sag('',''); }
function paßDaten(g){ const p=g.pass; if(!p||p.xq==null) return null; const d=Math.min(...F.K5.map(k=>Math.abs(p.xq-p.gq-k))); return { x0:Math.round(p.x0), xq:Math.round(p.xq), g0:Math.round(p.g0), gq:Math.round(p.gq), platz:Math.round(d-F.REI), ziel:ZIEL(p.xq), nach:+(p.t-Z.B.g0t).toFixed(2), vx:Math.round(p.vx), vy:Math.round(p.vy) }; }
const offen=(x,r)=>F.K5.every(k=>Math.abs(x-r-k)>F.REI+2);
/* Ball ist entschieden */
function fertig(ok,titel,klein,wer){ const R=Z.R, B=Z.B; Object.assign(B,{ok,titel,wer}); B.spur=B.spur.slice(-600); R.baelle.push(B); Z.mode='pause'; Z.warte=ok?1.35:1.75; ok?HP([0,14,55,26],2):HP([0,34,45,22],1); sag(titel,ok?'good':'bad',klein);
  let n; if(R.art==='duell'){ if(wer!=null) R.punkte[wer]++; n=Z.naechst!=null?Z.naechst:wer==null?Z.team:1-wer; Z.nach=R.punkte[0]>=BIS||R.punkte[1]>=BIS?ende:()=>neuerBall(n); } else { Z.nach=R.baelle.length>=NB?ende:()=>neuerBall(R.art==='block'?1:0); } Z.naechst=null; hud(); }
function pass(p,ok){ if(!p) return; const q=Object.assign({},p,{ok}); Z.R.folge.push(Object.assign({team:Z.g.pass.team},q)); (Z.B.paesse=Z.B.paesse||[]).push(q); if(Z.g.pass.team===0){ MK.dazu(p.xq); sv('merk'+E.lv,{h:MK.h.map(v=>+v.toFixed(3)),n:MK.n}); } }
function ereignis(e){ const g=Z.g, D=Z.R.art==='duell';
  switch(e.e){
    case 'tipp': ton('tipp',.35+.6*(e.s||.5)); if((e.s||0)>.5) HP(5); break; case 'bande': ton('tipp',.75); break; case 'quer': break;
    case 'luft': sag('Daneben getreten',''); break;
    case 'gesperrt': HP(12); sag(GRUND[e.g],'hin'); break;
    case 'pass': ton('tipp',1.5); HP(14); sag('',''); break;
    case 'block': { ton('ZR',1.25); const p=paßDaten(g); Z.blk=p; pass(p,false); break; }
    case 'durch': { ton('tipp',1.1); const p=paßDaten(g); pass(p,true); const wie=p?p.ziel+' · '+Math.max(0,p.platz)+' mm Platz':''; if(e.team===0) fertig(true,'Durch!',wie,0); else fertig(false,'Er ist durch',wie,1); break; }
    case 'foul': fertig(false,'Regelfehler',GRUND[e.g]); if(D) Z.nach=()=>neuerBall(1); break;
    case 'uhr': if(e.team===1){ fertig(true,'Seine Zeit ist um',''); if(D) Z.nach=()=>neuerBall(0); break; } fertig(false,'Zeit um',UHR+' Sekunden'); if(D) Z.nach=()=>neuerBall(1); break;
    case 'tot': if(Z.R.art==='block') fertig(true,'Gehalten','Der Ball bleibt liegen'); else fertig(false,'Toter Ball','Keiner kommt hin'); break;
    case 'tor': ton('PF',1); fertig(e.team===0,e.team===0?'Tor!':'Eigentor','Abpraller ins Tor',e.team); break;
    case 'hat': hat(e.r); } }
function hat(r){ const g=Z.g, art=Z.R.art, D=art==='duell', bl=Z.blk, B=Z.B;
  const andere=()=>{ if(!bl) return ''; const s=Math.sign(bl.xq)||1, a=bl.ziel==='Bande'?['Bahn',s*232]:['Bande',s*318]; return offen(a[1],bl.gq)?a[0]+' war frei':'Beides war zu'; };
  if(r===3){ g.meinFang(); pad.neu(); ton('tipp',.9); HP(10); if(art==='block') return fertig(true,'Geblockt!','Ball ist bei dir'); B.ab++; if(D){ Z.team=0; B.art='pass'; B.g0t=g.t; } sag(D?'Dein Ball!':'Abpraller zu dir, weiter!','hin'); return; }
  if(r===4){ ton('tipp',.9); if(art==='pass') return fertig(false,'Geblockt',andere()); g.seiner(g.b.x,675-g.b.y); Z.team=1; B.ab++; if(D){ B.art='block'; B.g0t=g.t; } sag(D?'Er hat ihn':'Abpraller zu ihm, weiter!','hin'); return; }
  ton('tipp',.9);
  if(r===5) return fertig(true,'Auf der Drei!','Abgefälscht und trotzdem da',0);
  if(r===2) return fertig(false,'Auf seiner Drei',art==='block'?'Abgefälscht durchgerutscht':'Abpraller nach hinten',1);
  if(r<2){ Z.naechst=0; return fertig(art==='block',art==='block'?'Geblockt!':'Hinten bei dir',D?'Deine Zwei gibt auf die Fünf':'Der Ball liegt bei deiner Zwei'); }
  Z.naechst=1; fertig(art==='block',art==='block'?'Weggeblockt!':'Hinten bei ihm',D?'Seine Zwei gibt auf die Fünf':'Der Ball liegt bei seiner Zwei'); }

/* ---------- Bild fuer Bild ---------- */
let last=0, sp=0; function lauf(now){ requestAnimationFrame(lauf); schritt(Math.min(.034,Math.max(0,(now-last)/1000)),now); last=now; }
function schritt(dt){ const g=Z.g; if(!g){ return; } if(Z.mode==='menu'&&!g.demo) return;
  if(Z.mode==='bereit'){ Z.warte-=dt; g.step(dt); if(Z.warte<=0) los(); }
  else if(Z.mode==='spiel'){ for(const e of g.step(dt)){ ereignis(e); if(Z.mode!=='spiel') break; } merke(dt); }
  else if(Z.mode==='pause'){ if(g.b.st==='fang'||g.b.st==='frei') g.step(dt); else { g.auto(dt); g.R[3].z=g.ziel; g.stangen(dt); g.t+=dt; } Z.warte-=dt; if(Z.warte<=0&&Z.nach){ const f=Z.nach; Z.nach=null; f(); } }
  uhrBild(); FSZENE.bild(g,{linie:E.linie,zeig:Z.mode!=='menu'}); pad.bild(); }
function merke(dt){ const g=Z.g, b=g.b; sp+=dt; if(sp<1/30) return; sp=0; Z.B.spur.push([Math.round(b.x),Math.round(b.y),Math.round(g.R[3].x*10),Math.round(g.R[4].x*10)]);
  const R=Z.R, k=(a,r)=>{ for(let i=0;i<34;i++){ const x=-330+i*20; if(!offen(x,r)) a[i]++; } }; if(b.st==='reihe'){ k(R.deck,g.R[4].x); R.dn++; } else if(b.st==='bot'){ k(R.meind,g.R[3].x); R.mn++; } }

/* ---------- Auswertung ---------- */
function ende(){ const R=Z.R; Z.mode='menu'; document.body.classList.remove('run'); R.ok=R.baelle.filter(b=>b.ok).length; const H=ls('hist',[]); H.push({art:R.art,lv:R.lv,s:R.art==='duell'?R.punkte[0]:R.ok,g:R.punkte[1],t:R.start}); sv('hist',H.slice(-200));
  R.deck=R.deck.map(v=>R.dn?+(v/R.dn).toFixed(2):0); R.meind=R.meind.map(v=>R.mn?+(v/R.mn).toFixed(2):0); DB.put(R).catch(()=>{}).then(prep); zeigEnde(R); }
function tafel(P){ return ['Bande','Bahn','Innen'].map(z=>{ const a=P.filter(p=>p.ziel===z); return a.length?`<div><b>${a.filter(p=>p.ok).length}<small> von ${a.length}</small></b><i>${z}</i></div>`:''; }).join(''); }
function band(P,deck){ const mx=Math.max(...deck,.01); return `<div class="st">${deck.map(v=>`<i style="background:rgba(255,200,80,${(.05+.95*Math.pow(1-v,2)).toFixed(2)})"></i>`).join('')}</div><div class="sh">${P.map(p=>`<b class="${p.ok?'':'g'}" style="left:${((p.xq+340)/6.8).toFixed(1)}%"></b>`).join('')}</div><div class="lr"><span>oben</span><span>Mitte</span><span>unten</span></div>`; }
function zeigEnde(R){ const sh=$('shEnd'), M=R.folge.filter(p=>p.team===0), S=R.folge.filter(p=>p.team===1), T=[], med=a=>{ a=a.slice().sort((p,q)=>p-q); return a.length?a[a.length>>1]:0; };
  if(M.length>=4){ const c={}; M.forEach(p=>c[p.ziel]=(c[p.ziel]||0)+1); const [z,n]=Object.entries(c).sort((a,b)=>b[1]-a[1])[0]; if(n/M.length>=.75) T.push([0,`${n} von ${M.length} Pässen gingen auf ${z==='Innen'?'die Mitte':'die '+z}. ${R.lv?'Das merkt er sich und stellt sich dort hin.':'Gegen Tony und Nico stellt sich die Reihe darauf ein.'}`]); else T.push([1,'Du hast gut zwischen Bande und Bahn gewechselt.']);
    const a=M.filter(p=>!p.ok&&p.ziel!=='Innen'&&offen((p.xq<0?-1:1)*(p.ziel==='Bande'?232:318),p.gq)).length; if(a>1) T.push([0,`Bei ${a} geblockten Pässen war die andere Möglichkeit frei.`]); }
  if(S.length>=4){ for(const z of ['Bande','Bahn']){ const a=S.filter(p=>p.ziel===z), d=a.filter(p=>p.ok).length; if(a.length>=3&&d/a.length>=.75) T.push([0,`${d} von ${a.length} Pässen ${z==='Bande'?'über die Bande':'durch die Bahn'} kamen durch.`]); } const st=S.filter(p=>Math.abs(p.gq-p.g0)<4).length; if(st/S.length>.7) T.push([0,'Deine Reihe stand beim Pass meistens still. Bleib in Bewegung, dann muss er raten.']); }
  const kopf=R.art==='duell'?`<div class="big">${R.punkte[0]} : ${R.punkte[1]} <small>gegen ${F.STUFE[R.lv].name}</small></div>`:`<div class="big">${R.ok} <small>von ${NB} ${R.art==='pass'?'durch':'geblockt'} · ${F.STUFE[R.lv].name}</small></div>`;
  sh.innerHTML=kopf+(M.length?`<h3>Deine Pässe an ihm vorbei</h3><div class="tf">${tafel(M)}</div>${band(M,R.deck)}<p class="mu">Je heller, desto öfter war seine Reihe dort offen. Grün kam vorbei, rot wurde geblockt.</p>`:'')+(S.length?`<h3>Seine Pässe an dir vorbei</h3><div class="tf">${tafel(S)}</div>${band(S.map(p=>Object.assign({},p,{ok:!p.ok})),R.meind)}<p class="mu">Je heller, desto öfter war deine Reihe dort offen. Grün hast du geblockt, rot kam durch.</p>`:'')+(T.length?'<h3>Das fiel auf</h3>'+T.map(t=>`<div class="fd ${t[0]?'ok':''}">${t[1]}</div>`).join(''):'')+(M.length?'<p class="mu">Zum Vergleich: Im Finale kamen Tony und Nico mit 31 von 37 klaren Pässen an der Fünferreihe vorbei.</p>':'')+verlauf()+`<button class="eb pri go" id="bAgain">Nächste Runde</button><div class="row2"><button class="eb" id="bBack">Ändern</button><button class="eb" id="bShare2">Runden teilen</button></div>`;
  closeAll(); sh.classList.add('on'); sh.scrollTop=0; $('bAgain').onclick=begin; $('bBack').onclick=menu; $('bShare2').onclick=teilen; }
function verlauf(){ const H=ls('hist',[]).filter(h=>h.lv===E.lv&&h.art===E.art).slice(-12), m=E.art==='duell'?BIS:NB; return H.length<2?'':`<h3>${ARTEN[E.art][0]} gegen ${F.STUFE[E.lv].name}</h3><div class="hb">${H.map(h=>`<div>${h.s}<i style="height:${4+h.s/m*46}px"></i></div>`).join('')}</div>`; }

/* ---------- Oberflaeche ---------- */
const closeAll=()=>document.querySelectorAll('.sheet').forEach(e=>e.classList.remove('on'));
function toast(t){ const e=$('toast'); e.textContent=t; e.style.display='block'; clearTimeout(toast.t); toast.t=setTimeout(()=>e.style.display='none',2400); }
let sagT=0; function sag(t,c,k){ const e=$('msg'); e.className=c||''; e.innerHTML=(t||'')+(k?'<small>'+k+'</small>':''); clearTimeout(sagT); if(c==='hin'||t==='Daneben getreten') sagT=setTimeout(()=>{ if(Z.mode==='spiel') e.textContent=''; },1500); }
function hud(){ const R=Z.R; if(!R) return; const D=R.art==='duell'; $('score').innerHTML=D?`Du ${R.punkte[0]} : ${R.punkte[1]} ${F.STUFE[R.lv].name}`:`${R.art==='pass'?'Durch':'Geblockt'} ${R.baelle.filter(b=>b.ok).length} <i>Ball ${Math.min(NB,R.baelle.length+(Z.mode==='pause'?0:1))} von ${NB}</i>`;
  $('dots').innerHTML=D?'':Array.from({length:NB},(_,i)=>`<b class="${R.baelle[i]?(R.baelle[i].ok?'s':'g'):''}"></b>`).join(''); }
let uB=''; function uhrBild(){ const g=Z.g, an=Z.mode==='spiel'&&(g.b.st==='reihe'||g.b.st==='bot'), u=cl(g.uhr/UHR,0,1), k=an?Math.round(u*200)+'':'-'; if(k===uB) return; uB=k; const e=$('uhr'); e.style.opacity=an?1:0; e.firstChild.style.transform='scaleX('+u+')'; e.firstChild.style.background=g.uhr<4?'#ff6b6b':'#5FC24F'; $('uz').textContent=an&&g.uhr<5?Math.ceil(g.uhr):''; }
const seg=(id,L,v)=>`<div class="seg2" id="${id}">${L.map(([t,w])=>`<button data-v="${w}" class="${String(w)===String(v)?'on':''}">${t}</button>`).join('')}</div>`;
const wahl=(id,f)=>$(id).querySelectorAll('button').forEach(b=>b.onclick=()=>{ f(b.dataset.v); sichern(); HP(8); menu(); });
let mehr=false; function menu(){ Z.mode='menu'; document.body.classList.remove('run'); const sh=$('shMenu'), st=sh.scrollTop, n=merk().n; sh.innerHTML=`<h2>Fünfer-Labor</h2>${seg('sArt',[['Passen','pass'],['Blocken','block'],['Duell','duell']],E.art)}<p>${ARTEN[E.art][1]}</p>
   <h3>Gegner</h3>${seg('sLv',F.STUFE.map((s,i)=>[s.name,i]),E.lv)}<p class="mu">${LVT[E.lv]}</p>
   ${E.art!=='block'?`<h3>So passt du</h3><p><b>Links</b> schiebst du die Stange: Schieb den Ball an, damit er zur äußeren Puppe rollt. <b>Rechts</b> tippst du, solange er rollt. Sanft angeschoben geht er durch die Bahn, kräftig angeschoben an die Bande. Die gelbe Linie zeigt, wohin der Pass gerade ginge.</p>`:`<h3>So blockst du</h3><p>Schieb deine Fünferreihe mit dem Daumen hoch und runter. Der Pass braucht nur rund vier Hundertstel bis zu dir, also musst du vorher in Bewegung sein.</p>`}
   <button class="eb pri go" id="bGo">Los geht’s</button>${verlauf()}
   <button class="mehr" id="bMehr">${mehr?'Einstellungen ausblenden':'Einstellungen'}</button><div id="mehr" style="display:${mehr?'block':'none'}">
   <h3>Dein Ball startet</h3>${seg('sSeite',[['Oben',-1],['Unten',1],['Abwechselnd',0]],E.seite)}
   <h3>Gelbe Linie</h3>${seg('sLinie',[['An',1],['Aus',0]],E.linie)}
   <h3>Passregeln</h3>${seg('sReg',[['Mit Hinweis',1],['Streng',2],['Aus',0]],E.regeln)}<p class="mu">${['Du darfst immer passen, auch aus dem liegenden Ball.','Ein verbotener Pass wird nicht ausgeführt und du siehst, warum.','Wie im Turnier: Ein verbotener Pass gibt dem Gegner den Ball.'][E.regeln]}</p>
   <h3>Stange reagiert</h3>${seg('sTempo',[['Ruhig',.6],['Normal',.8],['Schnell',1.1]],E.tempo)}
   <h3>Blick</h3>${seg('sBlick',[['Schräg',0],['Von oben',1],['Flach',2]],E.blick)}
   <h3>Pass-Taste</h3>${seg('sHand',[['Rechts',0],['Links',1]],E.hand)}
   <h3>Ton</h3>${seg('sTon',[['An',1],['Aus',0]],E.ton)}
   <h3>Sein Wissen über dich</h3><p class="mu">${E.lv?(n?F.STUFE[E.lv].name+' hat '+n+' Pässe von dir gesehen und stellt sich darauf ein.':F.STUFE[E.lv].name+' kennt deine Pässe noch nicht.'):'Der lockere Gegner merkt sich nichts.'}</p><div class="row2"><button class="eb" id="bShare">Runden teilen</button><button class="eb" id="bVerg" ${E.lv&&n?'':'disabled'}>Wissen löschen</button></div></div>`;
  closeAll(); sh.classList.add('on'); sh.scrollTop=st; wahl('sArt',v=>E.art=v); wahl('sLv',v=>E.lv=+v); wahl('sSeite',v=>E.seite=+v); wahl('sLinie',v=>E.linie=+v); wahl('sReg',v=>E.regeln=+v); wahl('sTempo',v=>E.tempo=+v); wahl('sBlick',v=>{ E.blick=+v; layout(); }); wahl('sHand',v=>{ E.hand=+v; layout(); }); wahl('sTon',v=>E.ton=+v);
  $('bGo').onclick=begin; $('bMehr').onclick=()=>{ mehr=!mehr; menu(); }; $('bShare').onclick=teilen; $('bVerg').onclick=()=>{ if(confirm('Soll er deine Pässe vergessen?')){ sv('merk'+E.lv,null); menu(); } }; prep(); if(!Z.still) standbild(); }
/* ruhiger Tisch hinter dem Menue */
function standbild(){ Z.still=true; const g=Z.g=new F.Spiel({lib:LIB,lv:1,uhr:UHR}); g.halt={k:1,s:-1}; g.R[3].x=g.ziel=-10; g.meiner(1,-1); for(let i=0;i<20;i++) g.step(1/60); for(let i=0;i<8;i++){ g.t+=.05; FSZENE.bild(g,{zeig:true}); } }

/* ---------- Schieber und Pass-Taste ---------- */
const pad={ id:null, y:0, b:0, neu(){ if(this.id!=null&&Z.g){ this.y=this.ly; this.b=Z.g.ziel; } }, bild(){ const g=Z.g; $('kn').style.transform='translateY('+(g.R[3].x/F.R5*(this.h||80))+'px)'; const b=g.b.st==='reihe'&&Z.mode==='spiel'&&E.regeln?g.sperre(g.wahl().k):''; const c=b?'zu':''; if($('padP').dataset.c!==c){ $('padP').dataset.c=c; $('padP').classList.toggle('zu',!!b); } } };
function bind(){ const s=$('padS'), p=$('padP');
  s.addEventListener('pointerdown',e=>{ e.preventDefault(); pad.id=e.pointerId; pad.y=pad.ly=e.clientY; pad.b=Z.g?Z.g.ziel:0; try{ s.setPointerCapture(e.pointerId); }catch(_){} s.classList.add('act'); });
  s.addEventListener('pointermove',e=>{ if(e.pointerId!==pad.id||!Z.g) return; const L=e.getCoalescedEvents?e.getCoalescedEvents():[]; const y=(L.length?L[L.length-1]:e).clientY; pad.ly=y; let v=pad.b+(y-pad.y)*E.tempo; if(Math.abs(v)>F.R5){ v=Math.sign(v)*F.R5; pad.b=v; pad.y=y; } Z.g.ziel=v; });
  const up=e=>{ if(e.pointerId===pad.id){ pad.id=null; s.classList.remove('act'); } }; s.addEventListener('pointerup',up); s.addEventListener('pointercancel',up);
  const tritt=e=>{ e&&e.preventDefault(); if(Z.mode==='spiel'&&(Z.g.b.st==='reihe'||Z.g.b.st==='frei')) Z.g.kick(); else if(Z.mode==='pause'&&Z.warte>.15&&Z.warte<1) Z.warte=.15; };
  p.addEventListener('pointerdown',e=>{ p.classList.add('act'); tritt(e); }); ['pointerup','pointercancel','pointerleave'].forEach(n=>p.addEventListener(n,()=>p.classList.remove('act')));
  document.addEventListener('keydown',e=>{ if(e.code==='Space'){ e.preventDefault(); if(!e.repeat) tritt(); } if((e.code==='ArrowUp'||e.code==='ArrowDown')&&Z.g) Z.g.ziel=cl(Z.g.ziel+(e.code==='ArrowUp'?-12:12),-F.R5,F.R5); });
  $('bEnd').onclick=()=>{ if(Z.mode!=='menu'){ Z.R=null; menu(); } }; ['touchmove','gesturestart'].forEach(n=>document.addEventListener(n,e=>{ if(!e.target.closest('.sheet')) e.preventDefault(); },{passive:false}));
  document.addEventListener('visibilitychange',()=>{ last=performance.now(); }); }
function layout(){ const w=innerWidth, h=innerHeight, run=document.body.classList.contains('run'), bl=E.art==='block', ph=Math.round(cl(h*.27,170,270)), sb=parseFloat(getComputedStyle($('sab')).height)||0, unten=ph+14+sb; const s=$('padS'), p=$('padP');
  for(const e of [s,p]){ e.style.height=ph+'px'; e.style.bottom=(10+sb)+'px'; } const b=bl?w-24:Math.round((w-34)*.52); s.style.width=b+'px'; p.style.width=(w-34-b)+'px'; p.style.display=bl?'none':''; const L=E.hand&&!bl; s.style.left=L?'auto':'12px'; s.style.right=L?'12px':'auto'; p.style.right=L?'auto':'12px'; p.style.left=L?'12px':'auto'; pad.h=(ph-34-40)/2-6;
  FSZENE.V.blick=E.blick; $('cv').style.width=w+'px'; $('cv').style.height=h+'px'; FSZENE.groesse(w,h,Math.round(h*.135)+parseFloat(getComputedStyle($('sat')).height||0)*.6,unten-28); if(Z.g&&!run) FSZENE.bild(Z.g,{zeig:true}); }
AUDIO.state.sfxOn=true; FSZENE.bau($('cv'),new F.Spiel({lib:LIB,lv:0}).R); bind(); addEventListener('resize',layout); layout(); menu(); requestAnimationFrame(t=>{ last=t; lauf(t); });
window.__fl={Z,E,F,LIB,begin,neuerBall,schritt,los,ende,menu,pad};
})();

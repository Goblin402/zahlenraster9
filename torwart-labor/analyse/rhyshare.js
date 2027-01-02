/* =====================================================================
   RHYTHMEN TEILEN (Labor + Editor): einzeln, Auswahl oder alle; als Link, Datei oder Code.
   Paket = mehrere TRH1-Codes untereinander. Link = Paket gepackt hinter #rp= (geht nie an einen Server).
   ===================================================================== */
window.RHY=(()=>{
  const KEY='trhy_list', MAX=150, cl=(v,a,b)=>v<a?a:v>b?b:v, RX=/TRH1\.([^.\s]*)\.([A-Za-z0-9_-]+)/g;
  const b64=u=>{ let s=''; for(let i=0;i<u.length;i+=8192) s+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
  const unb=t=>{ t=t.replace(/-/g,'+').replace(/_/g,'/'); while(t.length%4) t+='='; return Uint8Array.from(atob(t),c=>c.charCodeAt(0)); };
  const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  /* Ordner: grp '' = eigene, sonst Name des Ordners. Steht im Code vor dem Namen (mit U+001F getrennt). */
  const US='\u001f', FR='Von Freunden', PROFI=/^(nico|semin|pascal|tony)(?![a-zäöüß])/i, EGAL=/^(rhythmus|test|neu|neuer|neue|torwart|abwehr|defense|defence|runde|nummer|der|die|das|mein|meine)$/i;
  const kopf=n=>(String(n).trim().match(/^[A-Za-zÄÖÜäöüß]{3,}/)||[''])[0];
  function ordne(rs){ const z={}; rs.forEach(r=>{ const k=kopf(r.name).toLowerCase(); if(k) z[k]=(z[k]||0)+1; });
    rs.forEach(r=>{ if(r.grp) return; const p=String(r.name).trim().match(PROFI), k=kopf(r.name); r.grp=p?p[1][0].toUpperCase()+p[1].slice(1).toLowerCase():k&&z[k.toLowerCase()]>1&&!EGAL.test(k)?k[0].toUpperCase()+k.slice(1):FR; }); return rs; }
  function list(){ let l; try{ l=JSON.parse(localStorage.getItem(KEY)||'[]'); }catch(_){ l=[]; } if(!Array.isArray(l)) return [];
    const alt=l.filter(r=>r.imported&&r.grp===undefined); if(alt.length){ ordne(alt); store(l); } return l; }
  const grp=r=>r.grp||'', gname=g=>g||'Eigene';
  /* selbst angelegte Ordner merken, damit auch leere stehen bleiben */
  const ORD='trhy_ordner'; function ordner(l){ if(l){ try{ localStorage.setItem(ORD,JSON.stringify([...new Set(l)].slice(0,40))); }catch(_){} return l; } try{ const q=JSON.parse(localStorage.getItem(ORD)||'[]'); return Array.isArray(q)?q:[]; }catch(_){ return []; } }
  const eigen=(g,l)=>g!==FR&&!l.some(r=>grp(r)===g&&r.imported);      // enthaelt nur eigene Rhythmen (oder ist leer)
  function groups(l){ const m=new Map(); l.forEach(r=>{ const g=grp(r); m.has(g)?m.get(g).push(r):m.set(g,[r]); }); ordner().forEach(g=>{ if(g&&!m.has(g)) m.set(g,[]); }); if(m.size&&!m.has('')) m.set('',[]); const w=g=>g===''?0:g===FR?3:m.get(g).some(r=>r.imported)?2:1; return [...m].sort((a,b)=>w(a[0])-w(b[0])||a[0].localeCompare(b[0],'de')); }
  function store(l){ try{ localStorage.setItem(KEY,JSON.stringify(l.slice(0,MAX))); return true; }catch(_){ return false; } }
  /* 30 Bilder/s, ganze Einheiten, Differenzen als Bytes; Fehler werden mitgefuehrt, damit nichts wegdriftet */
  function enc(r){ const st=1000/30, T=r.t, n=cl(Math.round(T[T.length-1]/st)+1,2,2000), by=[]; let i=0; const p16=v=>{ v&=0xffff; by.push(v>>8,v&255); };
    const at=k=>{ const tt=k*st; while(i<T.length-2&&T[i+1]<tt) i++; const u=cl((tt-T[i])/Math.max(1,T[i+1]-T[i]),0,1); return [Math.round((r.g[i]+(r.g[i+1]-r.g[i])*u)/10),Math.round((r.d[i]+(r.d[i+1]-r.d[i])*u)/10)]; };
    let [g,d]=at(0); p16(n); p16(g); p16(d); for(let k=1;k<n;k++){ const a=at(k), x=cl(a[0]-g,-127,127), y=cl(a[1]-d,-127,127); g+=x; d+=y; by.push(x&255,y&255); }
    return 'TRH1.'+encodeURIComponent((r.grp&&r.grp!==FR?r.grp+US:'')+(r.name||'Rhythmus')).replace(/\./g,'%2E')+'.'+b64(Uint8Array.from(by)); }
  /* ---- Kurze Rhythmen auf volle Laenge bringen ----
     Haengt echte Stuecke anderer Rhythmen an: erst aus demselben Ordner, sonst aus der Auswahl, sonst irgendeiner, zur Not er selbst.
     Eingestiegen wird dort, wo beide Stangen fast gleich stehen und aehnlich schnell fahren; der Rest (auch im Tempo) laeuft weich aus. */
  const U=220/205, GR=[330-91.5*U,330+91.5*U], DR=[330-301*U,330+69*U];
  function fein(r){ const n=Math.max(2,Math.floor(r.t[r.t.length-1]*.06)+1), g=new Float32Array(n), d=new Float32Array(n); let i=0; for(let k=0;k<n;k++){ const x=k/.06; while(i<r.t.length-2&&r.t[i+1]<x) i++; const u=cl((x-r.t[i])/Math.max(1,r.t[i+1]-r.t[i]),0,1); g[k]=(r.g[i]+(r.g[i+1]-r.g[i])*u)/10; d[k]=(r.d[i]+(r.d[i+1]-r.d[i])*u)/10; } return {r,g,d,n}; }
  const FM=new Map(), FK=r=>{ const k=r.id+'|'+r.dur; let f=FM.get(k); if(!f){ if(FM.size>300) FM.clear(); FM.set(k,f=fein(r)); } return f; };
  const tem=(a,i)=>{ const p=Math.max(0,Math.min(a.length-1,i)), q=Math.max(0,p-4), z=p===q?Math.min(a.length-1,p+4):p, y=p===q?p:q; return z===y?0:(a[z]-a[y])/(z-y); };      // Einheiten je Bild
  function einstiege(G,D,pool,benutzt){ const e=G.length-1, g=G[e], d=D[e], vg=tem(G,e), vd=tem(D,e), o=[];
    for(const r of pool){ const f=FK(r), bis=f.n>300?f.n-180:Math.floor(f.n*.4); let b=null; for(let i=0;i<=bis;i+=2){ const c=Math.max(Math.abs(f.g[i]-g),Math.abs(f.d[i]-d))/U+1.6*(Math.abs(tem(f.g,i+4)-vg)+Math.abs(tem(f.d,i+4)-vd))/U+i/60+(benutzt.has(r.id)?14:0);
        if(!b||c<b.c||i-b.i>30){ if(b&&i-b.i>30) o.push(b); if(!b||i-b.i>30||c<b.c) b={f,i,c}; } } if(b) o.push(b); } return o.sort((a,b)=>a.c-b.c); }
  function kette(rh,wahl,sek=15){ if(!rh||!rh.t||rh.dur>=sek-.02) return rh; const a=FK(rh), N=Math.round(sek*60)+1, G=Array.from(a.g), D=Array.from(a.d), alle=list(), gr=grp(rh), teile=[{id:rh.id,name:rh.name,ab:0,von:0}], benutzt=new Set([rh.id]);
    const da=l=>l.filter(r=>r&&r.t&&r.t.length>1&&r.dur>=1.2), ord=new Map(); da([...(wahl||[]),...alle]).forEach(r=>{ if(!ord.has(r.id)) ord.set(r.id,r); }); const alles=[...ord.values()], gewaehlt=new Set((wahl||[]).map(r=>r.id)), fremd=r=>r.id!==rh.id;
    const pool=[alles.filter(r=>fremd(r)&&grp(r)===gr),alles.filter(r=>fremd(r)&&gewaehlt.has(r.id)),alles.filter(fremd),[rh]].find(l=>l.length);
    for(let z=0;z<40&&G.length<N;z++){ const q=einstiege(G,D,pool.length>1?pool.filter(r=>r.id!==teile[teile.length-1].id):pool,benutzt); if(!q.length) break; const gut=q.filter(v=>v.c<=Math.max(18,q[0].c+8)).slice(0,12), v=gut[Math.floor(Math.random()*gut.length)], f=v.f, e=G.length-1;
      const og=G[e]-f.g[v.i], od=D[e]-f.d[v.i], sg=tem(G,e)-tem(f.g,v.i+4), sd=tem(D,e)-tem(f.d,v.i+4), L=Math.round(cl(14+Math.max(Math.abs(og),Math.abs(od))*.55,16,60));
      teile.push({id:f.r.id,name:f.r.name,ab:Math.round(e/.06),von:Math.round(v.i/.06)}); benutzt.add(f.r.id);
      for(let k=1;v.i+k<f.n&&G.length<N;k++){ const u=Math.min(1,k/L), h=2*u*u*u-3*u*u+1, s=(u*u*u-2*u*u+u)*L; G.push(cl(f.g[v.i+k]+og*h+sg*s,...GR)); D.push(cl(f.d[v.i+k]+od*h+sd*s,...DR)); } }
    return {...rh,dur:(G.length-1)/60,t:G.map((_,i)=>Math.round(i/.06)),g:G.map(v=>Math.round(v*10)),d:D.map(v=>Math.round(v*10)),teile,echt:rh.dur}; }
  let seq=0;
  function dec(nameEnc,data){ let name='Rhythmus', ord=''; try{ name=decodeURIComponent(nameEnc)||name; }catch(_){} if(name.includes(US)){ const q=name.split(US); ord=q[0].trim().slice(0,24); name=q.slice(1).join(' ')||'Rhythmus'; } const by=unb(data), r16=o=>{ const v=(by[o]<<8)|by[o+1]; return v>32767?v-65536:v; }, s8=v=>v>127?v-256:v;
    const n=r16(0); if(!(n>=2&&n<=2000)||by.length<6+(n-1)*2) throw new Error('unvollstaendig'); let g=r16(2), d=r16(4); const t=[0],G=[g*10],D=[d*10];
    for(let k=1;k<n;k++){ g+=s8(by[4+k*2]); d+=s8(by[5+k*2]); t.push(Math.round(k*1000/30)); G.push(g*10); D.push(d*10); }
    return { id:'r'+Date.now().toString(36)+(seq++).toString(36)+Math.random().toString(36).slice(2,5), name:name.slice(0,40), created:Date.now(), imported:true, ...(ord?{grp:ord}:{}), dur:t[n-1]/1000, t, g:G, d:D }; }
  function parse(text){ const o=[]; let bad=0; for(const m of String(text||'').matchAll(RX)){ try{ o.push([dec(m[1],m[2]),m[2]]); }catch(_){ bad++; } } return {o,bad}; }
  const body=r=>enc(r).split('.')[2];
  /* uebernimmt alle Codes im Text; schon vorhandene werden nicht doppelt gespeichert. ids: alle Rhythmen des Pakets */
  function take(text){ const p=parse(text), l=list(), have=new Map(l.map(r=>[body(r),r.id])), neu=[], ids=[]; let um=0; ordne(p.o.map(v=>v[0]));
    for(const [r,b] of p.o){ const k=have.get(b)||have.get(body(r)); if(k){ ids.push(k); const a=l.find(x=>x.id===k); if(a&&grp(a)===FR&&r.grp!==FR){ a.grp=r.grp; um++; } continue; } have.set(b,r.id); neu.push(r); ids.push(r.id); }
    const voll=l.length+neu.length>MAX, ok=neu.length?(!voll&&store([...neu,...l])):um?store(l):true; if(ok&&ids.length){ const f=(neu[0]||l.find(x=>x.id===ids[0])); if(f) tab(grp(f)); } return {found:p.o.length,added:ok?neu.length:0,dup:p.o.length-neu.length,bad:p.bad,ids:ok?[...new Set(ids)]:[],full:!ok,first:ok?neu[0]:null,ordner:[...new Set(p.o.map(v=>v[0].grp))]}; }
  function msg(q){ if(q.full) return 'Kein Platz mehr. Lösch erst ein paar Rhythmen.'; if(!q.found) return 'Kein Rhythmus erkannt'; const w=n=>n===1?'1 Rhythmus':n+' Rhythmen';
    return (q.added?w(q.added)+(q.ordner&&q.ordner.length===1?' in „'+q.ordner[0]+'“':' übernommen'):'Hast du schon')+(q.added&&q.dup?', '+q.dup+' hattest du schon':'')+(q.bad?', '+q.bad+' unlesbar':''); }
  const pack=rs=>'TFoos-Torwartrhythmen ('+rs.length+')\n'+rs.map(enc).join('\n')+'\n';
  async function pipe(u,S){ return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer()); }
  async function link(rs){ const raw=join(rs), h=window.CompressionStream?'z'+b64(await pipe(raw,new CompressionStream('deflate-raw'))):'t'+b64(raw); return new URL('torwart-labor.html',location.href.split('#')[0].split('?')[0]).href+'#rp='+h; }
  /* binaer: je Rhythmus Laenge Name, Name, Laenge Daten, Daten (Torwart und Zweier getrennt sortiert: packt besser) */
  function join(rs){ const P=[]; let L=0; const add=a=>{ P.push(a); L+=a.length; }; for(const r of rs){ const c=enc(r).split('.'), nm=new TextEncoder().encode(c[1]), d=unb(c[2]), q=new Uint8Array(d.length); q.set(d.subarray(0,6)); const n=(d.length-6)/2; for(let k=0;k<n;k++){ q[6+k]=d[6+2*k]; q[6+n+k]=d[7+2*k]; }
      add(Uint8Array.of(nm.length>>8,nm.length&255)); add(nm); add(Uint8Array.of(q.length>>8,q.length&255)); add(q); } const o=new Uint8Array(L); let i=0; for(const a of P){ o.set(a,i); i+=a.length; } return o; }
  function split(u){ const o=[]; let i=0; const n16=()=>{ const v=(u[i]<<8)|u[i+1]; i+=2; return v; }; while(i+4<=u.length&&o.length<MAX){ let n=n16(); const nm=new TextDecoder().decode(u.subarray(i,i+n)); i+=n; n=n16(); const q=u.subarray(i,i+n); i+=n; if(q.length<n) break; const d=new Uint8Array(n), h=(n-6)/2; d.set(q.subarray(0,6)); for(let k=0;k<h;k++){ d[6+2*k]=q[6+k]; d[7+2*k]=q[6+h+k]; } o.push('TRH1.'+nm.replace(/[.\s]/g,'')+'.'+b64(d)); } return o.join('\n'); }
  async function fromHash(){ const m=location.hash.match(/^#rp=([zt])([A-Za-z0-9_-]+)/); if(!m) return null; let u=unb(m[2]); if(m[1]==='z'){ if(!window.DecompressionStream) throw new Error('alt'); u=await pipe(u,new DecompressionStream('deflate-raw')); } return split(u); }
  const nm=rs=>rs.length===1?'Torwart-Rhythmus „'+rs[0].name+'“':rs.length+' Torwart-Rhythmen';
  async function shareLink(rs,url){ const text=nm(rs)+' von mir. Schaffst du die? Link öffnen und 10 Schüsse schießen:'; url=url||await link(rs);
    try{ if(navigator.share){ await navigator.share({text,url}); return 'ok'; } }catch(e){ if(e&&e.name==='AbortError') return 'ab'; }
    try{ await navigator.clipboard.writeText(url); return 'kopiert'; }catch(_){ prompt('Link kopieren:',url); return 'ok'; } }
  async function shareFile(rs){ const f=new File([pack(rs)],'Torwart-Rhythmen.txt',{type:'text/plain'});
    try{ if(navigator.canShare&&navigator.canShare({files:[f]})){ await navigator.share({files:[f]}); return 'ok'; } }catch(e){ if(e&&e.name==='AbortError') return 'ab'; }
    const a=document.createElement('a'); a.href=URL.createObjectURL(f); a.download=f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); return 'datei'; }
  function pick(cb){ const i=document.createElement('input'); i.type='file'; i.accept='.txt,text/plain'; i.style.display='none'; i.onchange=async()=>{ const f=i.files[0]; i.remove(); if(f&&f.size<3e6) cb(await f.text()); }; document.body.appendChild(i); i.click(); }
  /* ---- Auswahl nach Ordnern (Labor + Editor) ---- */
  const TAB='trhy_tab'; function tab(g){ if(g===undefined){ try{ return localStorage.getItem(TAB)||''; }catch(_){ return ''; } } try{ localStorage.setItem(TAB,g); }catch(_){} }
  const CSS=`.rgT{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.rgT button{min-height:44px;padding:0 14px;border-radius:13px;border:1px solid #ffffff1c;background:#ffffff0c;color:#dfe6ec;font:inherit;font-weight:700;font-size:15px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rgT button.on{border-color:#5FC24F;background:#45A83C2e;color:#fff}.rgT i{font-style:normal;font-weight:600;font-size:13px;color:#8b95a1;margin-left:5px}.rgT i.w{color:#7ddc6d}
.rgT .neu{border-style:dashed;border-color:#ffffff38;color:#aeb8c2}.rgV{width:100%;margin:8px 0 10px;border-color:#5FC24F80;background:#45A83C24}.rgL{font-size:13px;line-height:1.45;color:#8b95a1;margin:10px 0}
.rgH{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 4px}.rgH .a{flex:1 1 64px;min-width:0;font-size:13px;color:#aeb8c2}.rgB{min-height:44px;min-width:44px;padding:0 12px;border-radius:12px;border:1px solid #ffffff1c;background:#ffffff10;color:#e8edf2;font:inherit;font-weight:700;font-size:13px}.rgB:disabled{opacity:.4}.rgB.p{background:#45A83C;border-color:#45A83C;color:#06210a}.rgB.d{color:#ff9a9a}
.rgI{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #ffffff10}.rgI .c{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:44px;background:none;border:0;padding:0;color:inherit;font:inherit;text-align:left}.rgI .c>u{flex:none;width:26px;height:26px;border-radius:8px;border:2px solid #ffffff45;position:relative;text-decoration:none}.rgI .c[aria-checked=true]>u{background:#45A83C;border-color:#45A83C}.rgI .c[aria-checked=true]>u::after{content:'';position:absolute;left:7px;top:2px;width:6px;height:12px;border:solid #06210a;border-width:0 3px 3px 0;transform:rotate(45deg)}.rgI .n{min-width:0;font-size:15px;font-weight:700;line-height:1.3;overflow-wrap:anywhere}.rgI small{display:block;font-size:13px;font-weight:500;color:#8b95a1}
.rgE{padding:12px;margin:8px 0;border-radius:14px;background:#ffffff0a;border:1px solid #ffffff1c}.rgE label{display:block;font-size:13px;color:#aeb8c2;margin:0 0 10px}.rgE input,.rgE select{display:block;width:100%;min-height:46px;margin-top:5px;padding:0 12px;border-radius:12px;border:1px solid #ffffff2a;background:#0d1218;color:#e8edf2;font:inherit;font-size:16px;box-sizing:border-box;-webkit-user-select:text;user-select:text}.rgE .z{display:flex;gap:8px;flex-wrap:wrap}.rgE .z .p{flex:1 1 100%}
.rgS{display:flex;align-items:center;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid #ffffff1c;font-size:13px;line-height:1.4;color:#c4ccd4}.rgS span{flex:1}`;
  let cssDa=false;
  /* o: sel (Set), change(), play(r), edited(r) */
  function ui(el,o){ if(!cssDa){ cssDa=true; const s=document.createElement('style'); s.textContent=CSS; document.head.appendChild(s); }
    let ed=null;                                                        // id des Rhythmus oder '#'=Ordner, der gerade bearbeitet wird
    const draw=()=>{ const l=list(); for(const i of [...o.sel]) if(!l.some(r=>r.id===i)) o.sel.delete(i); const G=groups(l); if(!G.length){ el.innerHTML=''; return; }
      let g=tab(); if(!G.some(v=>v[0]===g)) g=(G.find(v=>v[1].length)||G[0])[0]; const rs=G.find(v=>v[0]===g)[1], on=rs.filter(r=>o.sel.has(r.id)).length, zahl=v=>{ const k=v.filter(r=>o.sel.has(r.id)).length; return k?'<i class="w">'+k+'/'+v.length+'</i>':'<i>'+v.length+'</i>'; };
      el.innerHTML='<div class="rgT">'+G.map(([n,v],i)=>'<button data-g="'+i+'" class="'+(n===g?'on':'')+'" aria-pressed="'+(n===g)+'">'+esc(gname(n))+zahl(v)+'</button>').join('')+'<button data-a="neu" class="neu">＋ Ordner</button></div>'
        +(ed==='+'?'<div class="rgE"><label>Name des neuen Ordners<input id="rgN" maxlength="24" placeholder="z. B. Zickzack"></label><div class="z">'+(on?'<button class="rgB p" data-a="neuMit">'+(on===1?'Mit dem gewählten anlegen':'Mit den '+on+' gewählten anlegen')+'</button><button class="rgB" data-a="neuOhne">Leer anlegen</button>':'<button class="rgB p" data-a="neuOhne">Anlegen</button>')+'<button class="rgB" data-a="zu">Abbrechen</button></div></div>':'')
        +'<div class="rgH"><span class="a">'+on+' von '+rs.length+'</span><button class="rgB" data-a="alle" '+(on===rs.length||!rs.length?'disabled':'')+'>Alle</button><button class="rgB" data-a="keine" '+(on?'':'disabled')+'>Keine</button>'+(g?'<button class="rgB" data-a="ordner" aria-label="Ordner bearbeiten">Ordner ✎</button>':'')+'</div>'
        +(on&&ed!=='+'&&ed!=='#'?(ed==='>'?'<div class="rgE"><label>'+(on===1?'Gewählten Rhythmus':on+' gewählte Rhythmen')+' verschieben nach</label><div class="z">'+G.filter(v=>v[0]!==g).map(v=>'<button class="rgB" data-z="'+esc(v[0])+'">'+esc(gname(v[0]))+'</button>').join('')+'<button class="rgB" data-a="neu">＋ Neuer Ordner</button><button class="rgB" data-a="zu">Abbrechen</button></div></div>'
          :'<button class="rgB rgV" data-a="verschieben">'+(on===1?'1 gewählten':on+' gewählte')+' in einen Ordner verschieben</button>'):'')
        +(!rs.length?'<p class="rgL">'+(g?'Der Ordner ist noch leer. Geh auf „Eigene“, hake Rhythmen an und verschieb sie hierher.':'Hier landen deine Aufnahmen.')+'</p>':'')
        +(ed==='#'&&g?'<div class="rgE"><label>Name des Ordners<input id="rgN" maxlength="24" value="'+esc(g)+'"></label><div class="z"><button class="rgB p" data-a="ordnerOk">Speichern</button><button class="rgB" data-a="zu">Abbrechen</button>'+(rs.length?'<button class="rgB" data-a="ordnerAuf">Ordner auflösen</button><button class="rgB d" data-a="ordnerWeg">Mit Inhalt löschen</button>':'<button class="rgB d" data-a="ordnerWeg">Löschen</button>')+'</div>'+(rs.length?'<p class="rgL">Beim Auflösen bleiben die Rhythmen erhalten und kommen zurück nach „'+(eigen(g,l)?'Eigene':FR)+'“.</p>':'')+'</div>':'')
        +rs.map(r=>ed===r.id?'<div class="rgE"><label>Name<input id="rgN" maxlength="40" value="'+esc(r.name)+'"></label><label>Ordner<select id="rgO">'+[...new Set(['',...G.map(v=>v[0])])].map(n=>'<option value="'+esc(n)+'" '+(n===g?'selected':'')+'>'+esc(gname(n))+'</option>').join('')+'<option value="\u0001">Neuer Ordner …</option></select></label><label id="rgNl" style="display:none">Name des neuen Ordners<input id="rgNo" maxlength="24"></label><div class="z"><button class="rgB p" data-a="ok">Speichern</button><button class="rgB" data-a="zu">Abbrechen</button><button class="rgB d" data-a="weg">Löschen</button></div></div>'
          :'<div class="rgI" data-id="'+esc(r.id)+'"><button class="c" role="checkbox" aria-checked="'+o.sel.has(r.id)+'"><u></u><span class="n">'+esc(r.name)+'<small>'+(r.dur||0).toFixed(1).replace('.',',')+' s</small></span></button>'+(o.play?'<button class="rgB" data-a="play" aria-label="Abspielen">▶</button>':'')+'<button class="rgB" data-a="ed" aria-label="Bearbeiten">✎</button></div>').join('')
        +(o.sel.size?'<div class="rgS"><span>Ausgewählt: '+G.map(([n,v])=>[v.filter(r=>o.sel.has(r.id)).length,gname(n)]).filter(v=>v[0]).map(v=>v[0]+' '+esc(v[1])).join(', ')+'</span>'+(o.sel.size>on?'<button class="rgB" data-a="leer">Alles abwählen</button>':'')+'</div>':'');
      const sichern=(l2)=>{ if(!store(l2)) alert('Speichern hat nicht geklappt.'); }, neu=()=>{ ed=null; draw(); o.change&&o.change(); };
      /* gewaehlte Rhythmen des offenen Ordners verschieben; danach ist der Zielordner offen */
      const hin=z=>{ const q=list(), ids=new Set(rs.filter(r=>o.sel.has(r.id)).map(r=>r.id)); q.forEach(x=>{ if(ids.has(x.id)) x.grp=z; }); if(g&&eigen(g,l)) ordner([...ordner(),g]); sichern(q); tab(z); neu(); };
      el.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>hin(b.dataset.z)); el.querySelectorAll('.rgE input').forEach(i=>i.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); const b=i.closest('.rgE').querySelector('.p'); b&&b.click(); } });
      el.querySelectorAll('.rgT button[data-g]').forEach(b=>b.onclick=()=>{ tab(G[+b.dataset.g][0]); ed=null; draw(); });
      const so=el.querySelector('#rgO'); if(so) so.onchange=()=>{ const n=so.value==='\u0001'; el.querySelector('#rgNl').style.display=n?'block':'none'; if(n) el.querySelector('#rgNo').focus(); };
      el.querySelectorAll('.rgI .c').forEach(b=>b.onclick=()=>{ const i=b.parentNode.dataset.id; o.sel.has(i)?o.sel.delete(i):o.sel.add(i); neu(); });
      el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{ const a=b.dataset.a, it=b.closest('.rgI'), r=it&&rs.find(x=>x.id===it.dataset.id);
        if(a==='alle'){ rs.forEach(x=>o.sel.add(x.id)); neu(); } else if(a==='keine'){ rs.forEach(x=>o.sel.delete(x.id)); neu(); } else if(a==='leer'){ o.sel.clear(); neu(); }
        else if(a==='play') o.play(r); else if(a==='zu'){ ed=null; draw(); } else if(a==='ed'){ ed=r.id; draw(); } else if(a==='ordner'){ ed=ed==='#'?null:'#'; draw(); }
        else if(a==='ordnerOk'){ let n=el.querySelector('#rgN').value.trim().slice(0,24); if(!n) return; if(/^eigene$/i.test(n)) n=''; const q=list(); q.forEach(x=>{ if(grp(x)===g) x.grp=n; }); sichern(q); ordner(ordner().map(o=>o===g?n:o).filter(Boolean)); tab(n); neu(); }
        else if(a==='ordnerWeg'){ if(rs.length&&!confirm((rs.length===1?'1 Rhythmus':rs.length+' Rhythmen')+' in „'+gname(g)+'“ löschen?')) return; sichern(list().filter(x=>grp(x)!==g)); ordner(ordner().filter(o=>o!==g)); neu(); }
        else if(a==='ordnerAuf'){ const q=list(); q.forEach(x=>{ if(grp(x)===g) x.grp=x.imported?FR:''; }); sichern(q); ordner(ordner().filter(o=>o!==g)); tab(rs[0].imported?FR:''); neu(); }
        else if(a==='neu'){ ed=ed==='+'?null:'+'; draw(); const i=el.querySelector('#rgN'); if(i) i.focus(); } else if(a==='verschieben'){ ed='>'; draw(); }
        else if(a==='neuMit'||a==='neuOhne'){ const i=el.querySelector('#rgN'), n=i.value.trim().slice(0,24); if(!n){ i.focus(); return; } if(/^eigene$/i.test(n)||n===FR) return; const da=G.find(v=>v[0].toLowerCase()===n.toLowerCase()), z=da?da[0]:n; if(!da) ordner([...ordner(),z]); if(a==='neuMit') hin(z); else { tab(z); neu(); } }
        else if(a==='weg'){ const x=rs.find(x=>x.id===ed); if(!confirm('„'+x.name+'“ löschen?')) return; sichern(list().filter(q=>q.id!==x.id)); neu(); }
        else if(a==='ok'){ const q=list(), x=q.find(x=>x.id===ed), n=el.querySelector('#rgN').value.trim().slice(0,40); let z=so.value; if(z==='\u0001'){ z=el.querySelector('#rgNo').value.trim().slice(0,24); if(!z){ el.querySelector('#rgNo').focus(); return; } ordner([...ordner(),z]); if(/^eigene$/i.test(z)) z=''; } if(n) x.name=n; x.grp=z; sichern(q); tab(z); o.edited&&o.edited(x); neu(); } }); };
    draw(); return draw; }
  return {kette,ui,tab,grp,gname,groups,ordner,eigen,MAX,list,store,enc,parse,take,msg,pack,link,fromHash,shareLink,shareFile,pick,esc,split,join};
})();

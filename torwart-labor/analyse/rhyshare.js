/* =====================================================================
   RHYTHMEN TEILEN (Labor + Editor): einzeln, Auswahl oder alle; als Link, Datei oder Code.
   Paket = mehrere TRH1-Codes untereinander. Link = Paket gepackt hinter #rp= (geht nie an einen Server).
   ===================================================================== */
window.RHY=(()=>{
  const KEY='trhy_list', MAX=150, cl=(v,a,b)=>v<a?a:v>b?b:v, RX=/TRH1\.([^.\s]*)\.([A-Za-z0-9_-]+)/g;
  const b64=u=>{ let s=''; for(let i=0;i<u.length;i+=8192) s+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
  const unb=t=>{ t=t.replace(/-/g,'+').replace(/_/g,'/'); while(t.length%4) t+='='; return Uint8Array.from(atob(t),c=>c.charCodeAt(0)); };
  const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  function list(){ try{ const l=JSON.parse(localStorage.getItem(KEY)||'[]'); return Array.isArray(l)?l:[]; }catch(_){ return []; } }
  function store(l){ try{ localStorage.setItem(KEY,JSON.stringify(l.slice(0,MAX))); return true; }catch(_){ return false; } }
  /* 30 Bilder/s, ganze Einheiten, Differenzen als Bytes; Fehler werden mitgefuehrt, damit nichts wegdriftet */
  function enc(r){ const st=1000/30, T=r.t, n=cl(Math.round(T[T.length-1]/st)+1,2,2000), by=[]; let i=0; const p16=v=>{ v&=0xffff; by.push(v>>8,v&255); };
    const at=k=>{ const tt=k*st; while(i<T.length-2&&T[i+1]<tt) i++; const u=cl((tt-T[i])/Math.max(1,T[i+1]-T[i]),0,1); return [Math.round((r.g[i]+(r.g[i+1]-r.g[i])*u)/10),Math.round((r.d[i]+(r.d[i+1]-r.d[i])*u)/10)]; };
    let [g,d]=at(0); p16(n); p16(g); p16(d); for(let k=1;k<n;k++){ const a=at(k), x=cl(a[0]-g,-127,127), y=cl(a[1]-d,-127,127); g+=x; d+=y; by.push(x&255,y&255); }
    return 'TRH1.'+encodeURIComponent(r.name||'Rhythmus').replace(/\./g,'%2E')+'.'+b64(Uint8Array.from(by)); }
  let seq=0;
  function dec(nameEnc,data){ let name='Rhythmus'; try{ name=decodeURIComponent(nameEnc)||name; }catch(_){} const by=unb(data), r16=o=>{ const v=(by[o]<<8)|by[o+1]; return v>32767?v-65536:v; }, s8=v=>v>127?v-256:v;
    const n=r16(0); if(!(n>=2&&n<=2000)||by.length<6+(n-1)*2) throw new Error('unvollstaendig'); let g=r16(2), d=r16(4); const t=[0],G=[g*10],D=[d*10];
    for(let k=1;k<n;k++){ g+=s8(by[4+k*2]); d+=s8(by[5+k*2]); t.push(Math.round(k*1000/30)); G.push(g*10); D.push(d*10); }
    return { id:'r'+Date.now().toString(36)+(seq++).toString(36)+Math.random().toString(36).slice(2,5), name:name.slice(0,40), created:Date.now(), imported:true, dur:t[n-1]/1000, t, g:G, d:D }; }
  function parse(text){ const o=[]; let bad=0; for(const m of String(text||'').matchAll(RX)){ try{ o.push([dec(m[1],m[2]),m[2]]); }catch(_){ bad++; } } return {o,bad}; }
  const body=r=>enc(r).split('.')[2];
  /* uebernimmt alle Codes im Text; schon vorhandene werden nicht doppelt gespeichert. ids: alle Rhythmen des Pakets */
  function take(text){ const p=parse(text), l=list(), have=new Map(l.map(r=>[body(r),r.id])), neu=[], ids=[];
    for(const [r,b] of p.o){ const k=have.get(b)||have.get(body(r)); if(k){ ids.push(k); continue; } have.set(b,r.id); neu.push(r); ids.push(r.id); }
    const voll=l.length+neu.length>MAX, ok=neu.length?(!voll&&store([...neu,...l])):true; return {found:p.o.length,added:ok?neu.length:0,dup:p.o.length-neu.length,bad:p.bad,ids:ok?[...new Set(ids)]:[],full:!ok,first:ok?neu[0]:null}; }
  function msg(q){ if(q.full) return 'Kein Platz mehr. Lösch erst ein paar Rhythmen.'; if(!q.found) return 'Kein Rhythmus erkannt'; const w=n=>n===1?'1 Rhythmus':n+' Rhythmen';
    return (q.added?w(q.added)+' übernommen':'Hast du schon')+(q.added&&q.dup?', '+q.dup+' hattest du schon':'')+(q.bad?', '+q.bad+' unlesbar':''); }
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
  return {MAX,list,store,enc,parse,take,msg,pack,link,fromHash,shareLink,shareFile,pick,esc,split,join};
})();

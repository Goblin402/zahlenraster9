/* =====================================================================
   FUENFER-LABOR: SPIELKERN (ohne Bild, laeuft auch in Node). Masse in mm, Sekunden. Ich spiele nach oben (+y), x nach rechts.
   Stangen alle 150 mm, Feld 680 x 1200, Fuss 22 mm, Ball 35 mm, Fuenferreihe 121,5 mm Abstand und +-57 mm Weg (am Finale Tony - Nico gemessen).
   Gegner: echte Bewegungen aus dem Finale (lib5.json), Passseite dort immer +.
   ===================================================================== */
(function(root){
'use strict';
const W=340, BR=17.5, LEN=1200, S5=121.5, S3=185.7, FX=11, FY=8, VOR=38, REI=FX+BR, AM=21, TREFF=26, R5=57, VMAX=2100, TOR=102;
const K5=[-2,-1,0,1,2].map(k=>k*S5), cl=(v,a,b)=>v<a?a:v>b?b:v, sg=v=>v<0?-1:1;
let RND=Math.random; const rnd=(a,b)=>a+RND()*(b-a);

/* ---------- echte Bewegungen auspacken ---------- */
function lies(LIB){ const dec=(s,w)=>{ const r=typeof atob==='function'?atob(s):Buffer.from(s,'base64').toString('binary'), n=r.length/w, o=new Float32Array(n);
    for(let i=0;i<n;i++) if(w===1){ const c=r.charCodeAt(i); o[i]=c>127?c-256:c; } else { const c=r.charCodeAt(2*i)|(r.charCodeAt(2*i+1)<<8); o[i]=c>32767?c-65536:c; } return o; };
  const L={}; for(const k of ['T','N']) L[k]=LIB[k].map(q=>{ const o=dec(q.o,1), g=dec(q.g,1); return { x:dec(q.x,2), d:dec(q.d,1), o:o.map(v=>v/2), g:g.map(v=>v/2), p:q.p||null, n:o.length }; }); return L; }
const HZ=30;
function at(a,f){ const n=a.length; if(f<=0) return a[0]; if(f>=n-1) return a[n-1]; const i=Math.floor(f), u=f-i, p0=a[Math.max(0,i-1)], p1=a[i], p2=a[i+1], p3=a[Math.min(n-1,i+2)];
  return p1+.5*u*(p2-p0+u*(2*p0-5*p1+4*p2-p3+u*(3*(p1-p2)+p3-p0))); }
const vel=(a,i)=>{ const n=a.length, b=Math.min(n-1,i+1), c=Math.max(0,i-1); return (a[b]-a[c])/(b-c||1)*HZ; };

const STUFE=[ {name:'Locker',bib:['T','N'],tempo:.6,merk:0,schlau:.8,sicht:.34,faul:2.2}, {name:'Tony',bib:['T'],tempo:1,merk:.5,schlau:5,sicht:.18}, {name:'Nico',bib:['N'],tempo:1,merk:.75,schlau:6,sicht:.18} ];

/* ---------- Gewohnheiten: wo querst du die Gegnerreihe? Gespiegelt auf die Passseite, Kaesten zu 20 mm ---------- */
function Merk(o){ this.h=(o&&o.h)||new Array(18).fill(0); this.n=(o&&o.n)||0; }
Merk.prototype.dazu=function(x){ x=Math.abs(x); this.h=this.h.map(v=>v*.86); const i=cl(Math.floor(x/20),0,17); this.h[i]+=1; this.n++; };
Merk.prototype.deckt=function(r){ let s=0,a=0; for(let i=0;i<18;i++) if(this.h[i]>.02){ const x=i*20+10; s+=this.h[i]; let m=1e9; for(const k of K5) m=Math.min(m,Math.abs(x-r-k)); if(m<REI) a+=this.h[i]; } return s?a/s:0; };

/* ---------- Verteidiger: sucht sich laufend das echte Stueck, das zur Lage passt ("motion matching") ---------- */
function Abwehr(LIB,lv,merk){ this.L=LIB; this.S=STUFE[lv]; this.m=merk; const A=[]; 
  const q=lv===1?['N']:lv===2?['T']:['T','N'];       // Tony verteidigt in Nicos Angriffen und umgekehrt
  q.forEach(k=>LIB[k].forEach(s=>{ if(s.n>18) A.push(s); })); this.A=A; this.cur=null; this.off=0; this.sgn=0; this.next=0; this.hist=[]; this.t=0; }
Abwehr.prototype.step=function(dt,bx,bv,r,rv){ this.t+=dt; if(this.S.faul&&this.t>(this.pt||0)){ this.pose=this.pt?!this.pose:RND()<.5; this.pt=this.t+rnd(1.6,3.2); }   // Locker: steht mal so, mal so, damit man das Lesen lernt
  this.hist.push([this.t,bx,bv]); while(this.hist.length>1&&this.hist[1][0]<=this.t-this.S.sicht) this.hist.shift(); bx=this.hist[0][1]; bv=this.hist[0][2];
  if(!this.sgn) this.sgn=sg(bx||.1); let dreh=false; if(bx*this.sgn<-35){ this.sgn=-this.sgn; dreh=true; }
  const s=this.sgn; if(this.cur) this.cur.f+=HZ*dt*this.S.tempo;
  const c=this.cur, weg=c?Math.abs(at(c.s.x,c.f)-s*bx):0;
  if(!c||dreh||c.f>c.s.n-4||this.t>this.next||(weg>75&&this.t>this.next-.35)) this.wahl(s*bx,s*bv,s*r,s*rv);
  this.off*=Math.exp(-dt/.11); return s*(at(this.cur.s.g,this.cur.f)+this.off); };
Abwehr.prototype.wahl=function(x,v,r,rv){ let best=null,bc=1e9; const M=this.m, mk=M&&M.n>1?this.S.merk*Math.min(1,M.n/5):0;
  for(const s of this.A) for(let i=(RND()*3)|0;i<s.n-14;i+=3){ const a=(s.x[i]-x)/45, e=(s.g[i]-r)/13; let k=a*a+e*e; if(k>bc) continue; const b=(vel(s.x,i)-v)/380, d=(vel(s.g,i)-rv)/480; k+=b*b+d*d+RND()*1.6; if(k>bc) continue;
      if(mk){ let q=0; for(let j=2;j<14;j+=3) q+=M.deckt(s.g[i+j]); k+=mk*2.2*(1-q/4); }
      if(this.S.faul&&(this.pose?s.g[i+9]<46:Math.abs(s.g[i+9]-2)>26)) k+=this.S.faul;
      if(this.cur&&s===this.cur.s&&Math.abs(i-this.cur.f)<3) k-=.8; if(k<bc){ bc=k; best=[s,i]; } }
  this.cur={s:best[0],f:best[1]}; this.off=r-best[0].g[best[1]]; this.next=this.t+rnd(.55,1.3); };

/* ---------- Passgeber: haelt den Ball mit echten Stuecken und nimmt am Ende einen echten Anlauf ---------- */
function Passer(LIB,lv){ this.S=STUFE[lv]; this.lv=lv; this.A=[]; this.S.bib.forEach(k=>LIB[k].forEach(s=>{ if(s.n>14) this.A.push(s); })); this.P=this.A.filter(s=>s.p); this.seite=lv===2?-1:lv===1?1:(RND()<.5?-1:1); this.hist=[]; this.frei=[]; this.zuletzt=[]; }
Passer.prototype.start=function(bx,bd,r,uhr){ this.t=0; this.uhr=uhr; this.hold=Math.min(uhr-3.5,.8+Math.pow(RND(),1.4)*(this.lv?5:4)); this.cur=null; this.ziel=null; this.next=0; this.sgn=bx==null?this.seite:Math.abs(bx)>60?sg(bx):this.seite; this.rest=uhr; this.chk=0;
  if(bx==null){ const A=this.A.filter(s=>s.n>40&&Math.abs(vel(s.x,0))<400), s=A[(RND()*A.length)|0]; this.cur={s,f:0}; this.o=[0,0,0]; } else this.spring(this.sgn*bx,0,bd,this.sgn*r,0,true); return this.lage(); };
Passer.prototype.lage=function(){ const c=this.cur, s=this.sgn; return { x:s*(at(c.s.x,c.f)+this.o[0]), d:cl(at(c.s.d,c.f)+this.o[1],-45,46), r:cl(s*(at(c.s.o,c.f)+this.o[2]),-R5,R5) }; };
Passer.prototype.kost=function(s,i,x,v,d,r,rv){ const a=(s.x[i]-x)/16,b=(vel(s.x,i)-v)/260,c=(s.o[i]-r)/11,e=(s.d[i]-d)/14,f=(vel(s.o,i)-rv)/420; return a*a+b*b+c*c+e*e+f*f; };
Passer.prototype.spring=function(x,v,d,r,rv,weit){ let best=null,bc=1e9; for(const s of this.A) for(let i=(RND()*2)|0;i<s.n-30;i+=2){ const k=this.kost(s,i,x,v,d,r,rv)+RND()*(weit?6:1.2); if(k<bc){ bc=k; best=[s,i]; } } if(!best) return 1e9;
  const c=this.cur, l=c?[x,d,r]:[x,d,r]; this.cur={s:best[0],f:best[1]}; this.o=[l[0]-best[0].x[best[1]],l[1]-best[0].d[best[1]],l[2]-best[0].o[best[1]]]; return bc; };
/* wie offen ist ein Ziel? Bild der Verteidigung von vor 0,18 s und Gewohnheit der letzten Sekunden */
Passer.prototype.offen=function(xq){ let n=0,a=0; const H=this.hist, zu=u=>{ for(const k of K5) if(Math.abs(xq-u-k)<REI+2) return 1; return 0; }; if(!H.length) return .5;
  for(let i=0;i<H.length;i+=4){ const w=.5+i/H.length; n+=w; a+=w*zu(H[i]); } const sicht=Math.max(0,H.length-1-Math.round(this.S.sicht*60)); return 1-(.5*zu(H[sicht])+.5*a/n); };
Passer.prototype.step=function(dt,u){ this.t+=dt; this.hist.push(u); if(this.hist.length>420) this.hist.shift(); const c=this.cur, s=this.sgn; c.f+=HZ*dt*this.S.tempo; const q=Math.exp(-dt/.13); this.o=this.o.map(v=>v*q);
  if(this.ziel){ if(c.f>=c.s.n-1){ const p=c.s.p, l=this.lage(), t=Math.pow(this.S.tempo,.5); this.zuletzt.push(c.s); if(this.zuletzt.length>6) this.zuletzt.shift(); return { pass:{ x:l.x, d:l.d, vx:s*p[0]*t*rnd(.93,1.07), vy:Math.max(1500,p[1])*t*rnd(.94,1.06) }, r:l.r }; } return this.lage(); }
  const l=this.lage(), x=s*l.x, r=s*l.r, i=Math.round(c.f), v=vel(c.s.x,Math.min(c.s.n-1,i)), rv=vel(c.s.o,Math.min(c.s.n-1,i));
  /* Anlauf suchen */
  if(this.t>this.hold&&this.t>this.chk){ this.chk=this.t+.06; const eng=this.t>this.uhr-4.2, C=[]; for(const p of this.P){ if(this.zuletzt.includes(p)&&!eng) continue; let b=null,bk=1e9; const a=Math.max(0,p.n-1-Math.round(1.5*HZ)); for(let j=a;j<=p.n-8;j++){ const k=this.kost(p,j,x,v,l.d,r,rv); if(k<bk){ bk=k; b=j; } }
      if(b!=null&&bk<(eng?60:3.2)) C.push([p,b,bk]); }
    if(C.length){ const w=C.map(q=>Math.exp(this.S.schlau*this.offen(s*q[0].p[4])-(eng?q[2]*.25:0))), sum=w.reduce((a,b)=>a+b,0), bestO=Math.max(...C.map(q=>this.offen(s*q[0].p[4])));
      if(eng||bestO>.45||RND()<.05){ let z=RND()*sum,n=0; while(n<C.length-1&&(z-=w[n])>0) n++; const [p,j]=C[n]; this.cur={s:p,f:j}; this.o=[x-p.x[j],l.d-p.d[j],r-p.o[j]]; this.ziel=p; return this.lage(); } } }
  if(c.f>c.s.n-(c.s.p?10:3)) this.spring(x,v,l.d,r,rv,false);
  return l; };

/* ---------- Spiel ---------- */
const REIHEN=[ {n:'TW',team:0,y:75,o:[0],m:77}, {n:'2er',team:0,y:225,o:[-116,116],m:185}, {n:'3er',team:1,y:375,o:[-S3,0,S3],m:122}, {n:'5er',team:0,y:525,o:K5,m:R5}, {n:'5er',team:1,y:675,o:K5,m:R5}, {n:'3er',team:0,y:825,o:[-S3,0,S3],m:122}, {n:'2er',team:1,y:975,o:[-116,116],m:185}, {n:'TW',team:1,y:1125,o:[0],m:77} ];
function Spiel(o){ this.o=Object.assign({uhr:15,regeln:1,lv:1,lib:null,merk:null},o); this.R=REIHEN.map(q=>({n:q.n,team:q.team,y:q.y,o:q.o,m:q.m,x:0,v:0,z:0,kick:-9,vm:1600})); this.R[1].x=this.R[1].z=0;
  this.b={x:0,y:525+VOR,vx:0,vy:0,st:'aus'}; this.t=0; this.ev=[]; this.ziel=0; this.ab=new Abwehr(this.o.lib,this.o.lv,this.o.merk); this.pa=new Passer(this.o.lib,this.o.lv); this.uhr=0; this.geist=null; }
const P=Spiel.prototype;
P.sag=function(t,d){ this.ev.push(Object.assign({e:t,t:this.t},d||{})); };
/* Ball fuer mich: liegt bei Puppe k, erst querspielen */
P.meiner=function(k,s){ const R=this.R[3], b=this.b; b.st='reihe'; b.x=cl(R.x+K5[k]+(s||0)*30,-W+BR,W-BR); b.y=525+VOR; b.vx=b.vy=0; this.uhr=this.o.uhr; this.neu(k,true); };
P.neu=function(k,ruht){ this.reg={ fig:k, ruhe:ruht?k:-1, wand:0, still:0 }; this.pass=null; this.seit=K5.map(o=>sg(this.b.x-this.R[3].x-o)); this.unter=-1; };
P.seiner=function(x,d){ const b=this.b, l=this.pa.start(x,d,this.R[4].x,this.o.uhr); b.st='bot'; if(x==null){ b.x=l.x; b.y=675-l.d; this.R[4].x=l.r; } b.vx=b.vy=0; this.uhr=this.o.uhr; this.pass=null; };
/* Darf Puppe k direkt passen? '' = ja, sonst der Grund (Regel 19.1: nicht aus dem liegenden Ball, nach dem Liegen erst zu einer anderen Puppe, keine drei Banden) */
P.sperre=function(k){ if(!this.o.regeln||!this.reg) return ''; const r=this.reg; if(k==null) k=this.fuss().k; return Math.abs(this.b.vx)<35?'liegt':r.ruhe===k?'gleiche':r.wand>=3?'bande':''; };
P.fuss=function(){ const R=this.R[3], b=this.b; let k=0,d=1e9; for(let i=0;i<5;i++){ const q=Math.abs(b.x-R.x-K5[i]); if(q<d){ d=q; k=i; } } return {k,o:b.x-R.x-K5[k]}; };
/* wohin ginge der Ball, wenn ich jetzt passe? Richtung = halb Ballrollen, halb Stange (an den echten Paessen abgelesen) */
/* welcher Fuss trifft? Der naechste, der darf und hinkommt: nach dem Liegen also die Nachbarpuppe, sobald der Ball rollt */
P.wahl=function(){ const b=this.b, R=this.R[3]; let best=null,bd=96; for(let k=0;k<5;k++){ const o=b.x-R.x-K5[k], d=Math.abs(o); if(d>=bd) continue; const f={k,o}; if(this.sperre(k)||!this.reicht(f)) continue; bd=d; best=f; } return best||this.fuss(); };
P.plan=function(){ const f=this.wahl(), b=this.b, R=this.R[3]; if(b.st!=='reihe') return null; const T=dauer(f.o), xr=b.x+b.vx*T, x=falt(xr), bv=x===xr?b.vx:-b.vx*.6, vx=bv*.5+cl(R.v,-1200,1200)*.4, vy=2750, qx=x+vx*(675-b.y)/vy; return {k:f.k,x,y:b.y,vx,vy,xr:qx,xq:falt(qx),geht:this.reicht(f)}; };
const dauer=o=>.028+Math.max(0,Math.abs(o)-14)/1900;
P.reicht=function(f){ const z=this.b.x-K5[f.k]-sg(f.o)*12; return Math.abs(z)<=R5+13; };
const falt=x=>{ const m=W-BR; return x>m?2*m-x:x<-m?-2*m-x:x; };
/* Tippen: der naechste Fuss steigt ueber den Ball dahinter und trifft ihn nach 30 bis 60 ms */
P.kick=function(){ const R=this.R[3], b=this.b; if(this.t-R.kick<.28||this.sw) return false; const f=b.st==='reihe'?this.wahl():this.fuss(); if(b.st==='reihe'){ const g=this.sperre(f.k); if(g&&this.o.regeln===1){ this.sag('gesperrt',{g}); return false; } }
  this.sw={k:f.k,s:sg(f.o),v:cl(R.v,-1200,1200),t:this.t+dauer(f.o)}; R.kick=this.sw.t-.028; return true; };
P.treffer=function(){ const b=this.b, R=this.R[3], w=this.sw, o=b.x-R.x-K5[w.k]; this.sw=null; if(b.st==='reihe'){ this.unter=-1; if(Math.abs(o)>TREFF){ this.seit=K5.map(q=>sg(b.x-R.x-q)); this.sag('luft'); return; } const g=this.sperre(w.k); if(g){ this.sag('foul',{g}); return; }
    b.st='frei'; b.vx=b.vx*.5+w.v*.4; b.vy=2750*rnd(.95,1.05); this.pass={team:0,t:this.t,x0:b.x,vx:b.vx,vy:b.vy,g0:this.R[4].x,rein:true,xq:null,fig:w.k}; this.sag('pass',{von:0}); this.letzt=0; this.ber=this.t; }
  else if(b.st==='frei'&&Math.abs(o)<TREFF&&b.y-R.y>0&&b.y-R.y<62&&b.vy<900){ b.vx=b.vx*.3+w.v*.4; b.vy=2400; this.pass={team:0,t:this.t,x0:b.x,vx:b.vx,vy:b.vy,g0:this.R[4].x,rein:true,xq:null,fig:w.k,volley:true}; this.sag('pass',{von:0}); this.letzt=0; this.ber=this.t; }
  else this.sag('luft'); };
/* Stangen bewegen sich hoechstens 2,1 m/s */
P.stangen=function(h){ const w=this.sw; if(w){ const q=this.R[3], rest=Math.max(0,w.t-this.t); q.z=cl(this.b.x+this.b.vx*rest-K5[w.k]-w.s*12,-q.m,q.m); q.vm=2600; } for(const q of this.R){ const z=cl(q.z,-q.m,q.m), d=cl(z-q.x,-q.vm*h,q.vm*h); q.x+=d; q.v+=(d/h-q.v)*Math.min(1,h*70); } };
const naechst=(q,x)=>{ let b=null,d=1e9; for(const o of q.o){ const z=cl(x-o,-q.m,q.m), e=Math.abs(x-o-z)*4+Math.abs(z-q.x); if(e<d){ d=e; b=z; } } return b; };
P.auto=function(dt){ const b=this.b, R=this.R, frei=b.st==='frei', seit=this.t-(this.ber||0), rein=this.pass&&this.pass.rein;
  for(let i=0;i<8;i++){ const q=R[i]; if(i===3) continue; q.vm=1500;
    if(i===4){ if(b.st==='bot') continue; if(b.st==='reihe'||(frei&&rein&&this.pass.team===0)){ const r=this.ab.step(dt,b.st==='reihe'?b.x:this.ab.hist[0][1],b.st==='reihe'?b.vx:0,q.x,q.v); q.z=r; q.vm=2100; continue; } }
    const ich=(i===5&&b.st!=='bot')||(i===2&&b.st!=='reihe');
    if(frei&&!rein&&seit>.2&&Math.abs(b.y-q.y)<(i===4?150:400)){ const auf=(q.y-b.y)*b.vy>0&&Math.abs(b.vy)>60?cl((q.y-b.y)/b.vy,0,.5):0; q.z=naechst(q,falt(b.x+b.vx*auf)); q.vm=i===4?1700:1800; }
    else if(frei&&rein&&ich){ const auf=cl((q.y-b.y)/b.vy,0,.5); q.z=naechst(q,falt(b.x+b.vx*auf)); q.vm=6000; }          // sauberer Pass: die Dreierreihe faengt immer
    else if((i===5&&b.st==='reihe')||(i===2&&b.st==='bot')){ q.z=naechst(q,b.x*1.04); q.vm=800; }                       // Dreierreihe geht mit
    else if(!frei){ q.z=cl(b.x*.35,-q.m,q.m)*(q.o.length===1?.6:1); q.vm=500; } } };
/* mein Ball an der Fuenferreihe: die Fuesse schieben ihn mit der Seite (im Finale liegt er 33 mm neben der Puppe), er rollt zur naechsten und prallt dort leicht ab.
   Schnell gerollt laeuft er unter den drei mittleren Puppen durch (Fuss hebt sich), die aeusseren halten ihn immer. */
const SEI=30;
P.fuehren=function(h){ const b=this.b, R=this.R[3], g=this.reg, m=W-BR; b.y+=(R.y+VOR-b.y)*Math.min(1,h*16);
  const v=Math.abs(b.vx); if(v>0) b.vx*=Math.max(0,v-(110+.35*v)*h)/v; b.x+=b.vx*h;
  if(Math.abs(b.x)>m){ if(Math.abs(b.vx)>120) this.sag('bande'); b.x=sg(b.x)*m; b.vx*=-.6; g.wand++; }
  let kt=-1; if(!this.sw) for(let i=0;i<5;i++){ const o=b.x-R.x-K5[i]; if(i===this.unter){ if(Math.abs(o)>=SEI){ this.unter=-1; this.seit[i]=sg(o); } continue; }
    const s=this.seit[i], pen=SEI-o*s; if(pen<=0){ continue; }
    const rel=(b.vx-R.v)*s;                                   // <0: kommen aufeinander zu
    if((i>0&&i<4&&b.vx*s<-380&&Math.abs(R.v)<.7*Math.abs(b.vx))||((i===0||i===4)&&sg(K5[i])===s&&R.v*s>0)){ this.unter=i; continue; }   // Ball laeuft unten durch / aeussere Puppe steigt ueber den Ball an der Bande
    b.x=cl(R.x+K5[i]+s*SEI,-m,m); if(rel<0){ const e=-rel>220&&this.kont!==i?.28:0; b.vx=R.v-e*rel*s; if(-rel>150) this.sag('tipp',{s:Math.min(1,-rel/900)}); }
    kt=i; if(g.ruhe!==i) { if(g.ruhe>=0) this.sag('quer',{k:i}); g.ruhe=-1; } if(g.fig!==i){ if(g.fig>=0&&i>0&&i<4) g.wand=0; g.fig=i; }
  }
  this.kont=kt; if(Math.abs(b.vx)<14){ g.still+=h; if(g.still>.25){ g.ruhe=this.fuss().k; b.vx=0; } } else g.still=0; };
P.stoss=function(q,h){ const b=this.b; for(const o of q.o){ const px=q.x+o, cx=cl(b.x,px-FX,px+FX), cy=cl(b.y,q.y-FY,q.y+FY); let nx=b.x-cx, ny=b.y-cy, d=Math.hypot(nx,ny); if(d>=BR) continue; if(d<.01){ nx=0; ny=-sg(b.vy); d=1; } nx/=d; ny/=d; b.x=cx+nx*BR; b.y=cy+ny*BR;
      const vn=(b.vx-q.v*.55)*nx+b.vy*ny; if(vn<0){ const hart=-vn>700, e=hart?(RND()<.42?rnd(.02,.1):rnd(.14,.42)):.25; b.vx-=(1+e)*vn*nx; b.vy-=(1+e)*vn*ny; if(hart){ b.vx*=.75; b.vx+=rnd(-90,90); }
        if(this.pass&&this.pass.rein){ this.pass.rein=false; this.pass.block=q; this.pass.ab=b.x-px; if(this.pass.xq==null){ this.pass.xq=b.x; this.pass.gq=q.x; } this.sag('block',{r:this.R.indexOf(q),von:this.pass.team,ab:b.x-px,hart}); } else if(-vn>200) this.sag('tipp'); if(-vn>60){ this.ber=this.t; this.letzt=q.team; } } return true; } return false; };
P.frei=function(h){ const b=this.b, p=this.pass, y0=b.y, x0=b.x; b.x+=b.vx*h; b.y+=b.vy*h; const v=Math.hypot(b.vx,b.vy); if(v>0){ const k=Math.max(0,v-(150+.35*v)*h)/v; b.vx*=k; b.vy*=k; }
  const m=W-BR; if(Math.abs(b.x)>m){ if(Math.abs(b.vx)>100) this.sag('bande'); b.x=sg(b.x)*m; b.vx*=-.58; }
  if(b.y<BR||b.y>LEN-BR){ if(Math.abs(b.x)<TOR-BR){ this.sag('tor',{team:b.y>600?0:1}); b.st='aus'; return; } b.y=cl(b.y,BR,LEN-BR); b.vy*=-.5; }
  if(p&&p.xq==null){ const z=p.team?525:675; if((y0-z)*(b.y-z)<=0||(!p.rein)){ p.xq=p.rein?x0+(b.x-x0)*((z-y0)/(b.y-y0||1)):b.x; p.gq=this.R[p.team?3:4].x; } }
  /* sauber durch: die Dreierreihe faengt */
  if(p&&p.rein){ const q=this.R[p.team?2:5], s=p.team?-1:1; if((b.y-q.y)*s>6){ b.st='fang'; this.fa={t:0,q,s,x:b.x,y:b.y,vx:b.vx,vy:b.vy}; this.sag('durch',{team:p.team}); return; } }
  for(let i=0;i<8;i++){ const q=this.R[i]; if(Math.abs(b.y-q.y)>FY+BR+2) continue; if(p&&p.rein&&((i===3&&p.team===0)||(i===4&&p.team===1)||(i===(p.team?2:5)))) continue; if(i===3&&this.t-this.R[3].kick<.12) continue; if(this.stoss(q,h)) break; } };
/* wer bekommt einen losen Ball? */
P.nehmen=function(){ const b=this.b; if(this.pass&&this.pass.rein) return; const v=Math.hypot(b.vx,b.vy), seit=this.t-(this.ber||0); let best=null,bd=1e9;
  for(let i=0;i<8;i++){ const q=this.R[i], dy=Math.abs(b.y-q.y); if(dy>74) continue; if(i===3?(v>1250||seit<.06||this.t-q.kick<.25):(v>1300||seit<.22)) continue; for(const o of q.o){ const e=Math.abs(b.x-q.x-o); if(e<(i===3?25:22)&&dy+e<bd){ bd=dy+e; best=i; } } }
  if(best!=null){ this.sag('hat',{r:best,team:this.R[best].team}); this.hat=best; } };
/* ein Bild: dt in s, unterteilt in Schritte von 1/240 */
P.step=function(dt){ const b=this.b; this.ev=[]; let rest=dt; const za=this.zl==null||Math.abs(this.zl-this.R[3].z)>60?this.ziel:this.zl, ze=this.zl=this.ziel; while(rest>1e-6){ const h=Math.min(rest,1/240); rest-=h; this.t+=h; this.R[3].z=za+(ze-za)*(1-rest/dt); this.R[3].vm=VMAX;
    this.auto(h); this.stangen(h); if(this.sw&&this.t>=this.sw.t) this.treffer();
    if(this.halt){ if(b.st==='reihe'){ b.x=cl(this.R[3].x+K5[this.halt.k]+this.halt.s*30,-W+BR,W-BR); b.y=525+VOR; b.vx=0; this.neu(this.halt.k,true); } continue; }
    if(b.st==='reihe'){ this.uhr-=h; this.fuehren(h); if(this.uhr<=0){ this.sag('uhr',{team:0}); b.st='aus'; } }
    else if(b.st==='bot'){ this.uhr-=h; if(this.uhr<=0){ this.sag('uhr',{team:1}); b.st='aus'; continue; } const l=this.pa.step(h,this.R[3].x), q=this.R[4]; q.v=(l.r-q.x)/h; q.x=q.z=l.r; if(l.pass){ b.x=cl(l.pass.x,-W+BR,W-BR); b.y=675-l.pass.d; b.vx=l.pass.vx; b.vy=-l.pass.vy; b.st='frei'; q.kick=this.t; this.pass={team:1,t:this.t,x0:b.x,vx:b.vx,vy:b.vy,g0:this.R[3].x,rein:true,xq:null}; this.ber=this.t; this.letzt=1; this.sag('pass',{von:1}); } else { const nx=cl(l.x,-W+BR,W-BR); b.vx=(nx-b.x)/h; b.x=nx; b.y=675-l.d; } }
    else if(b.st==='frei'){ const n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)*h/4)); for(let i=0;i<n&&b.st==='frei';i++) this.frei(h/n); if(b.st==='frei'){ this.hat=null; this.nehmen(); if(this.hat!=null) b.st='hat'; else if(this.t-this.ber>3||(this.pass&&this.t-this.pass.t>7)){ this.sag('tot'); b.st='aus'; } } }
    else if(b.st==='fang'){ const f=this.fa; f.t+=h; const u=Math.min(1,f.t/.11), e=1-(1-u)*(1-u); b.x=cl(f.x+f.vx*.045*e,-W+BR,W-BR); b.y=f.y+(f.q.y+f.s*40-f.y)*e; f.q.z=naechst(f.q,b.x); b.vx=b.vy=0; }
    if(b.st==='hat') break; }
  return this.ev; };
/* ich habe einen losen Ball mit der Fuenf erwischt */
P.meinFang=function(){ const b=this.b, f=this.fuss(); b.st='reihe'; b.vx*=.35; b.vy=0; this.uhr=this.o.uhr; this.neu(f.k,false); };
root.FKERN={Spiel,Merk,lies,STUFE,K5,REI,W,BR,VOR,S5,S3,R5,falt,at,setRnd:f=>{ RND=f; },Abwehr,Passer};
})(typeof window!=='undefined'?window:globalThis);

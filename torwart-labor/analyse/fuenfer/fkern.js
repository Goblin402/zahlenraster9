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
function Spiel(o){ this.o=Object.assign({uhr:15,regeln:1,lv:1,lib:null,merk:null,fang:50,hilfe:1,hand:false,auto:false,takt:.34},o); this.R=REIHEN.map(q=>({n:q.n,team:q.team,y:q.y,o:q.o,m:q.m,x:0,v:0,z:0,a:0,w:0,kick:-9,vm:1600})); this.R[1].x=this.R[1].z=0;
  this.b={x:0,y:525+VOR,vx:0,vy:0,st:'aus'}; this.t=0; this.ev=[]; this.ziel=0; this.kipp=-.12; this.ziel3=0; this.aus=0; this.ab=new Abwehr(this.o.lib,this.o.lv,this.o.merk); this.pa=new Passer(this.o.lib,this.o.lv); this.uhr=0; this.geist=null; }
const P=Spiel.prototype;
P.sag=function(t,d){ this.ev.push(Object.assign({e:t,t:this.t},d||{})); };
/* Ball fuer mich: liegt ruhig neben der mittleren Puppe, auf der Passseite s, ein wenig hinter der Stange */
P.meiner=function(s){ const b=this.b; b.st='reihe'; this.uhr=this.o.uhr; this.seite=s; this.platz(); this.neu(2); this.wunsch=null; this.tz=null; };
P.platz=function(){ const b=this.b; b.x=this.R[3].x+this.seite*(FX+BR+1); b.y=this.R[3].y-14; b.vx=b.vy=0; };
P.neu=function(ruhe){ this.reg={ fig:ruhe==null?-1:ruhe, ruhe:ruhe==null?-1:ruhe, wand:0, still:0, klemm:false }; this.pass=null; this.schlag=null; };
P.seiner=function(x,d){ const b=this.b, l=this.pa.start(x,d,this.R[4].x,this.o.uhr); b.st='bot'; if(x==null){ b.x=l.x; b.y=675-l.d; this.R[4].x=l.r; } b.vx=b.vy=0; this.uhr=this.o.uhr; this.pass=null; };
/* Darf Puppe k direkt passen? '' = ja, sonst der Grund (Regel 19.1: nicht aus dem liegenden oder geklemmten Ball mit derselben Puppe, nicht nach drei Banden) */
P.sperre=function(k){ if(!this.o.regeln||!this.reg) return ''; const r=this.reg; return r.ruhe===k?(r.klemm?'klemm':'gleiche'):r.wand>=3?'bande':''; };
P.fuss=function(){ const R=this.R[3], b=this.b; let k=0,d=1e9; for(let i=0;i<5;i++){ const q=Math.abs(b.x-R.x-K5[i]); if(q<d){ d=q; k=i; } } return {k,o:b.x-R.x-K5[k]}; };
/* wohin ginge der Ball, wenn ich ihn jetzt nach vorn brushe? Nur wenn ein Fuss wirklich hinter dem Ball steht */
P.plan=function(){ const f=this.fuss(), b=this.b, R=this.R[3]; if(b.st!=='reihe'||Math.abs(f.o)>FX+10||TIEF*Math.tan(R.a)>b.y-R.y-10) return null; const vy=2500, vx=b.vx+cl(R.v-b.vx,-MU*vy,MU*vy), qx=b.x+vx*(675-b.y)/vy; return {k:f.k,x:b.x,y:b.y,vx,vy,xr:qx,xq:falt(qx),geht:true}; };
P.linien=function(){ const s=this.seite, y=this.R[3].y-20; return [[s*268,y,s*238,675],[s*276,y,s*316,675]]; };
const falt=x=>{ const m=W-BR; return x>m?2*m-x:x<-m?-2*m-x:x; };
/* Stangen bewegen sich hoechstens 2,1 m/s */
P.stangen=function(h){ for(const q of this.R){ const z=cl(q.z,-q.m,q.m), d=cl(z-q.x,-q.vm*h,q.vm*h); q.x+=d; q.v+=(d/h-q.v)*Math.min(1,h*(q.y===525?160:70)); } };
const naechst=(q,x)=>{ let b=null,d=1e9; for(const o of q.o){ const z=cl(x-o,-q.m,q.m), e=Math.abs(x-o-z)*4+Math.abs(z-q.x); if(e<d){ d=e; b=z; } } return b; };
P.auto=function(dt){ const b=this.b, R=this.R, frei=b.st==='frei', seit=this.t-(this.ber||0), rein=this.pass&&this.pass.rein;
  for(let i=0;i<8;i++){ const q=R[i]; if(i===3) continue; q.vm=1500; if(i===5&&this.o.hand&&b.st!=='fang'){ q.z=this.ziel3; q.vm=3000; continue; }
    if(i===4){ if(b.st==='bot') continue; if(b.st==='reihe'||(frei&&rein&&this.pass.team===0)){ const r=this.ab.step(dt,b.st==='reihe'?b.x:this.ab.hist[0][1],b.st==='reihe'?b.vx:0,q.x,q.v); q.z=r; q.vm=2100; continue; } }
    const ich=(i===5&&b.st!=='bot')||(i===2&&b.st!=='reihe');
    if(frei&&!rein&&seit>.2&&Math.abs(b.y-q.y)<(i===4?150:400)){ const auf=(q.y-b.y)*b.vy>0&&Math.abs(b.vy)>60?cl((q.y-b.y)/b.vy,0,.5):0; q.z=naechst(q,falt(b.x+b.vx*auf)); q.vm=i===4?1700:1800; }
    else if(frei&&rein&&ich){ const auf=cl((q.y-b.y)/b.vy,0,.5); q.z=naechst(q,falt(b.x+b.vx*auf)); q.vm=6000; }          // sauberer Pass: die Dreierreihe faengt immer
    else if((i===5&&b.st==='reihe')||(i===2&&b.st==='bot')){ q.z=naechst(q,b.x*1.04); q.vm=800; }                       // Dreierreihe geht mit
    else if(!frei){ q.z=cl(b.x*.35,-q.m,q.m)*(q.o.length===1?.6:1); q.vm=500; } } };
/* ---------- Fuss gegen Ball, raeumlich ----------
   Achse 84 mm hoch, Bein 79,5 mm lang, 22 mm breit, 12 mm dick, Ballmitte 17,5 mm hoch. Kippwinkel a: + = nach vorn.
   Steht der Fuss hinter dem Ball, schiebt er ihn; drueckt er von oben drauf, klemmt er ihn vorn oder hinten ein; daneben schiebt er mit der Seite; ab etwa 52 Grad ist er ueber dem Ball.
   Haerte: Tempo des Fusses mal Druckpunkt. Je weiter der Ball hinter der Stange liegt (bis kurz vors Klemmen), desto laenger drueckt der Fuss. Richtung: Reibung zieht den Ball mit der Stange zur Seite, das ist der Brush. */
const ACHSE=84, BEIN=79.5, DICK=6, TIEF=ACHSE-BR, MU=.42, KLEMM=.64;
const weich=(x,a,b)=>{ const u=cl((x-a)/(b-a),0,1); return u*u*(3-2*u); };
P.nah=function(k){ const R=this.R[3], b=this.b, o=b.x-R.x-K5[k], sy=Math.sin(R.a), sz=-Math.cos(R.a), cy=b.y-R.y, cz=BR-ACHSE, t=cl(cy*sy+cz*sz,0,BEIN), ey=cy-t*sy, ez=cz-t*sz, d2=Math.hypot(ey,ez)||1e-6, dx=Math.max(0,Math.abs(o)-FX), dq=Math.max(0,d2-DICK), d=Math.hypot(dx,dq); if(d>=BR) return null;
  const n=d>1e-4?[sg(o)*dx/d,dq*ey/d2/d,dq*ez/d2/d]:[0,ey/d2,ez/d2]; return {k,o,d,n,tief:-t*sz}; };
P.fuesse=function(h,a0){ const R=this.R[3], b=this.b, g=this.reg; let geklemmt=false, kon=-1;
  for(let k=0;k<5;k++){ if(Math.abs(b.x-R.x-K5[k])>FX+BR) continue; let c=this.nah(k); if(!c) continue; kon=k; let [nx,ny,nz]=c.n;
    if(-nz>=KLEMM){ /* Fuss drueckt von oben: Stange kommt nicht weiter, Ball klemmt */ R.a=a0; R.w=0; this.klT=this.t; this.zug=null; b.vx+=cl(R.v-b.vx,-26000*h,26000*h); b.vy-=cl(b.vy,-26000*h,26000*h); geklemmt=true; if(this.nah(k)) R.a-=sg(R.a)*Math.min(.004,Math.abs(R.a)); continue; }
    const hn=Math.hypot(nx,ny); if(hn<.05) continue; const mx=nx/hn, my=ny/hn, pen=(BR-c.d)/Math.max(.45,hn); b.x+=mx*pen; b.y+=my*pen;
    const fy=R.w*c.tief, vfn=R.v*mx+fy*my, bvn=b.vx*mx+b.vy*my; if(bvn>=vfn) { if(g) this.ruehrt(k); continue; }
    const rein=vfn-bvn, hart=bvn<-700, front=my>.55&&hn>.72, dy=b.y-R.y; if(!this.zug||this.t-this.zug.t>.09) this.zug={dy,k}; this.zug.t=this.t; const druck=cl((8-this.zug.dy)/36,0,1);
    let soll; if(hart) soll=vfn*.3+(RND()<.42?rnd(.02,.1):rnd(.14,.42))*-bvn; else { const B=front?1+(.35+1.6*druck)*weich(vfn,230,1400):1; soll=Math.min(3300,vfn*B)+(this.kont===k?0:.22)*Math.max(0,-bvn); }
    const J=soll-bvn, tx=-my, ty=mx, rt=(R.v-b.vx)*tx+(fy-b.vy)*ty, f=cl(rt,-MU*J,MU*J); b.vx+=J*mx+f*tx; b.vy+=J*my+f*ty;
    if(hart){ if(this.pass&&this.pass.rein){ const p=this.pass; p.rein=false; p.block=R; p.ab=c.o; if(p.xq==null){ p.xq=b.x; p.gq=R.x; } this.sag('block',{r:3,von:p.team,ab:c.o,hart:true}); } this.ber=this.t; this.letzt=0; }
    else { if(rein>150&&this.kont!==k) this.sag('tipp',{s:Math.min(1,rein/900)}); if(b.st==='frei'){ this.ber=this.t; this.letzt=0; }
      if(g&&b.vy>600&&my>.3) { if(!this.schlag||this.t-this.schlag.t>.12) this.schlag={t:this.t,x0:b.x,k,g:this.sperre(k),druck:+druck.toFixed(2),dy:Math.round(this.zug.dy),g0:this.R[4].x}; this.schlag.t=this.t; } }
    if(g) this.ruehrt(k); }
  /* der Fuss bleibt beim Durchziehen am Ball: solange er schneller wird, wird es der Ball auch */
  const z=this.zug; if(z&&kon<0&&this.t-z.t<.07&&b.vy>250&&R.w>0){ const o=b.x-R.x-K5[z.k], fy=R.w*TIEF, dy=b.y-R.y; if(Math.abs(o)<FX+9&&dy<52&&fy>300){ const so=Math.min(3300,fy*(1+(.35+1.6*cl((8-z.dy)/36,0,1))*weich(fy,230,1400))), J=so-b.vy; if(J>0){ b.vy=so; b.vx+=cl(R.v-b.vx,-MU*J,MU*J); if(this.pass&&this.pass.team===0&&this.t-this.pass.t<.05){ this.pass.vy=b.vy; this.pass.vx=b.vx; } } } }
  this.kont=kon; if(g&&geklemmt){ if(!g.klemm) this.sag('klemm'); g.klemm=true; g.ruhe=kon; g.fig=kon; } return geklemmt; };
/* andere Puppe am Ball: Sperre weg */
P.ruehrt=function(k){ const g=this.reg; if(g.ruhe!==k&&!(this.schlag&&this.t-this.schlag.t<.05)){ g.ruhe=-1; g.klemm=false; } if(g.fig!==k){ if(k>0&&k<4) g.wand=0; g.fig=k; } };
/* Hilfe "Viel": rollt der Ball quer, holt die Stange von selbst nach hinten aus, du musst nur noch nach vorn wischen */
P.ausholen=function(h){ const b=this.b, k=this.kw; let z=0; if(this.o.hilfe===2&&b.st==='reihe'&&!this.halt){ const q=Math.abs(b.vx)>200&&b.y-this.R[3].y<6; if(q&&this.ank==null&&this.kont<0) this.ank=k; if(!q&&this.ank!=null&&this.t>(this.anz||0)) this.ank=null; if(q) this.anz=this.t+.25; if(this.ank!=null) z=cl(-.68-this.ank,-.62,0); } else this.ank=null; this.aus+=cl(z-this.aus,-9*h,(b.st==='reihe'&&z===0?4:10)*h); };
/* ---------- Die Reihe haelt den Ball selbst in Bewegung (Tasten-Steuerung) ----------
   Abgelesen an Nicos Brush-Paessen im Finale: Der Ball rollt 44 mm hinter der Stange zwischen zweitaeusserer (x 205) und aeusserer Puppe (x 267) hin und her, die Stange steht fast still bei 53.
   Zum Pass rueckt die aeussere Puppe in 0,1 s hinter den Ball. Bis dahin sehen beide Paesse gleich aus. Dann zieht er durch: Stange nach innen = Feld (quer -240 bis -460 mm/s), Stange nach aussen = Bande (+330 bis +640), nach vorn 2,1 bis 3,9 m/s.
   Passen geht nur, solange der Ball nach aussen rollt. Ein frueher Druck wird gemerkt und im ersten passenden Moment ausgefuehrt. */
const IN=205, AUS=267, ST=53, HINT=-44, A5=2*S5, HALT=-.56, HOCH=-1.05, glatt=u=>{ u=cl(u,0,1); return u*u*(3-2*u); };
P.will=function(w){ if(this.b.st!=='reihe'||!this.o.auto||(this.tz&&this.tz.ph==='schlag')) return false; this.wunsch=w; return true; };
P.bereit=function(){ const z=this.tz; if(!z||z.ph!=='aus') return false; const X=this.seite*this.b.x; return X>=236&&X<=264; };
P.tanz=function(h){ const b=this.b, M=this.R[3], s=this.seite; let z=this.tz; if(!z) z=this.tz={ph:'hol',t:0,v:0}; z.t+=h; let X=s*b.x, dy=b.y-M.y, r=s*M.x, a=HALT, X0=X;
  const leg=p=>{ z.ph=p; z.t=0; z.D=this.o.takt*rnd(.92,1.08); z.A=X; this.sag('tipp',{s:.22}); };
  if(z.ph==='hol'){ const d=IN-X, v=cl(Math.sqrt(2*2600*Math.abs(d)),60,620); z.v+=cl(v-z.v,-5000*h,4200*h); X+=sg(d)*Math.min(Math.abs(d),z.v*h); dy+=cl(HINT-dy,-260*h,260*h); const o=sg(d)*30; let best=ST, bd=1e9; for(const k of K5){ const q=X-o-k; if(Math.abs(q)<=R5&&Math.abs(q-r)<bd){ bd=Math.abs(q-r); best=q; } } if(X<-90||X>75||d<0) best=ST; r+=cl(best-r,-700*h,700*h); if(K5.some(k=>Math.abs(X-r-k)<28)||dy>-22) a=HOCH; if(Math.abs(d)<1&&Math.abs(dy-HINT)<4) leg('aus'); }
  else if(z.ph==='aus'||z.ph==='rein'){ const u=z.t/z.D, ziel=z.ph==='aus'?AUS:IN; X=z.A+(ziel-z.A)*Math.min(1,u*1.1-.1*u*u); z.v=(ziel-z.A)/z.D; const st=ST+(z.ph==='aus'?4:-5)*Math.sin(Math.PI*cl(z.t/.14,0,1)); r+=cl(st-r,-500*h,500*h); dy+=cl(HINT-dy,-120*h,120*h);
    if(z.ph==='aus'&&this.wunsch&&X>=(z.xs||(z.xs=rnd(236,248)))&&X<=264){ const bande=this.wunsch==='bande'; Object.assign(z,{ph:'schlag',t:0,w:this.wunsch,T1:rnd(.095,.11),xc:0,A:X,r0:r,d0:dy,vx:bande?rnd(400,640):-rnd(310,480),vy:rnd(2450,3050)}); if(bande) z.T1=cl((rnd(277,283)-X)/z.v,z.T1,.24); z.xc=X+z.v*z.T1; z.T2=124/z.vy; this.wunsch=null; }
    else if(u>=1) { z.xs=0; leg(z.ph==='aus'?'rein':'aus'); } }
  else { const c=z.xc-A5; if(z.t<z.T1){ const u=z.t/z.T1; X=z.A+z.v*z.t; r=z.r0+(c-z.r0)*glatt(u); a=u<.5?HALT+(HOCH-HALT)*glatt(u*2):HOCH+.2*glatt(u*2-1); dy=z.d0+(-46-z.d0)*u; }
    else { const u=Math.min(1,(z.t-z.T1)/z.T2); X=z.xc+.5*z.vx*z.T2*u*u; dy=-46+62*u*u; r=cl(c+(z.w==='bande'?28:-38)*u,-R5,R5); a=Math.max(-.85,Math.atan((dy-23)/TIEF)); if(Math.abs(X)>W-BR) X=sg(X)*(W-BR);
      if(u>=1){ b.x=s*X; b.y=M.y+dy; b.vx=s*z.vx; b.vy=z.vy; b.st='frei'; M.v=(s*r-M.x)/h; M.x=M.z=s*r; M.a=a; M.kick=this.t; this.ziel=this.zl=s*r; this.kipp=.75; this.kl0=a; this.ber=this.t; this.letzt=0; this.kont=-1; this.pass={team:0,t:this.t,x0:b.x,vx:b.vx,vy:b.vy,g0:this.R[4].x,rein:true,xq:null,fig:s>0?4:0,w:z.w}; this.tz=null; this.sag('pass',{von:0,g:''}); return; } } }
  b.vx=s*(X-X0)/h; b.vy=0; b.x=s*X; b.y=M.y+dy; const nx=cl(s*r,-R5,R5); M.v+=((nx-M.x)/h-M.v)*Math.min(1,h*160); M.x=M.z=nx; this.ziel=this.zl=nx; const da=cl(a-M.a,-26*h,26*h); M.a+=da; M.w=0; this.kipp=this.kl0=M.a; };
/* Ball in Reichweite meiner Fuenferreihe */
P.fuehren=function(h){ const b=this.b, R=this.R[3], g=this.reg, m=W-BR, v=Math.hypot(b.vx,b.vy); if(v>0){ const k=Math.max(0,v-(110+.35*v)*h)/v; b.vx*=k; b.vy*=k; }
  /* leichte Hilfe: langsamer Ball laeuft nicht so leicht nach vorn oder hinten weg */
  if(this.o.hilfe&&Math.abs(b.vy)<420&&this.kont<0){ const dy=b.y-R.y, k=this.o.hilfe===2?1.8:1; b.vy-=b.vy*Math.min(1,5*k*h); const z=dy>30?dy-30:dy<-30?dy+30:0; b.vy-=z*55*k*h; }
  b.x+=b.vx*h; b.y+=b.vy*h; if(Math.abs(b.x)>m){ if(Math.abs(b.vx)>120) this.sag('bande'); b.x=sg(b.x)*m; b.vx*=-.6; g.wand++; }
  if(Math.hypot(b.vx,b.vy)<16){ g.still+=h; if(g.still>.25){ const f=this.fuss(); g.ruhe=f.k; if(!this.kl) b.vx=b.vy=0; } } else g.still=0;
  const dy=b.y-R.y; if(b.vy>600&&dy>26){ const s=this.schlag||{x0:b.x,k:this.fuss().k,g:'',druck:0,dy:0,g0:this.R[4].x}; if(s.g&&this.o.regeln===2){ this.sag('foul',{g:s.g}); b.st='frei'; this.pass=null; return; }
    b.st='frei'; R.kick=this.t; this.ber=this.t; this.letzt=0; this.pass={team:0,t:this.t,x0:s.x0,vx:b.vx,vy:b.vy,g0:s.g0,rein:true,xq:null,fig:s.k,druck:s.druck,regel:s.g}; this.sag('pass',{von:0,g:s.g}); }
  else if(Math.abs(dy)>80){ b.st='frei'; this.pass=null; this.ber=this.t-.15; this.letzt=0; this.sag('weg'); } };
P.stoss=function(q,h){ const b=this.b; for(const o of q.o){ const px=q.x+o, cx=cl(b.x,px-FX,px+FX), cy=cl(b.y,q.y-FY,q.y+FY); let nx=b.x-cx, ny=b.y-cy, d=Math.hypot(nx,ny); if(d>=BR) continue; if(d<.01){ nx=0; ny=-sg(b.vy); d=1; } nx/=d; ny/=d; b.x=cx+nx*BR; b.y=cy+ny*BR;
      const vn=(b.vx-q.v*.55)*nx+b.vy*ny; if(vn<0){ const hart=-vn>700, e=hart?(RND()<.42?rnd(.02,.1):rnd(.14,.42)):.25; b.vx-=(1+e)*vn*nx; b.vy-=(1+e)*vn*ny; if(hart){ b.vx*=.75; b.vx+=rnd(-90,90); }
        if(this.pass&&this.pass.rein){ this.pass.rein=false; this.pass.block=q; this.pass.ab=b.x-px; if(this.pass.xq==null){ this.pass.xq=b.x; this.pass.gq=q.x; } this.sag('block',{r:this.R.indexOf(q),von:this.pass.team,ab:b.x-px,hart}); } else if(-vn>200) this.sag('tipp'); if(-vn>60){ this.ber=this.t; this.letzt=q.team; } } return true; } return false; };
P.frei=function(h){ const b=this.b, p=this.pass, y0=b.y, x0=b.x; b.x+=b.vx*h; b.y+=b.vy*h; const v=Math.hypot(b.vx,b.vy); if(v>0){ const k=Math.max(0,v-(150+.35*v)*h)/v; b.vx*=k; b.vy*=k; }
  const m=W-BR; if(Math.abs(b.x)>m){ if(Math.abs(b.vx)>100) this.sag('bande'); b.x=sg(b.x)*m; b.vx*=-.58; }
  if(b.y<BR||b.y>LEN-BR){ if(Math.abs(b.x)<TOR-BR){ this.sag('tor',{team:b.y>600?0:1}); b.st='aus'; return; } b.y=cl(b.y,BR,LEN-BR); b.vy*=-.5; }
  if(p&&p.xq==null){ const z=p.team?525:675; if((y0-z)*(b.y-z)<=0||(!p.rein)){ p.xq=p.rein?x0+(b.x-x0)*((z-y0)/(b.y-y0||1)):b.x; p.gq=this.R[p.team?3:4].x; } }
  /* sauber durch: die Dreierreihe faengt */
  if(p&&p.rein){ const q=this.R[p.team?2:5], s=p.team?-1:1; if((b.y-q.y)*s>-4&&!p.team&&this.o.hand&&!p.fest){ const o=Math.min(...q.o.map(k=>Math.abs(b.x-q.x-k))); p.fo=Math.round(o); if(o>this.o.fang){ p.rein=false; p.verpasst=true; this.ber=this.t-.1; this.sag('verpasst',{o}); return; } p.fest=true; }
    if((b.y-q.y)*s>6){ b.st='fang'; this.fa={t:0,q,s,x:b.x,y:b.y,vx:b.vx,vy:b.vy}; this.sag('durch',{team:p.team}); return; } }
  for(let i=0;i<8;i++){ const q=this.R[i]; if(Math.abs(b.y-q.y)>FY+BR+2) continue; if(p&&p.rein&&((i===3&&p.team===0)||(i===4&&p.team===1)||(i===(p.team?2:5)))) continue; if(i===3) continue; if(i===5&&p&&p.verpasst&&this.t-this.ber<.25) continue; if(this.stoss(q,h)) break; } };
/* wer bekommt einen losen Ball? */
P.nehmen=function(){ const b=this.b; if(this.pass&&this.pass.rein) return; const v=Math.hypot(b.vx,b.vy), seit=this.t-(this.ber||0); let best=null,bd=1e9;
  for(let i=0;i<8;i++){ const q=this.R[i], dy=Math.abs(b.y-q.y); if(dy>74) continue; if(i===3){ if(dy<70&&v<900&&seit>.06&&this.t-q.kick>.25&&dy<bd&&!(Math.abs(b.y+b.vy*.06-q.y)>78)){ bd=dy; best=3; } continue; } if(v>1300||seit<(i===5&&this.o.hand?.05:.22)) continue; for(const o of q.o){ const e=Math.abs(b.x-q.x-o); if(e<(i===5&&this.o.hand?this.o.fang:22)&&dy+e<bd){ bd=dy+e; best=i; } } }
  if(best!=null){ this.sag('hat',{r:best,team:this.R[best].team}); this.hat=best; } };
/* ein Bild: dt in s, unterteilt in Schritte von 1/240 */
P.step=function(dt){ const b=this.b, M=this.R[3]; this.ev=[]; let rest=dt; const nl=(l,z,m)=>l==null||Math.abs(l-z)>m?z:l, za=nl(this.zl,this.ziel,70), ze=this.zl=this.ziel, ka=nl(this.kl0,this.kipp,3), ke=this.kl0=this.kipp; while(rest>1e-6){ const h=Math.min(rest,b.st==='reihe'||b.st==='frei'?1/960:1/240); rest-=h; this.t+=h; const u=1-rest/dt;
    if(this.halt&&b.st==='reihe'){ M.z=0; M.vm=700; this.kw=-.12; } else { M.z=za+(ze-za)*u; M.vm=VMAX; this.kw=ka+(ke-ka)*u; if(b.st==='bot'||(b.st==='frei'&&this.pass&&this.pass.team===1)) this.kw=cl(this.kw,-.45,.45); }
    if(this.o.auto&&b.st==='reihe'&&!this.halt){ M.z=M.x; this.auto(h); this.stangen(h); this.uhr-=h; this.tanz(h); if(b.st==='reihe'&&this.uhr<=0){ this.sag('uhr',{team:0}); b.st='aus'; } continue; }
    this.ausholen(h); this.auto(h); this.stangen(h); const a0=M.a, wm=this.t-(this.klT||-9)<.16?7:34, d=cl(cl(this.kw+this.aus,-1.4,1.4)-M.a,-wm*h,wm*h); M.a+=d; M.w+=(d/h-M.w)*Math.min(1,h*260);
    if(this.halt){ if(b.st==='reihe'){ this.platz(); this.neu(2); } continue; }
    if(b.st==='reihe'){ this.uhr-=h; this.fuehren(h); if(b.st==='reihe') this.kl=this.fuesse(h,a0); if(this.uhr<=0){ this.sag('uhr',{team:0}); b.st='aus'; } }
    else if(b.st==='bot'){ this.uhr-=h; if(this.uhr<=0){ this.sag('uhr',{team:1}); b.st='aus'; continue; } const l=this.pa.step(h,this.R[3].x), q=this.R[4]; q.v=(l.r-q.x)/h; q.x=q.z=l.r; if(l.pass){ b.x=cl(l.pass.x,-W+BR,W-BR); b.y=675-l.pass.d; b.vx=l.pass.vx; b.vy=-l.pass.vy; b.st='frei'; q.kick=this.t; this.pass={team:1,t:this.t,x0:b.x,vx:b.vx,vy:b.vy,g0:this.R[3].x,rein:true,xq:null}; this.ber=this.t; this.letzt=1; this.sag('pass',{von:1}); } else { const nx=cl(l.x,-W+BR,W-BR); b.vx=(nx-b.x)/h; b.x=nx; b.y=675-l.d; } }
    else if(b.st==='frei'){ const n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)*h/4)); for(let i=0;i<n&&b.st==='frei';i++){ this.frei(h/n); if(b.st==='frei'&&Math.abs(b.y-M.y)<82&&!(this.o.auto&&this.t-M.kick<.3)) this.fuesse(h/n,a0); } if(b.st==='frei'){ this.hat=null; this.nehmen(); if(this.hat!=null) b.st='hat'; else if(this.t-this.ber>3||(this.pass&&this.t-this.pass.t>7)){ this.sag('tot'); b.st='aus'; } } }
    else if(b.st==='fang'){ const f=this.fa; f.t+=h; const u=Math.min(1,f.t/.11), e=1-(1-u)*(1-u); b.x=cl(f.x+f.vx*.045*e,-W+BR,W-BR); b.y=f.y+(f.q.y+f.s*40-f.y)*e; f.q.z=naechst(f.q,b.x); if(f.q===this.R[5]) this.ziel3=f.q.z; b.vx=b.vy=0; }
    if(b.st==='hat') break; }
  return this.ev; };
/* ich habe einen losen Ball mit der Fuenf erwischt */
P.meinFang=function(){ const b=this.b; b.st='reihe'; b.vx*=.5; b.vy*=.35; this.uhr=this.o.uhr; this.neu(null); this.wunsch=null; this.tz=null; };
root.FKERN={Spiel,Merk,lies,STUFE,K5,REI,W,BR,VOR,S5,S3,R5,falt,at,setRnd:f=>{ RND=f; },Abwehr,Passer};
})(typeof window!=='undefined'?window:globalThis);

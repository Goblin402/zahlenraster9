/* =====================================================================
   TRAINIERTER TORWART, Runde 2 (rl/env2.py, rl/train2.py)
   Er kennt die "Ahnung" des Schuetzen: ein Netz, das aus der 0,25 s alten Lage schaetzt, wo der Schuetze die Luecke erwartet.
   Vom laufenden Tipp weiss er nichts und faehrt blind weiter; gelernt wird erst nach dem Ergebnis.
   ===================================================================== */
window.__mkRobot=function(N){
  const NB=9, NC=20, TAU=[.1,.22,.35,.5,.8], B=[0,.08,.2,.35,.5,.65,.8,.92,1], TH=[0,0,0,1,1,1,2,2,2], TB=[.05,.3,.6,1.2,2.5,5], X=i=>AIML+(AIMR-AIML)*B[i], cl=(v,a,b)=>v<a?a:v>b?b:v;
  const act=d1=>{ const d2=d1+S, l=d1>=GL-1&&d1<=GR+1, r=d2>=GL-1&&d2<=GR+1; if(l&&!r) return d1; if(r&&!l) return d2; return Math.abs(d1-CX)<Math.abs(d2-CX)?d1:d2; };
  const lin=(W,b,x)=>{ const o=new Array(W.length); for(let i=0;i<W.length;i++){ let a=b[i]; const r=W[i]; for(let k=0;k<r.length;k++) a+=r[k]*x[k]; o[i]=a; } return o; }, tanh=v=>v.map(Math.tanh), relu=v=>v.map(a=>a>0?a:0);
  const open=(g,d)=>{ const a=act(d); return B.map((_,i)=>Math.min(Math.abs(g-X(i)),Math.abs(a-X(i)))-goalieHalf); };
  const fresh=()=>({z:Array(9).fill(1/9),f:[1/3,1/3,1/3],o:[.5,.5],t:.4,n:0,l:[0,0,0,0,0],H:[],sg:0,sd:0,tr:0,tap:null});
  /* Lage je Bild VOR der Bewegung; Zugriff nach Zeit, damit es bei 60 und 120 Hz gleich ist */
  function push(m,t,g,d){ const H=m.H, p=H[H.length-1], dt=p?Math.min(.05,(t-p.t)/1000):0, v=.15*(dt*60||1); if(p){ m.sg=Math.abs(g-p.g)>v?0:Math.min(2,m.sg+dt); m.sd=Math.abs(d-p.d)>v?0:Math.min(2,m.sd+dt); } H.push({t,g,d,sg:m.sg,sd:m.sd}); if(H.length>180) H.splice(0,60); }
  function at(m,bilder){ const H=m.H, z=H[H.length-1].t-bilder*1000/60+4; let i=H.length-1; while(i>0&&H[i].t>z) i--; return H[i]; }
  function sicht(m,L,lv){ const a=at(m,L), f=[(a.g-CX)/80,(a.d-CX)/200]; for(const b of [3,6,12,24]){ const p=at(m,L+b); f.push((a.g-p.g)/30,cl((a.d-p.d)/60,-3,3)); } f.push((act(a.d)-CX)/80,a.sg,a.sd); let k=TB.findIndex(v=>m.tr+1e-6<v); if(k<0) k=6; for(let i=0;i<7;i++) f.push(i===k?1:0); f.push(lv); return f; }
  const ahnung=x=>lin(N.q3w,N.q3b,relu(lin(N.q2w,N.q2b,relu(lin(N.q1w,N.q1b,x)))));
  function ctx(m,s){ const e=ahnung(sicht(m,15,s.lv)).map(v=>cl(v/4,-1,1)); return [s.idle?1:0,s.idle?Math.min(2,m.tr/5):0,s.pause/2,...sicht(m,1,s.lv),...e,(s.g-CX)/80,(act(s.d)-CX)/80,(s.d-CX)/200,...open(s.g,s.d).map(v=>cl(v/15,-1,1)),...m.z.map(v=>v*4),...m.f.map(v=>v*2),...m.o,m.t,Math.min(1,m.n/20),...m.l]; }
  const pos=(q,tau)=>q.a+(q.b-q.a)*easeIO(cl((tau-Math.max(0,q.h)+q.e)/q.d,0,1));
  function candf(isG,cur,c,o){ const f=[(c[0]-CX)/(isG?80:200),c[1],c[2]], me={a:cur,b:c[0],d:c[1],e:0,h:c[2]}; for(const tau of TAU){ const p=pos(me,tau), q=pos(o,tau), v=isG?open(p,q):open(q,p); for(const x of v) f.push(cl(-x/15,-1,1)); } return f; }
  /* Menschliche Grenzen: hoechstens 2 m/s, auf Schwer 15 m/s2 und kuerzeste Fahrt 0,18 s; auf Leicht deutlich traeger */
  function cands(isG,cur,lv){ const R=Math.random, c=[]; for(let i=0;i<NC;i++){ const G=R()<.24?(R()<.5?GMIN:GMAX):GMIN+R()*(GMAX-GMIN), to=isG||R()<.5?G:G-S, d=Math.abs(to-cur), tm=Math.max(.42-.24*lv,Math.sqrt(4*d/((4+11*lv)*1000*UMM)),2*d/VPEAK), r=R(); c.push([to,tm*(1+1.2*r*r),R()<.4?R()*.4:0]); } return c; }
  function decide(m,s,isG,o){ const cur=isG?s.g:s.d, cs=cands(isG,cur,s.lv), g=isG?1:0, h=tanh(lin(N.c1w,N.c1b,[...ctx(m,s),g])), u=cs.map(c=>lin(N.a3w,N.a3b,tanh(lin(N.a2w,N.a2b,h.concat(tanh(lin(N.f1w,N.f1b,[...candf(isG,cur,c,o),g])))))) [0]), mx=Math.max(...u), e=u.map(v=>Math.exp(v-mx)); let r=Math.random()*e.reduce((a,b)=>a+b,0);
    for(let i=0;i<e.length;i++){ r-=e[i]; if(r<=0) return cs[i]; } return cs[0]; }
  function shot(m,x,t){ let b=0; for(let i=1;i<NB;i++) if(Math.abs(x-X(i))<Math.abs(x-X(b))) b=i; const a=m.H.length?at(m,15):{g:CX,d:CX}; m.tap={b,t:Math.min(1.5,t/5),w:open(a.g,a.d)[b]>0?1:0}; }
  function result(m,save){ const q=m.tap; if(!q) return; m.tap=null; const al=Math.max(1/(m.n+2),.12), a2=Math.max(1/(m.n+4),.03), af=Math.max(al,.3), th=[0,1,2].map(k=>TH[q.b]===k?1:0);
    m.z=m.z.map((v,i)=>v+a2*((i===q.b?1:0)-v)); m.f=m.f.map((v,i)=>v+af*(th[i]-v)); m.o[0]+=al*(q.w-m.o[0]); m.t+=al*(q.t-m.t); m.l=[...th,save?1:-1,q.t]; m.n++; m.o[1]+=.15*((save?1:0)-m.o[1]); }
  return {fresh,push,decide,shot,result,ctx,ver:N.ver};
};

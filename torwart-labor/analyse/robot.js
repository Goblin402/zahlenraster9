/* =====================================================================
   TRAINIERTER TORWART (bestaerkendes Lernen, rl/train.py)
   Netz bewertet dieselben Fahrten, die auch die Zufallsverteidigung wuerfelt (gleiche Tempi).
   Er sieht nur Vergangenheit und eigene Plaene, nie den laufenden Tipp. Gedaechtnis: deine letzten Schuesse.
   ===================================================================== */
window.__mkRobot=function(N){
  const NB=9, NC=28, TAU=[.15,.4,.7,1.1,1.6], B=[0,.08,.2,.35,.5,.65,.8,.92,1], TH=[0,0,0,1,1,1,2,2,2], TB=[.05,.3,.6,1.2,2.5,5], X=i=>AIML+(AIMR-AIML)*B[i], cl=(v,a,b)=>v<a?a:v>b?b:v;
  const act=d1=>{ const d2=d1+S, l=d1>=GL-1&&d1<=GR+1, r=d2>=GL-1&&d2<=GR+1; if(l&&!r) return d1; if(r&&!l) return d2; return Math.abs(d1-CX)<Math.abs(d2-CX)?d1:d2; };
  const fresh=()=>({z:Array(9).fill(1/9),f:[1/3,1/3,1/3],o:[.5,.5],t:.4,n:0,l:[0,0,0,0,0]});
  const open=(g,d)=>{ const a=act(d); return B.map((_,i)=>Math.min(Math.abs(g-X(i)),Math.abs(a-X(i)))-goalieHalf); };
  function ctx(m,s){                                   // s: {idle,t,pause,lv,g,d,lg,ld}
    const ti=Array(7).fill(0); if(s.idle){ let k=TB.findIndex(v=>s.t<v); ti[k<0?6:k]=1; }
    return [s.idle?1:0,Math.min(2,s.t/5),s.pause/2,...ti,s.lv,(s.g-CX)/80,(act(s.d)-CX)/80,(s.d-CX)/200,...open(s.g,s.d).map(v=>cl(v/15,-1,1)),...open(s.lg,s.ld).map(v=>cl(v/15,-1,1)),
      ...m.z.map(v=>v*4),...m.f.map(v=>v*2),...m.o,m.t,Math.min(1,m.n/20),...m.l]; }
  const at=(q,tau)=>q.a+(q.b-q.a)*easeIO(cl((tau-Math.max(0,q.h)+q.e)/q.d,0,1));      // q: Fahrt {a,b,d,e,h}
  function candf(isG,cur,c,o){ const f=[(c[0]-CX)/(isG?80:200),c[1],c[2]], me={a:cur,b:c[0],d:c[1],e:0,h:c[2]};
    for(const tau of TAU){ const p=at(me,tau), q=at(o,tau), v=isG?open(p,q):open(q,p); for(const x of v) f.push(cl(-x/15,-1,1)); } return f; }
  const lin=(W,b,x)=>W.map((r,i)=>{ let a=b[i]; for(let k=0;k<x.length;k++) a+=r[k]*x[k]; return a; });
  function logit(x){ const h=lin(N.a1w,N.a1b,x).map(Math.tanh), k=lin(N.a2w,N.a2b,h).map(Math.tanh); return lin(N.a3w,N.a3b,k)[0]; }
  function pick(m,s,isG,cur,cs,o){ const c=ctx(m,s), u=cs.map(q=>logit([...c,...candf(isG,cur,q,o),isG?1:0])), mx=Math.max(...u), e=u.map(v=>Math.exp(v-mx)); let r=Math.random()*e.reduce((a,b)=>a+b,0);
    for(let i=0;i<e.length;i++){ r-=e[i]; if(r<=0) return i; } return 0; }
  function shot(m,x,t,lg,ld){ let b=0; for(let i=1;i<NB;i++) if(Math.abs(x-X(i))<Math.abs(x-X(b))) b=i; const al=Math.max(1/(m.n+2),.12), a2=Math.max(1/(m.n+4),.03), af=Math.max(al,.3), th=[0,1,2].map(k=>TH[b]===k?1:0), tt=Math.min(1.5,t/5);
    m.z=m.z.map((v,i)=>v+a2*((i===b?1:0)-v)); m.f=m.f.map((v,i)=>v+af*(th[i]-v)); m.o[0]+=al*((open(lg,ld)[b]>0?1:0)-m.o[0]); m.t+=al*(tt-m.t); m.l=[...th,0,tt]; m.n++; }
  function result(m,save){ m.l[3]=save?1:-1; m.o[1]+=.15*((save?1:0)-m.o[1]); }
  return {NC,fresh,ctx,candf,logit,pick,shot,result,ver:N.ver};
};

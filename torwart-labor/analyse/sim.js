/* Simulator: spielt eine Labor-Session mit einem Bot in beschleunigter Zeit.
   Wird per page.evaluate in torwart-labor.html geladen. */
window.__sim = async function(opt){
  const SIM={t:performance.now()};
  Object.defineProperty(performance,'now',{value:()=>SIM.t,configurable:true,writable:true});
  window.requestAnimationFrame=()=>0;           // echten Loop anhalten
  render3d=function(){};                          // kein Zeichnen
  const rnd=(()=>{ let s=opt.seed||1; return ()=>{ s=(s*16807)%2147483647; return (s-1)/2147483646; }; })();
  const gauss=()=>{ let u=0,v=0; while(!u)u=rnd(); while(!v)v=rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
  Math.random=rnd;                                // reproduzierbar (Spiel + Bot)
  // Wahrnehmungsverzoegerung: der Bot sieht die Lage von vor 'lat' ms
  const hist=[];
  const state=()=>({t:SIM.t, g:effGoalie(), ad:effDef(), d1:rodX+biasD});
  const seen=(lat)=>{ const tt=SIM.t-lat; for(let i=hist.length-1;i>=0;i--) if(hist[i].t<=tt) return hist[i]; return hist[0]||state(); };
  const gapsOf=(st)=>{ const iv=__lab.freeGaps(st.g,st.ad); const lo=Math.min(st.g,st.ad), hi=Math.max(st.g,st.ad);
    return iv.map(([a,b])=>({a,b,w:b-a,c:(a+b)/2,lab:(b<=lo+0.01?'L':(a>=hi-0.01?'R':'M'))})); };
  const B=opt.bot, dt=1000/60, steps=Math.round(opt.minutes*60*60);
  let plan=null, lastReady=-1;
  __lab.PR.on=!!opt.probes; try{ localStorage.setItem('tlab_probes',JSON.stringify(!!opt.probes)); }catch(_){}
  last=SIM.t;
  __lab.startSession(opt.diff==null?1:opt.diff, Object.assign({learn:!!opt.learn,robot:!!opt.robot,sp:opt.sp==null?.5:opt.sp,real:!!opt.real},opt.rhythms?{rhythms:opt.rhythms}:{}));
  if(!opt.learn&&!opt.robot){ __lab.PR.on=!!opt.probes; if(__lab.L) __lab.L.meta.probes.on=!!opt.probes; }
  for(let k=0;k<steps;k++){
    SIM.t+=dt;
    hist.push(state()); if(hist.length>260) hist.shift();
    if(ball.phase==='idle' && readyStart!==lastReady){ lastReady=readyStart; plan=null; }
    if(ball.phase==='idle'){
      const tr=(SIM.t-readyStart)/1000;
      const tx=B(tr,{hist,seen,gapsOf,state,gauss,rnd,plan:p=>{ if(p!==undefined) plan=p; return plan; }});
      if(tx!=null) shootAt(__lab.aimInv(clamp(tx,AIML,AIMR)),SIM.t);
    }
    loop(SIM.t);
    if(opt.yieldEvery && k%opt.yieldEvery===0) await new Promise(r=>setTimeout(r,0));
  }
  await __lab.endSession();
  const all=await __lab.DB.all('sessions'); all.sort((a,b)=>b.updated-a.updated);
  return JSON.stringify(await __lab.assemble(all[0]));
};

/* ---------- Bots mit bekannten Vorlieben ---------- */
window.__bots={
  timerLinks:(tr,h)=>{ let p=h.plan(); if(!p){ p={at:1.0+h.gauss()*0.12, x:(h.rnd()<0.85?AIML+6:AIMR-6)}; h.plan(p); } return tr>=p.at?p.x:null; },
  /* spielt nach Colins gemessenem Verhalten: Zeitpunkte aus seiner Session, Bild 180 ms alt, Ecken zuerst, rechts bevorzugt,
     wartet kurz, bis die Wunschecke offen ist */
  colin:(tr,h)=>{ let p=h.plan(); if(!p){ const H=__PRIOR.h, s=H.reduce((a,b)=>a+b,0); let r=h.rnd()*s,k=0; while((r-=H[k])>0) k++; p={at:(k+h.rnd())*.5,right:h.rnd()<.72}; h.plan(p); }
    if(tr<p.at) return null; const st=h.seen(180), gs=h.gapsOf(st), inn=x=>gs.some(q=>q.a+4<=x&&x<=q.b-4);
    const R=AIML+(AIMR-AIML)*(.93+h.rnd()*.06), Le=AIML+(AIMR-AIML)*(.02+h.rnd()*.07), a=p.right?R:Le, b=p.right?Le:R;
    if(inn(a)) return a; if(inn(b)) return b; const m=gs.filter(q=>q.lab==='M').sort((x,y)=>y.w-x.w)[0]; if(m&&m.w>25&&h.rnd()<.12) return m.c; return tr>p.at+1.5?a:null; },
  /* nimmt die groesste Luecke, sobald sie gross genug ist; sieht die Lage 230 ms verzoegert */
  gierig:(tr,h)=>{ if(tr<0.35) return null; const st=h.seen(230); const gs=h.gapsOf(st).sort((a,b)=>b.w-a.w);
    if(gs.length && gs[0].w>=22) return gs[0].c+h.gauss()*4; if(tr>6) return gs.length?gs[0].c:CX; return null; },
  /* schiesst nach ~1 s fast immer rechts (Lage egal) */
  timerRechts:(tr,h)=>{ let p=h.plan(); if(!p){ p={at:1.0+h.gauss()*0.12, x:(h.rnd()<0.85?AIMR-14:AIML+14)+h.gauss()*4}; h.plan(p); }
    return tr>=p.at?p.x:null; },
  /* reagiert auf Puppen, die wegfahren: zielt in die Luecke, die sich gerade oeffnet */
  bewegung:(tr,h)=>{ if(tr<0.3) return null; const a=h.seen(260), b=h.seen(360); const ga=h.gapsOf(a), gb=h.gapsOf(b);
    let best=null; for(const g of ga){ const prev=gb.find(x=>x.lab===g.lab); const grow=prev?(g.w-prev.w):g.w;
      if(grow>6 && g.w>12 && (!best||grow>best.grow)) best={...g,grow}; }
    if(best) return best.c+h.gauss()*4; if(tr>6) return ga.length?ga[0].c:CX; return null; },
  /* zufaellig: Zeit und Ziel ohne Bezug zur Lage */
  zufall:(tr,h)=>{ let p=h.plan(); if(!p){ p={at:0.4+h.rnd()*5, x:AIML+h.rnd()*(AIMR-AIML)}; h.plan(p); } return tr>=p.at?p.x:null; },
  /* realistischer Mix: meist groesste Luecke, Vorliebe fuer links, nach Tor gern dieselbe Ecke */
  mensch:(tr,h)=>{ let p=h.plan(); if(!p){ p={wait:0.6+Math.exp(h.gauss()*0.5)*0.9, lean:h.rnd()<0.35}; h.plan(p); }
    if(tr<p.wait) return null; const st=h.seen(250); const gs=h.gapsOf(st);
    if(p.lean){ const l=gs.find(g=>g.lab==='L'); if(l&&l.w>=14) return l.c+h.gauss()*5; }
    const big=gs.sort((a,b)=>b.w-a.w)[0]; if(big&&big.w>=18) return big.c+h.gauss()*5; if(tr>7) return big?big.c:CX; return null; }
};

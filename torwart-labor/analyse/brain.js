/* =====================================================================
   LERNENDER TORWART
   Faehrt mit exakt denselben Tempi, Pausen und Zielen wie die Survival-Zufallsverteidigung.
   Einziger Unterschied: Vor jeder neuen Fahrt wuerfelt er mehrere moegliche Fahrten aus und
   bevorzugt die, die gegen das gelernte Stuermer-Modell am meisten haelt. Ein kleiner Anteil
   bleibt reiner Zufall. Den Tipp des Stuermers benutzt er erst NACH dem Schuss (zum Lernen).
   ===================================================================== */
window.__mkBrain=function(PRIOR){
  const BINS=[.02,.08,.2,.35,.5,.65,.78,.92,.98], NB=BINS.length, TH=[0,0,0,1,1,1,2,2,2];
  const NF=NB+3+1+9+2;                    // Zone, offen je Drittel, geht auf, Zeit x Drittel, Wiederholung (Tor/Parade)
  const EXPLORE=.12, NCAND=28, TEMP=.02, LAG=.18, HB=.5, HN=16;
  const binOf=f=>{ let b=0; for(let i=1;i<NB;i++) if(Math.abs(f-BINS[i])<Math.abs(f-BINS[b])) b=i; return b; };
  const xOf=i=>AIML+(AIMR-AIML)*BINS[i], tb=t=>t<1.2?0:(t<3?1:2);
  const act=d1=>{ const d2=d1+S, l=d1>=GL-1&&d1<=GR+1, r=d2>=GL-1&&d2<=GR+1; if(l&&!r) return d1; if(r&&!l) return d2; return Math.abs(d1-CX)<Math.abs(d2-CX)?d1:d2; };
  const free=(x,g,d1)=>Math.abs(g-x)>=goalieHalf&&Math.abs(act(d1)-x)>=defHalf?1:0;
  function start(sp){                     // Startwissen: Profil; bei anderem Auflagepunkt naehere Ecken wahrscheinlicher
    const w=PRIOR.w.slice(); for(let i=0;i<NB;i++) w[i]-=1.5*(Math.abs(BINS[i]-sp)-Math.abs(BINS[i]-.5));
    const s=PRIOR.h.reduce((a,b)=>a+b,0)||1; return {w, w0:w.slice(), h:PRIOR.h.map(v=>v/s*30), n:0};
  }
  function feats(ctx,t,open,grow){        // ctx: {pb,pr}  -> Merkmale je Zone als [index,wert]-Listen
    const out=[]; for(let i=0;i<NB;i++){ const th=TH[i], f=[[i,1]]; if(open[i]) f.push([NB+th,1]); if(grow[i]) f.push([NB+3,grow[i]]);
      f.push([NB+4+tb(t)*3+th,1]); if(ctx.pb!=null&&TH[ctx.pb]===th) f.push([NB+13+(ctx.pr==='goal'?0:1),1]); out.push(f); }
    return out;
  }
  function probs(m,fs){ const u=fs.map(f=>f.reduce((a,[k,v])=>a+m.w[k]*v,0)), mx=Math.max(...u), e=u.map(v=>Math.exp(v-mx)), s=e.reduce((a,b)=>a+b,0); return e.map(v=>v/s); }
  function learn(m,ctx,t,open,grow,b,res){
    const fs=feats(ctx,t,open,grow), p=probs(m,fs), lr=.22/(1+m.n/250)+.05;
    fs.forEach((f,i)=>{ const e=(i===b?1:0)-p[i]; for(const [k,v] of f) m.w[k]+=lr*e*v; });
    for(let k=0;k<NF;k++) m.w[k]+=.004*(m.w0[k]-m.w[k]);
    const hb=Math.min(HN-1,Math.floor(t/HB)); for(let i=0;i<HN;i++) m.h[i]*=.985; m.h[hb]+=1; m.n++;
    return p[b];
  }
  const haz=(m,t)=>{ const k=Math.min(HN-1,Math.max(0,Math.floor(t/HB))); let s=0; for(let i=k;i<HN;i++) s+=m.h[i]; return Math.min(.95,(m.h[k]+.3)/(s+.3*(HN-k))/HB); };
  /* Halteerwartung einer geplanten Bewegung. posG/posR(dt): Lage in dt Sekunden; t0: Zeit seit "Ball bereit" (negativ = Pause) */
  function score(m,ctx,x0,t0,horizon,posG,posR){
    const sd=sidePx(), sh=shotPx(), tD=(yBar-yDef)/sh+1/30, tG=(yBar-yGoalie)/sh+1/30; let alive=1, num=0, den=0;
    for(let dt=.05;dt<horizon;dt+=.1){ const t=t0+dt; if(t<.15) continue;
      const h=haz(m,t)*.1, w=alive*h; alive*=1-h;
      const g1=posG(dt-LAG), r1=posR(dt-LAG), g0=posG(dt-LAG-.15), r0=posR(dt-LAG-.15), op=[], gr=[];
      for(let i=0;i<NB;i++){ const x=xOf(i); op.push(free(x,g1,r1)); gr.push(op[i]-free(x,g0,r0)); }
      const p=probs(m,feats(ctx,t,op,gr)); let s=0;
      for(let i=0;i<NB;i++){ const x=xOf(i), ts=Math.abs(x-x0)/sd;
        if(Math.abs(act(posR(dt+ts+tD))-x)<defHalf||Math.abs(posG(dt+ts+tG)-x)<goalieHalf) s+=p[i]; }
      num+=w*s; den+=w; }
    return den>0?num/den:0;
  }
  function pick(cands,sc){ if(Math.random()<EXPLORE) return {i:0,ex:1};
    const mx=Math.max(...sc), e=sc.map(v=>Math.exp((v-mx)/TEMP)); let r=Math.random()*e.reduce((a,b)=>a+b,0);
    for(let i=0;i<e.length;i++){ r-=e[i]; if(r<=0) return {i,ex:0}; } return {i:0,ex:0}; }
  return {BINS,NB,NF,NCAND,LAG,binOf,xOf,free,start,feats,probs,learn,score,pick,TH,ver:'brain-2'};
};

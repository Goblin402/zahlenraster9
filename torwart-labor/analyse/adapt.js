/* =====================================================================
   ANPASSEN (Rhythmus-Duell): Der Torwart spielt nur echte Ablaeufe, sucht sich aber den aus, der gegen deine letzten Schuesse
   (Ort und Zeitpunkt, neuere zaehlen mehr) am besten gehalten haette. Kandidaten: gewaehlte Rhythmen, von vorne oder mittendrin begonnen.
   Gilt ab dem 4. Schuss und nur innerhalb einer Runde. Nicht immer die beste Wahl, damit er nicht ausrechenbar wird.
   ===================================================================== */
window.ADAPT=(()=>{
  const U=220/205, HB=28.5, AB=3, K=20, MAX=12, cl=(v,a,b)=>v<a?a:v>b?b:v, mm=v=>(v/10-330)/U;
  const ZT=[-.5,-.25,0,.25,.5], ZX=[-12,0,12];
  const A={on:false,S:[],C:[]};
  /* frei an der Stelle x (mm um die Tormitte), t Sekunden nach "bereit"? */
  const frei=(c,t,x)=>{ const i=cl(Math.round(t/c.dur*(c.g.length-1)),0,c.g.length-1), g=mm(c.g[i]), d=mm(c.d[i]); return Math.min(Math.abs(g-x),Math.abs(d-x),Math.abs(d+232-x))>=HB?1:0; };
  const seite=q=>q.x<-28.5?0:q.x>28.5?2:1;
  /* was nach einem Schuss wie dem letzten kam, zaehlt dreifach: so faellt auch staendiges Wechseln auf */
  const wert=(c,S)=>{ let s=0, w=0; const l=S.length?seite(S[S.length-1]):-1; S.forEach((q,k)=>{ const v=Math.pow(.88,S.length-1-k)*(k&&seite(S[k-1])===l?3:1); for(const z of ZT) for(const o of ZX){ s+=v*frei(c,Math.max(.25,q.t+z),cl(q.x+o,-85,85)); w+=v; } }); return w?s/w:0; };
  /* Ausschnitt ab ms; gleichmaessig abgetastet oder nicht, beides geht */
  function ab(r,ms){ if(ms<100) return r; let i=0; while(i<r.t.length-2&&r.t[i]<ms) i++; const t0=r.t[i]; return {...r,t:r.t.slice(i).map(v=>v-t0),g:r.g.slice(i),d:r.d.slice(i),dur:(r.t[r.t.length-1]-t0)/1000,von:t0}; }
  function kandidat(list,sek){ const r=list[Math.floor(Math.random()*list.length)], frei_=Math.max(0,r.dur-2)*1000, v=Math.random()<.4?0:Math.random()*frei_, q=ab(r,v), c=RHY.kette(q,list,sek); return c===q?{...q}:c; }
  A.start=on=>{ A.on=!!on; A.S=[]; A.C=[]; };
  A.neu=()=>{ A.S=[]; A.C=[]; };
  A.merk=(x,t)=>{ A.S.push({x:cl(x,-85,85),t}); A.C=[]; };
  A.vor=(list,sek,n=3)=>{ if(!A.on||A.S.length<AB) return; for(let i=0;i<n&&A.C.length<K;i++){ const c=kandidat(list,sek); A.C.push({c,w:wert(c,A.S.slice(-MAX))}); } };   // waehrend der Pause nach und nach
  A.wahl=(list,sek)=>{ if(!A.on||A.S.length<AB) return null; A.vor(list,sek,K); const q=A.C.sort((a,b)=>a.w-b.w), r=Math.random(), v=q[Math.min(q.length-1,r<.6?0:r<.85?1:2)]; A.C=[]; return {...v.c,wert:Math.round(v.w*100)/100}; };
  /* Was ihm aufgefallen ist, in Worten */
  const k1=v=>v.toFixed(1).replace('.',',');
  A.satz=()=>{ const S=A.S, n=S.length; if(n<4) return ''; const z=[0,0,0]; S.forEach(q=>z[q.x<-28.5?0:q.x>28.5?2:1]++); const m=z.indexOf(Math.max(...z)), T=S.map(q=>q.t).sort((a,b)=>a-b), N=['links','in die Mitte','rechts'];
    let b=null; for(let i=0;i<n;i++){ let j=i; while(j+1<n&&T[j+1]-T[i]<=1.5) j++; if(!b||j-i+1>b.n) b={n:j-i+1,a:T[i],e:T[j]}; }
    let w=0; for(let i=1;i<n;i++){ const s=q=>q.x<-28.5?0:q.x>28.5?2:1; if(s(S[i])!==s(S[i-1])) w++; }
    const o=[]; if(z[m]/n>=.6) o.push(z[m]+' von '+n+' Schüssen gingen '+N[m]); if(b.n/n>=.6) o.push(b.n+' von '+n+' kamen zwischen '+k1(b.a)+' und '+k1(Math.max(b.e,b.a+.1))+' Sekunden'); if(!o.length&&n>5&&w===n-1) o.push('Du hast nach jedem Schuss die Seite gewechselt');
    return o.length?o.join(', ')+'.':'Kein klares Muster, du hast gut gemischt.'; };
  A._t={frei,wert,kandidat,ab}; return A; })();

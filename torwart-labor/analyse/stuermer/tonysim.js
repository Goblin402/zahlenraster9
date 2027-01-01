global.window=global; require('/home/claude/tf/stbrain.js'); const fs=require('fs'),rd=f=>JSON.parse(fs.readFileSync(f)),J=rd('stuermer.json'),B=__mkStuermer(J),TD=rd('tony.json'); const U=220/205;
const sw=fs.readFileSync('sweep.js','utf8'),vary=new Function(sw.slice(sw.indexOf('const vary='),sw.indexOf('global.test='))+'; return vary;')();
global.run=(list,M,shots)=>{ const pl=B.tony(M,TD); let ms=0,res=[],ready=0,ri=Math.floor(Math.random()*list.length),rt=0,g=null,d=null,st='idle',shot=null,tx=0,ta=0; const c=(v,a,b)=>Math.max(a,Math.min(b,v));
  const nx=()=>{ ri=Math.floor(Math.random()*list.length); rt=0; };
  while(res.length<shots||st!=='idle'){ const r=list[ri],T=r.t; let k=Math.min(T.length-1,Math.round(rt*T.length/(T[T.length-1]/1000))); const a=c((r.g[k]/10-330)/U,-77,77),b=c((r.d[k]/10-330)/U,-301,69); g=g===null?a:g+c(a-g,-40,40); d=d===null?b:d+c(b-d,-40,40);
    pl.see(ms,g,d,st!=='done',(ms-ready)/1000); if(st==='idle') pl.swing(ms);
    if(st==='idle'){ if(!shot){ const q=pl.decide((ms-ready)/1000,15); if(q){ shot=q; ta=ms+q.delay*1000; } } if(shot&&ms>=ta){ st='shoot'; const p=pl.path(shot); tx=ms+1000/60+(p.length-1)*1000/60; res.push({w:(ms-ready)/1000,z:shot.zone,x:shot.x,p:shot.p,s0:p[0]}); } }
    else if(st==='shoot'){ const e=res[res.length-1]; if(e.d===undefined&&ms>=tx+J.FD*1000) e.d=Math.min(Math.abs(d-shot.x),Math.abs(d+232-shot.x))>=28.5; if(ms>=tx+J.FG*1000){ e.ok=Math.abs(shot.x)<=91.8&&e.d&&Math.abs(g-c(shot.x,-85,85))>=28.5; pl.result(e.ok); st='done'; ready=ms+2000; shot=null; pl.still(ms,0); } }
    else if(ms>=ready){ st='idle'; ready=ms; }
    ms+=1000/60; rt+=1/60; if(rt>=r.t[r.t.length-1]/1000) nx(); } return res; };
const L={Pascal:rd('../tony/pascal_rhy.json'),Nico:rd('../nico/finale.json').slice(0,4),Colin:rd('../rhy.json')};
const q=r=>(r.filter(v=>v.ok).length/r.length).toFixed(2);
global.test=(o,names=Object.keys(L),K=14,R=4)=>{ Object.assign(B.LEV[3],o); for(const n of names){ const A=Array.from({length:R},()=>[]); for(let k=0;k<K;k++){ const M=B.fresh(); for(let r=0;r<R;r++) A[r]=A[r].concat(run(L[n].map(vary),M,10)); } const s=A.flat(), w=s.map(v=>v.w).sort((a,b)=>a-b); console.log(JSON.stringify(o).padEnd(26),n.padEnd(7),'Runden',A.map(q).join(' '),'ges',q(s),'glaubt',(s.reduce((a,v)=>a+v.p,0)/s.length).toFixed(2),'wartet',w[w.length>>1].toFixed(1),w[Math.floor(w.length*.9)].toFixed(1),'| L/R/M',['L','R','M'].map(z=>(s.filter(v=>v.z===z).length/s.length).toFixed(2)+':'+q(s.filter(v=>v.z===z))).join(' ')); } };
if(require.main===module) for(const a of process.argv.slice(2)) test(new Function('return {'+a+'}')());

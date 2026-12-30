/* Colin 2: ahnt mit einem Netz voraus, welche Zone beim Eintreffen offen ist (rl/ahnung.py, rl/colin2.py) */
window.__mkColin2=function(M,N,scale,thr){           // M: Gewichte, N: Netz, scale: Konzentration, thr: Geduld
  const NB=9,B=[0,.08,.2,.35,.5,.65,.8,.92,1],C=[0,0,1,1,2,1,1,0,0],TH=[0,0,0,1,1,1,2,2,2],TB=[.05,.3,.6,1.2,2.5,5],w=M.w,LG=M.lag; let prev=null,last=null,lr=null,fr=0,gb=0;
  const act=d1=>{ const d2=d1+S,l=d1>=GL-1&&d1<=GR+1,r=d2>=GL-1&&d2<=GR+1; return l&&!r?d1:r&&!l?d2:Math.abs(d1-CX)<Math.abs(d2-CX)?d1:d2; };
  const lin=(W,b,x)=>W.map((r,i)=>{ let a=b[i]; for(let k=0;k<x.length;k++) a+=r[k]*x[k]; return a; }), rel=v=>v.map(a=>a>0?a:0);
  return (tr,h)=>{ if(readyStart!==lr){ lr=readyStart; fr=0; if(last!=null){ prev=[TH[last],goals>gb]; last=null; } }
    if(fr++%3) return null; const H=h.hist, n=H.length-1, at=k=>H[Math.max(0,n-k)], t=Math.round(tr/.05)*.05, a=at(LG);
    const still=q=>{ let k=LG; while(k<LG+120&&n-k-1>=0&&Math.abs(H[n-k][q]-H[n-k-1][q])<=.15) k++; return Math.min(2,(k-LG)/60); }, sg=still('g'), sd=still('d1');
    const f=[(a.g-CX)/80,(a.d1-CX)/200]; for(const b of [3,6,12,24]){ const p=at(LG+b); f.push((a.g-p.g)/30,clamp((a.d1-p.d1)/60,-3,3)); } const ad=act(a.d1); f.push((ad-CX)/80,sg,sd);
    let ti=TB.findIndex(v=>t+1e-9<v); if(ti<0) ti=6; for(let i=0;i<7;i++) f.push(i===ti?1:0); f.push((tempoLvl-1)/11);
    const o=lin(N.w3,N.b3,rel(lin(N.w2,N.b2,rel(lin(N.w1,N.b1,f))))).map(v=>clamp(-v,-4,4)), e=[]; let Z=1;
    for(let i=0;i<NB;i++){ const x=AIML+(AIMR-AIML)*B[i], m=Math.min(Math.abs(a.g-x),Math.abs(ad-x))-goalieHalf; let u=scale*(w[0]+(t>2?w[23]:0))*o[i]+w[1]*(m>0)+w[2+i]+w[11+ti]+(C[i]===0&&t<.3?w[18]:0)+(C[i]===2&&t>2.5?w[19]:0)+(sg>.6?w[22]:0)-thr; if(prev&&TH[i]===prev[0]) u+=w[prev[1]?20:21]; e[i]=Math.exp(u); Z+=e[i]; }
    let r=h.rnd()*Z-1; if(r<0) return null; for(let i=0;i<NB;i++){ r-=e[i]; if(r<=0||i===NB-1){ last=i; gb=goals; return AIML+(AIMR-AIML)*B[i]; } } };
};

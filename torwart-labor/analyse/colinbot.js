/* Digitaler Colin (aus colinmodel.py): alle 50 ms warten oder schiessen */
window.__mkColin=function(M){
  const NB=9,w=M.w,X=M.bins,C=M.cls,TH=M.th; let prev=null,last=null,k=0,fr=0,lr=null,gb=0;
  return (tr,h)=>{
    if(readyStart!==lr){ lr=readyStart; fr=0; if(last!=null){ prev=[TH[last],goals>gb]; last=null; } }
    if(fr++%3) return null; const t=Math.round(tr/.05)*.05, L=M.lag*1000, a=h.seen(L), b=h.seen(L+100), c=h.seen(L+350), e=new Array(NB); let Z=1;
    let ti=M.tb.findIndex(v=>t<v); if(ti<0) ti=M.tb.length;
    for(let i=0;i<NB;i++){ const x=AIML+(AIMR-AIML)*X[i], m=s=>[Math.abs(s.g-x)-goalieHalf,Math.abs(s.ad-x)-defHalf], [g1,d1]=m(a),[g0,d0]=m(b),[g2,d2]=m(c);
      const m1=Math.min(g1,d1), o=m1>0?1:0, vg=(g1-g0)/.1; let vd=(d1-d0)/.1; if(Math.abs(vd)>1500) vd=0; const vm=g1<d1?vg:vd, arr=Math.min(g1+vg*.3,d1+vd*.3);
      let u=w[i]+(o?w[NB+C[i]]:0), q=NB+3; u+=w[q]*clamp(m1/30,-1,1)+w[q+1]*(g1<=0)+w[q+2]*(d1<=0)+w[q+3]*clamp(vm/600,-1,1)+w[q+4]*o*clamp(-vm/600,0,1)+w[q+5]*clamp(arr/30,-1,1)+w[q+6]*(o&&Math.min(g2,d2)>0?1:0);
      q+=7; u+=w[q+ti]; q+=7; u+=w[q]*(t<.3&&C[i]===0)+w[q+1]*(t>2.5&&C[i]===2); if(prev&&TH[i]===prev[0]) u+=w[q+2+(prev[1]?0:1)];
      e[i]=Math.exp(u); Z+=e[i]; }
    let r=h.rnd()*Z-1; if(r<0) return null; for(let i=0;i<NB;i++){ r-=e[i]; if(r<=0||i===NB-1){ last=i; gb=goals; const O=M.off[i], f=X[i]+(O.length?O[Math.floor(h.rnd()*O.length)]:0); return AIML+(AIMR-AIML)*clamp(f,0,1); } } };
};

window.__bots.nurMitte=(tr,h)=>{ let p=h.plan(); if(!p){ p={at:.4+h.rnd()*2.2}; h.plan(p); } return tr>=p.at?CX+h.gauss()*6:null; };
window.__bots.nurLinks=(tr,h)=>{ let p=h.plan(); if(!p){ p={at:.4+h.rnd()*2.2}; h.plan(p); } return tr>=p.at?AIML:null; };

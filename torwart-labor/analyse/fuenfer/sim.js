require('./fkern.js'); const F=globalThis.FKERN, LIB=F.lies(JSON.parse(require('fs').readFileSync(__dirname+'/lib5.json')));
const dt=1/60, N=+process.argv[2]||150;
/* kuenstliche Passgeber: rollt Ball von Puppe 1 nach aussen und passt: dumm = zufaellig, klug = sieht Gegner vor .2 s */
function passen(lv,art,merk){ let ok=0,aus={},T=0,ver=0; for(let n=0;n<N;n++){ const g=new F.Spiel({lib:LIB,lv,merk}); g.ziel=-15; g.R[3].x=-15; g.meiner(1,-1); let ph=0,t0=.3+Math.random()*2.5,hist=[],end=null,w='bahn',tp=0,t=0;
    for(let i=0;i<60*20&&!end;i++){ hist.push(g.R[4].x); const gs=hist[Math.max(0,hist.length-13)]; t=i*dt; const zu=x=>F.K5.some(k=>Math.abs(x-gs-k)<30), x=g.b.x;
      if(g.b.st==='reihe'){
        if(ph===0&&t>t0&&x<-130&&x>-240){ if(art==='zufall') w=Math.random()<.5?'wand':'bahn'; else w=!zu(-318)?'wand':!zu(-225)?'bahn':''; if(w){ ph=1; tp=t; } }
        if(ph===1){ const u=t-tp; g.ziel=w==='wand'?-15-42*Math.min(1,u/.055):-15-34*Math.min(1,u/.12); if(u>.05&&x<(w==='wand'?-235:-205)){ const p=g.plan(); g.kick(); ph=2; } if(u>.9) ph=3; }
        if(ph===2&&t-tp>1) ph=3;
        if(ph===3){ tp=t; ph=4; } if(ph===4){ g.ziel=x<-243?-57:x+121.5+45>57?57:x+121.5+45; if(t-tp>.5&&Math.abs(g.b.vx)<40){ ph=0; t0=t+.1+Math.random(); } if(t-tp>3) ph=0; } }
      else if(ph>1) g.ziel=-15;
      for(const e of g.step(dt)){ if(e.e==='durch') end='durch'; else if(e.e==='hat'){ if(e.r===3){ g.meinFang(); ver++; ph=3; } else end=e.r===4?'block':e.r===2?'er3':e.team?'er_h':'ich_h'; } else if(['uhr','tot','tor','foul'].includes(e.e)) end=e.e; if(e.e==='durch'&&merk) merk.dazu(g.pass.xq); } }
    end=end||'nix'; aus[end]=(aus[end]||0)+1; T+=t; if(end==='durch') ok++; } return [(ok/N).toFixed(2),JSON.stringify(aus),(T/N).toFixed(1)+'s','zurueck '+ver]; }
function blocken(lv,art){ let geh=0,aus={},T=0,xs=[]; for(let n=0;n<N;n++){ const g=new F.Spiel({lib:LIB,lv}); g.seiner(null); let end=null,t=0,h=0,z=0; for(let i=0;i<60*20&&!end;i++){ t=i*dt; const s=Math.sign(g.b.x)||1;
      if(art==='still') g.ziel=s*57; else if(art==='mitte') g.ziel=0; else if(art==='wild'){ if(t>h){ h=t+.12+Math.random()*.3; z=s*[57,57,20,-10][(Math.random()*4)|0]; } g.ziel=z; }
      for(const e of g.step(dt)){ if(e.e==='durch') end='durch'; else if(e.e==='hat') end=e.r===3?'ICH':e.r===4?'er5':e.r===2?'er3':e.team?'er_h':'ich_h'; else if(['uhr','tot','tor'].includes(e.e)) end=e.e; if(e.e==='pass') xs.push(Math.round(Math.abs(g.b.x))); } }
    aus[end]=(aus[end]||0)+1; T+=t; } return [JSON.stringify(aus),(T/N).toFixed(1)+'s']; }
const t0=Date.now(); for(const lv of [0,1,2]){ console.log('PASSEN',F.STUFE[lv].name,'zufall',...passen(lv,'zufall'),'klug',...passen(lv,'klug'),'zufall+merk',...passen(lv,'zufall',new F.Merk())); for(const a of ['still','mitte','wild']) console.log('  BLOCKEN',a,...blocken(lv,a)); } console.log((Date.now()-t0)/1000,'s');

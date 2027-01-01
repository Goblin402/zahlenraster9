global.window=global; require('/home/claude/tf/stbrain.js'); const fs=require('fs'); const rd=f=>JSON.parse(fs.readFileSync(f)); const Rh=rd('../rhy.json'), folds=[[0,1,2],[3,4],[5,6],[7,8,9]]; 
const src=fs.readFileSync('jtest.js','utf8'); const fn=src.slice(src.indexOf('function run('),src.indexOf('const q=r=>'));
function mk(J){ const B=__mkStuermer(J); return {B,run:new Function('B','J',fn+'; return run;')(B,J)}; }
const E=folds.map((f,k)=>({...mk(rd('cv'+k+'.json')),L:f.map(i=>Rh[i])})); const q=r=>(r.filter(v=>v[2]).length/r.length);
/* Mensch faehrt nie zweimal gleich: Tempo +-12 %, Versatz +-8 mm, langsame Abweichung */
const vary=r=>{ const f=1+(Math.random()*2-1)*.12, og=(Math.random()*2-1)*86, od=(Math.random()*2-1)*86, a=Math.random()*6,b=Math.random()*6; return {t:r.t.map(t=>t*f),g:r.g.map((v,i)=>v+og+70*Math.sin(a+r.t[i]/900)),d:r.d.map((v,i)=>v+od+70*Math.sin(b+r.t[i]/1100))}; };
global.test=(nm,lv,o,reps=2,R=5)=>{ const mix=Array.from({length:R},()=>[]), eins=Array.from({length:R},()=>[]); for(const e of E){ Object.assign(e.B.LEV[lv],o);
   for(let k=0;k<reps*e.L.length;k++){ const M=e.B.fresh(); for(let q=0;q<R;q++) mix[q]=mix[q].concat(e.run([...e.L,...e.L].map(vary),lv,M,10,{mix:1})); }
   for(const r of e.L) for(let k=0;k<reps;k++){ const M=e.B.fresh(); for(let q=0;q<R;q++) eins[q]=eins[q].concat(e.run([r,r,r].map(vary),lv,M,10)); } }
  const s=mix.flat(), w=s.map(v=>v[0]).sort((a,b)=>a-b), zo=[0,0,0]; s.forEach(v=>zo[v[1]<-28?0:v[1]>28?2:1]++); let wd=0; for(let i=1;i<s.length;i++) if(Math.abs(s[i][1]-s[i-1][1])<9) wd++;
  console.log(nm.padEnd(34),'Runden 1-'+R+' gemischt',mix.map(t=>q(t).toFixed(2)).join(' '),'| ein Rhythmus',eins.map(t=>q(t).toFixed(2)).join(' '),'| glaubt',(s.reduce((a,v)=>a+v[3],0)/s.length).toFixed(2),'| wartet',w[w.length>>1].toFixed(1),w[Math.floor(w.length*.9)].toFixed(1),'| Orte',zo.map(z=>(z/s.length).toFixed(2)).join('/'),'gleich',(wd/s.length).toFixed(2)); };
if(require.main===module){
for(const a of process.argv.slice(2)) test(a,a.includes('lv:')?+a.match(/lv:(\d)/)[1]:2,new Function('return {'+a.replace(/lv:\d,?/,'')+'}')()); }

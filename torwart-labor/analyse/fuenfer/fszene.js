/* =====================================================================
   FUENFER-LABOR: 3D-Tisch. Ich stehe an meiner Seite, mein Tor links, ich spiele nach rechts (wie im Torwart-Labor).
   Bild-x = Spielrichtung (y im Kern), Bild-z = Stangenrichtung (x im Kern, + = zu mir). Figuren: Colins Puppe.
   ===================================================================== */
window.FSZENE=(function(){
'use strict';
const T=THREE, cl=(v,a,b)=>v<a?a:v>b?b:v, MY=y=>y-600; let S,cam,ren,ball,linie=[],spur,spurN=0,geist; const ST=[], V={blick:0};
const mat=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.55,metalness:.05},o||{}));
function add(geo,m,x,y,z,sh){ const e=new T.Mesh(geo,m); e.position.set(x,y,z); e.castShadow=sh!==0; e.receiveShadow=true; S.add(e); return e; }
function feld(){ const k=document.createElement('canvas'), q=1.5; k.width=1200*q; k.height=680*q; const g=k.getContext('2d'), X=y=>y*q, Z=x=>(x+340)*q; const gr=g.createLinearGradient(0,0,k.width,0); gr.addColorStop(0,'#2c6a50'); gr.addColorStop(.5,'#33755a'); gr.addColorStop(1,'#2c6a50'); g.fillStyle=gr; g.fillRect(0,0,k.width,k.height);
  g.strokeStyle='#f1f5f1'; g.lineWidth=4.5*q; for(const s of [0,1]){ const Y=y=>X(s?1200-y:y), r=(a,b,w)=>g.strokeRect(Math.min(Y(0),Y(b)),Z(-w),b*q,2*w*q); r(0,75+26,122); r(0,185+26,215); g.beginPath(); const c=s?[Math.PI*.57,Math.PI*1.43]:[-.43*Math.PI,.43*Math.PI]; g.arc(Y(172+26),Z(0),66*q,c[0],c[1]); g.stroke(); g.fillStyle='#f1f5f1'; g.beginPath(); g.arc(Y(290),Z(0),6*q,0,7); g.fill(); }
  g.beginPath(); g.moveTo(X(600),Z(-340)); g.lineTo(X(600),Z(340)); g.stroke(); g.beginPath(); g.arc(X(600),Z(0),100*q,0,7); g.stroke(); g.beginPath(); g.arc(X(600),Z(0),6*q,0,7); g.fill();
  const t=new T.CanvasTexture(k); t.anisotropy=8; const p=add(new T.PlaneGeometry(1200,680),mat(0xffffff,{map:t,roughness:.8}),0,0,0,0); p.rotation.x=-Math.PI/2; }
const steel=()=>new T.MeshPhongMaterial({color:0xaeb5bd,specular:0xffffff,shininess:150});
function bau(cv,R){
  ren=new T.WebGLRenderer({canvas:cv,antialias:true}); ren.shadowMap.enabled=true; ren.shadowMap.type=T.PCFSoftShadowMap; S=new T.Scene(); S.background=new T.Color(0x3b4650); cam=new T.PerspectiveCamera(30,1,50,5000);
  S.add(new T.HemisphereLight(0xdfeaf5,0x24352c,.62)); const k=new T.DirectionalLight(0xfff3e0,.78); k.position.set(160,760,-260); k.target.position.set(20,0,0); S.add(k.target); k.castShadow=true; k.shadow.mapSize.set(1536,1536); Object.assign(k.shadow.camera,{left:-420,right:420,top:420,bottom:-420,near:50,far:1500}); k.shadow.radius=3; k.shadow.bias=-.0006; k.shadow.normalBias=2.5; S.add(k);
  feld(); const w=mat(0xd9dcd8,{roughness:.8}), top=mat(0x23272d,{roughness:.6}); [-1,1].forEach(q=>{ add(new T.BoxGeometry(1200,q>0?60:130,26),w,0,q>0?30:65,q*353,0); add(new T.BoxGeometry(1260,8,46),top,0,q>0?62:134,q*363,0); });
  [-1,1].forEach(q=>FUGE(S,-600,q*340,600,q*340,0,-q));
  R.forEach((r,i)=>{ if(i===0||i===7) return; const x=MY(r.y), me=r.team===0, st=steel(); const a=add(new T.CylinderGeometry(8,8,1000,18),st,x,84,0); a.rotation.x=Math.PI/2; const gr=add(new T.CylinderGeometry(15,15,118,20),mat(me?0x2f9a3a:0x15181c,{roughness:.9}),x,84,(me?1:-1)*(515),0); gr.rotation.x=Math.PI/2;
    const P=PUPPE(...(me?[0x2fa84a,0x14642c,1]:[0x2b3037,0x0c0e11,1])), M=P.children.map(c=>{ const m=new T.InstancedMesh(c.geometry,c.material,r.o.length); m.castShadow=c.castShadow; m.receiveShadow=true; m.frustumCulled=false; S.add(m); return m; });
    const b=[]; const auss=r.o.length===5?26:r.o.length===3?27:-28; [-1,1].forEach(s=>{ const e=add(new T.CylinderGeometry(13.5,13.5,r.o.length===2?23:24,20),mat(0x141414,{roughness:.8}),x,84,0); e.rotation.x=Math.PI/2; b.push([e,s*(Math.abs(r.o[0])+Math.abs(auss))]); });
    ST[i]={r,x,me,M,b,gr,ang:0}; });
  ball=new T.Mesh(new T.SphereGeometry(17.5,32,22),mat(0xf6f1e8,{roughness:.42})); ball.castShadow=true; S.add(ball); geist=new T.Mesh(new T.SphereGeometry(17.5,24,16),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.3,depthTest:false,depthWrite:false})); geist.renderOrder=6; S.add(geist);   // schimmert durch, wenn Stange oder Puppe den Ball verdeckt

  for(let i=0;i<2;i++){ const l=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffd83a,transparent:true,opacity:.7,depthWrite:false})); l.visible=false; l.renderOrder=4; S.add(l); linie.push(l); }
  spur=[]; for(let i=0;i<70;i++){ const l=new T.Mesh(new T.CircleGeometry(4,10),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false})); l.rotation.x=-Math.PI/2; l.renderOrder=3; S.add(l); spur.push(l); } }
/* Kamera: alle Eckpunkte des Spielfeldausschnitts passen zwischen Kopfzeile und Schieber */
const ECK=[[345,0,-340],[872,0,-340],[352,0,345],[903,0,345],[345,115,-340],[872,115,-340],[375,84,-260],[825,110,-260]];
const SICHT=[{el:60,az:0},{el:76,az:0},{el:50,az:0}];
function groesse(w,h,oben,unten){ const d=Math.min(2,devicePixelRatio||1); ren.setPixelRatio(1); ren.setSize(Math.round(w*d),Math.round(h*d),false); cam.aspect=w/h; const v=SICHT[V.blick]||SICHT[0], r=Math.PI/180, D=1900, t=[8,0,0], P=ECK.map(q=>new T.Vector3(MY(q[0])+.3*q[1],q[1],q[2])); let f=30;
  const y1=1-2*oben/h, y0=-1+2*unten/h, my=(y0+y1)/2, hy=(y1-y0)/2; for(let k=0;k<22;k++){ cam.position.set(t[0]+Math.sin(v.az*r)*Math.cos(v.el*r)*D,t[1]+Math.sin(v.el*r)*D,t[2]+Math.cos(v.az*r)*Math.cos(v.el*r)*D); cam.lookAt(...t); cam.fov=f; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    let a=9,b=-9,c=9,d2=-9; P.forEach(q=>{ const n=q.clone().project(cam); a=Math.min(a,n.x); b=Math.max(b,n.x); c=Math.min(c,n.y); d2=Math.max(d2,n.y); }); const m=cam.matrixWorld.elements, H=Math.tan(f*r/2)*D, dx=(a+b)/2, dy=(c+d2)/2-my; for(let i=0;i<3;i++) t[i]+=m[i]*dx*H*cam.aspect+m[4+i]*dy*H; f=2*Math.atan(Math.tan(f*r/2)*Math.max((b-a)/2/.985,(d2-c)/2/hy))/r; }
  /* Blick leicht von links, ohne den Tisch zu drehen: Hoehe wandert nach rechts, so sieht man den Ball hinter der eigenen Stange */
  const Sh=new T.Matrix4().set(1,.3,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1), Vi=cam.matrixWorld.clone(), Vw=cam.matrixWorldInverse.copy(Vi).invert().clone(); cam.projectionMatrix.multiply(Vw).multiply(Sh).multiply(Vi); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
const O=new T.Object3D(), A=new T.Object3D(); A.add(O);
function stange(i,x,ang){ const s=ST[i]; if(!s) return; s.r.o.forEach((o,k)=>{ A.position.set(s.x,84,x+o); A.rotation.y=s.me?Math.PI/2:-Math.PI/2; O.rotation.x=ang; A.updateMatrixWorld(true); s.M.forEach((m,j)=>m.setMatrixAt(k,O.matrixWorld)); }); s.M.forEach(m=>m.instanceMatrix.needsUpdate=true); s.b.forEach(([e,o])=>e.position.z=x+o); s.gr.position.z=(s.me?1:-1)*505+x; }
function strich(l,x0,y0,x1,y1,c){ const dx=MY(y1)-MY(y0), dz=x1-x0, L=Math.hypot(dx,dz); l.visible=L>1; l.position.set((MY(y0)+MY(y1))/2,3,(x0+x1)/2); l.scale.set(L,1,5); l.rotation.y=-Math.atan2(dz,dx); l.material.color.setHex(c); }
/* Winkel je Stange: 0 = steht, minus = Fuss nach vorn */
let tl=0; const roll=new T.Quaternion(), ax=new T.Vector3();
function bild(g,o){ const t=g.t, dt=cl(t-tl,0,.05); tl=t; const b=g.b, W=(a,z,s)=>a+(z-a)*(1-Math.exp(-dt*s));
  for(let i=1;i<7;i++){ const s=ST[i], r=g.R[i]; let z=0, k=22; const sein=i===4&&b.st==='bot';
    if(sein) z=b.y<675?-.42:.42; if(i===5||i===2){ const w=(i===5&&(b.st==='reihe'||(b.st==='frei'&&g.pass&&g.pass.rein&&g.pass.team===0)))||(i===2&&(b.st==='bot'||(b.st==='frei'&&g.pass&&g.pass.rein&&g.pass.team===1))); z=w?.75:0; k=9; if(b.st==='fang'&&g.fa.q===r){ z=-.5; k=26; } if(b.st==='hat'&&g.hat===i) z=-.45; }
    if(b.st==='hat'&&g.hat===i) z=b.y*(s.me?1:-1)>r.y*(s.me?1:-1)?-.45:.45;
    if(i===3){ stange(3,r.x,-r.a); continue; }                                   // meine Fuenferreihe: genau der Winkel aus dem Spiel
    s.ang=W(s.ang,z,k); let a=s.ang; const d=t-r.kick; if(d>=-.05&&d<.34&&i===4){ a=d<.05?-.3-1.25*d/.05:-1.55+1.55*cl((d-.05)/.24,0,1); s.ang=a; }
    stange(i,r.x,a); }
  const bx=MY(b.y), bz=b.x, mx=bx-ball.position.x, mz=bz-ball.position.z, L=Math.hypot(mx,mz); ball.visible=b.st!=='aus'||o.zeig; if(L>.01&&L<300){ ax.set(mz/L,0,-mx/L); roll.setFromAxisAngle(ax,L/17.5); ball.quaternion.premultiply(roll); } ball.position.set(bx,17.5,bz); geist.position.copy(ball.position); geist.visible=ball.visible;
  /* Hilfslinie */
  if(g.o.auto){ const an=o.linie&&b.st==='reihe', L=an?g.linien():null, w=g.tz&&g.tz.ph==='schlag'?g.tz.w:g.wunsch; linie.forEach((l,k)=>{ l.visible=false; if(an){ strich(l,L[k][0],L[k][1],L[k][2],L[k][3],0xffd83a); l.material.opacity=w===(k?'bande':'feld')?.95:w?.12:.4; } }); }
  else { linie.forEach(l=>l.material.opacity=.7);
  const p=o.linie&&b.st==='reihe'?g.plan():null; linie.forEach(l=>l.visible=false); if(p){ const c=p.geht?0xffd83a:0x8a949e, m=322.5; if(Math.abs(p.xr)<=m) strich(linie[0],p.x,b.y,p.xr,675,c); else { const s=Math.sign(p.xr), u=(s*m-p.x)/(p.xr-p.x||1), yw=b.y+(675-b.y)*u; strich(linie[0],p.x,b.y,s*m,yw,c); strich(linie[1],s*m,yw,p.xq,675,c); } } }
  if((b.st==='frei'||b.st==='fang')&&g.pass){ const q=spur[spurN++%spur.length]; q.position.set(bx,2+spurN%7*.05,bz); q.material.opacity=.75; q.material.color.setHex(g.pass.team?0xff8585:0x9dff8a); } spur.forEach(q=>{ if(q.material.opacity>0) q.material.opacity=Math.max(0,q.material.opacity-dt*.55); q.visible=q.material.opacity>.02; });
  ren.render(S,cam); }
return {bau,bild,groesse,V,get cam(){ return cam; },get ren(){ return ren; },weg:()=>spur.forEach(q=>q.material.opacity=0),SICHT};
})();

/* =====================================================================
   KICKER-SZENE in echten Millimetern (Torlinie z=0, Stangen alle 150 mm, Feld 680 breit)
   Reine Darstellung: Tor/Parade entscheidet weiter die Spiellogik, hier wird sie nur gezeigt.
   Figur: Colins eigene Puppe (puppe.js); nur die Funktionsmasse (Fuss 22 mm, Ball 35 mm) sind echt.
   ===================================================================== */
const VZ=(function(){
'use strict';
const T=THREE, BR=17.5, HALF=340, ZG=4, ZD=150, ZS=300, ZT=-26,                                    // ZT: Torlinie liegt ~30 mm hinter der Torwartstange (Video)
  KG=-25*Math.PI/180, FZ=66.5*Math.tan(KG), KD=-9*Math.PI/180, FD=66.5*Math.tan(KD);                                             // Neigung (Colin): Torwart Fuesse nach vorne zum Feld, Zweierreihe Fuesse nach hinten zum Tor; FZ = Versatz des Fusses auf Ballhoehe
let PIN=.995, ZPIN=234.7;                                            // Klemmen: hintere Fussecke drueckt 2,4 mm hinter der Mitte oben auf den Ball
const mmx=fx=>(fx-CX)/UMM;
const V={ el:0, T:0, phase:'idle', sx:0, ang:PIN, sgn:1, tHit:9, hitX:0, sim:null, last:0, prev:{g:0,d:0}, vg:0, vd:0, view:'normal', zb:234.7, hit:.557 };
const VIEWS={ normal:{az:51,el:43}, leicht:{az:42,el:43}, vor:{az:26,el:37}, hoch:{az:0,el:67} };   // az = wie seitlich, el = wie hoch (Grad); Colins Auswahl 11 / 10 / 2
let S,cam,men={},bufs=[],ballM,glow,bahn;
const mat=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.55,metalness:.05},o||{}));
const steel=()=>new T.MeshPhongMaterial({color:0xaeb5bd,specular:0xffffff,shininess:150});
function add(geo,m,x,y,z,sh){ const e=new T.Mesh(geo,m); e.position.set(x,y,z); e.castShadow=sh!==0; e.receiveShadow=true; S.add(e); return e; }
function pitch(){
  const k=document.createElement('canvas'), q=1.6, L=786; k.width=680*q; k.height=L*q; const g=k.getContext('2d'), X=x=>(x+340)*q, Y=z=>(z-ZT)*q;
  const gr=g.createLinearGradient(0,0,0,k.height); gr.addColorStop(0,'#2c6a50'); gr.addColorStop(1,'#33755a'); g.fillStyle=gr; g.fillRect(0,0,k.width,k.height);
  g.strokeStyle='#f1f5f1'; g.lineWidth=4.5*q; g.strokeRect(X(-122),-20,244*q,Y(75)+20); g.strokeRect(X(-215),-20,430*q,Y(185)+20);
  g.beginPath(); g.arc(X(0),Y(172),66*q,.07*Math.PI,.93*Math.PI); g.stroke();
  g.beginPath(); g.moveTo(X(-340),Y(556)); g.lineTo(X(340),Y(556)); g.stroke(); g.beginPath(); g.arc(X(0),Y(556),100*q,0,7); g.stroke();
  g.fillStyle='#f1f5f1'; g.beginPath(); g.arc(X(0),Y(262),6*q,0,7); g.fill();
  const t=new T.CanvasTexture(k); t.anisotropy=8; const p=add(new T.PlaneGeometry(680,L),mat(0xffffff,{map:t,roughness:.8}),0,0,L/2+ZT,0); p.rotation.x=-Math.PI/2; }
function man(col,dk,vorn){ const g=PUPPE(col,dk,vorn); S.add(g); g.position.y=84; return g; }
function buffer(clamp,w){ const g=new T.Group(); const c=(r,w,m,x)=>{ const e=new T.Mesh(new T.CylinderGeometry(r,r,w,24),m); e.rotation.z=Math.PI/2; e.position.x=x; e.castShadow=true; g.add(e); };
  c(13.5,w||28,mat(0x141414,{roughness:.8}),0); if(clamp) c(11,10,steel(),-19*clamp); g.position.y=84; S.add(g); return g; }
function goal(){
  const gr=mat(0x55c43f,{roughness:.45}), dk=mat(0x14171b,{roughness:.7}), GH=165, D=108, RR=58, TT=128, top=mat(0x23272d,{roughness:.6});
  [-1,1].forEach(q=>{ add(new T.BoxGeometry(6,TT,20),gr,q*106,TT/2,-10); add(new T.BoxGeometry(4,TT+75,D),dk,q*105,TT/2-38,-D/2-6);
    add(new T.BoxGeometry(14,6,D+22),gr,q*110,TT+3,-D/2-8); add(new T.BoxGeometry(260,8,130),top,q*(117+130),TT-4,-65); });
  add(new T.BoxGeometry(234,6,16),gr,0,TT+3,-D-12); add(new T.BoxGeometry(754,8,90),top,0,TT-4,-D-65);
  add(new T.BoxGeometry(207,240,5),mat(0x2a3037,{roughness:.6}),0,20,-92.8,0).rotation.x=.3;              // schraege Rueckwand
  const r=add(new T.BoxGeometry(207,5,110),mat(0x363d45),0,-60,-55,0); r.rotation.set(-.16,0,-.12);          // Ruecklauf-Schraege
  add(new T.BoxGeometry(207,80,4),dk,0,-41,-4,0);
  const pr=[[-2,GH]]; for(let i=0;i<=14;i++){ const a=i/14*Math.PI/2; pr.push([-(D-RR)-RR*Math.sin(a),GH-RR+RR*Math.cos(a)]); } pr.push([-D,TT]);
  const glass=o=>new T.MeshStandardMaterial({color:0x202a30,transparent:true,opacity:o,roughness:.12,metalness:.1,side:T.DoubleSide,depthWrite:false});
  const pos=[], ix=[]; pr.forEach(([z,y])=>pos.push(-103,y,z,103,y,z)); for(let i=0;i<pr.length-1;i++){ const a=2*i; ix.push(a,a+1,a+2,a+1,a+3,a+2); }
  const hg=new T.BufferGeometry(); hg.setAttribute('position',new T.Float32BufferAttribute(pos,3)); hg.setIndex(ix); hg.computeVertexNormals();
  const hm=new T.Mesh(hg,glass(.42)); hm.renderOrder=3; S.add(hm);
  [-1,1].forEach(q=>{ const sh=new T.Shape(); sh.moveTo(-2,TT); pr.forEach(([z,y])=>sh.lineTo(z,y)); sh.lineTo(-2,TT);
    const e=new T.Mesh(new T.ShapeGeometry(sh),glass(.34)); e.rotation.y=-Math.PI/2; e.position.x=q*103; e.renderOrder=2; S.add(e);
    S.add(new T.Line(new T.BufferGeometry().setFromPoints(pr.map(([z,y])=>new T.Vector3(q*103,y,z))),new T.LineBasicMaterial({color:0xaebcc4,transparent:true,opacity:.85}))); });
  add(new T.BoxGeometry(207,2.5,2.5),mat(0xb9c6cd),0,GH,-2,0); }
function build(){
  renderer=new T.WebGLRenderer({canvas:cv3,antialias:true}); renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1)); renderer.setSize(cv3.width,cv3.height,false);
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
  S=scene=new T.Scene(); S.background=new T.Color(0x3b4650); S.fog=new T.Fog(0x3b4650,1100,2200);
  cam=camera=new T.PerspectiveCamera(44,cv3.width/cv3.height,5,4000);
  S.add(new T.HemisphereLight(0xdfeaf5,0x24352c,.6)); const k=new T.DirectionalLight(0xfff3e0,.78); k.position.set(170,620,420); k.target.position.set(0,0,150); S.add(k.target); k.castShadow=true; k.shadow.mapSize.set(1536,1536);
  Object.assign(k.shadow.camera,{left:-420,right:420,top:420,bottom:-420,near:50,far:1400}); k.shadow.radius=3; k.shadow.bias=-.0006; k.shadow.normalBias=2.5; S.add(k);
  pitch(); const tor=new T.Group(); S=tor; goal(); S=scene; tor.position.z=ZT; S.add(tor); const wall=mat(0xd9dcd8,{roughness:.8}), top=mat(0x23272d,{roughness:.6});
  [-1,1].forEach(q=>{ add(new T.BoxGeometry(26,130,806),wall,q*353,57,377); add(new T.BoxGeometry(46,8,806),top,q*363,124,377); add(new T.BoxGeometry(231,130,26),wall,q*224.5,57,ZT-13); });
  [-1,1].forEach(q=>{ FUGE(S,q*340,ZT,q*340,760,-q,0); FUGE(S,q*109,ZT,q*340,ZT,0,1); });                 // Gummifuge rundum bis ans Tor
  const st=steel(); [ZG,ZD,ZS].forEach(z=>{ add(new T.CylinderGeometry(8,8,960,22),st,0,84,z).rotation.z=Math.PI/2; });
  const G=[0x2fa84a,0x14642c,1], B=[0x2b3037,0x0c0e11,-1];          // Gruen schaut ins Feld, Schwarz zum Tor
  men.g=[man(...G)]; men.d=[man(...G),man(...G)]; men.s=[man(...B),man(...B),man(...B)];
  men.g[0].position.z=ZG; men.g[0].rotation.x=KG; men.d.forEach(m=>{ m.position.z=ZD; m.rotation.x=-KD; }); men.s.forEach(m=>m.position.z=ZS);
  bufs=[[buffer(-1),'g',-234.5,ZG],[buffer(1),'g',234.5,ZG],[buffer(0,23),'d',-27.5,ZD],[buffer(0,23),'d',259.5,ZD],[buffer(0,23),'s',-210.5,ZS],[buffer(0,23),'s',210.5,ZS]]; bufs.forEach(b=>b[0].position.z=b[3]);
  ballM=new T.Mesh(new T.SphereGeometry(BR,36,26),mat(0xf6f1e8,{roughness:.42})); ballM.castShadow=true; S.add(ballM);
  bahn=new T.Mesh(new T.CylinderGeometry(1.7,1.7,1,10,1,true),new T.MeshBasicMaterial({color:0xffd83a,transparent:true,opacity:0,depthWrite:false})); bahn.visible=false; bahn.renderOrder=4; S.add(bahn);
  glow=new T.PointLight(0x7dff66,0,95); glow.position.set(0,70,-60+ZT); S.add(glow);
  m={ball:ballM}; updCam(); }
const ECK=[[-122,0,ZT],[122,0,ZT],[-122,168,ZT],[122,168,ZT],[-122,132,ZT-130],[122,132,ZT-130],[-160,0,250],[160,0,250],[-110,84,300],[110,84,300],[0,0,330]].map(q=>new T.Vector3(...q));
function blickAuf(az,el){                                                          // Kamera 950 mm entfernt; Ausschnitt so, dass Tor und Schussbereich auf jedem Handy ganz drauf sind
  const r=Math.PI/180, D=950, d=[Math.sin(az*r)*Math.cos(el*r),Math.sin(el*r),Math.cos(az*r)*Math.cos(el*r)], t=[0,25,130]; let f=32;
  for(let k=0;k<14;k++){ cam.position.set(t[0]+d[0]*D,t[1]+d[1]*D,t[2]+d[2]*D); cam.lookAt(...t); cam.fov=f; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    let x0=9,x1=-9,y0=9,y1=-9; ECK.forEach(q=>{ const n=q.clone().project(cam); x0=Math.min(x0,n.x); x1=Math.max(x1,n.x); y0=Math.min(y0,n.y); y1=Math.max(y1,n.y); });
    const m=cam.matrixWorld.elements, h=Math.tan(f*r/2)*D, mx=(x0+x1)/2, my=(y0+y1)/2; for(let i=0;i<3;i++) t[i]+=m[i]*mx*h*cam.aspect+m[4+i]*my*h; f=2*Math.atan(Math.tan(f*r/2)*Math.max(x1-x0,y1-y0)/2/.95)/r; } }
function setCam(){ if(!cam) return; const v=VIEWS[V.view]||VIEWS.normal; if(v.az!=null) return blickAuf(v.az,v.el); const as=cam.aspect; cam.position.set(...v.p); cam.lookAt(...v.l);
  cam.fov=2*Math.atan(Math.tan(v.h*Math.PI/360)/Math.min(as,1.25))*180/Math.PI; cam.updateProjectionMatrix(); }

/* ---------- Ball nach dem Schuss ---------- */
const rnd=(a,b)=>a+Math.random()*(b-a);
function speed(){ return (typeof shotPx==='function'?shotPx():1150)>3000?8600:2100; }
function start(kind,x,man_,mvx){                                   // kind: tor | parade | pfosten
  const v=speed(), s={x,y:BR,z:0,vx:(ball.shotTan||0)*v,vy:0,vz:-v,t:0,goal:kind==='tor'};
  const refl=(nx,nz,e)=>{ const vn=s.vx*nx+s.vz*nz; if(vn<0){ s.vx-=(1+e)*vn*nx; s.vz-=(1+e)*vn*nz; } };
  if(kind==='tor'){ s.z=6; s.x=Math.max(-85,Math.min(85,x)); s.vx+=(s.x-x)*25; }
  else if(kind==='pfosten'){ const px=x<0?-102.5:102.5, nx=Math.max(-1,Math.min(1,(x-px)/BR)); s.z=ZT+Math.sqrt(Math.max(0,1-nx*nx))*BR+2; refl(nx,Math.sqrt(Math.max(.05,1-nx*nx)),.3); s.vz=Math.max(s.vz,.12*v); const w=rnd(500,1500)/Math.hypot(s.vx,s.vz); s.vx*=w; s.vz*=w; }
  else { const z0=man_==='g'?ZG-FZ:ZD+FD, px=mvx.x, dx=x-px, ax=Math.max(-11,Math.min(11,dx)), ox=dx-ax, nz=Math.sqrt(Math.max(.02,1-(ox/BR)*(ox/BR)));
    s.z=z0+7+nz*BR;
    // Figur schluckt fast alles: seitlich tropfen, langsam oder zuegig zurueck zur Dreierreihe (je weiter aussen getroffen, desto eher seitlich)
    const u=ox/BR, q=Math.random(), pS=.30+.45*Math.abs(u), dir=Math.abs(u)>.15?Math.sign(u):Math.abs(mvx.v)>150?Math.sign(mvx.v):(Math.random()<.5?-1:1);
    if(q<pS){ s.kind='seite'; s.vx=dir*rnd(160,560); s.vz=rnd(40,230); }
    else if(q<pS+(1-pS)*.4){ s.kind='zuegig'; s.vz=rnd(950,1500); s.vx=u*rnd(200,600)+rnd(-170,170); }
    else { s.kind='langsam'; s.vz=man_==='g'?rnd(600,880):rnd(450,700); s.vx=u*250+rnd(-120,120); }
    s.vx+=cl(mvx.v,-600,600)*.18; }
  V.sim=s; }
const N1=[0,-Math.sin(.3),Math.cos(.3)], N2=(()=>{ const a=[.12,.98,-.16], l=Math.hypot(...a); return a.map(q=>q/l); })();
function plane(s,n,c,gap,e,fr){ const d=(s.x-c[0])*n[0]+(s.y-c[1])*n[1]+(s.z-c[2])*n[2]-gap; if(d>=0) return; s.x-=d*n[0]; s.y-=d*n[1]; s.z-=d*n[2];
  const vn=s.vx*n[0]+s.vy*n[1]+s.vz*n[2]; if(vn<0){ const k=(1+(vn<-140?e:0))*vn; s.vx=(s.vx-k*n[0])*fr; s.vy=(s.vy-k*n[1])*fr; s.vz=(s.vz-k*n[2])*fr; } }
function step(s,h){
  s.t+=h;
  if(s.goal){ if(s.z<-8) s.vy-=9810*h; s.x+=s.vx*h; s.y+=s.vy*h; s.z+=s.vz*h;
    plane(s,N1,[0,20,-92.8],BR+2.5,.3,.97); plane(s,N2,[0,-60,-55],BR+2.5,.27,.995);
    if(s.z>-(BR+6)&&(s.vz>0)){ s.z=-(BR+6); s.vz*=-.35; } if(Math.abs(s.x)>85){ s.x=Math.sign(s.x)*85; s.vx*=-.35; } return; }
  s.x+=s.vx*h; s.z+=s.vz*h; const v=Math.hypot(s.vx,s.vz); if(v>0){ const k=Math.max(0,v-(750+.5*v)*h)/v; s.vx*=k; s.vz*=k; }
  if(Math.abs(s.x)>HALF-BR){ s.x=Math.sign(s.x)*(HALF-BR); s.vx*=-.62; } if(s.z<BR+ZT){ s.z=BR+ZT; s.vz=Math.abs(s.vz)*.6; } if(s.z>1100){ s.vz=s.vx=0; }
  const box=(px,pz,mv,e)=>{ const cx=Math.max(px-11,Math.min(px+11,s.x)), cz=Math.max(pz-7,Math.min(pz+7,s.z)); let nx=s.x-cx, nz=s.z-cz, d=Math.hypot(nx,nz); if(d>=BR) return;
    if(d<.01){ nx=0; nz=1; d=1; } nx/=d; nz/=d; s.x=cx+nx*BR; s.z=cz+nz*BR; const vn=(s.vx-mv)*nx+s.vz*nz; if(vn<0){ s.vx-=e*vn*nx; s.vz-=e*vn*nz; } };
  box(men.g[0].position.x,ZG-FZ,cl(V.vg*.4,-350,350),1.2); men.d.forEach(q=>box(q.position.x,ZD+FD,cl(V.vd*.4,-350,350),1.2));
  if(Math.abs(((V.ang+Math.PI)%(2*Math.PI))-Math.PI)<.5) men.s.forEach(q=>box(q.position.x,ZS,0,1.06)); }

/* ---------- Schuetze: klemmen, ziehen, eine Umdrehung ---------- */
const eas=u=>u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2, cl=(v,a,b)=>Math.max(a,Math.min(b,v));
function shooter(dt){
  const p=ball.phase, bx=mmx(ball.x), rest=mmx(restX);
  if(p==='slide'){
    if(V.phase!=='slide'){ V.el=0; V.T=Math.max(.02,window.__slideT?__slideT(Math.abs(ball.targetX-ball.slideFrom)):Math.abs(ball.targetX-ball.slideFrom)/sidePx()); V.sgn=Math.sign(ball.targetX-ball.slideFrom)||1; }
    // Ablauf wie im 240er-Video: Fuss rollt ueber den Ball auf die Zielseite, loest sich, Ball rollt allein weiter und etwas zur Stange zurueck, dann Umdrehung und Treffer
    /* Kurze Schuesse (Mitte) sind nur ein Kurbler: der Fuss bleibt am Ball und dreht, er faehrt nicht um ihn herum. Je weiter der Ball nach aussen rollt, desto mehr
       ueberholt ihn der Fuss. Gemessen am Finale Spredeman - Wohlgemuth: Mitte Fuss hoechstens gut 1 cm voraus, Ball rollt 3-4 mm zurueck; aussen 27 mm und 12-14 mm.
       Hat der Schuss eine lange echte Bahn (Ausholen, Tipper), beginnt das erst beim eigentlichen Rollen. */
    V.el+=dt; const bahn=!!window.__bahn, TR=bahn?Math.min(V.T,.15):V.T, el=V.el-(V.T-TR), ts=Math.min(.06,TR), pk=Math.max(.3,(TR-ts)/TR), u=cl(el/TR,0,1), ro=.55*pk;
    const weg=bahn?Math.abs(mmx(ball.targetX))*1.15:Math.abs(mmx(ball.targetX)-mmx(ball.slideFrom)), k0=cl((weg-35)/45,0,1), aus=k0*k0*(3-2*k0), lang=.2*cl(weg/30,0,1)+.8*aus, LM=(7+25*aus)*cl(weg/20,.15,1);
    if(bahn) V.sgn=Math.sign(window.__bahn)||1;
    V.sx=bx+V.sgn*LM*(u<ro?eas(u/ro):u<pk?1:1-eas((u-pk)/(1-pk)));
    V.zb=ZPIN+17*lang*eas(cl((u-.35)/.65,0,1)); V.hit=.557-.24*lang;
    const A=PIN+.55*(window.__hub||0)-.36*lang*eas(cl((u-ro)/(pk-ro),0,1));
    V.ang=A+(2*Math.PI+V.hit-A)*Math.pow(cl((el-(TR-ts))/ts,0,1),1.25); V.tHit=0; V.hitX=mmx(ball.targetX); if(window.__fuss!=null) V.sx=V.hitX=window.__fuss;
  } else if(p==='idle'||p==='hold'){ V.zb=ZPIN; V.ang=PIN+.55*(window.__hub||0); V.sx=window.__fuss!=null?window.__fuss:bx; V.tHit=9; }          // __fuss: Nico, Fuss und Ball getrennt          // __hub: Fuss kurz vom Ball (Tipp)
  else { V.tHit+=dt; const f=cl(V.tHit/.035,0,1), b=eas(cl((V.tHit-.5)/.4,0,1)); V.ang=2*Math.PI+(V.hit+.52*f)*(1-b)+PIN*b; 
    const s=V.sim;
    if(s&&!s.goal&&(V.nimm||(s.vz>250&&s.z+s.vz*s.vz/(1500+s.vz)>ZS-45))){                     // Ball kommt zurueck: Dreierreihe stellt sich davor und nimmt ihn an
      if(!V.nimm){ const x=s.x+s.vx*Math.min(.35,(ZS-24-s.z)/s.vz), o=[-183,0,183].reduce((a,c)=>Math.abs(x-c-V.sx)<Math.abs(x-a-V.sx)?c:a,0); V.nimm={x:cl(x-o,-118,118)}; }
      const fast=s.kind==='zuegig', w=eas(cl((V.tHit-(fast?.02:.05))/(fast?.07:.12),0,1)); V.ang=V.ang*(1-w)+2*Math.PI*w; V.sx+=cl(V.nimm.x-V.sx,-(fast?2000:1100)*dt,(fast?2000:1100)*dt); }
    else V.sx=V.hitX+(rest-V.hitX)*b; }
  if(p==='idle'||p==='slide'||p==='shoot'||p==='hold') V.nimm=null;
  V.phase=p; }
function pose(){ men.g[0].position.x=mmx(effGoalie()); const d=mmx(rodX+biasD); men.d[0].position.x=d; men.d[1].position.x=d+232;
  [-183,0,183].forEach((q,i)=>{ men.s[i].position.x=V.sx+q; men.s[i].rotation.x=V.ang; });
  const b={g:men.g[0].position.x,d,s:V.sx}; bufs.forEach(q=>q[0].position.x=b[q[1]]+q[2]); }
/* ---------- Fluglinie: vom Schuss bis Tor / Figur / Pfosten ---------- */
function linie(x0,z0,x1,z1){ const dx=x1-x0, dz=z1-z0, L=Math.hypot(dx,dz)||1; bahn.position.set((x0+x1)/2,BR,(z0+z1)/2); bahn.scale.set(1,L,1);
  bahn.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx/L,0,dz/L)); V.bahn={x0,z0,x1,z1}; }
function render(){
  if(!renderer) init3d();
  const now=performance.now(), dt=Math.min(.05,Math.max(0,(now-(V.last||now))/1000)); V.last=now;
  const was=V.phase; if(!paused||ball.phase==='idle') shooter(dt);
  const g=mmx(effGoalie()), d=mmx(rodX+biasD); if(dt>0){ V.vg=cl((g-V.prev.g)/dt,-2500,2500); V.vd=cl((d-V.prev.d)/dt,-2500,2500); } V.prev={g,d}; pose();
  const p=ball.phase, bx=mmx(ball.x);
  if(p==='idle'||p==='slide'||p==='hold'){ V.sim=null; V.ab=null; ballM.position.set(bx,BR,V.zb); ballM.visible=true; }
  else if(p==='shoot'){ const u=cl((yBar-ball.y)/(yBar-yGoalie),0,1); ballM.position.set(bx,BR,V.zb+(24-V.zb)*u); if(!V.ab) V.ab=[mmx(ball.targetX),V.zb]; }
  else { if(!V.sim){ if(ball.result==='save'){ if(ball.posted) start('pfosten',bx);
          else { const dd=Math.min(Math.abs(bx-d),Math.abs(bx-d-232)), byD=ball.y>=yDef-1; const px=byD?(Math.abs(bx-d)<Math.abs(bx-d-232)?d:d+232):g; start('parade',bx,byD?'d':'g',{x:px,v:byD?V.vd:V.vg}); } }
        else start('tor',bx); if(V.ab) linie(V.ab[0],V.ab[1],V.sim.goal?bx:V.sim.x,V.sim.goal?ZT-12:V.sim.z); }
    const s=V.sim, n=Math.max(1,Math.ceil(dt/.0012)); for(let i=0;i<n&&!paused;i++) step(s,dt/n);
    ballM.position.set(s.x,s.y,s.goal?s.z+ZT:s.z); ballM.visible=!(s.goal&&s.t>.4&&(s.x>78||s.t>1.1)); }
  const zeig=V.sim&&V.bahn, o=bahn.material; o.opacity=zeig?.6:p==='slide'||p==='shoot'?0:Math.max(0,o.opacity-dt*1.1); bahn.visible=o.opacity>.01; if(p==='slide'||p==='shoot') V.bahn=null;
  glow.intensity=(ball.result==='goal'&&V.sim)?Math.max(0,.7*(1-V.sim.t/.7)):0; if(V.sim) glow.position.x=V.sim.x;
  renderer.render(S,cam); }
init3d=build; render3d=render; updCam=setCam; apply3D=applyGfxMode=rebuildPitch=applyLights=function(){};
return Object.assign(V,{VIEWS,_t:{start,step,shooter,pose,pin(a,z){ PIN=a; ZPIN=V.zb=z; },cam:()=>cam,blickAuf},setView(v){ V.view=v; setCam(); },resize(w,h){ const pr=Math.min(2,window.devicePixelRatio||1); if(!renderer) init3d(); renderer.setPixelRatio(pr); renderer.setSize(w,h,false); cam.aspect=w/h; updCam(); }});
})();

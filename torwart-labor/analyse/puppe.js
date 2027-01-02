/* =====================================================================
   COLINS PUPPE (eigener Entwurf, Bild vom 1.1.2027) als 3D-Modell. Masse in mm, Stangenachse = Ursprung, x = Stange, +z = Blickrichtung.
   Fuss genau 22 mm breit, Unterkante -79,5, damit Bild und Rechnung zusammenpassen.
   ===================================================================== */
window.PUPPE=(function(){
'use strict';
const T=THREE, V3=(x,y,z)=>new T.Vector3(x,y,z);
/* Koerper aus Querschnitten: [y, halbe Breite, halbe Tiefe, Ecken (2 = oval, hoeher = eckiger), Versatz z] */
function loft(R,n){ n=n||26; const P=[],I=[]; R.forEach(([y,a,b,e,oz])=>{ for(let k=0;k<=n;k++){ const w=k/n*2*Math.PI,c=Math.cos(w),s=Math.sin(w),q=2/(e||2); P.push(a*Math.sign(c)*Math.pow(Math.abs(c),q),y,b*Math.sign(s)*Math.pow(Math.abs(s),q)+(oz||0)); } });
  for(let i=0;i<R.length-1;i++) for(let k=0;k<n;k++){ const a=i*(n+1)+k,b=a+n+1; I.push(a,b,a+1,b,b+1,a+1); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals();
  const N=g.attributes.normal, t=V3(); R.forEach((_,i)=>{ const a=i*(n+1),b=a+n; t.set(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize(); N.setXYZ(a,t.x,t.y,t.z); N.setXYZ(b,t.x,t.y,t.z); }); return g; }
/* Ring/Kante mit gerundetem Rand: Querschnittsliste von y0 bis y1 */
const band=(y0,y1,a,b,e,oz,r)=>{ r=r||.8; const o=[]; o.push([y0,a-r*2,b-r*2,e,oz]); for(let i=0;i<=2;i++){ const w=i/2*Math.PI/2; o.push([y0+r*(1-Math.sin(w)),a-r*(1-Math.sin(w)),b-r*(1-Math.sin(w)),e,oz]); o[o.length-1][0]=y0+r*(1-Math.cos(w)); o[o.length-1][1]=a-r+r*Math.sin(w); o[o.length-1][2]=b-r+r*Math.sin(w); }
  for(let i=0;i<=2;i++){ const w=i/2*Math.PI/2; o.push([y1-r*(1-Math.sin(w)),a-r+r*Math.cos(w),b-r+r*Math.cos(w),e,oz]); } o.push([y1,a-r*2,b-r*2,e,oz]); return loft(o); };
const rohr=(pts,r,seg)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V3(...p))),Math.max(4,Math.round((seg||20)*.55)),r,5,false);
const ei=(x,y,z,a,b,c)=>{ const g=new T.SphereGeometry(1,12,8); g.scale(a,b,c); g.translate(x,y,z); return g; };
/* Kopf: Halbachsen in Hoehe y, damit Augen, Mund usw. genau auf der Haut sitzen */
const KOPF=[[11.3,4.6,5],[12.4,6.9,7.3],[14.2,8.5,9],[17,9.9,10.2],[20,10.7,10.9],[24,11.2,11.3],[28,11.3,11.4],[32,11.2,11.3],[35,10.4,10.6]];
const haut=(x,y,d)=>{ let i=0; while(i<KOPF.length-2&&KOPF[i+1][0]<y) i++; const p=KOPF[i],q=KOPF[i+1],u=(y-p[0])/(q[0]-p[0]),a=p[1]+(q[1]-p[1])*u,b=p[2]+(q[2]-p[2])*u; return b*Math.pow(Math.max(0,1-Math.pow(Math.abs(x/a),2.25)),1/2.25)+(d||0); };
const auf=(L,d)=>L.map(([x,y])=>[x,y,haut(x,y,d)]);
function teile(){
  const A=[], D=[], a=(g)=>A.push(g), d=(g)=>D.push(g);
  /* Fuss: Keil mit Querrillen vorn, unten zum Ballen gerundet */
  const s=new T.Shape(); s.moveTo(-5.4,-58.6); s.lineTo(5.6,-58.6); const n=12; for(let i=0;i<n;i++){ const y0=-59.6-i*13.2/n,y1=-59.6-(i+.5)*13.2/n,z=6+i/n*1.3; s.lineTo(z,y0); s.lineTo(z,y1+.12); s.lineTo(z-.42,y1); s.lineTo(z-.42,y1-13.2/n*.4); }
  s.lineTo(7.3,-72.9); s.quadraticCurveTo(7.2,-77.6,2.6,-79.1); s.quadraticCurveTo(-.5,-79.9,-3.4,-79.1); s.quadraticCurveTo(-6.9,-77.8,-6.8,-74); s.lineTo(-5.4,-58.6);
  const f=new T.ExtrudeGeometry(s,{depth:20.4,bevelEnabled:true,bevelThickness:.8,bevelSize:.5,bevelOffset:-.5,bevelSegments:1,curveSegments:4}); f.translate(0,0,-10.2); f.rotateY(-Math.PI/2); f.scale(-1,1,1); kehr(f); a(f);
  /* Beine mit Stutzen */
  [-1,1].forEach(q=>{ const x=q*4.85, g=loft([[-60,4,4.3],[-52,4.2,4.5],[-44,4.55,4.8],[-36,4.8,5]],16); g.translate(x,0,0); a(g); const b=band(-50.8,-47,5.05,5.35,2.1,0,.7); b.translate(x,0,0); a(b); });
  /* Hose: oben eins, unten zwei Beine */
  [-1,1].forEach(q=>{ const g=loft([[-41,3.9,4.2,2.4],[-41,5.6,6,2.4],[-40.4,6.05,6.5,2.4],[-36,6.1,6.7,2.4],[-29,6.1,7,2.4],[-25,6,7,2.4]],20); g.translate(q*5.55,0,0); a(g); });
  a(loft([[-34.5,.6,4.2,2.2],[-33.4,2,5.4,2.2],[-31.6,4,6.3,2.3],[-29.6,6.5,6.95,2.5],[-27.4,10.6,7.25,2.8],[-24.5,11.9,7.35,2.8],[-20,12,7.6,2.8]]));
  /* Saum vom Trikot */
  a(band(-23.6,-18.6,13.5,9.1,2.9,0,1.1));
  /* Oberkoerper */
  a(loft([[-21,11.7,7.8,2.8],[-16,12,8.4,2.8],[-11,12.5,9.3,2.7],[-6,13.1,10.3,2.6],[-1,13.5,10.9,2.5],[3,13.3,10.8,2.4],[6.5,12.2,10,2.3],[9.2,10,8.7,2.2],[11,7.3,7.2,2.1],[12.2,4.9,5.4,2]]));
  /* Aermel = Huelse um die Stange, mit offenem Loch */
  const h=new T.LatheGeometry([[8.3,-15.4],[8.9,-15.9],[12,-15.9],[13,-15.5],[13.4,-14.6],[13.45,-12.6],[13,-10.6],[11.6,-8.4],[9.9,-6],[9,0],[9.9,6],[11.6,8.4],[13,10.6],[13.45,12.6],[13.4,14.6],[13,15.5],[12,15.9],[8.9,15.9],[8.3,15.4]].map(p=>new T.Vector2(p[0],p[1])),28); h.rotateZ(Math.PI/2); a(h);
  const hi=new T.CylinderGeometry(8.3,8.3,31,24,1,true); hi.rotateZ(Math.PI/2); hi.scale(1,1,1); kehr(hi); d(hi);
  /* Hals und V-Ausschnitt */
  a(loft([[8,5.2,5.4],[11,4.9,5.1],[14,5.2,5.4]],18));
  a(rohr([[-6.6,11.7,-1.5],[-5.9,10.9,4],[-3.5,8.2,8.6],[0,3.1,10.9],[3.5,8.2,8.6],[5.9,10.9,4],[6.6,11.7,-1.5]],1.15,34)); a(rohr([[-6.4,11.4,-1.5],[-4.6,11.8,-5.2],[0,12,-7],[4.6,11.8,-5.2],[6.4,11.4,-1.5]],1.05,20));
  /* Kopf */
  a(loft([[10.9,2.5,2.6],...KOPF.map(k=>[k[0],k[1],k[2],2.25])],30));
  [-1,1].forEach(q=>{ a(ei(q*4.1,25.4,haut(4.1,25.4,-.15),1.45,1.7,.95)); a(rohr(auf([[q*2.3,28.6],[q*4.1,29.4],[q*6.1,28.5]],.15),.62,10));
    const o=new T.CylinderGeometry(3.5,3.9,2.1,16); o.rotateZ(Math.PI/2*-q); o.scale(1,1.12,1); o.translate(q*11.9,23.4,-.6); a(o); a(rohr([[q*11.2,26.6,.8],[q*11.2,29,2.2],[q*11.1,31.2,2.4]],.75,8)); });
  /* Nase: Keil */
  { const g=new T.BufferGeometry(), y0=26.2,y1=20.3,z0=haut(0,26,-.4),z1=haut(0,20.5,-.4), P=[[-.75,y0,z0],[.75,y0,z0],[-2,y1,z1],[2,y1,z1],[-.5,y0-.2,z0+.9],[.5,y0-.2,z0+.9],[-1.1,y1+.8,z1+3.1],[1.1,y1+.8,z1+3.1]], F=[[0,2,6],[0,6,4],[1,5,7],[1,7,3],[4,6,7],[4,7,5],[2,3,7],[2,7,6],[0,4,5],[0,5,1]]; const q=[]; F.forEach(t=>t.forEach(i=>q.push(...P[i]))); g.setAttribute('position',new T.Float32BufferAttribute(q,3)); g.computeVertexNormals(); a(g); }
  /* Mund: dunkle Sichel mit Unterlippe, ein Mundwinkel etwas hoeher */
  d(rohr(auf([[-4.6,19],[-2.6,17.3],[0,16.6],[2.7,17.1],[4.9,18.7]],-.1),.78,22)); a(rohr(auf([[-3.9,17.2],[-2,15.8],[0,15.3],[2,15.7],[4,17]],-.25),.6,20));
  /* Kappe, verkehrt herum: Rand vorn hoeher, Schirm hinten */
  const kipp=g=>{ g.translate(0,-31,0); g.rotateX(-.13); g.translate(0,31,0); return g; };
  a(kipp(loft([[28.9,11.2,11.4,2.2],[28.9,12.1,12.4,2.2],[29.3,12.55,12.9,2.2],[30.4,12.6,12.95,2.2],[32.5,12.4,12.7,2.15],[35.4,11.5,11.8,2.1],[38.2,9.7,10,2],[40.4,7.2,7.4,2],[41.9,4.3,4.4,2],[42.6,1.8,1.8,2],[42.75,.01,.01,2]],32)));
  const naht=w=>{ const L=[]; for(let i=0;i<=12;i++){ const u=i/12, y=30.2+12.6*Math.sin(u*Math.PI/2), r=12.75*Math.cos(u*Math.PI/2); L.push([r*Math.cos(w),y,r*Math.sin(w)*1.02]); } return rohr(L,.26,24); }; [0,1,2,3,4,5].forEach(i=>a(kipp(naht((i+.0)*Math.PI/3)))); a(kipp(ei(0,42.7,0,1.3,.6,1.3)));
  /* Oeffnung vorn mit Verschluss */
  { const L=[]; for(let i=0;i<=14;i++){ const w=i/14*Math.PI, x=4.2*Math.cos(w), y=30.9+4.9*Math.sin(w); const u=Math.asin(Math.min(1,(y-30.2)/12.6)), R=12.95*Math.cos(u); L.push([x,y,Math.sqrt(Math.max(0,R*R-x*x))*1.01]); } a(kipp(rohr(L,.5,26)));
    const P=[],I=[]; L.forEach(([x,y,z])=>P.push(x*.93,y-.2,z+.22,x*.93,31,Math.sqrt(12.95*12.95-x*x)*1.005+.3)); for(let i=0;i<L.length-1;i++) I.push(2*i,2*i+2,2*i+1,2*i+1,2*i+2,2*i+3); const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); d(kipp(g)); }
  /* Schirm hinten, nach unten gewoelbt */
  { const P=[],I=[],nu=12,nv=4; for(const o of [0,1]) for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const w=(i/nu-.5)*2.15, u=j/nv, r=12+u*(11.2*Math.pow(Math.cos(w*.82),.7)), x=Math.sin(w)*12.1*(1+u*.06), z=-(Math.cos(w)*12+u*11.4*Math.pow(Math.max(0,Math.cos(w*1.42)),.6)); P.push(x,30.3-u*3.9-2.5*(x/12)*(x/12)*u-o*1.15*(1-.35*u),z); }
    const m=(nu+1)*(nv+1); for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const q=j*(nu+1)+i; I.push(q,q+1,q+nu+1,q+1,q+nu+2,q+nu+1); const t=q+m; I.push(t,t+nu+1,t+1,t+1,t+nu+1,t+nu+2); } for(let i=0;i<nu;i++){ const q=nv*(nu+1)+i; I.push(q,q+1,q+m,q+1,q+m+1,q+m); } for(let j=0;j<nv;j++) for(const i of [0,nu]){ const q=j*(nu+1)+i, r=q+nu+1; i?I.push(q,q+m,r,r,q+m,r+m):I.push(q,r,q+m,r,r+m,q+m); }
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); g._beid=1; a(kipp(g)); }
  return [eins(A),eins(D)]; }
/* Dreiecke umdrehen */
function kehr(g){ const q=g.index; if(q){ for(let i=0;i<q.count;i+=3){ const t=q.getX(i); q.setX(i,q.getX(i+1)); q.setX(i+1,t); } } else for(const k in g.attributes){ const A=g.attributes[k],n=A.itemSize,a=A.array; for(let i=0;i<A.count;i+=3) for(let j=0;j<n;j++){ const t=a[i*n+j]; a[i*n+j]=a[(i+1)*n+j]; a[(i+1)*n+j]=t; } } g.computeVertexNormals(); }
/* alles zu einem Netz */
function eins(L){ const P=[],N=[]; L.forEach(g=>{ const h=g.index?g.toNonIndexed():g; P.push(h.attributes.position.array); N.push(h.attributes.normal.array); }); const n=P.reduce((s,a)=>s+a.length,0), p=new Float32Array(n), q=new Float32Array(n); let o=0; P.forEach((a,i)=>{ p.set(a,o); q.set(N[i],o); o+=a.length; }); const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(p,3)); g.setAttribute('normal',new T.BufferAttribute(q,3)); return g; }
let G=null;
/* farbe = Plastik, dunkel = Vertiefungen; vorn: +1 schaut ins Feld (+z), -1 zum Tor */
return function(farbe,dunkel,vorn){ if(!G) G=teile(); const g=new T.Group(); [[G[0],farbe,.36],[G[1],dunkel,.6]].forEach(([geo,c,r])=>{ const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:r,metalness:.04,side:T.DoubleSide})); m.castShadow=c===farbe; m.receiveShadow=true; if(vorn<0) m.rotation.y=Math.PI; g.add(m); }); return g; };
})();
/* =====================================================================
   GUMMIFUGE (Colin, 2.1.2027): dunkelweisse Silikonfuge rund ums Feld bis zum Tor, 4,3 mm hoch und breit, rund ausgestrichen. Nur Optik.
   FUGE(szene, x0,z0, x1,z1, nx,nz): von Punkt 0 nach 1 an der Wand entlang, n zeigt ins Feld.
   ===================================================================== */
window.FUGE=(function(){ const T=THREE, G=4.3; let M=null; const R=[]; for(let i=0;i<=8;i++){ const w=i/8*Math.PI/2, c=.35; const ka=1-Math.sin(w), kh=1-Math.cos(w), ga=1-i/8, gh=i/8; R.push([G*(c*ga+(1-c)*ka), G*(c*gh+(1-c)*kh)]); }   // zwischen gerader Kante und Hohlkehle
  return function(S,x0,z0,x1,z1,nx,nz){ M=M||new T.MeshStandardMaterial({color:0xaeaa9c,roughness:.5,metalness:0,side:T.DoubleSide}); const P=[],I=[]; R.forEach(([a,h])=>P.push(x0+nx*a,h+.15,z0+nz*a,x1+nx*a,h+.15,z1+nz*a)); for(let i=0;i<R.length-1;i++){ const k=2*i; I.push(k,k+1,k+2,k+1,k+3,k+2); }
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); const m=new T.Mesh(g,M); m.receiveShadow=true; S.add(m); return m; }; })();

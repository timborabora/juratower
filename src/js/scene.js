/* ================= 3D: Grundgerüst ================= */
const stage=$('stage'),labelsEl=$('labels');
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
stage.prepend(renderer.domElement);
const scene=new THREE.Scene();
// Größerer Turm: Räume sind 1,4-mal so breit, Personen und Möbel behalten ihre Größe
const WS=1.4,FR=37*WS,cam=new THREE.OrthographicCamera(-1,1,1,-1,-300,400);
const target=new THREE.Vector3(0,-3,0),camOff=new THREE.Vector3(30,30,30);
const placeCam=()=>{cam.position.copy(target).add(camOff);cam.lookAt(target)};
const hemi=new THREE.HemisphereLight(0xfdfcfa,0x8a847c,.62);scene.add(hemi);scene.add(cam);
const sun=new THREE.DirectionalLight(0xfff4e6,.58);sun.position.set(14,30,8);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31});sun.shadow.bias=-.0006;scene.add(sun);scene.add(sun.target);
// Aktivität: bei Interaktion volle Bildrate, sonst sparsam
let lastAct=0,shadowDirty=true;const poke=()=>{lastAct=performance.now()};const dirtyShadow=()=>{shadowDirty=true};
const topF=new THREE.Group();scene.add(topF);          // oberste, aktive Etage
const furn=new THREE.Group();topF.add(furn);topF.scale.set(WS,1,WS);           // Einrichtung
const site=new THREE.Group();topF.add(site);           // Rohbau für gesperrte Etagen
const tower=new THREE.Group();scene.add(tower);tower.scale.set(WS,1,WS);       // dunkle Etagen darunter
const M=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
const B=c=>new THREE.MeshBasicMaterial({color:c});
const bulbM=B(0xd9d5cf),roomLights=[],litMats=[];
const GL=new THREE.MeshLambertMaterial({color:0xb9d3ee,transparent:true,opacity:.26,depthWrite:false});
function box(w,h,d,mat,x,y,z,p=furn,shadow=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=shadow;p.add(m);return m}
const H=15; // halbe Kantenlänge der Etage
// Quader mit runden Ecken in der Draufsicht (für Etagen, Teppiche, Kern)
// Abgerundeter Quader mit weichen Normalen an den Rundungen und harten Kanten zu Deckel und Boden
const rgeoCache=new Map();
function roundedBoxGeo(w,h,d,r,seg=16){const key=[w,h,d,r,seg].join('|');if(rgeoCache.has(key))return rgeoCache.get(key);
  const hw=w/2,hd=d/2,hh=h/2;r=Math.max(.001,Math.min(r,hw-.001,hd-.001));
  const C=[[hw-r,hd-r,0],[-hw+r,hd-r,.5],[-hw+r,-hd+r,1],[hw-r,-hd+r,1.5]],ring=[];
  C.forEach(([cx,cz,a0])=>{for(let k=0;k<=seg;k++){const a=(a0+k/seg*.5)*Math.PI,nx=Math.cos(a),nz=Math.sin(a);ring.push([cx+nx*r,cz+nz*r,nx,nz])}});
  const pos=[],nor=[],idx=[],n=ring.length;
  ring.forEach(([x,z,nx,nz])=>{pos.push(x,hh,z,x,-hh,z);nor.push(nx,0,nz,nx,0,nz)});
  for(let i=0;i<n;i++){const j=(i+1)%n,a=2*i,b=2*i+1,c=2*j,e=2*j+1;idx.push(a,c,b,b,c,e)}
  const tri=THREE.ShapeUtils.triangulateShape(ring.map(q=>new THREE.Vector2(q[0],q[1])),[]);
  [[hh,1],[-hh,-1]].forEach(([y,ny])=>{const o=pos.length/3;ring.forEach(([x,z])=>{pos.push(x,y,z);nor.push(0,ny,0)});tri.forEach(t=>idx.push(o+t[0],o+t[1],o+t[2]))});
  // Dreiecke so drehen, dass sie zur Normalen zeigen
  const P=i=>new THREE.Vector3(pos[3*i],pos[3*i+1],pos[3*i+2]),Nn=i=>new THREE.Vector3(nor[3*i],nor[3*i+1],nor[3*i+2]);
  for(let t=0;t<idx.length;t+=3){const A=P(idx[t]),Bv=P(idx[t+1]),Cv=P(idx[t+2]),f=new THREE.Vector3().subVectors(Bv,A).cross(new THREE.Vector3().subVectors(Cv,A));
    if(f.dot(Nn(idx[t]).add(Nn(idx[t+1])).add(Nn(idx[t+2])))<0){const q=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=q}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);
  g.computeBoundingSphere();rgeoCache.set(key,g);return g}
function rbox(w,h,d,r,mat,x,y,z,p=furn,shadow=true){
  const m=new THREE.Mesh(roundedBoxGeo(w,h,d,r,r>1.5?20:12),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=shadow;p.add(m);return m}
// Flache Platte mit eigenem Radius je Ecke; rad(sx,sz) liefert den Radius der Ecke in Richtung (sx,sz)
function rrPath(P,w,d,rad){const u0=-w/2,u1=w/2,v0=-d/2,v1=d/2,q=(sx,sz)=>Math.max(.02,Math.min(rad(sx,sz),w/2-.01,d/2-.01));
  const bl=q(-1,1),br=q(1,1),tr=q(1,-1),tl=q(-1,-1);
  P.moveTo(u0+bl,v0);P.lineTo(u1-br,v0);P.absarc(u1-br,v0+br,br,-Math.PI/2,0,false);P.lineTo(u1,v1-tr);P.absarc(u1-tr,v1-tr,tr,0,Math.PI/2,false);
  P.lineTo(u0+tl,v1);P.absarc(u0+tl,v1-tl,tl,Math.PI/2,Math.PI,false);P.lineTo(u0,v0+bl);P.absarc(u0+bl,v0+bl,bl,Math.PI,Math.PI*1.5,false);return P}
function rrFlat(w,d,h,rad,mat,x,y,z,p=furn,hole=null){const sh=rrPath(new THREE.Shape(),w,d,rad);
  if(hole)sh.holes.push(rrPath(new THREE.Path(),hole.w,hole.d,hole.rad));
  const g=new THREE.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false,curveSegments:14});g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,mat);m.position.set(x,y-h/2,z);m.receiveShadow=true;p.add(m);return m}
function arc(r,h,mat,cx,y,cz,theta,p=furn){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,32,1,true,theta,Math.PI/2),mat);m.position.set(cx,y,cz);p.add(m);return m}
const RC=2.6; // Eckenradius der Etage

/* --- Boden der obersten Etage --- */
rbox(30.6,.5,30.6,RC,M(0xcfcbc5),0,-.25,0,topF);
rbox(30,.04,30,RC-.3,M(0xe4e1dc),0,.02,0,furn,false);
ZONES.forEach(z=>{z.col=new THREE.Color(z.c);z.floorMat=M(z.id==='chef'?0xefe4d2:z.col.clone().lerp(new THREE.Color(0xe9e6e1),.34),{emissive:0x000000});const sx=Math.sign(z.x),sz=Math.sign(z.z);rrFlat(11.8,11.8,.05,(a,b)=>a===sx&&b===sz?2.2:1.2,z.floorMat,z.x,.05,z.z)});

/* --- Außenwände: hinten Glasfassade, vorne Brüstung --- */
const facM=M(0xd3cfc9),winGlow=B(0xb7cbe0),frameM=M(0x8f8a84);
// Gleiche Höhe wie die Glaswände innen (Oberkante 2,55); links eine Öffnung für den Aufzug
const WH=2.55,DG=1.15;
box(25.6,WH,.4,facM,0,WH/2,-H-.2);
[[-12.8,-DG],[DG,12.8]].forEach(([a,b])=>{box(.4,WH,b-a,facM,-H-.2,WH/2,(a+b)/2)});box(.4,.25,DG*2,facM,-H-.2,WH-.125,0);
{const fm=facM.clone();fm.side=THREE.DoubleSide;const cx=-H+RC-.3;
 // Rundung mit Fenster: Brüstung unten, Glas in der Mitte, Sturz oben, dazu zwei Sprossen
 arc(RC+.1,.5,fm,cx,.25,cx,Math.PI);arc(RC+.1,.17,fm,cx,WH-.085,cx,Math.PI);
 const wg=winGlow.clone();wg.side=THREE.DoubleSide;arc(RC+.06,1.88,wg,cx,1.44,cx,Math.PI);
 [Math.PI*1.17,Math.PI*1.33].forEach(t=>{box(.12,1.9,.12,frameM,cx+Math.sin(t)*(RC+.02),1.44,cx+Math.cos(t)*(RC+.02))})}
for(let i=-10.4;i<=10.4;i+=2.6){box(2.1,1.88,.06,winGlow,i,1.44,-H+.02,furn,false);if(Math.abs(i)>1)box(.06,1.88,2.1,winGlow,-H+.02,1.44,i,furn,false)}
box(25.6,.14,.42,frameM,0,WH+.07,-H-.2);box(.42,.14,25.6,frameM,-H-.2,WH+.07,0);
for(let i=-11.7;i<=11.8;i+=2.6){box(.12,1.98,.12,frameM,i,1.44,-H+.08);box(.12,1.98,.12,frameM,-H+.08,1.44,i)}
box(25.6,.1,.34,frameM,0,.48,-H+.14);[[-12.8,-DG],[DG,12.8]].forEach(([a,b])=>box(.34,.1,b-a,frameM,-H+.14,.48,(a+b)/2));
const rail=new THREE.MeshLambertMaterial({color:0xbfd6ff,transparent:true,opacity:.18,depthWrite:false});
box(25.6,.9,.06,rail,0,.5,H,furn,false);box(.06,.9,25.6,rail,H,.5,0,furn,false);
{const rm=rail.clone();rm.side=THREE.DoubleSide;arc(RC-.2,.9,rm,H-RC+.2,.5,H-RC+.2,0);arc(RC-.2,.9,rm,H-RC+.2,.5,-H+RC-.2,Math.PI/2);arc(RC-.2,.9,rm,-H+RC-.2,.5,H-RC+.2,Math.PI*1.5)}
box(25.6,.06,.1,frameM,0,.97,H);box(.1,.06,25.6,frameM,H,.97,0);

/* --- Raumwände aus Glas mit Türen --- */
function wallX(x,z0,z1,door,gm=GL){ // Wand entlang z bei festem x
  const segs=door?[[z0,(z0+z1)/2-1.2],[(z0+z1)/2+1.2,z1]]:[[z0,z1]];
  segs.forEach(([a,b])=>{const L=b-a,c=(a+b)/2;box(.16,.35,L,frameM,x,.2,c);box(.06,2.1,L,gm,x,1.4,c,furn,false);box(.16,.1,L,frameM,x,2.5,c)})}
function wallZ(z,x0,x1,door,gm=GL){
  const segs=door?[[x0,(x0+x1)/2-1.2],[(x0+x1)/2+1.2,x1]]:[[x0,x1]];
  segs.forEach(([a,b])=>{const L=b-a,c=(a+b)/2;box(L,.35,.16,frameM,c,.2,z);box(L,2.1,.06,gm,c,1.4,z,furn,false);box(L,.1,.16,frameM,c,2.5,z)})}
// Glastür-Flügel: Rahmen, Glas und Griffstange, leicht geöffnet zum Flur hin
const doorGlass=new THREE.MeshLambertMaterial({color:0xdbeafe,transparent:true,opacity:.34,depthWrite:false}),doorFrame=M(0x8f8a84),doorBar=M(0xb8bcc4);
const doors=[];
function doorLeaf(x,z,ry,rOpen){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;g.userData.arch=true;furn.add(g);doors.push({g,x,z,r0:ry,r1:rOpen,k:0});
  box(.05,2.1,1.12,doorGlass,0,1.35,.58,g,false);box(.08,2.35,.06,doorFrame,0,1.27,.04,g);box(.08,2.35,.06,doorFrame,0,1.27,1.12,g);box(.08,.06,1.14,doorFrame,0,2.42,.58,g);box(.08,.12,1.14,doorFrame,0,.24,.58,g);
  box(.04,.9,.04,doorBar,.07,1.2,.95,g);box(.04,.9,.04,doorBar,-.07,1.2,.95,g);return g}
const OPEN=1.05;
ZONES.forEach(z=>{const sx=Math.sign(z.x),sz=Math.sign(z.z);
  z.glass=GL.clone();z.glass.color=z.col.clone().lerp(new THREE.Color(0xffffff),.35);z.glass.opacity=.3;
  wallX(sx*3,sz<0?-H:3,sz<0?-3:H,true,z.glass);wallZ(sz*3,sx<0?-H:3,sx<0?-3:H,true,z.glass);
  {const cz=sz*9,cx=sx*9;doorLeaf(sx*3,cz-1.2,0,-sx*OPEN);doorLeaf(sx*3,cz+1.2,Math.PI,Math.PI+sx*OPEN);
   doorLeaf(cx-1.2,sz*3,Math.PI/2,Math.PI/2+sz*OPEN);doorLeaf(cx+1.2,sz*3,-Math.PI/2,-Math.PI/2-sz*OPEN)}
  [-1.2,1.2].forEach(o=>{box(.14,2.55,.14,frameM,sx*3,1.275,sz*9+o);box(.14,2.55,.14,frameM,sx*9+o,1.275,sz*3)});
  box(.18,.1,2.54,frameM,sx*3,2.5,sz*9);box(2.54,.1,.18,frameM,sx*9,2.5,sz*3);
  if(z.id!=='chef'){z.carpetMat=M(z.col.clone().lerp(new THREE.Color(0xe9e6e1),.25));rrFlat(8.6,8.6,.03,(a,b)=>a===sx&&b===sz?1.6:1.1,z.carpetMat,z.x,.09,z.z)}});

/* --- Gebietsmarkierung: leuchtender Rand, Schriftzug am Boden, Lernstand-Balken --- */
function floorText(txt,col){const c=document.createElement('canvas');c.width=1024;c.height=200;const x=c.getContext('2d');
  x.font='700 118px Geist, sans-serif';x.textAlign='center';x.textBaseline='middle';
  if('letterSpacing' in x)x.letterSpacing='14px';x.fillStyle=col;x.fillText(txt.toUpperCase(),512,104);
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
LAW.forEach(z=>{const sx=Math.sign(z.x),sz=Math.sign(z.z),e=5.75;
  z.rimMat=new THREE.MeshBasicMaterial({color:z.col.clone()});
  rrFlat(2*e+.12,2*e+.12,.04,(a,b)=>a===sx&&b===sz?2.11:.9,z.rimMat,z.x,.1,z.z,furn,{w:2*e-.12,d:2*e-.12,rad:(a,b)=>a===sx&&b===sz?1.99:.78});
  const tx=floorText(z.name==='Öffentliches Recht'?'Öff. Recht':z.name,'#'+z.col.clone().multiplyScalar(.62).getHexString());
  const tm=new THREE.Mesh(new THREE.PlaneGeometry(7.4,1.45),new THREE.MeshBasicMaterial({map:tx,transparent:true,opacity:.62,depthWrite:false}));
  tm.rotation.set(-Math.PI/2,0,Math.PI/4);tm.position.set(z.x+sx*.4,.11,z.z+sz*.4);furn.add(tm);z.textMesh=tm;
  // Balken entlang der vorderen Raumkante (zur Kamera hin)
  const bz=z.z+4.95,bx0=z.x-4.6,L=9.2;
  box(L,.05,.26,M(0xffffff,{transparent:true,opacity:.55}),z.x,.11,bz,furn,false);
  z.bar=box(L,.07,.26,new THREE.MeshBasicMaterial({color:z.col.clone()}),z.x,.12,bz,furn,false);z.bar.userData.nob=true;z.barX0=bx0;z.barL=L;z.label=z.name==='Öffentliches Recht'?'Öff. Recht':z.name});
document.fonts&&document.fonts.ready.then(()=>LAW.forEach(z=>{const old=z.textMesh.material.map;z.textMesh.material.map=floorText(z.label,'#'+z.col.clone().multiplyScalar(.62).getHexString());z.textMesh.material.needsUpdate=true;old.dispose()}));

/* --- Statische Teile zusammenfassen: weniger Objekte, weniger Zeichenaufrufe --- */
const DYN=new Set();
function matKey(m){if(DYN.has(m)||litMats.includes(m)||m.map||m.emissiveMap)return 'u'+m.uuid;
  return [m.type,m.color&&m.color.getHex(),m.emissive?m.emissive.getHex():'',m.transparent,m.opacity,m.side,m.depthWrite].join('|')}
let mergedCount=0;
function mergeGroup(g,cell=0){
  const groups=new Map(),take=[];
  g.children.forEach(c=>{if(!c.isMesh||c.userData.keep||c.userData.nob||c.userData.core===true||c.material.map)return;
    const geo=c.geometry,attrs=Object.keys(geo.attributes).sort().join(',')+(geo.index?'|i':'');
    const cx=cell?Math.round(c.position.x/cell):0,cz=cell?Math.round(c.position.z/cell):0,layer=c.position.y<.13?0:1;
    const key=matKey(c.material)+'#'+attrs+'#'+c.castShadow+c.receiveShadow+'#'+cx+','+cz+'#'+layer;
    if(!groups.has(key))groups.set(key,{mat:c.material,list:[],cx:cx*cell,cz:cz*cell,layer,cast:c.castShadow,recv:c.receiveShadow});groups.get(key).list.push(c);take.push(c)});
  groups.forEach(gr=>{if(gr.list.length<2)return;
    const geos=gr.list.map(c=>{c.updateMatrix();const q=c.geometry.clone().applyMatrix4(c.matrix);q.translate(-gr.cx,0,-gr.cz);return q});
    let merged=THREE.BufferGeometryUtils.mergeBufferGeometries(geos,false);if(!merged)return;geos.forEach(q=>q.dispose());
    {const mv=THREE.BufferGeometryUtils.mergeVertices(merged,1e-4);if(mv!==merged){merged.dispose();merged=mv}}
    const m=new THREE.Mesh(merged,gr.mat);m.position.set(gr.cx,0,gr.cz);m.castShadow=gr.cast;m.receiveShadow=gr.recv;m.userData.layer=gr.layer;if(gr.list[0].userData.fig)m.userData.fig=gr.list[0].userData.fig;
    gr.list.forEach(c=>g.remove(c));g.add(m);mergedCount+=gr.list.length-1})}

/* --- Weiche Kontaktschatten unter Möbeln und Figuren --- */
const aoTx=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,6,64,64,64);
  g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.55,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const aoM=new THREE.MeshBasicMaterial({map:aoTx,transparent:true,depthWrite:false,opacity:.75,fog:false});
function blob(x,z,w,d,p=furn,y=.096){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),aoM);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.renderOrder=1;p.add(m);return m}

/* --- Mitte: Empfang mit dem Sekretariat (kein Aufzug mehr) --- */
rrFlat(7.4,7.4,.03,()=>1.6,M(0xe7ded3),0,.085,0);

/* --- Pflanzen, Wasserspender, Wandkalender --- */
const plants=[];function plant(x,z,s=1,p=furn){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);p.add(g);plants.push(g);blob(0,0,1.7,1.7,g,.096/s);box(.6,.6,.6,M(0x6d5c4a),0,.3,0,g);
  const lm=M(0x5fa86a);box(1,.6,1,lm,0,.9,0,g);box(.7,.5,.7,lm,0,1.4,0,g);box(.4,.4,.4,lm,0,1.8,0,g)}
[[-14,-4.4],[-14,4.4],[2.5,-10.6],[-2.5,-10.6],[14,2.2],[14,-2.2]].forEach(p=>plant(p[0],p[1],.8));
box(.5,1.3,.5,M(0xdfe6ee),-1.9,.65,-13.8);box(.42,.5,.42,M(0x8fc3ff,{transparent:true,opacity:.8}),-1.9,1.55,-13.8);
const calBoard=box(2.6,1.7,.06,M(0xe8e4da),1.2,2.2,-14.96);
const calHead=box(2.6,.35,.08,B(0xf97316),1.2,2.9,-14.94);

/* --- Personen --- */
const SKIN=[0xf1c9a5,0xd9a577,0xa8724a,0x7a4e30,0xf5d6b8],HAIR=[0x2b1d14,0x5a3a22,0xe2c06a,0x141414,0x8a4b2a,0xb0b0b0];
function person(parent,o){
  const p=new THREE.Group();parent.add(p);
  const shirt=M(o.shirt),skin=M(o.skin),hair=M(o.hair),pants=M(o.pants||0x2c3240);
  // Sitzend: Unterschenkel nach unten, Oberschenkel nach vorn; stehend: zwei Beine, die beim Gehen schwingen
  const sit=new THREE.Group();p.add(sit);const shoe=M(0x1b1b1b);
  box(.24,.5,.24,pants,-.14,.25,.25,sit);box(.24,.5,.24,pants,.14,.25,.25,sit);box(.25,.1,.36,shoe,-.14,.05,.32,sit);box(.25,.1,.36,shoe,.14,.05,.32,sit);box(.6,.12,.5,pants,0,.6,.05,sit);
  const stand=new THREE.Group();p.add(stand);
  const legs=[-1,1].map(s=>{const l=new THREE.Group();l.position.set(s*.15,.74,0);stand.add(l);box(.25,.7,.27,pants,0,-.35,0,l);box(.27,.1,.38,shoe,0,-.69,.05,l);return l});
  box(.62,.16,.4,pants,0,.72,0,stand);
  sit.visible=!o.stand;stand.visible=!!o.stand;box(.5,.08,.3,M(0xf4f4f2),0,1.36,.08,p);
  box(.66,.72,.42,shirt,0,1.02,0,p);
  if(o.tie){box(.22,.5,.02,M(0xf2f2f2),0,1.12,.215,p);box(.08,.42,.03,M(o.tieCol||0xc0392b),0,1.08,.225,p);box(.11,.07,.035,M(o.tieCol||0xc0392b),0,1.33,.226,p)}
  if(o.lapel){box(.09,.46,.03,M(o.lapel),-.13,1.12,.22,p).rotation.z=.18;box(.09,.46,.03,M(o.lapel),.13,1.12,.22,p).rotation.z=-.18}
  const head=box(.52,.52,.52,skin,0,1.68,0,p);
  box(.56,.16,.56,hair,0,2.0,0,p);box(.56,o.long?.7:.4,.14,hair,0,o.long?1.65:1.8,-.22,p);
  if(o.long){box(.14,.5,.4,hair,-.27,1.72,-.06,p);box(.14,.5,.4,hair,.27,1.72,-.06,p)}
  box(.07,.07,.02,M(0x111111),-.12,1.72,.265,p);box(.07,.07,.02,M(0x111111),.12,1.72,.265,p);
  if(o.headset){box(.06,.3,.3,M(0x222222),-.29,1.72,0,p);box(.04,.04,.25,M(0x222222),-.29,1.6,.15,p)}
  if(o.glasses){box(.44,.06,.02,M(0x222222),0,1.74,.27,p)}
  const arms=[-1,1].map(s=>{const a=new THREE.Group();a.position.set(s*.42,1.3,0);p.add(a);box(.17,.55,.17,shirt,0,-.25,0,a);box(.15,.12,.15,skin,0,-.56,0,a);a.rotation.x=o.stand?0:-1.15;return a});
  return {p,head,arms,legs,sit,stand};
}
function setPose(f,standing){if(!f.sit)return;f.sit.visible=!standing;f.stand.visible=standing;if(!standing&&f.legs)f.legs.forEach(l=>l.rotation.x=0)}
function desk(g,col,big){
  const topF=big?M(0x7c5236):M(0xd9d5cf),leg=big?M(0x5a3b26):M(0x8f8a84);
  const w=big?2.6:1.9;rbox(w,.1,big?1.3:1,.12,topF,0,.78,.35,g);[[-w/2+.1,-.05],[w/2-.1,-.05],[-w/2+.1,.75],[w/2-.1,.75]].forEach(p=>box(.08,.75,.08,leg,p[0],.38,p[1],g));
  box(.62,.04,.42,M(0x2a2f38),.05,.85,.35,g);
  box(.62,.42,.04,M(0x3a4150),.05,1.06,.58,g).rotation.x=-.18;
  box(.58,.36,.01,B(new THREE.Color(col).lerp(new THREE.Color(0xffffff),.4)),.05,1.06,.555,g).rotation.x=-.18;
  const cm=M(big?0x3b2a20:0x343b48);rbox(.66,.12,.62,.14,cm,0,.5,-.55,g);rbox(.62,.7,.12,.06,cm,0,.92,-.9,g);box(.08,.32,.08,leg,0,.3,-.55,g);box(.62,.05,.1,leg,0,.13,-.55,g);box(.1,.05,.62,leg,0,.13,-.55,g);box(.06,.2,.4,cm,-.36,.66,-.6,g);box(.06,.2,.4,cm,.36,.66,-.6,g);
  const lx=big?1.0:-.74,dk=M(big?0x1f6b45:0x2a2f38);box(.22,.04,.22,M(0x2a2f38),lx,.85,.66,g);box(.04,.5,.04,M(0x2a2f38),lx,1.1,.66,g);box(.3,.1,.22,dk,lx,1.38,.56,g);box(.22,.04,.16,bulbM,lx,1.32,.56,g,false);
  box(.1,.14,.1,M(0xf2efe8),big?.7:-.45,.9,.12,g);box(.3,.02,.22,M(0xf7f5ef),big?-.3:.4,.84,.05,g,false);
}

/* --- Themen-Arbeitsplätze: bis zu 8 pro Gebiet im Raster 3×3, die Mitte bleibt frei --- */
const SLOTS=[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[-1,0],[1,0],[0,1]],SLOT_W=5,MAX_PER_ZONE=8;
let figsReady=false;
function buildFig(f){const z=zoneMap[f.zone],sx=Math.sign(z.x),sz=Math.sign(z.z),same=FIGS.filter(o=>o.zone===f.zone&&!o.special),k=same.indexOf(f),i=FIGS.indexOf(f),sl=SLOTS[Math.min(k,7)];
  const x=z.x+sx*sl[0]*SLOT_W/WS,zz=z.z+sz*sl[1]*SLOT_W/WS;f.pos=new THREE.Vector3(x,0,zz);f.wpos=new THREE.Vector3(x*WS,0,zz*WS);
  const g=new THREE.Group();g.position.set(x,0,zz);g.scale.set(1/WS,1,1/WS);furn.add(g);f.g=g;
  desk(g,z.c);blob(0,.05,3,2.6,g);
  box(2.6,1.5,.06,GL,0,.95,-1.45,g,false);box(2.6,.08,.1,frameM,0,1.72,-1.45,g);
  box(.06,1.5,2.2,GL,1.35,.95,-.35,g,false);box(.1,.08,2.2,frameM,1.35,1.72,-.35,g);
  f.pile=[];for(let n=0;n<6;n++){const s=box(.4,.05,.3,M(0xf1ede2),.72,.86+n*.055,.2,g);s.visible=false;f.pile.push(s)}
  // Anzug in der Farbe des Gebiets: dunkler Stoff, helles Revers, Krawatte im Gebietston
  {const base=new THREE.Color(z.c),suit=base.clone().lerp(new THREE.Color(0x1f2430),.42).multiplyScalar(.82),lap=base.clone().lerp(new THREE.Color(0x1f2430),.2),tie=base.clone().lerp(new THREE.Color(0xffffff),.35);
   Object.assign(f,person(g,{shirt:suit.getHex(),pants:suit.clone().multiplyScalar(.8).getHex(),tie:true,tieCol:tie.getHex(),lapel:lap.getHex(),skin:SKIN[(i+k)%5],hair:HAIR[(i*7+k)%6],long:(i+k)%3===1}))}f.p.position.z=-.55;
  f.c=z.c;f.sel=new THREE.Mesh(new THREE.RingGeometry(1.05,1.2,40),new THREE.MeshBasicMaterial({color:z.c,side:THREE.DoubleSide,transparent:true,opacity:0}));
  f.sel.rotation.x=-Math.PI/2;f.sel.position.set(0,.12,-.2);g.add(f.sel);
  g.traverse(o=>o.userData.fig=f.id);f.pile.forEach(m=>m.userData.keep=true);if(figsReady)mergeGroup(g)}
FIGS.filter(f=>!f.special).forEach(buildFig);
/* --- Anwalt --- */
{const f=figOf('chef');const x=10.2,zz=8.6;f.pos=new THREE.Vector3(x,0,zz);const g=new THREE.Group();g.position.set(x,0,zz);furn.add(g);f.g=g;
  desk(g,'#e9c24e',true);blob(0,.2,4,2.8,g);
  for(let k=0;k<3;k++)box(.32,.22,.42,M([0x7a2e2e,0x2e4a7a,0x2e6a4a][k]),-.95,.93+k*.0,.25+k*.0,g).position.x=-1.0+k*.35;
  box(.75,1.0,.75,M(0x5a3b26),0,.85,-.62,g);
  Object.assign(f,person(g,{shirt:0x22293a,skin:0xe0b48c,hair:0x9a9a9a,tie:true,glasses:true,pants:0x1b2030}));f.p.position.z=-.55;
  // Mandantenstühle
  [[-.7],[.7]].forEach(([dx])=>{box(.7,.1,.7,M(0x6b3e2a),x+dx,.5,zz+2.1);box(.7,.7,.1,M(0x6b3e2a),x+dx,.85,zz+2.45)});
  // Bücherregale an den Glaswänden
  const shelf=(sx0,sz0,w,d)=>{box(w,2.6,d,M(0x4a3222),sx0,1.3,sz0);
    for(let r=0;r<4;r++)for(let k=0;k<Math.floor((w>d?w:d)/.35);k++){const c=[0x8b3a3a,0x3a5a8b,0x3a7a5a,0xb08a3a,0x6a4a8a][(k*3+r)%5];
      const off=-((w>d?w:d)/2)+.25+k*.35;w>d?box(.26,.42,d*.7,M(c),sx0+off,.42+r*.6,sz0+.05,furn,false):box(d*.7,.42,.26,M(c),sx0+.05,.42+r*.6,sz0+off,furn,false)}};
  shelf(9.5,3.55,7,.5);
  box(3.2,.05,2,M(0x7a2e2e),10.2,.08,11.6,furn,false);
  plant(14,14,1);
}
/* --- Aufzug im linken Flur --- */
const elev={doors:[],t:0,state:'closed',open:0,next:6};
{const g=new THREE.Group();g.userData.arch=true;furn.add(g);const st=M(0xb9bec6),dk=M(0x2a2f38),wall=M(0xcfcbc5),cab=M(0x9aa3b0);const X=-H-.2;
  // Kabine hinter der Wand
  box(1.7,.06,2.6,M(0x6b7280),X-1.05,.03,0,g,false);box(.12,2.4,2.6,cab,X-1.9,1.2,0,g);box(1.7,2.4,.12,cab,X-1.05,1.2,-1.3,g);box(1.7,2.4,.12,cab,X-1.05,1.2,1.3,g);box(1.7,.1,2.6,wall,X-1.05,2.42,0,g);
  box(.04,.05,2.2,M(0xd6c48a),X-1.82,1.0,0,g,false);box(.5,.03,1.2,B(0xfff1d6),X-1.05,2.36,0,g,false);
  // Zarge auf der Innenseite
  box(.1,2.36,.14,st,-H+.02,1.18,-DG-.05,g);box(.1,2.36,.14,st,-H+.02,1.18,DG+.05,g);box(.1,.14,DG*2+.24,st,-H+.02,2.3,0,g);
  const lamp=box(.05,.1,.5,B(0xf2c94c),-H+.06,2.45,0,g,false);lamp.userData.keep=true;elev.lamp=lamp;
  box(.05,.3,.16,dk,-H+.04,1.25,DG+.45,g);box(.03,.06,.06,B(0x9fd3ff),-H+.07,1.3,DG+.45,g,false);
  // Schiebetüren in der Wandebene, sie verschwinden in der Fassade
  [-1,1].forEach(sd=>{const d=box(.06,2.24,DG+.02,M(0xc9ced6),X,1.12,sd*(DG/2),g);d.userData.keep=true;d.userData.sd=sd;elev.doors.push(d)})}
/* --- Büro des Kanzleichefs: Lounge, Plattenregal, Bar, Ausstellungsstücke --- */
{const lea=M(0x2b2420),leaD=M(0x221c19),wood=M(0x5a3b26),brass=M(0xc8a24a),glass=new THREE.MeshLambertMaterial({color:0xe8f1ff,transparent:true,opacity:.45,depthWrite:false});
 const grp=(x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;furn.add(g);return g};
 // Lounge mit Ledersofa, Sessel und Glastisch auf hellem Teppich
 rrFlat(4.2,4.6,.03,()=>.5,M(0xd9cfbf),5.4,.09,12.2);
 {const g=grp(3.9,12.2,Math.PI/2);rbox(3,.42,.95,.18,lea,0,.36,0,g);rbox(3,.62,.24,.12,leaD,0,.78,-.4,g);rbox(.26,.55,.95,.1,leaD,-1.5,.58,0,g);rbox(.26,.55,.95,.1,leaD,1.5,.58,0,g);
  [[-1.3,-.38],[1.3,-.38],[-1.3,.38],[1.3,.38]].forEach(q=>box(.06,.15,.06,brass,q[0],.07,q[1],g));blob(0,0,3.6,1.6,g)}
 {const g=grp(6.9,13.6,-Math.PI*.75);rbox(1.05,.42,1,.2,lea,0,.36,0,g);rbox(1.05,.6,.24,.1,leaD,0,.78,-.42,g);rbox(.22,.5,1,.08,leaD,-.5,.6,0,g);rbox(.22,.5,1,.08,leaD,.5,.6,0,g);blob(0,0,1.4,1.4,g)}
 {const g=grp(5.6,12.2);rbox(1.5,.05,.9,.2,glass,0,.44,0,g,false);[[-.6,-.32],[.6,-.32],[-.6,.32],[.6,.32]].forEach(q=>box(.04,.42,.04,brass,q[0],.21,q[1],g));
  box(.5,.06,.36,M(0x1f2a44),-.3,.5,0,g);box(.12,.18,.12,M(0xf2efe8),.35,.56,.1,g);blob(0,0,1.8,1.2,g)}
 // Plattenregal: viele bunte Hüllen im Raster
 {const g=grp(3.45,5.6,Math.PI/2);rbox(3.4,2.4,.42,.06,wood,0,1.2,0,g);const cols=[0xd97706,0x2563eb,0xdc2626,0x16a34a,0x0f172a,0xf5f5f4,0x7c3aed,0xeab308,0x0891b2,0xbe185d];
  for(let r=0;r<4;r++){box(3.3,.04,.4,leaD,0,.3+r*.55,0,g);for(let k=0;k<14;k++){const c=cols[(k*7+r*3)%10];const rec=box(.2,.36,.03,M(c),-1.52+k*.235,.5+r*.55,.19,g);rec.rotation.y=((k*13+r)%5-2)*.04}}blob(0,0,3.8,1,g)}
 // Barwagen mit Flaschen und Gläsern
 {const g=grp(13.9,6.9,-Math.PI/2);rbox(1.1,.05,.55,.06,brass,0,.82,0,g);rbox(1.1,.05,.55,.06,brass,0,.32,0,g);[[-.5,-.24],[.5,-.24],[-.5,.24],[.5,.24]].forEach(q=>box(.04,.82,.04,brass,q[0],.45,q[1],g));
  [0x7c2d12,0x14532d,0xd6c48a,0x1e3a8a].forEach((c,i)=>{const b=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,.3,12),M(c));b.position.set(-.38+i*.22,1.0,-.08);b.castShadow=true;g.add(b);const n=new THREE.Mesh(new THREE.CylinderGeometry(.025,.03,.1,8),M(c));n.position.set(-.38+i*.22,1.2,-.08);g.add(n)});
  [0,1,2].forEach(i=>{const gl=new THREE.Mesh(new THREE.CylinderGeometry(.045,.035,.09,12),glass);gl.position.set(-.2+i*.16,.89,.14);g.add(gl)});blob(0,0,1.4,.9,g)}
 // Ausstellungsstück: Sockel mit Ball und Auszeichnung
 {const g=grp(13.4,11.2);rbox(.5,1.05,.5,.06,M(0xece8e1),0,.52,0,g);const ball=new THREE.Mesh(new THREE.SphereGeometry(.17,20,14),M(0xd9772b));ball.position.set(0,1.22,0);ball.castShadow=true;g.add(ball);
  box(.42,.02,.42,glass,0,1.07,0,g,false);blob(0,0,.9,.9,g)}
 {const g=grp(13.4,9.6);rbox(.5,.95,.5,.06,M(0xece8e1),0,.47,0,g);box(.12,.28,.12,brass,0,1.09,0,g);box(.26,.05,.18,brass,0,.97,0,g);blob(0,0,.9,.9,g)}
 plant(5.3,4.7,1.1);plant(3.9,14.5,.9)}
/* --- Raum-Aufwertungen: je höher der Lernstand, desto schöner der Raum --- */
const TIERS=[25,50,75,100],TIER_TXT=['Pflanzen','Bücherregal','Kunst und Leselampe','goldener Schriftzug und Pokal'];
function artStand(x,z,ry,col){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;furn.add(g);blob(0,0,1.2,.8,g);
  const wood=M(0x6b4a32);box(.06,1.5,.06,wood,-.35,.75,-.15,g);box(.06,1.5,.06,wood,.35,.75,-.15,g);box(.06,1.3,.06,wood,0,.65,.25,g).rotation.x=-.35;
  rbox(1.1,.85,.06,.03,M(0xf3efe6),0,1.25,-.12,g);box(.95,.7,.02,M(0xf7f3ea),0,1.25,-.08,g,false);
  [[col,-.2,1.32,.42,.36],[0x1f2a44,.18,1.12,.36,.3],[0xe8b04a,.22,1.42,.22,.18]].forEach(([c,x0,y0,w,h])=>box(w,h,.012,M(c),x0,y0,-.065,g,false));return g}
function trophy(x,z){const g=new THREE.Group();g.position.set(x,0,z);furn.add(g);blob(0,0,.9,.9,g);const gold=M(0xd4a63a,{emissive:0x2a1c00});
  rbox(.55,.9,.55,.06,M(0xece8e1),0,.45,0,g);box(.32,.06,.32,gold,0,.93,0,g);box(.08,.2,.08,gold,0,1.06,0,g);
  const cup=new THREE.Mesh(new THREE.CylinderGeometry(.2,.11,.3,20),gold);cup.position.set(0,1.31,0);cup.castShadow=true;g.add(cup);
  [-1,1].forEach(s=>{const h=new THREE.Mesh(new THREE.TorusGeometry(.08,.022,8,16,Math.PI),gold);h.position.set(s*.2,1.33,0);h.rotation.z=s*Math.PI/2;g.add(h)});return g}
function readLamp(x,z){const g=new THREE.Group();g.position.set(x,0,z);furn.add(g);blob(0,0,.9,.9,g);const dk=M(0x2a2f38);box(.4,.05,.4,dk,0,.03,0,g);box(.05,1.7,.05,dk,0,.85,0,g);box(.6,.05,.05,dk,.28,1.68,0,g);
  const sh=new THREE.Mesh(new THREE.ConeGeometry(.2,.26,20,1,true),bulbM);sh.position.set(.56,1.56,0);g.add(sh);return g}
LAW.forEach(z=>{const sx=Math.sign(z.x),sz=Math.sign(z.z),at=(ox,oz)=>[z.x+sx*ox,z.z+sz*oz];z.tierItems=[[],[],[],[]];
  const mark=(t,g)=>{g.userData.nob=true;g.userData.off=true;g.visible=false;z.tierItems[t].push(g)};
  // Stufe 1: Pflanzen in den zwei freien Ecken
  [[-5.3,-5.3],[-5.3,5.3]].forEach(([a,b])=>{const [x,zz]=at(a,b);plant(x,zz,.95);mark(0,plants[plants.length-1])});
  // Stufe 2: niedriges Regal mit Büchern gegenüber dem Aktenschrank
  {const [x,zz]=at(4.9,-2.2);cabinet(x,zz,sx>0?-Math.PI/2:Math.PI/2);mark(1,furn.children[furn.children.length-1])}
  // Stufe 3: Bild auf Staffelei und Leselampe
  {const [x,zz]=at(5.3,-5.3);mark(2,artStand(x,zz,Math.atan2(-sx,sz)+Math.PI,z.c))}
  {const [x,zz]=at(-1.9,-5.2);mark(2,readLamp(x,zz))}
  // Stufe 4: Pokal auf Sockel
  {const [x,zz]=at(1.8,1.8);mark(3,trophy(x,zz))}});
/* --- Lernserie: Fenster, die nach und nach warm leuchten; Blumen am Empfang ab 7 Tagen --- */
const streakWins=[];{const warm=B(0xffd27a);for(let i=-10.4;i<=10.4;i+=2.6){const m=box(2.0,1.8,.04,warm,i,1.44,-H+.05,furn,false);m.userData.nob=true;m.userData.off=true;m.userData.keep=true;m.visible=false;streakWins.push(m)}
  for(let i=10.4;i>=-10.4;i-=2.6){if(Math.abs(i)<1.4)continue;const m=box(.04,1.8,2.0,warm,-H+.05,1.44,i,furn,false);m.userData.nob=true;m.userData.off=true;m.userData.keep=true;m.visible=false;streakWins.push(m)}}
/* --- Sekretariat am Empfang --- */
{const f=figOf('sek');const x=0,zz=0;f.pos=new THREE.Vector3(x,0,zz);const g=new THREE.Group();g.position.set(x,0,zz);furn.add(g);f.g=g;
  box(4.2,1.15,.5,M(0xd9d4c7),0,.58,1.25,g);box(4.4,.08,.7,M(0xf2efe8),0,1.18,1.25,g);box(.5,1.15,1.5,M(0xd9d4c7),-1.85,.58,.5,g);
  desk(g,'#db2777');blob(0,-.2,5.5,4.2,g);
  for(let k=0;k<4;k++){box(.9,1.4,.7,M(0x8792a3),-1.6+k*1.05,.7,-1.9,g);box(.3,.05,.05,M(0xdfe6ee),-1.6+k*1.05,1.1,-1.53,g);box(.3,.05,.05,M(0xdfe6ee),-1.6+k*1.05,.6,-1.53,g)}
  f.pile=[];for(let k=0;k<6;k++){const s=box(.4,.05,.3,M(0xf1ede2),.75,.86+k*.055,.2,g);s.visible=false;f.pile.push(s)}
  box(.3,.25,.2,M(0x222222),-.7,.9,.3,g);
  {const v=new THREE.Group();v.position.set(1.55,1.22,1.25);g.add(v);v.visible=false;f.flowers=v;const vase=new THREE.Mesh(new THREE.CylinderGeometry(.09,.07,.26,14),M(0x9fc5e8,{transparent:true,opacity:.8}));vase.position.y=.13;v.add(vase);
   [[0,.42,0,0xe11d48],[.09,.38,.05,0xf59e0b],[-.08,.4,-.04,0xec4899],[.04,.45,-.08,0xf8fafc]].forEach(([x,y,zz,c])=>{box(.02,.3,.02,M(0x3f7a3f),x,y-.15,zz,v);const b=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),M(c));b.position.set(x,y,zz);v.add(b)})}
  Object.assign(f,person(g,{shirt:0xf08fb6,skin:0xf1c9a5,hair:0x5a3a22,long:true,headset:true}));f.p.position.z=-.55;
}
/* --- Details: Lounge, Kaffeeecke, Schränke, Stehlampen, Parkett --- */
function floorLamp(x,z,p=furn){const g=new THREE.Group();g.position.set(x,0,z);p.add(g);blob(0,0,1,1,g);box(.5,.06,.5,M(0x2a2f38),0,.03,0,g);box(.06,2.2,.06,M(0x2a2f38),0,1.1,0,g);const sh=new THREE.Mesh(new THREE.CylinderGeometry(.26,.42,.5,24),bulbM);sh.position.y=2.42;g.add(sh)}
function cabinet(x,z,rot,p=furn){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;p.add(g);blob(0,0,2.6,1.3,g);box(1.7,.9,.5,M(0xcfc9c0),0,.45,0,g);box(1.74,.05,.54,M(0xa9a39b),0,.92,0,g);box(.02,.6,.02,M(0x8f8a84),0,.5,.26,g);
  [0x8b3a3a,0x3a5a8b,0x3a7a5a,0xb08a3a,0x6a4a8a].forEach((c,i)=>box(.11,.3+((i*7)%3)*.05,.3,M(c),-.68+i*.13,1.1,0,g));box(.3,.2,.3,M(0xf2efe8),.5,1.05,0,g);box(.36,.3,.36,M(0x5fa86a),.5,1.3,0,g);box(.2,.2,.2,M(0x6dbb78),.5,1.52,0,g)}
LAW.forEach(z=>{const sx=Math.sign(z.x),sz=Math.sign(z.z);cabinet(z.x+sx*4.9,z.z+sz*2.2,sx>0?-Math.PI/2:Math.PI/2);floorLamp(z.x+sx*4.9,z.z+sz*4.9);
  const l=new THREE.PointLight(0xffd9a0,0,17*WS);l.position.set(z.x,3.4,z.z);topF.add(l);roomLights.push(l)});
{const l=new THREE.PointLight(0xffd9a0,0,17*WS);l.position.set(9,3.4,9);topF.add(l);roomLights.push(l);const l2=new THREE.PointLight(0xffe2b8,0,15*WS);l2.position.set(0,3.6,9);topF.add(l2);roomLights.push(l2)}
// Lounge am Empfang
{const so=M(0x64748b),sd=M(0x556274);rbox(5.4,.03,2.6,.6,M(0xd8d2c6),0,.06,13.3,furn,false);
 box(3.2,.4,.9,so,0,.35,13.9);box(3.2,.55,.25,sd,0,.75,14.3);box(.25,.5,.9,sd,-1.6,.55,13.9);box(.25,.5,.9,sd,1.6,.55,13.9);box(.7,.16,.5,M(0xe7b45a),-.8,.62,13.9);box(.7,.16,.5,M(0xdfe6ee),.6,.62,13.9);
 box(1.4,.08,.7,M(0x7c5236),0,.42,12.7);[[-.6,12.45],[.6,12.45],[-.6,12.95],[.6,12.95]].forEach(q=>box(.06,.4,.06,M(0x5a3b26),q[0],.2,q[1]));box(.34,.03,.24,M(0xf7f5ef),-.2,.48,12.7,furn,false);box(.1,.12,.1,M(0xf2efe8),.4,.52,12.75);
 floorLamp(2.4,14.2);plant(-2.5,14.1,.9)}
// Kaffeeecke im Flur
{box(2.6,.9,.62,M(0xcfc9c0),1.2,.45,-14.3);box(2.7,.06,.7,M(0x6b635b),1.2,.93,-14.3);box(.5,.55,.42,M(0x23262d),.5,1.23,-14.35);box(.3,.08,.3,M(0x8f8a84),.5,1.0,-14.2);box(.12,.1,.12,B(0xf2c94c),.5,1.42,-14.13);
 [0,1,2].forEach(i=>box(.1,.13,.1,M(0xf2efe8),1.3+i*.2,1.02,-14.25));box(.5,.3,.36,M(0xb9c4cf),2.1,1.1,-14.35)}
// Drucker am Empfang, Parkett beim Chef
{box(.9,.7,.7,M(0xcfc9c0),2.3,.35,6.2);box(.8,.22,.6,M(0xe9e6e1),2.3,.82,6.2);box(.5,.02,.3,M(0xf7f5ef),2.3,.94,6.3,furn,false);
 {const c=document.createElement('canvas');c.width=4;c.height=64;const x=c.getContext('2d');x.fillStyle='#cdb188';x.fillRect(0,0,4,32);x.fillStyle='#d9bf97';x.fillRect(0,32,4,32);x.fillStyle='rgba(0,0,0,.08)';x.fillRect(0,31,4,1);x.fillRect(0,63,4,1);
   const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,1/2.28);t.offset.y=.27;t.magFilter=THREE.LinearFilter;t.anisotropy=4;
   rrFlat(11.4,11.36,.02,(a,b)=>a===1&&b===1?2.05:.3,new THREE.MeshLambertMaterial({map:t}),9,.085,9.03)}floorLamp(13.6,4.6)}
furn.traverse(o=>{if(!o.userData.core)o.userData.core=false});
FIGS.filter(f=>f.special).forEach(f=>f.g.traverse(o=>o.userData.fig=f.id));

ZONES.forEach(z=>{if(z.carpetMat)DYN.add(z.carpetMat)});DYN.add(bulbM);DYN.add(winGlow);DYN.add(GL);DYN.add(calHead.material);ZONES.forEach(z=>{DYN.add(z.floorMat);z.glass&&DYN.add(z.glass);z.rimMat&&DYN.add(z.rimMat)});
FIGS.forEach(f=>{(f.pile||[]).forEach(m=>m.userData.keep=true);if(f.flowers)f.flowers.userData.keep=true;mergeGroup(f.g)});figsReady=true;
furn.children.forEach(c=>{if(c.isGroup&&!c.userData.fig&&c!==undefined)mergeGroup(c)});
mergeGroup(furn,7);mergeGroup(site,8);
// Möbelgruppen behalten ihre Größe, nur die Räume werden breiter
furn.children.forEach(c=>{if(c.isGroup&&!c.userData.fig&&!c.userData.arch)c.scale.set(1/WS,1,1/WS)});FIGS.filter(f=>f.special).forEach(f=>f.g.scale.set(1/WS,1,1/WS));

/* --- Auswahlringe --- */
FIGS.filter(f=>f.special).forEach(f=>{f.wpos=f.pos.clone().multiply(new THREE.Vector3(WS,1,WS));const c=f.zone?zoneMap[f.zone].c:'#db2777';f.c=c;
  f.sel=new THREE.Mesh(new THREE.RingGeometry(1.05,1.2,40),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide,transparent:true,opacity:0}));
  f.sel.rotation.x=-Math.PI/2;f.sel.position.set(0,.12,-.2);f.g.add(f.sel)});

/* --- Rohbau für gesperrte Etagen --- */
{const con=M(0x6b6f78),yel=M(0xe9c24e),blk=M(0x1b1b1b);
 for(let x=-12;x<=12;x+=8)for(let z=-12;z<=12;z+=8)box(.7,3.8,.7,con,x,1.9,z,site);
 for(let k=-6;k<=6;k++){box(1,.3,.3,k%2?yel:blk,k,.6,6,site);box(.3,.3,1,k%2?yel:blk,6,.6,k,site)}
 box(3,1.2,2,M(0x8a6a4a),-8,.6,-8,site);box(2,.8,2,M(0x9aa0a8),8,.4,-8,site);
 for(let y=0;y<9;y++)box(.4,.4,.4,yel,-11,4+y*.9,11,site);box(9,.4,.4,yel,-7,12.2,11,site);box(.08,4,.08,M(0x444444),-3.5,10,11,site);
 site.visible=false}

/* --- Etagen darunter und Sockel (keine Umgebung, nur der Turm) --- */
let floorEls=[];const towerFloors=[],baseY=k=>-.5-4*(k-1);
const baseG=new THREE.Group();scene.add(baseG);baseG.scale.set(WS,1,WS);
const cityTx=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,64,256);let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let r=0;r<40;r++)for(let k=0;k<6;k++)if(rnd()<.36){x.fillStyle=rnd()<.8?'#ffd98a':'#bfe0ff';x.fillRect(4+k*10,3+r*6.3,6,3.4)}return new THREE.CanvasTexture(c)})();
const cityM=new THREE.MeshLambertMaterial({color:0xa4adba,emissive:0x000000,emissiveMap:cityTx});
const podLit=B(0xd5dfe9);litMats.push(podLit);
{rbox(33,5,33,RC+.8,M(0xa39d95),0,-2.5,0,baseG,false);rbox(34,.4,34,RC+1,M(0x8f8a84),0,-.2,0,baseG,false);
 box(9,3,.1,podLit,0,-3.3,16.52,baseG,false);box(.1,3,9,podLit,16.52,-3.3,0,baseG,false);box(10,.25,2.4,M(0x6b635b),0,-1.6,17.6,baseG);box(2.4,.25,10,M(0x6b635b),17.6,-1.6,0,baseG);
 DYN.add(podLit);mergeGroup(baseG)}
/* Fallender Schnee und Lichterkette (Dezember) */
const snowPts=(()=>{const n=900,a=new Float32Array(n*3);let sd=3;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<n;i++){let x,z;do{x=(rnd()-.5)*80*WS;z=(rnd()-.5)*80*WS}while(Math.abs(x)<17.5*WS&&Math.abs(z)<17.5*WS);a[3*i]=x;a[3*i+1]=rnd()*40-12;a[3*i+2]=z}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const pt=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:.85,depthWrite:false}));pt.frustumCulled=false;pt.visible=false;scene.add(pt);return pt})();
const fairy=(()=>{const a=[],cols=[];const warm=[[1,.82,.45],[1,.6,.35],[1,.92,.7]];let k=0;
  for(let i=-12.6;i<=12.6;i+=.55){a.push(i,1.02,15.02,15.02,1.02,i);cols.push(...warm[k%3],...warm[(k+1)%3]);k++}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const pt=new THREE.Points(g,new THREE.PointsMaterial({size:4,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:1,depthWrite:false}));pt.visible=false;topF.add(pt);return pt})();
// Winter: Schneefall um den Turm, im Dezember abends eine Lichterkette
const isWinter=()=>[11,0,1].includes(new Date().getMonth());
function applySeason(){const L=sky.L||0;snowPts.visible=isWinter()&&!reduce&&(typeof cfg==='undefined'||cfg.snow!==false);fairy.visible=new Date().getMonth()===11&&L>.25&&!locked;dirtyShadow()}
function buildTower(n){
  towerFloors.forEach(g=>tower.remove(g));towerFloors.length=0;litMats.length=1;
  for(let k=1;k<n;k++){const i=n-k,dk=Math.pow(.9,k-1);
    const g=new THREE.Group();g.position.y=baseY(k);tower.add(g);towerFloors.push(g);
    rbox(30.4,3.5,30.4,RC,M(new THREE.Color(0xbfbab3).multiplyScalar(dk)),0,-2.25,0,g,false);
    rbox(30.6,.5,30.6,RC,M(new THREE.Color(0xa8a39c).multiplyScalar(dk)),0,-4.25,0,g,false);
    rbox(30.42,2.1,30.42,RC,M(new THREE.Color(0x8ea1b5).multiplyScalar(dk)),0,-2.2,0,g,false);
    const lm=B(0xd5dfe9);litMats.push(lm);
    for(let w=0;w<11;w++){const px=-13+w*2.6;if(Math.abs(px)>11.5)continue;box(.1,2.1,.12,M(0x7d7871),px+1.3,-2.2,15.24,g,false);box(.12,2.1,.1,M(0x7d7871),15.24,-2.2,px+1.3,g,false);
      if(((i*7+w*13)%5)<2)box(1.9,1.5,.05,lm,px,-2.2,15.23,g,false);if(((i*11+w*5)%6)<2)box(.05,1.5,1.9,lm,15.23,-2.2,px,g,false)}
    mergeGroup(g);
  }
  baseG.position.y=baseY(n);applySky();applySeason();
}

/* ================= Himmel, Tageszeit, Effekte ================= */
const skyCv=document.createElement('canvas');skyCv.width=4;skyCv.height=256;const skyTx=new THREE.CanvasTexture(skyCv);scene.background=skyTx;
scene.fog=new THREE.Fog(0xdcecf7,118,260);
const sunDisc=new THREE.Mesh(new THREE.CircleGeometry(2.3,40),new THREE.MeshBasicMaterial({color:0xfff3c4,fog:false}));cam.add(sunDisc);
const moon=new THREE.Mesh(new THREE.CircleGeometry(1.5,32),new THREE.MeshBasicMaterial({color:0xf2f5ff,fog:false,transparent:true,opacity:0}));cam.add(moon);
const stars=(()=>{const a=[];let sd=5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<280;i++)a.push((rnd()-.5)*120,(rnd()-.5)*64,-345);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));
  const pt=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,transparent:true,opacity:0,fog:false}));pt.frustumCulled=false;cam.add(pt);return pt})();
const cloudM=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,fog:false});
const clouds=[];for(let i=0;i<6;i++){const g=new THREE.Group();[[0,0,3.4,.9],[1.3,.55,2.1,.8],[-1.4,.45,1.9,.7],[.2,.9,1.2,.6]].forEach(([x,y,w,h])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.1),cloudM);m.position.set(x,y,0);g.add(m)});
  g.position.set(-52+i*20,6+((i*7)%5)*2.3,-336);g.scale.setScalar(.8+((i*3)%4)*.25);cam.add(g);clouds.push(g)}
const composer=new THREE.EffectComposer(renderer);composer.addPass(new THREE.RenderPass(scene,cam));
const bloom=new THREE.UnrealBloomPass(new THREE.Vector2(256,256),.2,.55,.85);composer.addPass(bloom);
const grade=new THREE.ShaderPass({uniforms:{tDiffuse:{value:null},vig:{value:.25},sat:{value:1.08},exposure:{value:1.0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform sampler2D tDiffuse;uniform float vig,sat,exposure;varying vec2 vUv;void main(){vec3 c=texture2D(tDiffuse,vUv).rgb*exposure;c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=clamp((c-.52)*1.24+.5,0.,1.);c*=1.-vig*smoothstep(.5,1.,distance(vUv,vec2(.5))*1.35);gl_FragColor=vec4(c,1.);}'});composer.addPass(grade);
const fxaa=new THREE.ShaderPass(THREE.FXAAShader);composer.addPass(fxaa);
const mixc=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t);
function sunTimes(d){const n=Math.floor((d-new Date(d.getFullYear(),0,0))/DAY),decl=-23.44*Math.cos(2*Math.PI*(n+10)/365)*Math.PI/180,lat=51*Math.PI/180;
  const L=24/Math.PI*Math.acos(Math.max(-1,Math.min(1,-Math.tan(lat)*Math.tan(decl)))),dst=d.getTimezoneOffset()<new Date(d.getFullYear(),0,1).getTimezoneOffset()?1:0,noon=12.4+dst;return [noon-L/2,noon+L/2]}
let sky={d:1,L:0};
function applySky(){
  const now=new Date(),[sr,ss]=sunTimes(now),mode=(typeof cfg!=='undefined'&&cfg.sky)||'auto';
  const h=mode==='tag'?(sr+ss)/2:mode==='abend'?ss-.08:mode==='nacht'?23.5:now.getHours()+now.getMinutes()/60;
  const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  const d=Math.min(sm(sr-.5,sr+.8,h),1-sm(ss-.8,ss+.5,h)),g=1-Math.abs(2*d-1),L=1-d;
  const c3=(N,D,G)=>mixc(N,D,d).lerp(new THREE.Color(G),g*.75),lin=c=>c.convertSRGBToLinear();
  const topC=lin(c3(0x060a16,0x7fb6ea,0x3d4f86)),botC=lin(c3(0x141b33,0xdbeaf6,0xf2a268));
  const x=skyCv.getContext('2d'),gr=x.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#'+topC.getHexString());gr.addColorStop(.75,'#'+botC.getHexString());gr.addColorStop(1,'#'+botC.getHexString());x.fillStyle=gr;x.fillRect(0,0,4,256);skyTx.needsUpdate=true;
  scene.fog.color.copy(botC).lerp(topC,.2);
  hemi.color.copy(c3(0x27304f,0xfdfcfa,0xffd6ad));hemi.groundColor.copy(mixc(0x0b0e16,0x8a847c,d));hemi.intensity=.2+.26*d;
  sun.color.copy(c3(0x8ea6ff,0xfff4e6,0xffa860));sun.intensity=.1+.52*d;
  const a=Math.max(0,Math.min(1,(h-sr)/(ss-sr)));
  if(d>.02)sun.position.set(6+24*Math.cos(Math.PI*a),7+25*Math.sin(Math.PI*a),14);else sun.position.set(10,26,16);
  sunDisc.visible=d>.02;sunDisc.position.set(-25+50*a,2+12*Math.sin(Math.PI*a),-340);sunDisc.material.color.copy(lin(mixc(0xffa24d,0xfff6d6,d)));
  moon.visible=false;stars.material.opacity=L*.9;
  cloudM.color.copy(lin(c3(0x232b45,0xffffff,0xffc9a3)));cloudM.opacity=.22+.68*d;
  const on=L*(locked?0:1);
  bulbM.color.copy(mixc(0xd9d5cf,0xffe3a6,L));roomLights.forEach(l=>l.intensity=.8*on);
  winGlow.color.copy(c3(0x0e1730,0xb7cbe0,0xf0b98a));
  litMats.forEach(m=>m.color.copy(mixc(0xffd07a,0xd5dfe9,d)));
  cityM.emissive.setScalar(L*.9);if(typeof fairy!=='undefined')fairy.visible=new Date().getMonth()===11&&L>.25&&!locked;
  const fx=!(typeof cfg!=='undefined'&&cfg.fx===false);
  bloom.enabled=fx;bloom.strength=.03+.28*L;bloom.threshold=.95-.22*L;grade.uniforms.vig.value=fx?.2+.25*L:0;grade.uniforms.sat.value=fx?1.2:1.1;
  sky={d,L};dirtyShadow();poke();
}

/* --- HTML-Schilder --- */
function makeLabel(f){const el=document.createElement('div');el.className='lb'+(f.special?' big':'');el.style.setProperty('--c',f.c);labelsEl.appendChild(el);f.el=el;el.onclick=()=>openFig(f.id)}
FIGS.forEach(makeLabel);
const coreEl=document.createElement('div');coreEl.className='lb big';labelsEl.appendChild(coreEl);coreEl.onclick=()=>openVault();
const zEls=LAW.map(z=>{const d=document.createElement('button');d.className='zs';d.style.setProperty('--c',z.c);labelsEl.appendChild(d);d.onclick=()=>{select(null);focused='zone:'+z.id;flyTo(new THREE.Vector3(z.x*WS,.6,z.z*WS),2.1);openZone(z.id)};d.onmouseenter=()=>setHover(z.id);return d});


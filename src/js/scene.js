/* ================= 3D: Grundgerüst ================= */
const stage=$('stage'),labelsEl=$('labels');
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
stage.prepend(renderer.domElement);
const scene=new THREE.Scene();
const FR=37,cam=new THREE.OrthographicCamera(-1,1,1,-1,-300,400);
const target=new THREE.Vector3(0,-3,0),camOff=new THREE.Vector3(30,30,30);
const placeCam=()=>{cam.position.copy(target).add(camOff);cam.lookAt(target)};
const hemi=new THREE.HemisphereLight(0xfdfcfa,0x8a847c,.62);scene.add(hemi);scene.add(cam);
const sun=new THREE.DirectionalLight(0xfff4e6,.58);sun.position.set(14,30,8);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22});sun.shadow.bias=-.0006;scene.add(sun);scene.add(sun.target);
// Aktivität: bei Interaktion volle Bildrate, sonst sparsam
let lastAct=0,shadowDirty=true;const poke=()=>{lastAct=performance.now()};const dirtyShadow=()=>{shadowDirty=true};
const topF=new THREE.Group();scene.add(topF);          // oberste, aktive Etage
const furn=new THREE.Group();topF.add(furn);           // Einrichtung
const site=new THREE.Group();topF.add(site);           // Rohbau für gesperrte Etagen
const tower=new THREE.Group();scene.add(tower);       // dunkle Etagen darunter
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
box(25.6,4,.4,facM,0,2,-H-.2);box(.4,4,25.6,facM,-H-.2,2,0);
{const fm=facM.clone();fm.side=THREE.DoubleSide;arc(RC+.1,4,fm,-H+RC-.3,2,-H+RC-.3,Math.PI)}
for(let i=-10.4;i<=10.4;i+=2.6){box(2.1,2.6,.06,winGlow,i,2.1,-H+.02,furn,false);box(.06,2.6,2.1,winGlow,-H+.02,2.1,i,furn,false)}
box(25.6,.18,.4,frameM,0,4.05,-H-.2);box(.4,.18,25.6,frameM,-H-.2,4.05,0);
for(let i=-11.7;i<=11.8;i+=2.6){box(.12,2.9,.12,frameM,i,2.1,-H+.08);box(.12,2.9,.12,frameM,-H+.08,2.1,i)}
box(25.6,.1,.34,frameM,0,.72,-H+.14);box(.34,.1,25.6,frameM,-H+.14,.72,0);box(25.6,.06,.1,frameM,0,2.1,-H+.07);box(.1,.06,25.6,frameM,-H+.07,2.1,0);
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
ZONES.forEach(z=>{const sx=Math.sign(z.x),sz=Math.sign(z.z);
  z.glass=GL.clone();z.glass.color=z.col.clone().lerp(new THREE.Color(0xffffff),.35);z.glass.opacity=.3;
  wallX(sx*3,sz<0?-H:3,sz<0?-3:H,true,z.glass);wallZ(sz*3,sx<0?-H:3,sx<0?-3:H,true,z.glass);
  [-1.2,1.2].forEach(o=>{box(.14,2.6,.14,frameM,sx*3,1.3,sz*9+o);box(.14,2.6,.14,frameM,sx*9+o,1.3,sz*3)});
  box(.18,.12,2.54,frameM,sx*3,2.6,sz*9);box(2.54,.12,.18,frameM,sx*9,2.6,sz*3);
  if(z.id!=='chef')rrFlat(8.6,8.6,.03,(a,b)=>a===sx&&b===sz?1.6:1.1,M(z.col.clone().lerp(new THREE.Color(0xe9e6e1),.25)),z.x,.09,z.z)});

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
    const merged=THREE.BufferGeometryUtils.mergeBufferGeometries(geos,false);if(!merged)return;geos.forEach(q=>q.dispose());
    const m=new THREE.Mesh(merged,gr.mat);m.position.set(gr.cx,0,gr.cz);m.castShadow=gr.cast;m.receiveShadow=gr.recv;m.userData.layer=gr.layer;if(gr.list[0].userData.fig)m.userData.fig=gr.list[0].userData.fig;
    gr.list.forEach(c=>g.remove(c));g.add(m);mergedCount+=gr.list.length-1})}

/* --- Weiche Kontaktschatten unter Möbeln und Figuren --- */
const aoTx=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,6,64,64,64);
  g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.55,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const aoM=new THREE.MeshBasicMaterial({map:aoTx,transparent:true,depthWrite:false,opacity:.75,fog:false});
function blob(x,z,w,d,p=furn,y=.096){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),aoM);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.renderOrder=1;p.add(m);return m}

/* --- Kern mit Aufzug und Akten --- */
rbox(5,3.6,5,1.1,M(0xbdb8b1),0,1.8,0);blob(0,0,7.4,7.4);
box(1.8,2.6,.08,M(0x9aa3b2),0,1.3,2.52);box(.04,2.6,.1,B(0x20252e),0,1.3,2.55);
box(.08,2.6,1.8,M(0x9aa3b2),2.52,1.3,0);box(.1,2.6,.04,B(0x20252e),2.55,1.3,0);
box(.5,.14,.05,B(0xf2c94c),0,2.85,2.54);box(.05,.14,.5,B(0xf2c94c),2.54,2.85,0);box(2.1,2.8,.05,frameM,0,1.4,2.5);box(.05,2.8,2.1,frameM,2.5,1.4,0);
const coreLight=rbox(5.1,.12,5.1,1.15,B(0x9cc0ff),0,3.65,0);
furn.children.filter(o=>o.position.x===0&&o.position.z===0&&o.position.y>1&&o.position.y<4).forEach(o=>o.userData.core=true);
coreLight.userData.core=true;

/* --- Pflanzen, Wasserspender, Wandkalender --- */
const plants=[];function plant(x,z,s=1,p=furn){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);p.add(g);plants.push(g);blob(0,0,1.7,1.7,g,.096/s);box(.6,.6,.6,M(0x6d5c4a),0,.3,0,g);
  const lm=M(0x5fa86a);box(1,.6,1,lm,0,.9,0,g);box(.7,.5,.7,lm,0,1.4,0,g);box(.4,.4,.4,lm,0,1.8,0,g)}
[[-14,-1.8],[-14,1.8],[1.8,-14],[-1.8,-14],[14,1.8],[1.8,14.2],[-4.2,4.2],[4.2,-4.2]].forEach(p=>plant(p[0],p[1],.8));
box(.5,1.3,.5,M(0xdfe6ee),-1.9,.65,-13.8);box(.42,.5,.42,M(0x8fc3ff,{transparent:true,opacity:.8}),-1.9,1.55,-13.8);
const calBoard=box(2.6,1.7,.06,M(0xe8e4da),1.2,2.2,-14.96);
const calHead=box(2.6,.35,.08,B(0xf97316),1.2,2.9,-14.94);

/* --- Personen --- */
const SKIN=[0xf1c9a5,0xd9a577,0xa8724a,0x7a4e30,0xf5d6b8],HAIR=[0x2b1d14,0x5a3a22,0xe2c06a,0x141414,0x8a4b2a,0xb0b0b0];
function person(parent,o){
  const p=new THREE.Group();parent.add(p);
  const shirt=M(o.shirt),skin=M(o.skin),hair=M(o.hair),pants=M(o.pants||0x2c3240);
  box(.24,.5,.24,pants,-.14,.25,.25,p);box(.24,.5,.24,pants,.14,.25,.25,p);box(.25,.1,.36,M(0x1b1b1b),-.14,.05,.32,p);box(.25,.1,.36,M(0x1b1b1b),.14,.05,.32,p);box(.5,.08,.3,M(0xf4f4f2),0,1.36,.08,p);box(.6,.12,.5,pants,0,.6,.05,p);
  box(.66,.72,.42,shirt,0,1.02,0,p);
  if(o.tie){box(.22,.5,.02,M(0xf2f2f2),0,1.12,.215,p);box(.08,.42,.03,M(0xc0392b),0,1.08,.225,p)}
  const head=box(.52,.52,.52,skin,0,1.68,0,p);
  box(.56,.16,.56,hair,0,2.0,0,p);box(.56,o.long?.7:.4,.14,hair,0,o.long?1.65:1.8,-.22,p);
  if(o.long){box(.14,.5,.4,hair,-.27,1.72,-.06,p);box(.14,.5,.4,hair,.27,1.72,-.06,p)}
  box(.07,.07,.02,M(0x111111),-.12,1.72,.265,p);box(.07,.07,.02,M(0x111111),.12,1.72,.265,p);
  if(o.headset){box(.06,.3,.3,M(0x222222),-.29,1.72,0,p);box(.04,.04,.25,M(0x222222),-.29,1.6,.15,p)}
  if(o.glasses){box(.44,.06,.02,M(0x222222),0,1.74,.27,p)}
  const arms=[-1,1].map(s=>{const a=new THREE.Group();a.position.set(s*.42,1.3,0);p.add(a);box(.17,.55,.17,shirt,0,-.25,0,a);box(.15,.12,.15,skin,0,-.56,0,a);a.rotation.x=-1.15;return a});
  return {p,head,arms};
}
function desk(g,col,big){
  const topF=big?M(0x7c5236):M(0xd9d5cf),leg=big?M(0x5a3b26):M(0x8f8a84);
  const w=big?2.6:1.9;box(w,.1,big?1.3:1,topF,0,.78,.35,g);[[-w/2+.1,-.05],[w/2-.1,-.05],[-w/2+.1,.75],[w/2-.1,.75]].forEach(p=>box(.08,.75,.08,leg,p[0],.38,p[1],g));
  box(.62,.04,.42,M(0x2a2f38),.05,.85,.35,g);
  box(.62,.42,.04,M(0x3a4150),.05,1.06,.58,g).rotation.x=-.18;
  box(.58,.36,.01,B(new THREE.Color(col).lerp(new THREE.Color(0xffffff),.4)),.05,1.06,.555,g).rotation.x=-.18;
  const cm=M(big?0x3b2a20:0x343b48);box(.66,.1,.62,cm,0,.5,-.55,g);box(.62,.7,.1,cm,0,.92,-.9,g);box(.08,.32,.08,leg,0,.3,-.55,g);box(.62,.05,.1,leg,0,.13,-.55,g);box(.1,.05,.62,leg,0,.13,-.55,g);box(.06,.2,.4,cm,-.36,.66,-.6,g);box(.06,.2,.4,cm,.36,.66,-.6,g);
  const lx=big?1.0:-.74,dk=M(big?0x1f6b45:0x2a2f38);box(.22,.04,.22,M(0x2a2f38),lx,.85,.66,g);box(.04,.5,.04,M(0x2a2f38),lx,1.1,.66,g);box(.3,.1,.22,dk,lx,1.38,.56,g);box(.22,.04,.16,bulbM,lx,1.32,.56,g,false);
  box(.1,.14,.1,M(0xf2efe8),big?.7:-.45,.9,.12,g);box(.3,.02,.22,M(0xf7f5ef),big?-.3:.4,.84,.05,g,false);
}

/* --- Themen-Arbeitsplätze in Kabinen --- */
FIGS.filter(f=>!f.special).forEach((f,i)=>{
  const z=zoneMap[f.zone],sx=Math.sign(z.x),sz=Math.sign(z.z);
  const x=z.x+sx*f.d[0],zz=z.z+sz*f.d[1];f.pos=new THREE.Vector3(x,0,zz);
  const g=new THREE.Group();g.position.set(x,0,zz);furn.add(g);f.g=g;
  desk(g,z.c);blob(0,.05,3,2.6,g);
  box(2.6,1.5,.06,GL,0,.95,-1.45,g,false);box(2.6,.08,.1,frameM,0,1.72,-1.45,g);
  box(.06,1.5,2.2,GL,1.35,.95,-.35,g,false);box(.1,.08,2.2,frameM,1.35,1.72,-.35,g);
  f.pile=[];for(let k=0;k<6;k++){const s=box(.4,.05,.3,M(0xf1ede2),.72,.86+k*.055,.2,g);s.visible=false;f.pile.push(s)}
  Object.assign(f,person(g,{shirt:z.c,skin:SKIN[i%5],hair:HAIR[(i*7)%6]}));f.p.position.z=-.55;
});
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
/* --- Sekretariat am Empfang --- */
{const f=figOf('sek');const x=0,zz=9.2;f.pos=new THREE.Vector3(x,0,zz);const g=new THREE.Group();g.position.set(x,0,zz);furn.add(g);f.g=g;
  box(4.2,1.15,.5,M(0xd9d4c7),0,.58,1.25,g);box(4.4,.08,.7,M(0xf2efe8),0,1.18,1.25,g);box(.5,1.15,1.5,M(0xd9d4c7),-1.85,.58,.5,g);
  desk(g,'#db2777');blob(0,-.2,5.5,4.2,g);
  for(let k=0;k<4;k++){box(.9,1.4,.7,M(0x8792a3),-1.6+k*1.05,.7,-1.9,g);box(.3,.05,.05,M(0xdfe6ee),-1.6+k*1.05,1.1,-1.53,g);box(.3,.05,.05,M(0xdfe6ee),-1.6+k*1.05,.6,-1.53,g)}
  f.pile=[];for(let k=0;k<6;k++){const s=box(.4,.05,.3,M(0xf1ede2),.75,.86+k*.055,.2,g);s.visible=false;f.pile.push(s)}
  box(.3,.25,.2,M(0x222222),-.7,.9,.3,g);
  Object.assign(f,person(g,{shirt:0xf08fb6,skin:0xf1c9a5,hair:0x5a3a22,long:true,headset:true}));f.p.position.z=-.55;
}
/* --- Details: Lounge, Kaffeeecke, Schränke, Stehlampen, Parkett --- */
function floorLamp(x,z,p=furn){const g=new THREE.Group();g.position.set(x,0,z);p.add(g);blob(0,0,1,1,g);box(.5,.06,.5,M(0x2a2f38),0,.03,0,g);box(.06,2.2,.06,M(0x2a2f38),0,1.1,0,g);const sh=new THREE.Mesh(new THREE.CylinderGeometry(.26,.42,.5,24),bulbM);sh.position.y=2.42;g.add(sh)}
function cabinet(x,z,rot,p=furn){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;p.add(g);blob(0,0,2.6,1.3,g);box(1.7,.9,.5,M(0xcfc9c0),0,.45,0,g);box(1.74,.05,.54,M(0xa9a39b),0,.92,0,g);box(.02,.6,.02,M(0x8f8a84),0,.5,.26,g);
  [0x8b3a3a,0x3a5a8b,0x3a7a5a,0xb08a3a,0x6a4a8a].forEach((c,i)=>box(.11,.3+((i*7)%3)*.05,.3,M(c),-.68+i*.13,1.1,0,g));box(.3,.2,.3,M(0xf2efe8),.5,1.05,0,g);box(.36,.3,.36,M(0x5fa86a),.5,1.3,0,g);box(.2,.2,.2,M(0x6dbb78),.5,1.52,0,g)}
LAW.forEach(z=>{const sx=Math.sign(z.x),sz=Math.sign(z.z);cabinet(z.x+sx*4.9,z.z+sz*2.2,sx>0?-Math.PI/2:Math.PI/2);floorLamp(z.x+sx*4.9,z.z+sz*4.9);
  const l=new THREE.PointLight(0xffd9a0,0,17);l.position.set(z.x,3.4,z.z);topF.add(l);roomLights.push(l)});
{const l=new THREE.PointLight(0xffd9a0,0,17);l.position.set(9,3.4,9);topF.add(l);roomLights.push(l);const l2=new THREE.PointLight(0xffe2b8,0,15);l2.position.set(0,3.6,9);topF.add(l2);roomLights.push(l2)}
// Lounge am Empfang
{const so=M(0x64748b),sd=M(0x556274);rbox(5.4,.03,2.6,.6,M(0xd8d2c6),0,.06,13.3,furn,false);
 box(3.2,.4,.9,so,0,.35,13.9);box(3.2,.55,.25,sd,0,.75,14.3);box(.25,.5,.9,sd,-1.6,.55,13.9);box(.25,.5,.9,sd,1.6,.55,13.9);box(.7,.16,.5,M(0xe7b45a),-.8,.62,13.9);box(.7,.16,.5,M(0xdfe6ee),.6,.62,13.9);
 box(1.4,.08,.7,M(0x7c5236),0,.42,12.7);[[-.6,12.45],[.6,12.45],[-.6,12.95],[.6,12.95]].forEach(q=>box(.06,.4,.06,M(0x5a3b26),q[0],.2,q[1]));box(.34,.03,.24,M(0xf7f5ef),-.2,.48,12.7,furn,false);box(.1,.12,.1,M(0xf2efe8),.4,.52,12.75);
 floorLamp(2.4,14.2);plant(-2.5,14.1,.9)}
// Kaffeeecke im Flur
{box(2.6,.9,.62,M(0xcfc9c0),1.2,.45,-14.3);box(2.7,.06,.7,M(0x6b635b),1.2,.93,-14.3);box(.5,.55,.42,M(0x23262d),.5,1.23,-14.35);box(.3,.08,.3,M(0x8f8a84),.5,1.0,-14.2);box(.12,.1,.12,B(0xf2c94c),.5,1.42,-14.13);
 [0,1,2].forEach(i=>box(.1,.13,.1,M(0xf2efe8),1.3+i*.2,1.02,-14.25));box(.5,.3,.36,M(0xb9c4cf),2.1,1.1,-14.35)}
// Drucker am Empfang, Parkett beim Chef
{box(.9,.7,.7,M(0xcfc9c0),3.4,.35,8.4);box(.8,.22,.6,M(0xe9e6e1),3.4,.82,8.4);box(.5,.02,.3,M(0xf7f5ef),3.4,.94,8.5,furn,false);
 {const c=document.createElement('canvas');c.width=4;c.height=64;const x=c.getContext('2d');x.fillStyle='#cdb188';x.fillRect(0,0,4,32);x.fillStyle='#d9bf97';x.fillRect(0,32,4,32);x.fillStyle='rgba(0,0,0,.08)';x.fillRect(0,31,4,1);x.fillRect(0,63,4,1);
   const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,1/2.28);t.offset.y=.27;t.magFilter=THREE.LinearFilter;t.anisotropy=4;
   rrFlat(11.4,11.36,.02,(a,b)=>a===1&&b===1?2.05:.3,new THREE.MeshLambertMaterial({map:t}),9,.085,9.03)}floorLamp(13.6,4.6)}
furn.traverse(o=>{if(!o.userData.core)o.userData.core=false});
FIGS.forEach(f=>f.g.traverse(o=>o.userData.fig=f.id));

DYN.add(bulbM);DYN.add(winGlow);DYN.add(GL);DYN.add(coreLight.material);DYN.add(calHead.material);ZONES.forEach(z=>{DYN.add(z.floorMat);z.glass&&DYN.add(z.glass);z.rimMat&&DYN.add(z.rimMat)});
FIGS.forEach(f=>{(f.pile||[]).forEach(m=>m.userData.keep=true);mergeGroup(f.g)});
furn.children.forEach(c=>{if(c.isGroup&&!c.userData.fig&&c!==undefined)mergeGroup(c)});
mergeGroup(furn,7);mergeGroup(site,8);

/* --- Auswahlringe --- */
FIGS.forEach(f=>{const c=f.zone?zoneMap[f.zone].c:'#db2777';f.c=c;
  f.sel=new THREE.Mesh(new THREE.RingGeometry(1.05,1.2,40),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide,transparent:true,opacity:0}));
  f.sel.rotation.x=-Math.PI/2;f.sel.position.set(0,.12,-.2);f.g.add(f.sel)});

/* --- Rohbau für gesperrte Etagen --- */
{const con=M(0x6b6f78),yel=M(0xe9c24e),blk=M(0x1b1b1b);
 for(let x=-12;x<=12;x+=8)for(let z=-12;z<=12;z+=8)box(.7,3.8,.7,con,x,1.9,z,site);
 for(let k=-6;k<=6;k++){box(1,.3,.3,k%2?yel:blk,k,.6,6,site);box(.3,.3,1,k%2?yel:blk,6,.6,k,site)}
 box(3,1.2,2,M(0x8a6a4a),-8,.6,-8,site);box(2,.8,2,M(0x9aa0a8),8,.4,-8,site);
 for(let y=0;y<9;y++)box(.4,.4,.4,yel,-11,4+y*.9,11,site);box(9,.4,.4,yel,-7,12.2,11,site);box(.08,4,.08,M(0x444444),-3.5,10,11,site);
 site.visible=false}

/* --- Etagen darunter, Sockel, Stadt --- */
let floorEls=[];const towerFloors=[],baseY=k=>-.5-4*(k-1);
const baseG=new THREE.Group();scene.add(baseG);
const cityTx=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,64,256);let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let r=0;r<40;r++)for(let k=0;k<6;k++)if(rnd()<.36){x.fillStyle=rnd()<.8?'#ffd98a':'#bfe0ff';x.fillRect(4+k*10,3+r*6.3,6,3.4)}return new THREE.CanvasTexture(c)})();
const leafM=M(0x5a9a63),leafM2=M(0x6aa872),snowM=M(0xf4f7fb),groundM=M(0x7d8d79),bloomDotM=M(0xf5b6c8);
const cityM=new THREE.MeshLambertMaterial({color:0xa4adba,emissive:0x000000,emissiveMap:cityTx});
const podLit=B(0xd5dfe9);litMats.push(podLit);
{rbox(33,5,33,RC+.8,M(0xa39d95),0,-2.5,0,baseG,false);rbox(34,.4,34,RC+1,M(0x8f8a84),0,-.2,0,baseG,false);
 box(9,3,.1,podLit,0,-3.3,16.52,baseG,false);box(.1,3,9,podLit,16.52,-3.3,0,baseG,false);box(10,.25,2.4,M(0x6b635b),0,-1.6,17.6,baseG);box(2.4,.25,10,M(0x6b635b),17.6,-1.6,0,baseG);
 const gr=new THREE.Mesh(new THREE.CircleGeometry(150,64),groundM);gr.rotation.x=-Math.PI/2;gr.position.y=-5;gr.receiveShadow=true;baseG.add(gr);
 box(300,.06,7,M(0x6f7378),0,-4.96,25,baseG,false);box(7,.06,300,M(0x6f7378),25,-4.96,0,baseG,false);
 for(let i=-5;i<=5;i++){box(2.2,.07,.25,M(0xe9e6e1),i*9,-4.94,25,baseG,false);box(.25,.07,2.2,M(0xe9e6e1),25,-4.94,i*9,baseG,false)}
 [[20,-14],[20,14],[-14,20],[14,20],[-21,-6],[-6,-21],[33,33],[-20,32],[32,-20],[-28,24],[26,-30]].forEach((q,i)=>{const g=new THREE.Group();g.position.set(q[0],-5,q[1]);g.scale.setScalar(1.7+(i%3)*.2);g.rotation.y=i*.7;baseG.add(g);
   box(.3,.9,.3,M(0x6d5c4a),0,.45,0,g);const l=i%2?leafM:leafM2;box(1.3,.8,1.3,l,0,1.2,0,g);box(.9,.6,.9,l,0,1.85,0,g);box(.5,.4,.5,l,0,2.3,0,g);
   [[1.34,.12,1.34,1.62],[.94,.1,.94,2.18],[.54,.1,.54,2.53]].forEach(([w,h,d,y])=>{const m=box(w,h,d,snowM,0,y,0,g);m.userData.snow=true});
   [[.5,1.4,.66],[-.4,1.9,.46],[.2,2.4,.26],[-.6,1.25,-.4]].forEach(([x,y,z])=>{const m=box(.14,.14,.14,bloomDotM,x,y,z,g,false);m.userData.blossom=true})});
 let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 for(let i=0;i<38;i++){const d=64+rnd()*80,l=(rnd()-.5)*130,x=(-d+l)/2,z=(-d-l)/2,w=6+rnd()*7,dp=6+rnd()*7,h=12+rnd()*40;const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,dp),cityM);m.position.set(x,-5+h/2,z);baseG.add(m)}
 DYN.add(leafM);DYN.add(leafM2);DYN.add(snowM);DYN.add(groundM);DYN.add(bloomDotM);DYN.add(podLit);mergeGroup(baseG)}
/* Fallender Schnee und Lichterkette (Dezember) */
const snowPts=(()=>{const n=900,a=new Float32Array(n*3);let sd=3;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<n;i++){let x,z;do{x=(rnd()-.5)*80;z=(rnd()-.5)*80}while(Math.abs(x)<17.5&&Math.abs(z)<17.5);a[3*i]=x;a[3*i+1]=rnd()*40-12;a[3*i+2]=z}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const pt=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:.85,depthWrite:false}));pt.frustumCulled=false;pt.visible=false;scene.add(pt);return pt})();
const fairy=(()=>{const a=[],cols=[];const warm=[[1,.82,.45],[1,.6,.35],[1,.92,.7]];let k=0;
  for(let i=-12.6;i<=12.6;i+=.55){a.push(i,1.02,15.02,15.02,1.02,i);cols.push(...warm[k%3],...warm[(k+1)%3]);k++}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const pt=new THREE.Points(g,new THREE.PointsMaterial({size:4,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:1,depthWrite:false}));pt.visible=false;topF.add(pt);return pt})();
function season(){const m=(typeof cfg!=='undefined'&&cfg.season&&cfg.season!=='auto')?cfg.season:['winter','winter','fruehling','fruehling','fruehling','sommer','sommer','sommer','herbst','herbst','herbst','winter'][new Date().getMonth()];return m}
function applySeason(){const se=season(),L=sky.L||0;
  const C={winter:[0xd8dde3,0x8fa8a0,0x9cb0a8],fruehling:[0x86a879,0x7fbf7a,0x93c98a],sommer:[0x6f9a63,0x4f8f55,0x5f9e62],herbst:[0x8a8a62,0xd2802f,0xc7a03a]}[se];
  groundM.color.set(C[0]);leafM.color.set(C[1]);leafM2.color.set(C[2]);
  baseG.traverse(o=>{if(o.userData.snow)o.visible=se==='winter';if(o.userData.blossom)o.visible=se==='fruehling'});
  snowPts.visible=se==='winter'&&!reduce;fairy.visible=new Date().getMonth()===11&&L>.25&&!locked;dirtyShadow()}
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
  moon.material.opacity=L;moon.position.set(-18,12.5,-340);stars.material.opacity=L*.9;
  cloudM.color.copy(lin(c3(0x232b45,0xffffff,0xffc9a3)));cloudM.opacity=.22+.68*d;
  const on=L*(locked?0:1);
  bulbM.color.copy(mixc(0xd9d5cf,0xffe3a6,L));roomLights.forEach(l=>l.intensity=.8*on);
  winGlow.color.copy(c3(0x0e1730,0xb7cbe0,0xf0b98a));
  litMats.forEach(m=>m.color.copy(mixc(0xffd07a,0xd5dfe9,d)));
  cityM.emissive.setScalar(L*.9);if(typeof fairy!=='undefined')fairy.visible=new Date().getMonth()===11&&L>.25&&!locked;
  const fx=!(typeof cfg!=='undefined'&&cfg.fx===false);
  bloom.enabled=fx;bloom.strength=.07+.68*L;bloom.threshold=.93-.35*L;grade.uniforms.vig.value=fx?.2+.25*L:0;grade.uniforms.sat.value=fx?1.2:1.1;
  sky={d,L};dirtyShadow();poke();
}

/* --- HTML-Schilder --- */
FIGS.forEach(f=>{const el=document.createElement('div');el.className='lb'+(f.special?' big':'');el.style.setProperty('--c',f.c);labelsEl.appendChild(el);f.el=el;el.onclick=()=>openFig(f.id)});
const coreEl=document.createElement('div');coreEl.className='lb big';labelsEl.appendChild(coreEl);coreEl.onclick=()=>openVault();
const zEls=LAW.map(z=>{const d=document.createElement('button');d.className='zs';d.style.setProperty('--c',z.c);labelsEl.appendChild(d);d.onclick=()=>{focused='zone:'+z.id;flyTo(new THREE.Vector3(z.x,.6,z.z),2.1)};d.onmouseenter=()=>hoverZone=z.id;return d});


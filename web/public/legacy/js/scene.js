/* ================= 3D: Grundgerüst ================= */
const stage=$('stage'),labelsEl=$('labels');
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
stage.prepend(renderer.domElement);
const scene=new THREE.Scene();
// Größerer Turm: Räume sind 1,4-mal so breit, Personen und Möbel behalten ihre Größe
const WS=1.4,FR=37*WS,cam=new THREE.OrthographicCamera(-1,1,1,-1,-300,400);
// Kamera schräg von oben (45°): man sieht nur Boden, keinen Himmel
const target=new THREE.Vector3(0,-3,0),camOff=new THREE.Vector3(25.98,36.74,25.98);
const placeCam=()=>{cam.position.copy(target).add(camOff);cam.lookAt(target)};
const hemi=new THREE.HemisphereLight(0xfdfcfa,0x8a847c,.62);scene.add(hemi);scene.add(cam);
const sun=new THREE.DirectionalLight(0xfff4e6,.58);sun.position.set(14,30,8);sun.castShadow=true;
// Schatten für Turm und Viertel; die Sonne steht rechnerisch nah, deshalb reicht der Bereich auch hinter sie
sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-125,right:125,top:125,bottom:-125,near:-220,far:280});sun.shadow.bias=-.0006;scene.add(sun);scene.add(sun.target);
// Aktivität: bei Interaktion volle Bildrate, sonst sparsam
let lastAct=0,shadowDirty=true;const poke=()=>{lastAct=performance.now()};const dirtyShadow=()=>{shadowDirty=true};
const topF=new THREE.Group();scene.add(topF);          // oberste, aktive Etage
const furn=new THREE.Group();topF.add(furn);topF.scale.set(WS,1,WS);           // Einrichtung
const site=new THREE.Group();topF.add(site);           // Rohbau für gesperrte Etagen
const tower=new THREE.Group();scene.add(tower);tower.scale.set(WS,1,WS);       // dunkle Etagen darunter
const M=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
const B=c=>new THREE.MeshBasicMaterial({color:c});
const lampM=B(0xffffff),roomLights=[],litMats=[]; // lampM: Lampenschirme, abends hell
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
const RC=2.6; // Eckenradius der Etage

/* --- Boden der obersten Etage: schlichter Platzhalter, bis das Modell geladen ist (ebene.js) --- */
const platzhalter=[rbox(30.6,.5,30.6,RC,M(0xcfcbc5),0,-.25,0,topF)];
ZONES.forEach(z=>{z.col=new THREE.Color(z.c);z.floorMat=M(z.id==='chef'?0xefe4d2:z.col.clone().lerp(new THREE.Color(0xe9e6e1),.34),{emissive:0x000000});const sx=Math.sign(z.x),sz=Math.sign(z.z);
  const m=rrFlat(11.8,11.8,.05,(a,b)=>a===sx&&b===sz?2.2:1.2,z.floorMat,z.x,.05,z.z);m.userData.keep=true;platzhalter.push(m)});

/* --- Gebietsmarkierung: Rand (beim Überfahren und in Gold), Lernstand-Balken vor der vorderen Tischreihe --- */
LAW.forEach(z=>{const sx=Math.sign(z.x),sz=Math.sign(z.z),e=5.75,nob=m=>{m.userData.nob=true;return m};
  z.rimMat=new THREE.MeshBasicMaterial({color:z.col.clone()});
  z.rim=nob(rrFlat(2*e+.12,2*e+.12,.04,(a,b)=>a===sx&&b===sz?2.11:.9,z.rimMat,z.x,.1,z.z,furn,{w:2*e-.12,d:2*e-.12,rad:(a,b)=>a===sx&&b===sz?1.99:.78}));z.rim.userData.off=true;z.rim.visible=false;
  const bz=z.z+4.2,L=9.2;
  z.barTrack=nob(rbox(L+.12,.05,.34,.16,new THREE.MeshBasicMaterial({color:0x0b1020,transparent:true,opacity:.28,depthWrite:false}),z.x,.115,bz,furn,false));
  z.bar=nob(rbox(L,.06,.24,.11,new THREE.MeshBasicMaterial({color:0xf4f2ee}),z.x,.125,bz,furn,false));z.barX0=z.x-L/2;z.barL=L});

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

/* --- Wandkalender über der Kaffeeecke --- */
const calBoard=rbox(1.5,1.1,.06,.02,M(0xf4f1ff),1.15,1.75,-14.9);
const calHead=rbox(1.5,.24,.08,.02,B(0xf97316),1.15,2.2,-14.89);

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

/* --- Arbeitsplätze: zehn pro Gebiet, zwei Reihen zu fünf. Tische und Stühle stehen fest im Modell
   (Platz_<gebiet>_01 bis _10), hier kommen nur die Personen dazu. Maße in Metern ab Raummitte. --- */
const SEATS=[4,4,4,4,4,-3.5,-3.5,-3.5,-3.5,-3.5].map((y,i)=>[(i%5-2)*2.85,-y]);
const SEAT_ORDER=[2,6,8,0,4,7,5,9,1,3],MAX_PER_ZONE=SEATS.length; // zuerst gut verteilt, dann auffüllen
// Setzt eine Person auf den k-ten Platz; der Aktenstapel liegt auf der freien Seite des Tischs
function seatFig(f,k){const z=zoneMap[f.zone],j=SEAT_ORDER[Math.min(k,MAX_PER_ZONE-1)],x=z.x+SEATS[j][0]/WS,zz=z.z+SEATS[j][1]/WS;
  f.pos.set(x,0,zz);f.wpos.set(x*WS,0,zz*WS);f.g.position.x=x;f.g.position.z=zz;
  const v=((j+1)*3+LAW.indexOf(z))%4;f.pile.forEach(s=>s.position.x=v%2?.7:-.7)}
// Unsichtbarer Klickbereich über Tisch und Person
const hitM=new THREE.MeshBasicMaterial({visible:false});
function hitBox(g,w,d){const m=box(w,2,d,hitM,0,1,0,g,false);m.userData.keep=true;return m}
function pileOn(f,g,x,y,z){f.pile=[];for(let n=0;n<6;n++){const s=rbox(.36,.05,.27,.04,M(n%3===1?z0(f):0xf7f4ff),x,y+.025+n*.052,z,g);s.rotation.y=((n*37)%5-2)*.05;s.visible=false;s.userData.keep=true;f.pile.push(s)}}
const z0=f=>f.zone&&zoneMap[f.zone]?new THREE.Color(zoneMap[f.zone].c).getHex():0xdb2777;
let figsReady=false;
function buildFig(f){const z=zoneMap[f.zone],k=FIGS.filter(o=>o.zone===f.zone&&!o.special).indexOf(f),i=FIGS.indexOf(f);
  f.pos=new THREE.Vector3();f.wpos=new THREE.Vector3();
  const g=new THREE.Group();g.scale.set(1/WS,1,1/WS);furn.add(g);f.g=g;
  pileOn(f,g,.7,.92,.06);hitBox(g,2,2);seatFig(f,k);
  // Anzug in der Farbe des Gebiets: dunkler Stoff, helles Revers, Krawatte im Gebietston
  {const base=new THREE.Color(z.c),suit=base.clone().lerp(new THREE.Color(0x1f2430),.42).multiplyScalar(.82),lap=base.clone().lerp(new THREE.Color(0x1f2430),.2),tie=base.clone().lerp(new THREE.Color(0xffffff),.35);
   Object.assign(f,person(g,{shirt:suit.getHex(),pants:suit.clone().multiplyScalar(.8).getHex(),tie:true,tieCol:tie.getHex(),lapel:lap.getHex(),skin:SKIN[(i+k)%5],hair:HAIR[(i*7+k)%6],long:(i+k)%3===1}))}f.p.position.z=-.55;
  f.c=z.c;f.sel=new THREE.Mesh(new THREE.RingGeometry(1.05,1.2,40),new THREE.MeshBasicMaterial({color:z.c,side:THREE.DoubleSide,transparent:true,opacity:0}));
  f.sel.rotation.x=-Math.PI/2;f.sel.position.set(0,.14,-.2);g.add(f.sel);
  g.traverse(o=>o.userData.fig=f.id);if(figsReady)mergeGroup(g)}
FIGS.filter(f=>!f.special).forEach(buildFig);
/* --- Anwalt: Platz_chef im Modell --- */
{const f=figOf('chef'),x=14.7/WS,zz=11.6/WS;f.pos=new THREE.Vector3(x,0,zz);const g=new THREE.Group();g.position.set(x,.07,zz);furn.add(g);f.g=g;
  pileOn(f,g,1.02,.92,.12);hitBox(g,3,2.6);
  Object.assign(f,person(g,{shirt:0x22293a,skin:0xe0b48c,hair:0x9a9a9a,tie:true,glasses:true,pants:0x1b2030}));f.p.position.z=-.55}
/* --- Aufzug im linken Flur: Kabine und Türen kommen aus dem Modell (ebene.js) --- */
const elev={doors:[],t:0,state:'closed',open:0,next:6};
elev.lamp=box(.05,.12,.44,B(0xf2c94c),-20.7/WS,2.38,0,furn,false);elev.lamp.userData.keep=true;
/* --- Raum-Aufwertungen: je höher der Lernstand, desto schöner der Raum --- */
const TIERS=[25,50,75,100],TIER_TXT=['Pflanzen','Bücherregal','Kunst und Leselampe','goldener Schriftzug und Pokal'];
// Die Gegenstände je Stufe stellt ebene.js aus dem Modell auf
LAW.forEach(z=>{z.tierItems=[[],[],[],[]]});
/* --- Lernserie: Blumen am Empfang ab 7 Tagen --- */
const streakWins=[];
/* --- Sekretariat am Empfang: Platz_sek im Modell --- */
{const f=figOf('sek'),zz=-.25/WS;f.pos=new THREE.Vector3(0,0,zz);const g=new THREE.Group();g.position.set(0,0,zz);furn.add(g);f.g=g;
  pileOn(f,g,.7,.92,.06);hitBox(g,5,4.4);
  Object.assign(f,person(g,{shirt:0xf08fb6,skin:0xf1c9a5,hair:0x5a3a22,long:true,headset:true}));f.p.position.z=-.55}
/* --- Raumlicht am Abend --- */
[...LAW.map(z=>[z.x,3.4,z.z,0xffd9a0,17]),[9,3.4,9,0xffd9a0,17],[0,3.6,9,0xffe2b8,15]].forEach(([x,y,z,c,r])=>{const l=new THREE.PointLight(c,0,r*WS);l.position.set(x,y,z);topF.add(l);roomLights.push(l)});
furn.traverse(o=>{if(!o.userData.core)o.userData.core=false});
FIGS.filter(f=>f.special).forEach(f=>f.g.traverse(o=>o.userData.fig=f.id));

DYN.add(GL);DYN.add(calHead.material);ZONES.forEach(z=>{DYN.add(z.floorMat);z.rimMat&&DYN.add(z.rimMat)});
FIGS.forEach(f=>{(f.pile||[]).forEach(m=>m.userData.keep=true);mergeGroup(f.g)});figsReady=true;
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
const INSEL=1.2,bodenY=n=>n-5-INSEL; // Dicke der Insel unter den Straßen; Höhe des Bodens zum Sockel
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
  for(let i=-12.6;i<=12.6;i+=.55){a.push(i,1.06,15.02,15.02,1.06,i);cols.push(...warm[k%3],...warm[(k+1)%3]);k++}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const pt=new THREE.Points(g,new THREE.PointsMaterial({size:4,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:1,depthWrite:false}));pt.visible=false;topF.add(pt);return pt})();
// Winter: Schneefall um den Turm, im Dezember abends eine Lichterkette
const isWinter=()=>[11,0,1].includes(new Date().getMonth());
function applySeason(){const L=sky.L||0;snowPts.visible=isWinter()&&!reduce&&(typeof cfg==='undefined'||cfg.snow!==false);fairy.visible=new Date().getMonth()===11&&L>.25&&!locked;dirtyShadow()}
function buildTower(n){
  towerFloors.forEach(g=>tower.remove(g));towerFloors.length=0;litMats.length=1;
  for(let k=1;k<n;k++){const i=n-k,dk=Math.pow(.9,k-1);
    const g=new THREE.Group();g.position.y=baseY(k);tower.add(g);towerFloors.push(g);
    if(typeof viertel!=='undefined'&&viertel){viertel.stockwerk(g);continue} // Stockwerk aus Blender, sonst Platzhalter
    rbox(30.4,3.5,30.4,RC,M(new THREE.Color(0xbfbab3).multiplyScalar(dk)),0,-2.25,0,g,false);
    rbox(30.6,.5,30.6,RC,M(new THREE.Color(0xa8a39c).multiplyScalar(dk)),0,-4.25,0,g,false);
    rbox(30.42,2.1,30.42,RC,M(new THREE.Color(0x8ea1b5).multiplyScalar(dk)),0,-2.2,0,g,false);
    const lm=B(0xd5dfe9);litMats.push(lm);
    for(let w=0;w<11;w++){const px=-13+w*2.6;if(Math.abs(px)>11.5)continue;box(.1,2.1,.12,M(0x7d7871),px+1.3,-2.2,15.24,g,false);box(.12,2.1,.1,M(0x7d7871),15.24,-2.2,px+1.3,g,false);
      if(((i*7+w*13)%5)<2)box(1.9,1.5,.05,lm,px,-2.2,15.23,g,false);if(((i*11+w*5)%6)<2)box(.05,1.5,1.9,lm,15.23,-2.2,px,g,false)}
    mergeGroup(g);
  }
  baseG.position.y=baseY(n);ground.position.y=bodenY(baseY(n));if(typeof placeDistrict==='function')placeDistrict();applySky();applySeason();
}

/* ================= Himmel, Tageszeit, Effekte ================= */
/* Geschlossene Umgebung: ein großer Boden unter dem Turm, dessen Rand im Nebel in die
   Hintergrundfarbe übergeht. Kein Himmel, keine Sonne, keine Wolken. */
const bgCol=new THREE.Color(0xe7e1d8);scene.background=bgCol;
scene.fog=new THREE.Fog(0xe7e1d8,170,330);
const groundM=new THREE.MeshLambertMaterial({color:0xe9e2d6});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),groundM);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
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
  // Boden und Hintergrund: tags warmes Hellbeige, abends wärmer, nachts gedämpftes Blaugrau
  groundM.color.copy(lin(c3(0x39404d,0xe9e2d6,0xe8cdb2)));
  bgCol.copy(lin(c3(0x2b3240,0xe7e1d8,0xe3c6aa)));scene.fog.color.copy(bgCol);
  hemi.color.copy(c3(0x27304f,0xfdfcfa,0xffd6ad));hemi.groundColor.copy(mixc(0x0b0e16,0x8a847c,d));hemi.intensity=.2+.26*d;
  sun.color.copy(c3(0x8ea6ff,0xfff4e6,0xffa860));sun.intensity=.1+.52*d;
  const a=Math.max(0,Math.min(1,(h-sr)/(ss-sr)));
  if(d>.02)sun.position.set(6+24*Math.cos(Math.PI*a),7+25*Math.sin(Math.PI*a),14);else sun.position.set(10,26,16);
  sunDisc.visible=false;sunDisc.position.set(-25+50*a,2+12*Math.sin(Math.PI*a),-340);sunDisc.material.color.copy(lin(mixc(0xffa24d,0xfff6d6,d)));
  moon.visible=false;stars.visible=false;
  clouds.forEach(c=>c.visible=false);
  const on=L*(locked?0:1);
  lampM.color.copy(mixc(0xe6e2dc,0xfff0c8,L));roomLights.forEach(l=>l.intensity=.8*on);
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


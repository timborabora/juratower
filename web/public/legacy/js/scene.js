/* ================= 3D: Grundgerüst ================= */
const stage=$('stage'),labelsEl=$('labels');
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
stage.prepend(renderer.domElement);
const scene=new THREE.Scene();
// Maßstab der Etage: 30 Einheiten = 36,4 m. Personen und Möbel behalten ihre Größe
const WS=36.4/30,FR=37*WS,cam=new THREE.OrthographicCamera(-1,1,1,-1,-300,400);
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

/* --- Personen: Modelle und Bewegungen in figuren.js --- */
const SKIN=[0xf1c9a5,0xd9a577,0xa8724a,0x7a4e30,0xf5d6b8],HAIR=[0x2b1d14,0x5a3a22,0xe2c06a,0x141414,0x8a4b2a,0xb0b0b0];
// Mann oder Frau nach der Anrede, sonst nach dem Vornamen
const istFrau=n=>/^frau\b/i.test(n)||(!/^(herr|dr\.?)\b/i.test(n)&&/(a|e|i|ah|th)$/i.test(n.split(' ')[0])&&!/^(luca|noah|jonah|elia|elias|joshua|mika|ole|arne|uwe|kai|levi|toni|andrea[s]?|malte|mike|henri|joe|rene|hauke|helge)$/i.test(n.split(' ')[0]))||/^(doris|iris|ingrid|astrid|birgit|carmen|karin|miriam|helen|ellen|lilian|sarah|hannah|judith|ruth|elisabeth|marion)$/i.test(n.split(' ')[0]);
// Ursprung der sitzenden Figur zum Arbeitsplatz. Typing, Warten und Empfang sind auf diese Maße und den Laptop abgestimmt
const SITZ_Z=-.15,SITZ_Y=-.1,STUHL_VOR=.27; // STUHL_VOR: so weit rückt ebene.js die Stühle an den Tisch

/* --- Arbeitsplätze: acht pro Gebiet, zwei Reihen zu vier. Tische und Stühle stehen fest im Modell
   (Platz_<gebiet>_01 bis _08), hier kommen nur die Personen dazu. Maße in Metern ab Raummitte. --- */
const SEATS=[3.3,3.3,3.3,3.3,-3.1,-3.1,-3.1,-3.1].map((y,i)=>[(i%4-1.5)*2.95,-y]);
const SEAT_ORDER=[1,6,3,4,2,5,0,7],MAX_PER_ZONE=SEATS.length; // zuerst gut verteilt, dann auffüllen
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
/* Figur pro Person (0.13.31): Unter Einstellungen → Personen lässt sich Mann oder Frau festlegen
   (cfg.figSex, 'm' oder 'w'). Ohne Angabe entscheidet wie bisher der Vorname. */
function figFrau(id){const s=((typeof cfg!=='undefined'&&cfg.figSex)||{})[id];return s?s==='w':istFrau(personName(id))}
// Nur die Figur tauschen, Tisch, Akten und Platz bleiben stehen
function setFigSex(id,sex){cfg.figSex={...(cfg.figSex||{})};if(sex)cfg.figSex[id]=sex;else delete cfg.figSex[id];saveCfg();
  const f=figOf(id);if(!f||!f.figur||!f.p||!f.p.parent||f.figur.o.art)return;
  const parent=f.p.parent,pos=f.p.position.clone(),rot=f.p.rotation.clone(),o={...f.figur.o,frau:figFrau(id),clip:f.figur.winkt||f.figur.clip==='Winken'?'Warten':f.figur.clip};
  personWeg(f.figur);parent.remove(f.p);Object.assign(f,person(parent,o));f.p.position.copy(pos);f.p.rotation.copy(rot);dirtyShadow();poke()}
function buildFig(f){const z=zoneMap[f.zone],k=FIGS.filter(o=>o.zone===f.zone&&!o.special).indexOf(f),i=FIGS.indexOf(f);
  f.pos=new THREE.Vector3();f.wpos=new THREE.Vector3();
  const g=new THREE.Group();g.scale.set(1/WS,1,1/WS);furn.add(g);f.g=g;
  pileOn(f,g,.7,.92,.06);hitBox(g,2,2);seatFig(f,k);
  // Anzug in der Farbe des Gebiets
  const [jacke,hose]=ANZUG[f.zone];
  Object.assign(f,person(g,{frau:figFrau(f.id),clip:'Warten',farben:{Jacket:jacke,Trousers:hose,Tie:KRAWATTE,Skin:SKIN[(i+k)%5],Hair:HAIR[(i*7+k)%6]}}));f.p.position.set(0,SITZ_Y,SITZ_Z);
  f.c=z.c;f.sel=new THREE.Mesh(new THREE.RingGeometry(1.05,1.2,40),new THREE.MeshBasicMaterial({color:z.c,side:THREE.DoubleSide,transparent:true,opacity:0}));
  f.sel.rotation.x=-Math.PI/2;f.sel.position.set(0,.14,-.2);g.add(f.sel);
  g.traverse(o=>o.userData.fig=f.id);if(figsReady)mergeGroup(g)}
FIGS.filter(f=>!f.special).forEach(buildFig);
/* --- Anwalt: Platz_chef im Modell --- */
{const f=figOf('chef'),x=12.62/WS,zz=9.92/WS;f.pos=new THREE.Vector3(x,0,zz);const g=new THREE.Group();g.position.set(x,.07,zz);furn.add(g);f.g=g;
  pileOn(f,g,1.02,.92,.12);hitBox(g,3,2.6);
  Object.assign(f,person(g,{frau:figFrau('chef'),clip:'Warten',farben:{Jacket:0x3c4173,Trousers:0x2c3052,Tie:0xca8a04,Skin:0xe0b48c,Hair:0x9a9a9a}}));f.p.position.set(0,-.098,-.1)}
/* --- Aufzug im linken Flur: Kabine und Türen kommen aus dem Modell (ebene.js) --- */
const elev={doors:[],t:0,state:'closed',open:0,next:6};
elev.lamp=box(.05,.12,.44,B(0xf2c94c),-17.9/WS,2.38,0,furn,false);elev.lamp.userData.keep=true;
/* --- Lernserie: Blumen am Empfang ab 7 Tagen --- */
const streakWins=[];
/* --- Sekretariat am Empfang: Platz_sek im Modell --- */
{const f=figOf('sek'),zz=-.25/WS;f.pos=new THREE.Vector3(0,0,zz);const g=new THREE.Group();g.position.set(0,0,zz);furn.add(g);f.g=g;
  pileOn(f,g,.7,.92,.06);hitBox(g,5,4.4);
  f.arbeit='Empfang'; // eigene Figur mit roten Haaren und eigener Bewegung
  Object.assign(f,person(g,{art:'sek',clip:f.arbeit}));f.p.position.set(0,SITZ_Y,SITZ_Z)}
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
const INSEL=1.5,bodenY=n=>n-5-INSEL; // Dicke der Insel unter den Straßen; Höhe des Bodens zum Sockel
const baseG=new THREE.Group();scene.add(baseG);baseG.scale.set(WS,1,WS);
const cityTx=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,64,256);let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let r=0;r<40;r++)for(let k=0;k<6;k++)if(rnd()<.36){x.fillStyle=rnd()<.8?'#ffd98a':'#bfe0ff';x.fillRect(4+k*10,3+r*6.3,6,3.4)}return new THREE.CanvasTexture(c)})();
const cityM=new THREE.MeshLambertMaterial({color:0xa4adba,emissive:0x000000,emissiveMap:cityTx});
const podLit=B(0xd5dfe9);litMats.push(podLit);
{rbox(33,5,33,RC+.8,M(0xa39d95),0,-2.5,0,baseG,false);rbox(34,.4,34,RC+1,M(0x8f8a84),0,-.2,0,baseG,false);
 box(9,3,.1,podLit,0,-3.3,16.52,baseG,false);box(.1,3,9,podLit,16.52,-3.3,0,baseG,false);box(10,.25,2.4,M(0x6b635b),0,-1.6,17.6,baseG);box(2.4,.25,10,M(0x6b635b),17.6,-1.6,0,baseG);
 DYN.add(podLit);mergeGroup(baseG)}
/* Fallender Schnee und Lichterkette (Dezember) */
// Die Flocken liegen im Bildausschnitt statt an festen Orten: So schneit es über der ganzen Welt gleich dicht,
// egal wohin man schiebt oder wie weit man herauszoomt. Beim Verschieben wandern sie mit der Szene mit.
const snowU={feld:{value:new THREE.Vector2(1,1)},mitte:{value:new THREE.Vector2()},fall:{value:0},zeit:{value:0},pr:{value:1}};
const snowPts=(()=>{const n=520,a=new Float32Array(n*3);let sd=3;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<n*3;i++)a[i]=rnd();
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));
  const m=new THREE.ShaderMaterial({uniforms:snowU,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`uniform vec2 feld,mitte;uniform float fall,zeit,pr;varying float vA;
      void main(){float nah=position.z;vec2 p=position.xy-mitte/feld;p.y-=fall*(.6+.6*nah);p.x+=sin(zeit*.5+nah*40.)*.006;
        gl_Position=vec4(fract(p)*2.1-1.05,0.,1.);gl_PointSize=(2.+3.*nah)*pr;vA=.1+.2*nah;}`,
    fragmentShader:`varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,1.,1.,vA*(1.-smoothstep(.35,1.,r)));}`});
  const pt=new THREE.Points(g,m);pt.renderOrder=20;pt.frustumCulled=false;pt.visible=false;scene.add(pt);return pt})();
const snowV=new THREE.Vector3();
function snowStep(dt){const h=(cam.top-cam.bottom)/cam.zoom;snowU.feld.value.set((cam.right-cam.left)/cam.zoom,h);
  snowU.mitte.value.set(snowV.setFromMatrixColumn(cam.matrix,0).dot(target),snowV.setFromMatrixColumn(cam.matrix,1).dot(target));
  snowU.fall.value+=dt*Math.min(.09,Math.max(.03,2.2/h));snowU.zeit.value+=dt;snowU.pr.value=renderer.getPixelRatio()}
const fairy=(()=>{const a=[],cols=[];const warm=[[1,.82,.45],[1,.6,.35],[1,.92,.7]];let k=0;
  for(let i=-12.6;i<=12.6;i+=.55){a.push(i,1.06,15.02,15.02,1.06,i);cols.push(...warm[k%3],...warm[(k+1)%3]);k++}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const pt=new THREE.Points(g,new THREE.PointsMaterial({size:4,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:1,depthWrite:false}));pt.visible=false;topF.add(pt);return pt})();
// Winter: leichter Schneefall über der ganzen Umgebung, im Dezember abends eine Lichterkette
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
/* Umgebung: Wasser rund um die Insel, das im Nebel in die Hintergrundfarbe übergeht. Kein Himmel, keine Sonne, keine Wolken.
   Wellen, flaches Wasser und Brandung rechnet die Grafikkarte; die Insel ist ein Quadrat mit runden Ecken (Strand in viertel.glb). */
const bgCol=new THREE.Color(0x3f8fd0);scene.background=bgCol;
scene.fog=new THREE.Fog(0x3f8fd0,190,400);
const wasserU={zeit:{value:0},flach:{value:new THREE.Color()},kamm:{value:new THREE.Color()}};
const groundM=new THREE.MeshLambertMaterial({color:0x3f8fd0});
groundM.onBeforeCompile=s=>{Object.assign(s.uniforms,wasserU);
  s.vertexShader='varying vec2 vOrt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOrt=(modelMatrix*vec4(position,1.)).xz;');
  s.fragmentShader=`varying vec2 vOrt;uniform float zeit;uniform vec3 flach,kamm;
float wh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
`+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
{ vec2 q=abs(vOrt)-vec2(84.5);float ufer=length(max(q,0.))+min(max(q.x,q.y),0.)-25.; // Abstand zum Strand in Metern
  float gross=wn(vOrt*.018+zeit*.02),fein=1.-smoothstep(.1,.45,fwidth(vOrt.x)+fwidth(vOrt.y));
  vec2 w=vOrt*.085+vec2(wn(vOrt*.05+zeit*.06),wn(vOrt*.05+7.-zeit*.05))*2.2;
  float a=wn(w+zeit*vec2(.05,.03)),b=wn(w*1.7-zeit*vec2(.04,.06)+9.);
  float v=a*.65+b*.35-.5,px=max(length(vec2(dFdx(vOrt.x),dFdy(vOrt.x))),1e-4),steil=length(vec2(dFdx(v),dFdy(v)))/px; // gleich breite Linien, egal wie steil das Rauschen ist
  float linie=(1.-smoothstep(.25,.6+px,abs(v)/max(steil,.035)))*smoothstep(.42,.68,gross);
  vec3 c=mix(diffuseColor.rgb,diffuseColor.rgb*.82,smoothstep(.35,.75,gross));
  c=mix(flach,c,smoothstep(0.,30.,ufer+(gross-.5)*10.));
  c=mix(c,kamm,linie*mix(.22,.42,fein));
  float n=wn(vOrt*.22+zeit*.1),welle=fract(zeit*.07+n*.18-ufer*.085);
  float gischt=1.-smoothstep(.7,1.5,ufer-n*1.6);
  gischt=max(gischt,smoothstep(.8,.93,welle)*(1.-smoothstep(.95,1.,welle))*(1.-smoothstep(2.,11.,ufer))*.75);
  diffuseColor.rgb=mix(c,kamm,clamp(gischt,0.,1.)*.9); }`)};
const ground=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),groundM);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
function wasserStep(dt){if(!reduce)wasserU.zeit.value+=dt}
const sunDisc=new THREE.Mesh(new THREE.CircleGeometry(2.3,40),new THREE.MeshBasicMaterial({color:0xfff3c4,fog:false}));cam.add(sunDisc);
const moon=new THREE.Mesh(new THREE.CircleGeometry(1.5,32),new THREE.MeshBasicMaterial({color:0xf2f5ff,fog:false,transparent:true,opacity:0}));cam.add(moon);
const stars=(()=>{const a=[];let sd=5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<280;i++)a.push((rnd()-.5)*120,(rnd()-.5)*64,-345);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));
  const pt=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,transparent:true,opacity:0,fog:false}));pt.frustumCulled=false;cam.add(pt);return pt})();
const cloudM=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,fog:false});
const clouds=[];for(let i=0;i<6;i++){const g=new THREE.Group();[[0,0,3.4,.9],[1.3,.55,2.1,.8],[-1.4,.45,1.9,.7],[.2,.9,1.2,.6]].forEach(([x,y,w,h])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.1),cloudM);m.position.set(x,y,0);g.add(m)});
  g.position.set(-52+i*20,6+((i*7)%5)*2.3,-336);g.scale.setScalar(.8+((i*3)%4)*.25);cam.add(g);clouds.push(g)}
// Rechnet mit 16 Bit je Farbe: mit 8 Bit entstehen in dunklen Verläufen Streifen und bunte Punkte
const fein16={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type:THREE.HalfFloatType};
const composer=new THREE.EffectComposer(renderer,new THREE.WebGLRenderTarget(256,256,fein16));composer.addPass(new THREE.RenderPass(scene,cam));
const bloom=new THREE.UnrealBloomPass(new THREE.Vector2(256,256),.2,.55,.85);[bloom.renderTargetBright,...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical].forEach(t=>{t.texture.type=THREE.HalfFloatType});composer.addPass(bloom);
const grade=new THREE.ShaderPass({uniforms:{tDiffuse:{value:null},vig:{value:.25},sat:{value:1.08},exposure:{value:1.0},tief:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform sampler2D tDiffuse;uniform float vig,sat,exposure,tief;varying vec2 vUv;void main(){vec3 c=texture2D(tDiffuse,vUv).rgb*exposure;c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);vec3 u=1.-clamp(c,0.,1.);c+=tief*vec3(.1,.11,.15)*u*u*u;c=clamp((c-.52)*1.24+.5,0.,1.);c*=1.-vig*smoothstep(.5,1.,distance(vUv,vec2(.5))*1.35);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(c,1.);}'});composer.addPass(grade);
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
  // Wasser: tags klares Blau, abends violett, nachts dunkles Blau. Der Hintergrund trifft die beleuchtete Farbe
  groundM.color.copy(lin(c3(0x1c3a66,0x4a93cf,0x5b6bb0)));wasserU.flach.value.copy(lin(c3(0x2a5a80,0x7accd6,0xc79ab8)));wasserU.kamm.value.copy(lin(c3(0x6f93bd,0xf4fbff,0xffd9c4)));
  bgCol.copy(lin(c3(0x0c1a33,0x2f86cc,0x4a5590)));scene.fog.color.copy(bgCol);
  // Nachts genug Aufhelllicht, dazu hebt der Farbfilter nur die dunklen Töne an (tief), sonst wird Schwarzes zum Loch
  hemi.color.copy(c3(0x4c5b90,0xfdfcfa,0xffd6ad));hemi.groundColor.copy(mixc(0x283056,0x8a847c,d));hemi.intensity=.34+.12*d;grade.uniforms.tief.value=L;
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
function makeLabel(f){const el=document.createElement('button');el.type='button';el.className='lb'+(f.special?' big':'');el.style.setProperty('--c',f.c);labelsEl.appendChild(el);f.el=el;el.onclick=e=>{openFig(f.id);if(!e.detail)fokusPanel()}}
FIGS.forEach(makeLabel);
const coreEl=document.createElement('div');coreEl.className='lb big';labelsEl.appendChild(coreEl);coreEl.onclick=()=>openVault();



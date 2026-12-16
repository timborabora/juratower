/* ================= Viertel um die Kanzlei =================
   Vier Gebäude auf dem Boden rund um den Turm, jedes steht für etwas aus dem Studium:
   - Medienhaus mit LED-Wand: zeigt das gewählte Semester und rollt beim Etagenwechsel um
   - Gericht: Banner mit dem Countdown zur nächsten Klausur, Klick öffnet die Termine
   - Bibliothek: Regale füllen sich mit der Zahl der Skripte, Klick öffnet die Ablage
   - Park: pro Woche Lernserie wächst ein Baum, die laufende Woche als Setzling
   Alles hängt am Boden und bewegt sich beim Etagenwechsel mit dem Sockel mit (placeDistrict).
   Die Daten kommen über die Ereignisse jt:timeline und jt:hud (office.js). */
const district=new THREE.Group();scene.add(district);
const dM=(c,o)=>new THREE.MeshLambertMaterial({color:c,...(o||{})});
function dbox(w,h,d,mat,x,y,z,p){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);p.add(m);return m}
function dcyl(r,h,mat,x,y,z,p,seg=14){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),mat);m.position.set(x,y,z);p.add(m);return m}
const blobM=new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.07,depthWrite:false});
function blob(w,d,x,z,p){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),blobM);m.rotation.x=-Math.PI/2;m.position.set(x,.03,z);p.add(m)}
function signTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.anisotropy=4;return {c,x:c.getContext('2d'),t,draw}}
const D_EASE=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
const dWin=[];   // Fenster, die nachts warm leuchten

/* --- Medienhaus mit LED-Wand (hinten links, Bildschirm auf Höhe der obersten Etage) --- */
const LED_TOP=11,LED_SCR_Y=4.6;
const ledG=new THREE.Group();ledG.position.set(-46,0,3);ledG.userData.act='led';district.add(ledG);
const ledBody=new THREE.Mesh(new THREE.BoxGeometry(8,1,14),dM(0x5a6475));ledG.add(ledBody);
const ledCap=dbox(8.6,.6,14.6,dM(0x485162),0,0,0,ledG);
const ledBands=[];for(let i=0;i<14;i++)ledBands.push(dbox(8.08,.18,14.08,dM(0x6c768a),0,0,0,ledG));
blob(11,17,0,0,ledG);
{const bz=dbox(.3,7.4,13.4,dM(0x161a22),4.12,0,0,ledG);bz.userData.bezel=true}
const LED=signTex(512,192);const ledMat=new THREE.MeshBasicMaterial({map:LED.t,toneMapped:false,fog:false});
// Bildschirm auf der breiten Seite zum Turm hin (+x), gut sichtbar von der Kamera
const ledScr=new THREE.Mesh(new THREE.PlaneGeometry(12.8,6.8),ledMat);ledScr.rotation.y=Math.PI/2;ledScr.position.set(4.3,0,0);ledG.add(ledScr);
const ledLo=document.createElement('canvas');ledLo.width=128;ledLo.height=48;const ledLx=ledLo.getContext('2d',{willReadFrequently:true});
let ledCur={a:'',b:''},ledPrev=null,ledK=1,ledAnim=0;
function ledText(x,t,dy){x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';
  x.font='bold 19px Geist, system-ui, sans-serif';x.fillText(t.a,64,17+dy);x.font='600 11px Geist, system-ui, sans-serif';x.fillText(t.b,64,37+dy)}
function ledDraw(){const lx=ledLx;lx.clearRect(0,0,128,48);
  const e=D_EASE(ledK);if(ledPrev&&ledK<1){lx.globalAlpha=1-e;ledText(lx,ledPrev,-48*e);lx.globalAlpha=e;ledText(lx,ledCur,48*(1-e));lx.globalAlpha=1}else ledText(lx,ledCur,0);
  const px=lx.getImageData(0,0,128,48).data,x=LED.x;x.fillStyle='#07090d';x.fillRect(0,0,512,192);
  for(let j=0;j<48;j++)for(let i=0;i<128;i++){const a=px[(j*128+i)*4+3]/255;
    x.fillStyle=a>.12?`rgba(${255},${Math.round(226+29*a)},${Math.round(180+60*a)},${.35+.65*a})`:'#151a22';
    x.beginPath();x.arc(i*4+2,j*4+2,a>.12?1.6:1.1,0,6.283);x.fill()}
  LED.t.needsUpdate=true;poke()}
function setLed(a,b){if(a===ledCur.a&&b===ledCur.b)return;ledPrev=ledCur.a?{...ledCur}:null;ledCur={a,b};ledK=ledPrev&&!reduce?0:1;
  cancelAnimationFrame(ledAnim);const t0=performance.now();const step=now=>{ledK=Math.min(1,(now-t0)/850);ledDraw();if(ledK<1)ledAnim=requestAnimationFrame(step)};ledAnim=requestAnimationFrame(step)}

/* --- Gericht (hinten rechts): Säulen, Giebel, Banner mit Klausur-Countdown --- */
const courtG=new THREE.Group();courtG.position.set(3,0,-50);courtG.userData.act='court';district.add(courtG);
{const stone=dM(0xf3efe8),stone2=dM(0xe7e0d4),roof=dM(0xd9cfbf);
 dbox(19,.5,13,stone2,0,.25,0,courtG);dbox(18,.5,12,stone,0,.75,0,courtG);dbox(17,.5,11,stone2,0,1.25,0,courtG);
 dbox(13,6,7,stone,0,4.5,-1.5,courtG);
 for(let i=0;i<6;i++)dcyl(.42,6,stone,-6.25+i*2.5,4.5,4.2,courtG);
 dbox(16.4,.7,10.4,roof,0,7.85,0,courtG);
 const sh=new THREE.Shape();sh.moveTo(-8.4,0);sh.lineTo(8.4,0);sh.lineTo(0,2.6);sh.lineTo(-8.4,0);
 const ped=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:10.2,bevelEnabled:false}),stone);ped.position.set(0,8.2,-5.1);courtG.add(ped);
 dbox(3,4,.2,dM(0x8f7a64),0,3.5,2.05,courtG);
 const w=B(0xd5dfe9);dWin.push(w);[-4.5,4.5].forEach(x=>dbox(2,2.6,.1,w,x,4.6,2.02,courtG));
 blob(22,16,0,0,courtG)}
const COURT=signTex(512,128);const courtMat=new THREE.MeshBasicMaterial({map:COURT.t,toneMapped:false,fog:false});
const courtBan=new THREE.Mesh(new THREE.PlaneGeometry(11,2.75),courtMat);courtBan.position.set(0,6.1,4.75);courtG.add(courtBan);
function drawCourt(ex,acc){const x=COURT.x;x.clearRect(0,0,512,128);x.fillStyle=acc||'#0a0a0a';x.beginPath();x.roundRect?x.roundRect(4,4,504,120,28):x.rect(4,4,504,120);x.fill();
  x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';
  if(ex){x.font='600 26px Geist, system-ui, sans-serif';x.fillText(ex.title.length>30?ex.title.slice(0,29)+'…':ex.title,256,42);x.font='bold 40px Geist, system-ui, sans-serif';x.fillText(ex.days<=0?'heute':ex.days===1?'morgen':`in ${ex.days} Tagen`,256,88)}
  else{x.font='600 34px Geist, system-ui, sans-serif';x.fillText('Keine Klausur eingetragen',256,64)}
  COURT.t.needsUpdate=true;poke()}

/* --- Bibliothek (vorne links): große Glasfront, Regale füllen sich mit Skripten --- */
const libG=new THREE.Group();libG.position.set(-14,0,42);libG.userData.act='lib';district.add(libG);
{const brick=dM(0xe9cdb6),trim=dM(0xf3efe8);
 dbox(15,.4,11,trim,0,.2,0,libG);dbox(14,7,10,brick,0,3.9,0,libG);dbox(14.6,.6,10.6,trim,0,7.7,0,libG);
 dbox(12,5,.12,GL,0,3.8,5.02,libG);
 for(let i=0;i<5;i++)dbox(.18,5,.2,trim,-6+i*3,3.8,5.06,libG);
 const w=B(0xd5dfe9);dWin.push(w);for(let i=0;i<4;i++)dbox(.1,2,1.8,w,7.03,4.6,-3.2+i*2.1,libG);
 for(let r=0;r<3;r++)dbox(11.6,.12,1.2,dM(0xb8946f),0,1.9+r*1.55,3.9,libG);
 blob(18,14,0,0,libG)}
const libSign=signTex(512,96);libSign.x.fillStyle='#f3efe8';libSign.x.fillRect(0,0,512,96);libSign.x.fillStyle='#6b5a49';libSign.x.font='600 54px Geist, system-ui, sans-serif';libSign.x.textAlign='center';libSign.x.textBaseline='middle';libSign.x.fillText('BIBLIOTHEK',256,52);
{const m=new THREE.Mesh(new THREE.PlaneGeometry(6,1.1),new THREE.MeshLambertMaterial({map:libSign.t}));m.position.set(0,6.85,5.03);libG.add(m)}
const books=new THREE.Group();libG.add(books);
const BOOK_C=[0xf3b0aa,0xb2cbf3,0xa8dcbb,0xf3e7cf,0xd8c3e8,0xf6d6d0,0x9fb7d9];
const bookM=BOOK_C.map(c=>dM(c));let bookN=-1;
function setBooks(n){n=Math.max(0,Math.min(60,n));if(n===bookN)return;bookN=n;books.clear();
  for(let i=0;i<n;i++){const row=Math.floor(i/20),k=i%20,h=.9+((i*37)%5)*.08;dbox(.42,h,.9,bookM[(i*3)%bookM.length],-5.3+k*.56,1.96+row*1.55+h/2,3.9,books)}
  dirtyShadow();poke()}

/* --- Park (vorne rechts): Bäume wachsen mit der Lernserie --- */
const parkG=new THREE.Group();parkG.position.set(42,0,-14);parkG.userData.act='park';district.add(parkG);
{const lawn=new THREE.Mesh(roundedBoxGeo(20,.3,16,3),dM(0xc9e3c3));lawn.position.y=.15;parkG.add(lawn);
 dbox(20.2,.12,2,dM(0xe6dccb),0,.32,0,parkG);
 [[-6,5.4],[5,-5.4]].forEach(([x,z])=>{dbox(2.2,.12,.6,dM(0xb8946f),x,.85,z,parkG);dbox(.12,.6,.12,dM(0x6b635b),x-.9,.6,z,parkG);dbox(.12,.6,.12,dM(0x6b635b),x+.9,.6,z,parkG)});
 blob(23,19,0,0,parkG)}
const trees=new THREE.Group();parkG.add(trees);
const TRUNK=dM(0x9a7b5f),LEAF=[0x8fcf9a,0x7cc28b,0xa3d9a5,0x93c79b].map(c=>dM(c));
const TREE_POS=[[-7,-5],[-2.5,-5.6],[2,-4.8],[7,-5.4],[-7.6,-1.8],[7.4,-2.2],[-7,3],[-2.6,4.6],[2.4,3.6],[7.2,4.2],[-4.6,6.4],[4.4,6.6]];
let treeKey='';
function setTrees(n){const full=Math.min(TREE_POS.length,Math.floor(n/7)),part=n>0&&full<TREE_POS.length?(n%7)/7:0,key=full+'|'+part.toFixed(2);if(key===treeKey)return;treeKey=key;trees.clear();
  const add=(i,s)=>{const [x,z]=TREE_POS[i],g=new THREE.Group();g.position.set(x,.3,z);g.scale.setScalar(s);
    dcyl(.22,1.6,TRUNK,0,.8,0,g,8);const f=new THREE.Mesh(new THREE.IcosahedronGeometry(1.25,1),LEAF[i%LEAF.length]);f.position.y=2.3;g.add(f);
    const f2=new THREE.Mesh(new THREE.IcosahedronGeometry(.85,1),LEAF[(i+1)%LEAF.length]);f2.position.set(.45,2.95,.2);g.add(f2);trees.add(g)};
  for(let i=0;i<full;i++)add(i,.9+((i*7)%3)*.1);if(part>0)add(full,.3+.5*part);dirtyShadow();poke()}

/* --- Höhe am Boden halten, Licht, Daten --- */
function placeDistrict(){const gy=ground.position.y+.02;district.position.y=gy;
  const H=Math.max(8,LED_TOP-gy);ledBody.scale.y=H;ledBody.position.y=H/2;ledCap.position.y=H+.3;
  ledBands.forEach((b,i)=>{const y=2+i*3.1;b.visible=y<H-8.5;b.position.y=y});
  const sy=LED_SCR_Y-gy;ledScr.position.y=sy;ledG.children.find(c=>c.userData.bezel).position.y=sy;poke()}
function districtSky(){const d=sky.d==null?1:sky.d;dWin.forEach(m=>m.color.copy(mixc(0xffd07a,0xd5dfe9,d)))}
{const _sky=applySky;applySky=function(){_sky();districtSky()}}
function districtTimeline(tl){const it=tl&&tl.items&&tl.items.find(x=>x.n===tl.floor);if(!it)return;
  setLed(`${it.n}. Semester`,it.lock?`${it.label} · noch im Bau`:it.cur?`${it.label} · aktuell`:it.label)}
function districtHud(h){if(!h)return;drawCourt(h.exam,getComputedStyle(document.documentElement).getPropertyValue('--acc').trim()||'#0a0a0a');
  setBooks(h.pdfs||0);setTrees(h.streak?h.streak.n:0)}
addEventListener('jt:timeline',e=>districtTimeline(e.detail));
addEventListener('jt:hud',e=>districtHud(e.detail));
/* Klick und Zeiger: welches Gebäude liegt unter der Maus? */
function districtAt(cx,cy){const rc=renderer.domElement.getBoundingClientRect();mv.set((cx-rc.left)/rc.width*2-1,-(cy-rc.top)/rc.height*2+1);ray.setFromCamera(mv,cam);
  const h=ray.intersectObject(district,true)[0];let o=h&&h.object;while(o&&!o.userData.act)o=o.parent;return o?o.userData.act:null}
function districtClick(act){
  if(act==='court'){const ex=exams()[0];if(ex)goFloor(ex.sem);openSek('termine')}
  else if(act==='lib')openSek('ablage');
  else if(act==='led'){if(floor!==curSem)goFloor(curSem)}
  else if(act==='park'){const n=streak();toast(n?`${n} ${n===1?'Tag':'Tage'} in Folge gelernt. Jede volle Woche pflanzt einen Baum.`:'Lerne heute, dann wächst im Park der erste Setzling.')}}
document.fonts&&document.fonts.ready.then(()=>{ledCur={a:'',b:''};districtTimeline(window.__jtTL);districtHud(window.__jtHud)});
placeDistrict();districtSky();districtTimeline(window.__jtTL);districtHud(window.__jtHud);

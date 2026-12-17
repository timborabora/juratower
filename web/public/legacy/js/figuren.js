/* ================= Figuren mit Skelett =================
   Mann und Frau kommen aus modelle/figur_mann.glb und figur_frau.glb (Blender-Projekt: Charaktere/Juratower_Charaktere.blend,
   Export mit export_figuren_app.py), die Sekretärin aus figur_sekretaerin.glb. Bewegungen: Idle, Walk, Warten, Typing, Victory,
   Winken (im Sitzen, einmal), bei der Sekretärin dazu Empfang. Maße in Metern, Blick nach +z.
   person() stellt eine Figur auf, auch bevor die Modelle geladen sind. Haut, Haare und Anzug werden je Figur eingefärbt;
   Figuren mit gleichen Farben teilen sich ein Netz, jede braucht nur einen Zeichenaufruf. */
const ANZUG={zivil:['#4BB580','#248D6D'],straf:['#F06644','#D6574D'],oeff:['#6281D0','#595EC0']},KRAWATTE='#FFBA4E'; // Jacke, Hose
const FIGUR_GR=1.25; // passend zu Tischen und Stühlen der Kanzlei
const figuren=new Set(),figurArt={},figurDa=()=>figurArt.mann&&figurArt.frau&&figurArt.sek;
const figM=new THREE.MeshLambertMaterial({vertexColors:true,skinning:true});
// Gleiche Dämpfung wie bei den Modellen mit Farbtafel (gedaempft in ebene.js), hier direkt in den Farben
const figTon=c=>{const g=.3*c.r+.59*c.g+.11*c.b,f=k=>(g+(c[k]-g)*.86)*.8;return [f('r'),f('g'),f('b')]};

// o: art (sonst nach frau), frau, farben {Skin, Hair, Jacket, Trousers, Tie}, clip, gr, schatten
function person(parent,o){const p=new THREE.Group();parent.add(p);
  const F={p,o,clip:o.clip||'Idle',tempo:1,mixer:null};figuren.add(F);if(figurDa())anziehen(F);return {p,figur:F}}
function personWeg(F){if(!F)return;figuren.delete(F);if(F.mixer)F.mixer.stopAllAction();if(F.netz)F.netz.skeleton.dispose()}
// Bewegung wechseln, weich überblendet
function bewege(F,clip,tempo=1){F.tempo=tempo;if(F.clip===clip||F.winkt)return;F.clip=clip;if(!F.mixer)return;
  const neu=F.mixer.clipAction(figurArt[F.art].clips[clip]);neu.reset().fadeIn(.25).play();if(F.aktion)F.aktion.fadeOut(.25);F.aktion=neu}

function anziehen(F){const o=F.o,A=figurArt[F.art=o.art||(o.frau?'frau':'mann')],wurzel=A.wurzel.clone(true),k={};wurzel.traverse(b=>{k[b.name]=b});
  const key=JSON.stringify(o.farben||{});let geo=A.netze.get(key);
  if(!geo){geo=new THREE.BufferGeometry();Object.entries(A.geo.attributes).forEach(([n,a])=>geo.setAttribute(n,a));geo.setIndex(A.geo.index);
    const c=new Float32Array(A.hell.length);A.teile.forEach(t=>{const hex=o.farben&&o.farben[t.teil],g=figTon(hex!=null?new THREE.Color(hex).convertSRGBToLinear():t.farbe);
      for(let i=t.von;i<t.bis;i++)for(let q=0;q<3;q++)c[3*i+q]=A.hell[3*i+q]*g[q]});
    geo.setAttribute('color',new THREE.BufferAttribute(c,3));A.netze.set(key,geo)}
  const m=new THREE.SkinnedMesh(geo,figM);m.bind(new THREE.Skeleton(A.knochen.map(n=>k[n]),A.inverse),new THREE.Matrix4());
  m.frustumCulled=false;m.raycast=()=>{};m.userData.geteilt=true;m.castShadow=o.schatten!==false;m.receiveShadow=true;
  F.knochen=k;wurzel.scale.setScalar(o.gr||FIGUR_GR);wurzel.add(m);F.p.add(wurzel);F.netz=m;
  F.mixer=new THREE.AnimationMixer(wurzel);F.aktion=F.mixer.clipAction(A.clips[F.clip]);F.aktion.play();F.mixer.setTime(Math.random()*4)}

// Angeklickte Person winkt einmal und geht danach in Warten über
function winke(F){const c=F&&F.mixer&&figurArt[F.art].clips.Winken;if(!c||reduce)return;
  const a=F.mixer.clipAction(c);a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.reset().fadeIn(.25).play();
  if(F.aktion&&F.aktion!==a)F.aktion.fadeOut(.25);F.aktion=a;F.clip='Winken';F.tempo=1;F.winkt=true;poke()}

/* Blick zur Kamera: Kopf und Hals drehen sich zusätzlich zur Bewegung zur Kamera und etwas zur Maus,
   höchstens 35° zur Seite und 15° hoch oder runter, weich nachgezogen. F.schaut setzt der Bildaufbau (settings.js). */
const BLICK_SEITE=35*Math.PI/180,BLICK_HOCH=15*Math.PI/180,BLICK_MAUS=.7,maus={x:0,y:0,da:false};
addEventListener('pointermove',e=>{maus.x=e.clientX;maus.y=e.clientY;maus.da=true});
const _v=new THREE.Vector3(),_r=new THREE.Vector3(),_u=new THREE.Vector3(),_h=new THREE.Vector3(),_q=new THREE.Quaternion(),_qp=new THREE.Quaternion(),_qr=new THREE.Quaternion(),_e=new THREE.Euler();
function blicke(F,dt){const k=F.knochen;if(!k||!k.Head)return;F.blick=F.blick||{s:0,h:0,w:0};const B=F.blick;
  const ziel=F.schaut?1:0;B.w+=(ziel-B.w)*(1-Math.exp(-dt*5));if(B.w<.002&&!F.schaut){B.w=0;return}if(dt<=0)return
  F.p.updateMatrixWorld(true);F.p.getWorldQuaternion(_q);const inv=_q.clone().invert();
  _v.set(0,0,1).applyQuaternion(cam.quaternion);_r.set(1,0,0).applyQuaternion(cam.quaternion);_u.set(0,1,0).applyQuaternion(cam.quaternion);
  if(maus.da&&F.schaut){k.Head.getWorldPosition(_h).project(cam);const r=stage.getBoundingClientRect(),
    dx=Math.max(-1,Math.min(1,(maus.x-r.left)/r.width*2-1-_h.x)),dy=Math.max(-1,Math.min(1,1-(maus.y-r.top)/r.height*2-_h.y));
    _v.addScaledVector(_r,dx*BLICK_MAUS).addScaledVector(_u,dy*BLICK_MAUS)}
  _v.applyQuaternion(inv);
  const s=Math.max(-BLICK_SEITE,Math.min(BLICK_SEITE,Math.atan2(_v.x,_v.z))),h=Math.max(-BLICK_HOCH,Math.min(BLICK_HOCH,Math.atan2(_v.y,Math.hypot(_v.x,_v.z))));
  const g=1-Math.exp(-dt*6);B.s+=(s-B.s)*g;B.h+=(h-B.h)*g;
  // Drehung im Raum der Figur, auf Hals (40 %) und Kopf (60 %) verteilt. Knochen ohne eigene Spur im Clip setzt der Mixer nicht zurück,
  // darum merkt sich F.blickVor die Lage davor (figurenStep stellt sie vor dem nächsten Schritt wieder her)
  F.blickVor=[];[[k.Neck,.4],[k.Head,.6]].forEach(([b,a])=>{if(!b)return;F.blickVor.push([b,b.quaternion.clone()]);_e.set(-B.h*a*B.w,B.s*a*B.w,0,'YXZ');_qr.setFromEuler(_e).premultiply(_q).multiply(inv);
    b.parent.getWorldQuaternion(_qp);b.quaternion.premultiply(_qp.clone().invert().multiply(_qr).multiply(_qp));b.updateMatrixWorld(true)})}
// Für die Bildrate: Läuft gerade ein Winken oder dreht sich ein Kopf?
const figurenAktiv=()=>{for(const F of figuren)if(F.winkt||(F.blick&&F.blick.w>.002&&!F.schaut))return true;return false};

let figurRest=0;
// Weit herausgezoomt reichen wenige Schritte pro Sekunde
function figurenStep(dt){figurRest+=dt;if(figurRest<(cam.zoom<.6?.06:0))return;const d=figurRest;figurRest=0;
  figuren.forEach(F=>{if(!F.mixer)return;for(let o=F.p;o;o=o.parent)if(!o.visible)return;if(F.blickVor){F.blickVor.forEach(([b,q])=>b.quaternion.copy(q));F.blickVor=null}F.mixer.update(d*F.tempo);
    if(F.winkt&&F.aktion&&F.aktion.time>=F.aktion.getClip().duration-.3){F.winkt=false;bewege(F,'Warten')}
    blicke(F,d)})}

(()=>{
  const laden=(art,datei)=>new THREE.GLTFLoader().load('/legacy/modelle/'+datei,g=>{
    const netze=[];g.scene.traverse(o=>{if(o.isSkinnedMesh)netze.push(o)});
    const hell=[],teile=[],geos=netze.map(n=>{const q=n.geometry.clone(),c=q.attributes.color,von=hell.length/3,f=c.normalized?1/(c.array instanceof Uint8Array?255:65535):1;
      for(let i=0;i<c.count;i++)hell.push(c.getX(i)*f,c.getY(i)*f,c.getZ(i)*f);
      teile.push({teil:n.material.name.split('_')[1],farbe:n.material.color.clone(),von,bis:hell.length/3});q.deleteAttribute('color');return q});
    const sk=netze[0].skeleton;
    figurArt[art]={geo:THREE.BufferGeometryUtils.mergeBufferGeometries(geos,false),hell,teile,netze:new Map(),knochen:sk.bones.map(b=>b.name),inverse:sk.boneInverses,
      clips:Object.fromEntries(g.animations.map(a=>[a.name,a]))};
    netze.forEach(n=>n.parent.remove(n));g.scene.traverse(o=>{if(/^Rig_/.test(o.name))o.position.set(0,0,0)});figurArt[art].wurzel=g.scene; // in der Blender-Datei stehen beide nebeneinander
    if(figurDa()){figuren.forEach(anziehen);dirtyShadow();poke()}},undefined,
    e=>{console.error('Figuren',e);toast('Die Figuren konnten nicht geladen werden. Starte die App bitte neu.')});
  laden('mann','figur_mann.glb');laden('frau','figur_frau.glb');laden('sek','figur_sekretaerin.glb');
})();

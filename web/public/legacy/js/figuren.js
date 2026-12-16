/* ================= Figuren mit Skelett =================
   Mann und Frau kommen aus modelle/figur_mann.glb und figur_frau.glb (Blender-Projekt: Charaktere/Juratower_Charaktere.blend,
   Export mit export_figuren_app.py), die Sekretärin aus figur_sekretaerin.glb. Bewegungen: Idle, Walk, SitIdle, Typing, Victory,
   bei der Sekretärin dazu Empfang. Maße in Metern, Blick nach +z.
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
function bewege(F,clip,tempo=1){F.tempo=tempo;if(F.clip===clip)return;F.clip=clip;if(!F.mixer)return;
  const neu=F.mixer.clipAction(figurArt[F.art].clips[clip]);neu.reset().fadeIn(.25).play();if(F.aktion)F.aktion.fadeOut(.25);F.aktion=neu}

function anziehen(F){const o=F.o,A=figurArt[F.art=o.art||(o.frau?'frau':'mann')],wurzel=A.wurzel.clone(true),k={};wurzel.traverse(b=>{k[b.name]=b});
  const key=JSON.stringify(o.farben||{});let geo=A.netze.get(key);
  if(!geo){geo=new THREE.BufferGeometry();Object.entries(A.geo.attributes).forEach(([n,a])=>geo.setAttribute(n,a));geo.setIndex(A.geo.index);
    const c=new Float32Array(A.hell.length);A.teile.forEach(t=>{const hex=o.farben&&o.farben[t.teil],g=figTon(hex!=null?new THREE.Color(hex).convertSRGBToLinear():t.farbe);
      for(let i=t.von;i<t.bis;i++)for(let q=0;q<3;q++)c[3*i+q]=A.hell[3*i+q]*g[q]});
    geo.setAttribute('color',new THREE.BufferAttribute(c,3));A.netze.set(key,geo)}
  const m=new THREE.SkinnedMesh(geo,figM);m.bind(new THREE.Skeleton(A.knochen.map(n=>k[n]),A.inverse),new THREE.Matrix4());
  m.frustumCulled=false;m.raycast=()=>{};m.userData.geteilt=true;m.castShadow=o.schatten!==false;m.receiveShadow=true;
  wurzel.scale.setScalar(o.gr||FIGUR_GR);wurzel.add(m);F.p.add(wurzel);F.netz=m;
  F.mixer=new THREE.AnimationMixer(wurzel);F.aktion=F.mixer.clipAction(A.clips[F.clip]);F.aktion.play();F.mixer.setTime(Math.random()*4)}

let figurRest=0;
// Weit herausgezoomt reichen wenige Schritte pro Sekunde
function figurenStep(dt){figurRest+=dt;if(figurRest<(cam.zoom<.6?.06:0))return;const d=figurRest;figurRest=0;
  figuren.forEach(F=>{if(!F.mixer)return;for(let o=F.p;o;o=o.parent)if(!o.visible)return;F.mixer.update(d*F.tempo)})}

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

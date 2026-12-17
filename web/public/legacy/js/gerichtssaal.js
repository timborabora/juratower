/* ================= Gerichtssaal von innen =================
   Klick aufs Gericht: Das Bild wechselt sofort in den Saal, zeitgleich mit dem Blatt (ohne Kamerafahrt zum Gebäude) (modelle/gerichtssaal.glb,
   Blender-Projekt: Gerichtssaal/Juratower_Gerichtssaal.blend, Export mit _tools/export_gerichtssaal_app.py).
   Links liegt das Gericht-Panel als Blatt Papier (style.css, #panel[data-geb=court]), rechts sitzt der Richter
   und spielt 'Richter_Idle' (13 s) in Schleife, Blatt und Hammer laufen mit. Blick wie Kamera_A_Panel_links.
   Solange der Saal zu sehen ist, zeichnet der Composer dessen Szene und Kamera statt der Stadt. */
const saal={szene:null,cam:null,mixer:null,an:false,soll:false,laden:null};
const saalVeil=(()=>{const d=document.createElement('div');d.id='saalVeil';d.setAttribute('aria-hidden','true');stage.appendChild(d);
  ['pointerdown','pointermove','pointerup','click','wheel','contextmenu'].forEach(n=>d.addEventListener(n,e=>{e.stopPropagation();if(n==='wheel')e.preventDefault()},{passive:false}));return d})();

function saalLaden(){if(saal.laden)return saal.laden;
  saal.laden=new Promise((ok,nein)=>new THREE.GLTFLoader().load('/legacy/modelle/gerichtssaal.glb',g=>{
    const sz=new THREE.Scene();sz.background=new THREE.Color(0xf1e4d4);
    sz.add(new THREE.HemisphereLight(0xfff8ee,0x8c7c6c,.8));
    const sonne=new THREE.DirectionalLight(0xfff1de,.5);sonne.position.set(9,7,3);sz.add(sonne); // durch die Fenster (+x)
    const L=o=>new THREE.MeshLambertMaterial(o),stoffe=new Map();
    g.scene.traverse(o=>{if(!o.isMesh)return;const m=o.material;o.raycast=()=>{};
      if(o.isSkinnedMesh){ // Richter: Farbe wie die Figuren der Kanzlei (figuren.js), Verlauf aus der Vertexfarbe
        o.material=L({vertexColors:!!o.geometry.attributes.color,skinning:true,color:new THREE.Color().setRGB(...figTon(m.color))});o.frustumCulled=false;return}
      if(!stoffe.has(m)){if(m.map){m.map.encoding=THREE.sRGBEncoding;m.map.anisotropy=4}
        stoffe.set(m,m.name==='M_Glas'?L({map:m.map,transparent:true,opacity:.3,depthWrite:false})
          :m.name==='M_Licht'?gedaempft(L({map:m.map,emissive:0xffffff,emissiveMap:m.map,emissiveIntensity:.55})):gedaempft(L({map:m.map})))}
      o.material=stoffe.get(m)});
    sz.add(g.scene);
    saal.cam=g.cameras[0];saal.cam.near=.1;saal.cam.far=80;
    saal.mixer=new THREE.AnimationMixer(g.scene);
    const d=Math.max(...g.animations.map(a=>a.duration));g.animations.forEach(a=>{a.duration=d;saal.mixer.clipAction(a).play()});
    saal.szene=sz;ok()},undefined,e=>{console.error('Gerichtssaal',e);saal.laden=null;nein(e)}));
  return saal.laden}

const saalWarte=ms=>new Promise(r=>setTimeout(r,reduce?0:ms));
const saalBlende=zu=>{saalVeil.classList.remove('sofort');saalVeil.classList.toggle('zu',zu);return saalWarte(zu?280:380)};
// Vorhang ohne Übergang zu: der Saal kommt gleichzeitig mit dem Blatt (#panel gleitet in 0,38 s herein)
const saalVorhang=()=>{saalVeil.classList.add('sofort','zu');void saalVeil.offsetWidth};
let saalKette=Promise.resolve();
function saalWechsel(){saalKette=saalKette.then(async()=>{
  if(saal.soll===saal.an)return;
  if(saal.soll){saalVorhang();try{await saalLaden()}catch(e){saalBlende(false);toast('Der Gerichtssaal konnte nicht geladen werden. Starte die App bitte neu.');return}
    if(!saal.soll)return saalBlende(false)}
  else await saalBlende(true);
  saal.an=saal.soll;const rp=composer.passes[0];rp.scene=saal.an?saal.szene:scene;rp.camera=saal.an?saal.cam:cam;
  $('ctx').classList.toggle('saal',saal.an);stage.classList.toggle('saal',saal.an);
  if(saal.an){saal.cam.aspect=stage.clientWidth/stage.clientHeight;saal.cam.updateProjectionMatrix()}
  poke();await saalWarte(30);await saalBlende(false)})}

// Saal vorab laden, sobald die Stadt steht, damit der erste Klick aufs Gericht nicht warten muss
setTimeout(()=>(window.requestIdleCallback||setTimeout)(()=>saalLaden().catch(()=>{})),4000);

// Jedes Bild (settings.js): Saal an oder aus, Richter bewegen
function saalStep(dt){
  const soll=panel.dataset.geb==='court'&&$('ctx').classList.contains('detail');
  if(soll!==saal.soll){saal.soll=soll;saalWechsel()}
  if(!saal.an)return;
  if(!reduce)saal.mixer.update(dt);
  const a=stage.clientWidth/Math.max(1,stage.clientHeight);if(Math.abs(saal.cam.aspect-a)>1e-3){saal.cam.aspect=a;saal.cam.updateProjectionMatrix()}}

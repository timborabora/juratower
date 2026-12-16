/* ================= Viertel um die Kanzlei =================
   Straßen, Felder, Laternen, Bäume, Fahrzeuge und der Turm unter der Etage kommen aus modelle/viertel.glb
   (Blender-Projekt: Umgebung/Juratower_Umgebung.blend, Export mit export_umgebung_app.py). Maße in Metern.
   Auf den vier benannten Feldern stehen Gericht, Bibliothek, LED-Turm und Park (gebaeude.js).
   Alles steht auf dem Boden und bewegt sich beim Etagenwechsel mit dem Sockel mit (placeDistrict). */
const district=new THREE.Group();scene.add(district);
const FELD_AKT={Platz_Gericht:'court',Platz_Bibliothek:'lib',Platz_Medienhaus:'led',Platz_Park:'park'};
let viertel=null; // gesetzt, sobald das Modell steht
function placeDistrict(){district.position.y=ground.position.y+INSEL;poke()}

/* --- Abends leuchten die Fenster im Turm warm und die Laternen werfen Licht auf die Straße --- */
function districtSky(){if(!viertel)return;const L=sky.L||0;viertel.licht.forEach(i=>{i.visible=L>.05;i.material.opacity=L*i.userData.hell});viertel.fenster.emissive.setHex(0xffb75e).convertSRGBToLinear().multiplyScalar(L*.55)}
{const _sky=applySky;applySky=function(){_sky();districtSky();gebaeudeSky()}}

/* --- Fahrzeuge fahren, solange die Straße im Bild ist --- */
const verkehrAn=()=>!!viertel&&!reduce&&cam.zoom<1.9;
function verkehrStep(dt){if(verkehrAn()){viertel.verkehr.schritt(dt);viertel.zeichnen()}}

(()=>{
  const F=1/WS,nul=()=>{};
  function aufbauen(root){
    root.updateMatrixWorld(true);
    const teile=[],autos=[];root.traverse(o=>{if(o.isMesh)teile.push(o);if(o.userData.fahrzeug)autos.push(o)});
    const map=teile[0].material.map;map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
    const neu=()=>gedaempft(new THREE.MeshLambertMaterial({map})),mat=neu(),fenster=neu();
    const matOf=t=>t.material.name==='M_Fenster'?fenster:mat;
    const still=m=>{m.raycast=nul;return m}; // Klicks laufen über einfache Quader, nicht über einzelne Dreiecke
    const nameOf=t=>/^M_|^mesh/i.test(t.name)&&t.parent?t.parent.name:t.name;

    /* Turm: Stockwerk als Vorlage zum Stapeln, Erdgeschoss ersetzt den Sockel */
    const turm=(re,oben)=>teile.filter(t=>re.test(nameOf(t))).map(t=>{const g=t.geometry.clone();g.applyMatrix4(t.matrixWorld);g.translate(0,-oben,0);return [g,matOf(t)]});
    const stock=turm(/^Stockwerk_1/,9),erd=turm(/^Erdgeschoss/,5);
    const stelle=(v,p,h)=>{v.forEach(([g,m])=>{const o=still(new THREE.Mesh(g,m));o.scale.set(F,1,F);o.castShadow=o.receiveShadow=true;p.add(o)});
      const k=new THREE.Mesh(new THREE.BoxGeometry(37.2*F,h,37.2*F),hitM);k.position.y=-h/2;p.add(k)};
    baseG.clear();stelle(erd,baseG,5);

    /* Straßen, Felder, Laternen, Bäume: gleiche Teile in einem Aufruf zeichnen */
    const imAuto=t=>{for(let o=t;o;o=o.parent)if(o.userData.fahrzeug)return o;return null};
    const gruppen=new Map();
    teile.forEach(t=>{const n=nameOf(t);if(/^(Stockwerk|Erdgeschoss|Name_)/.test(n)||imAuto(t)||(/^Rasen_/.test(n)&&!/frei/i.test(n)))return; // die vier Gebäude bringen ihr Grundstück mit
      const k=t.geometry.uuid;if(!gruppen.has(k))gruppen.set(k,{t,flach:/^(Boden_Insel|Strand|Strasse|Kreuzung|Gehweg|Rasen)/.test(n),M:[]});gruppen.get(k).M.push(t.matrixWorld)});
    const viele=(geo,n,m=mat)=>{const i=still(new THREE.InstancedMesh(geo,m,n));i.frustumCulled=false;district.add(i);return i};
    gruppen.forEach(g=>{const i=viele(g.t.geometry,g.M.length);g.M.forEach((m,k)=>i.setMatrixAt(k,m));i.castShadow=!g.flach;i.receiveShadow=true});

    /* Laternen: Lichtkegel auf dem Boden und heller Lampenkopf, nur abends sichtbar */
    const lat=teile.filter(t=>/^Leuchte_/.test(nameOf(t))),alle=teile.filter(t=>/^(Leuchte|Brueckenleuchte)_/.test(nameOf(t)));
    lat[0].geometry.computeBoundingBox();const bb=lat[0].geometry.boundingBox,arm=bb.min.z,hoch=bb.max.y; // Ausleger zeigt nach -z
    const leucht=(lat,geo,o,hell,y,z)=>{const i=viele(geo,lat.length,Object.assign(new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}),o));i.renderOrder=2;i.userData.hell=hell;const P=new THREE.Matrix4().makeTranslation(0,y,z);lat.forEach((t,k)=>i.setMatrixAt(k,new THREE.Matrix4().multiplyMatrices(t.matrixWorld,P)));return i};
    // Der Verlauf des Lichtkegels wird gerechnet. Als Bild mit Transparenz rauscht er in WebKit (Mac) bunt.
    const kegel=s=>{s.vertexShader='varying vec2 vQ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv*2.-1.;');
      s.fragmentShader='varying vec2 vQ;\n'+s.fragmentShader.replace('#include <map_fragment>','float kr=max(0.,1.-length(vQ));diffuseColor.a*=kr*kr;')};
    const licht=[leucht(lat,new THREE.PlaneGeometry(17,17).rotateX(-Math.PI/2),{color:new THREE.Color(0xffb860),blending:THREE.AdditiveBlending,onBeforeCompile:kegel},.34,.06,arm+.6),leucht(alle,new THREE.BoxGeometry(.42,.07,.8),{color:new THREE.Color(0xffe2a8)},1,hoch-.42,arm+.55)];

    /* Unsichtbare Klickflächen auf den vier Feldern */
    Object.entries(FELD_AKT).forEach(([n,act])=>{const p=root.getObjectByName(n),m=new THREE.Mesh(new THREE.BoxGeometry(42,.4,42),hitM);p.getWorldPosition(m.position);m.userData.act=act;district.add(m)});

    /* Fahrzeuge: Aufbau je Art, alle Räder und weichen Schatten zusammen */
    const LANG={Bus:10.6,Lieferwagen:5.5},ACHSE={Bus:5.8,Lieferwagen:3.4},q=new THREE.Quaternion(),p=new THREE.Vector3(),s1=new THREE.Vector3(),rein=new THREE.Vector3();
    const liste=autos.map(a=>{const art=a.userData.fahrzeug;a.matrixWorld.decompose(p,q,s1);rein.set(1,0,0).applyQuaternion(q);
      const raeder=[];let rumpf=null;a.traverse(o=>{if(!o.isMesh)return;if(/_Rad_/.test(nameOf(o))){const M=new THREE.Matrix4().copy(a.matrixWorld).invert().multiply(o.matrixWorld);raeder.push({M,r:new THREE.Vector3().setFromMatrixScale(M).x,geo:o.geometry})}else rumpf=o});
      return {art,rumpf,raeder,y0:p.y,x:p.x,y:-p.z,w:Math.atan2(-rein.z,rein.x),lang:LANG[art]||4.4,achse:ACHSE[art]||2.6,gross:art in LANG,tempo:art==='Bus'?5.5:7,kurve:art==='Bus'?3.2:4}});
    const verkehr=neuerVerkehr(liste),arten=new Map();
    liste.forEach(c=>{const k=c.rumpf.geometry;if(!arten.has(k))arten.set(k,[]);arten.get(k).push(c)});
    arten.forEach((l,geo)=>{const i=viele(geo,l.length);i.receiveShadow=true;l.forEach((c,k)=>{c.bild=i;c.nr=k})});
    const rad=viele(liste[0].raeder[0].geo,liste.reduce((n,c)=>n+c.raeder.length,0)),schatten=viele(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),liste.length,aoM);schatten.renderOrder=1;
    const A=new THREE.Matrix4(),R=new THREE.Matrix4(),Z=new THREE.Matrix4();
    const zeichnen=()=>{let n=0;liste.forEach((c,i)=>{A.makeRotationY(c.w).setPosition(c.x,c.y0,-c.y);c.bild.setMatrixAt(c.nr,A);c.bild.instanceMatrix.needsUpdate=true;
        c.raeder.forEach(r=>{rad.setMatrixAt(n++,R.multiplyMatrices(A,r.M).multiply(Z.makeRotationZ(-c.km/r.r)))});
        schatten.setMatrixAt(i,R.multiplyMatrices(A,Z.makeScale(c.lang*1.3,1,c.gross?3.9:3.2).setPosition(0,.03,0)))});
      rad.instanceMatrix.needsUpdate=schatten.instanceMatrix.needsUpdate=true};
    zeichnen();

    viertel={fenster,licht,verkehr,zeichnen,stockwerk:g=>stelle(stock,g,4)};
    buildTower(floor);
    gebaeudeLaden(Object.fromEntries(Object.keys(FELD_AKT).map(n=>[n,root.getObjectByName(n).matrixWorld.clone()])),map);
  }
  new THREE.GLTFLoader().load('/legacy/modelle/viertel.glb',g=>{
    // Während eines Etagenwechsels warten, sonst stören sich Aufbau und Animation
    const los=()=>switching?setTimeout(los,100):aufbauen(g.scene);los()},undefined,
    e=>{console.error('Viertel',e);toast('Die Umgebung konnte nicht geladen werden. Starte die App bitte neu.')});
})();

/* --- Klick und Zeiger: welches Feld liegt unter der Maus? Der Turm verdeckt die Felder dahinter. --- */
function districtAt(cx,cy){const rc=renderer.domElement.getBoundingClientRect();mv.set((cx-rc.left)/rc.width*2-1,-(cy-rc.top)/rc.height*2+1);ray.setFromCamera(mv,cam);
  const h=ray.intersectObject(district,true)[0];if(!h)return null;const t=ray.intersectObjects([topF,tower,baseG],true)[0];
  return t&&t.distance<h.distance?null:h.object.userData.act||null}
function districtClick(act){
  if(act==='court')openTrain('fehler');
  else if(act==='lib')openSek('ablage');
  else if(act==='led')openSek('timer');
  else if(act==='park'){const p=parkStufe();toast(`Park auf Stufe ${p.stufe} von 5. Lernzeit der letzten 7 Tage: ${fNum(p.h)} h.`)}}
placeDistrict();

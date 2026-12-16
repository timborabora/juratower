/* ================= Kanzlei-Ebene aus Blender =================
   Boden, Wände, Möbel und Aufzug kommen fertig aus modelle/kanzlei.glb
   (Blender-Projekt: Juratower_Kanzlei_Ebene.blend, Export ohne Figuren mit export_app.py).
   Maße im Modell: Meter, y nach oben. Hier werden die Teile nach Raum zusammengefasst und mit der App verbunden:
   Farbe bei Überfahren, inaktive Gebiete, Aufzugtüren, Lampen am Abend, Lernstand neben dem Schriftzug im Boden, Blumen am Empfang. */
const WEISS=new THREE.Color(0xffffff),GRAU=new THREE.Color(0xdedbd6);
// Die Nachbearbeitung der App hebt Kontrast und Sättigung an; das Modell geht dafür etwas gedämpfter hinein
const gedaempft=m=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,TONS)*TONH;\n#endif'.replace('TONS','.86').replace('TONH','.8'))};return m};
let ebene=null; // gesetzt, sobald das Modell steht

// Inaktives Gebiet: Boden grau, Glas farblos, Tische, Teppich und Schriftzug ausgeblendet
function zoneMatOn(m,map,on,off){if(m.map!==(on?map:null)){m.map=on?map:null;m.needsUpdate=true}m.color.copy(on?WEISS:off)}
function zonePaint(z,on){if(!ebene)return;
  zoneMatOn(z.floorMat,ebene.map,on,GRAU);zoneMatOn(z.glass,ebene.map,on,WEISS);
  z.nurAktiv.forEach(o=>{o.userData.off=!on;o.visible=on})}
/* Lernstand neben dem Namen im Boden: aus den Ziffern im Modell zusammengesetzt, beides zusammen mittig auf dem Teppich */
function bodenProzent(z){if(!ebene||z.pcAlt===z.pc)return;z.pcAlt=z.pc;
  const F=1/WS,t=z.textMesh,g=t.geometry;g.boundingBox||g.computeBoundingBox();const b=g.boundingBox,w=b.max.x-b.min.x,y=b.min.y,uv=g.attributes.uv;
  let x=0;const geos=[...String(z.pc),' ','Prozent'].map(q=>{if(q===' '){x+=.22;return null}const v=ebene.ziffern[q],k=v.geo.clone();k.translate(x,y,b.max.z);x+=v.breite;return k}).filter(Boolean);
  const geo=THREE.BufferGeometryUtils.mergeBufferGeometries(geos,false);geos.forEach(k=>k.dispose());
  const u=geo.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,uv.getX(0),uv.getY(0)); // Farbe des Schriftzugs
  const voll=w+.6+x,links=z.x*WS-voll/2;z.pcMesh.geometry.dispose();z.pcMesh.geometry=geo;
  t.position.x=(links-b.min.x)*F;z.pcMesh.position.x=(links+w+.6)*F;dirtyShadow();poke()}

(()=>{
  const F=1/WS,nul=()=>{};
  // Fasst Teile mit gleichem Material zu einem Objekt zusammen; Drehpunkt ist (cx,0,cz)
  function fuse(parts,mat,cx,cz,o={}){
    const geos=parts.map(p=>{const g=p.geometry.clone();g.applyMatrix4(p.matrixWorld);g.translate(-cx,0,-cz);
      Object.keys(g.attributes).forEach(k=>{if(!['position','normal','uv'].includes(k))g.deleteAttribute(k)});return g});
    const geo=geos.length>1?THREE.BufferGeometryUtils.mergeBufferGeometries(geos,false):geos[0];if(geos.length>1)geos.forEach(g=>g.dispose());
    const m=new THREE.Mesh(geo,mat);m.position.set(cx*F,0,cz*F);m.scale.set(F,1,F);
    m.castShadow=o.cast!==false;m.receiveShadow=o.recv!==false;m.userData.layer=o.layer===undefined?1:o.layer;m.userData.core=false;
    if(!o.ray)m.raycast=nul; // Klicks laufen über Personen und Räume, nicht über einzelne Dreiecke
    (o.parent||furn).add(m);return m}

  function aufbauen(root){
    root.updateMatrixWorld(true);
    const teile=[];root.traverse(o=>{if(o.isMesh)teile.push(o)});
    const map=teile.find(t=>t.material.map).material.map;map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
    const neu=()=>gedaempft(new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,shadowSide:THREE.BackSide}));
    const mat=neu(),glas=new THREE.MeshLambertMaterial({map,transparent:true,opacity:.3,depthWrite:false});
    lampM.map=map;lampM.needsUpdate=true;
    // Ein Objekt mit zwei Materialien kommt als Gruppe an: der Name steht dann am Elternteil
    const name=t=>{let o=t;while(o&&!/^[A-Z][a-z]+_|^(Boden|Aufzug|Tresen|Laeufer|Aussenwand|Vase|Pokal|Ball|Bueste|Drucker|Kaffeeecke|Wasserspender|Plattenregal|Klingel|Schrankpflanze)$/.test(o.name)||/^M_/.test(o.name))o=o.parent;return o?o.name:t.name};
    const matOf=t=>t.material.name==='M_Licht'?lampM:t.material.name==='M_Glas'?glas:mat;
    const groups=new Map(),nimm=(key,t,o)=>{if(!groups.has(key))groups.set(key,{parts:[],...o});groups.get(key).parts.push(t)};
    const V3=new THREE.Vector3(),blumen=[],ziffern={};
    ZONES.forEach(z=>{z.nurAktiv=[];z.glass=glas.clone()});

    teile.forEach(t=>{const n=name(t);if(/^Stuhl_(zivil|straf|oeff|chef|sek)/.test(n))t.matrixWorld.elements[14]+=STUHL_VOR; // im Modell stehen die Stühle abgerückt
      const m=matOf(t),c=V3.setFromMatrixPosition(t.matrixWorld),x=c.x,zz=c.z,zid=(n.match(/_(zivil|straf|oeff|chef)(_|$)/)||[])[1],z=zid&&zoneMap[zid];
      if(/^Ziffer_/.test(n)){const geo=t.geometry.clone();geo.computeBoundingBox();geo.translate(0,-geo.boundingBox.min.y,0);Object.keys(geo.attributes).forEach(k=>{if(!['position','normal','uv'].includes(k))geo.deleteAttribute(k)});
        let o=t;while(o.userData.breite===undefined&&o.parent)o=o.parent;ziffern[n.slice(7)]={geo,breite:o.userData.breite};return}
      if(n==='Boden'){fuse([t],mat,0,0,{parent:topF,ray:true});return}
      if(/^Boden_/.test(n)){z.floorMat=neu();z.floorMat.emissive=new THREE.Color(0);fuse([t],z.floorMat,z.x*WS,z.z*WS,{cast:false,layer:0});return}
      if(/^Schrift_/.test(n)){z.textMesh=fuse([t],neu(),z.x*WS,z.z*WS,{cast:false,layer:0});const p=new THREE.Mesh(new THREE.BufferGeometry(),z.textMesh.material);p.position.copy(z.textMesh.position);p.scale.copy(z.textMesh.scale);p.receiveShadow=true;p.raycast=nul;p.userData.layer=0;p.userData.core=false;furn.add(p);z.pcMesh=p;z.nurAktiv.push(z.textMesh,p);return}
      if(/^Aufzug_Tuer/.test(n)){const d=fuse([t],mat,0,0);d.userData.sd=/0$/.test(n)?1:-1;elev.doors.push(d);return}
      if(/^(Vase|Blume_)/.test(n)){blumen.push(t);return}
      if(/^Wand_.*_Glas$/.test(n)){fuse([t],z.glass,z.x*WS,z.z*WS,{cast:false,recv:false});return}
      if(/Glas$/.test(n)){nimm('glas',t,{mat:glas,cast:false,recv:false});return}
      if(/^(Aussenwand|Wand_)/.test(n)){nimm('wand',t,{mat,ray:true});return}
      if(/^(Teppich|Laeufer)/.test(n)){if(z&&z.id!=='chef')z.nurAktiv.push(fuse([t],mat,z.x*WS,z.z*WS,{cast:false,layer:0}));else nimm('teppich',t,{mat,cast:false,layer:0});return}
      // Möbel nach Raum und Viertel, damit sie beim Etagenwechsel nacheinander erscheinen
      const platz=/^(Tisch|Stuhl)_(zivil|straf|oeff)_/.test(n),qx=Math.round(x/8)*8,qz=Math.round(zz/8)*8;
      nimm([platz?'platz'+zid:'moebel',m.uuid,qx,qz].join('|'),t,{mat:m,cx:qx,cz:qz,zone:platz?z:null,cast:m!==lampM})});
    groups.forEach(g=>{const m=fuse(g.parts,g.mat,g.cx||0,g.cz||0,g);if(g.zone)g.zone.nurAktiv.push(m)});

    /* Blumen am Empfang ab sieben Tagen Lernserie */
    {const m=fuse(blumen,mat,0,0);m.userData.nob=true;m.userData.off=true;m.visible=false;figOf('sek').flowers=m}

    platzhalter.forEach(m=>{m.parent.remove(m)});
    ebene={map,ziffern};LAW.forEach(z=>{if(z.pc===undefined)z.pc=0;bodenProzent(z)});applyZonesOn();applyStreak();applySky();
  }

  new THREE.GLTFLoader().load('/legacy/modelle/kanzlei.glb',g=>{
    // Während eines Etagenwechsels warten, sonst stören sich Aufbau und Animation
    const los=()=>switching?setTimeout(los,100):aufbauen(g.scene);los()},undefined,
    e=>{console.error('Kanzlei-Ebene',e);toast('Die Kanzlei-Ebene konnte nicht geladen werden. Starte die App bitte neu.')});
})();

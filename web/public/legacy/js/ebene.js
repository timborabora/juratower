/* ================= Kanzlei-Ebene aus Blender =================
   Boden, Wände, Möbel und Aufzug kommen fertig aus modelle/kanzlei.glb
   (Blender-Projekt: Juratower_Kanzlei_Ebene.blend, Export ohne Figuren mit export_app.py).
   Maße im Modell: Meter, y nach oben. Hier werden die Teile nach Raum zusammengefasst und mit der App verbunden:
   Farbe bei Überfahren, inaktive Gebiete, Aufzugtüren, Lampen am Abend, Raum-Aufwertungen, Blumen am Empfang. */
const GOLD=new THREE.Color(0xd4a63a),WEISS=new THREE.Color(0xffffff),GRAU=new THREE.Color(0xdedbd6),GOLDSCHRIFT=new THREE.Color(0x9a6a08).convertSRGBToLinear();
// Die Nachbearbeitung der App hebt Kontrast und Sättigung an; das Modell geht dafür etwas gedämpfter hinein
const gedaempft=m=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,TONS)*TONH;\n#endif'.replace('TONS','.86').replace('TONH','.8'))};return m};
let ebene=null; // gesetzt, sobald das Modell steht

// Inaktives Gebiet: Boden grau, Glas farblos, Tische, Teppich und Schriftzug ausgeblendet
function zoneMatOn(m,map,on,off){if(m.map!==(on?map:null)){m.map=on?map:null;m.needsUpdate=true}m.color.copy(on?WEISS:off)}
function zonePaint(z,on){if(!ebene)return;
  zoneMatOn(z.floorMat,ebene.map,on,GRAU);zoneMatOn(z.glass,ebene.map,on,WEISS);
  z.nurAktiv.forEach(o=>{o.userData.off=!on;o.visible=on})}
function zoneGold(z){if(ebene)zoneMatOn(z.textMesh.material,ebene.map,!z.gold,GOLDSCHRIFT)}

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
    const V3=new THREE.Vector3(),blumen=[],vorlage={};
    ZONES.forEach(z=>{z.nurAktiv=[];z.glass=glas.clone()});

    teile.forEach(t=>{const n=name(t),m=matOf(t),c=V3.setFromMatrixPosition(t.matrixWorld),x=c.x,zz=c.z,zid=(n.match(/_(zivil|straf|oeff|chef)(_|$)/)||[])[1],z=zid&&zoneMap[zid];
      (vorlage[n]=vorlage[n]||[]).push(t);
      if(n==='Boden'){fuse([t],mat,0,0,{parent:topF,ray:true});return}
      if(/^Boden_/.test(n)){z.floorMat=neu();z.floorMat.emissive=new THREE.Color(0);fuse([t],z.floorMat,z.x*WS,z.z*WS,{cast:false,layer:0});return}
      if(/^Schrift_/.test(n)){z.textMesh=fuse([t],neu(),z.x*WS,z.z*WS,{cast:false,layer:0});z.nurAktiv.push(z.textMesh);return}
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

    /* Raum-Aufwertungen: dieselben Gegenstände wie im Modell, auf freien Plätzen. Maße ab Raummitte, z nach vorn */
    const stelle=(z,stufe,n,x,y,zz,ry=0)=>(vorlage[n]||[]).forEach(t=>{
      // Vorlage auf ihren eigenen Ursprung zurücksetzen und neu aufstellen
      const p={geometry:t.geometry,matrixWorld:new THREE.Matrix4().compose(new THREE.Vector3(z.x*WS+x,y,z.z*WS+zz),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),ry),new THREE.Vector3().setFromMatrixScale(t.matrixWorld))};
      const m=fuse([p],matOf(t),0,0);m.userData.nob=true;m.userData.off=true;m.visible=false;z.tierItems[stufe].push(m)});
    LAW.forEach(z=>{
      stelle(z,0,'Pflanze_flur_0',7.4,.09,3.2);stelle(z,0,'Pflanze_flur_1',-7.4,.09,3.2,1);
      stelle(z,1,'Plattenregal',-7.75,.09,-4.4,Math.PI/2);
      stelle(z,2,'Sockel_0',7.4,.09,-3.6);stelle(z,2,'Bueste',7.4,1.1,-3.6,Math.PI*5/4);stelle(z,2,'Lampe_chef',-5.3,.09,7.2);
      stelle(z,3,'Sockel_1',5.3,.09,7.2);stelle(z,3,'Pokal',5.3,1.1,7.2)});

    platzhalter.forEach(m=>{m.parent.remove(m)});
    ebene={map};
    LAW.forEach(z=>{z.gold=undefined});applyZonesOn();applyTiers();applyStreak();applySky();
  }

  new THREE.GLTFLoader().load('/legacy/modelle/kanzlei.glb',g=>{
    // Während eines Etagenwechsels warten, sonst stören sich Aufbau und Animation
    const los=()=>switching?setTimeout(los,100):aufbauen(g.scene);los()},undefined,
    e=>{console.error('Kanzlei-Ebene',e);toast('Die Kanzlei-Ebene konnte nicht geladen werden. Starte die App bitte neu.')});
})();

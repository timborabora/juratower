/* ================= Die vier Gebäude =================
   Gericht, Bibliothek, Statistik Tower und Park kommen aus modelle/*.glb (Blender-Projekte: Gebaeude_*, Export mit export_gebaeude_app.py)
   und stehen auf den Feldern Platz_<Name> aus viertel.glb. Was sie zeigen, kommt aus Ninas Daten:
   - Gericht: Banner mit den offenen Fällen aus dem Fallplan (ohne Plan: Einträge der Fehlerakte), Klick öffnet die Gerichtsakte (Panels: panele.js)
   - Bibliothek: ein Regal je Quelle, gefüllt in vier Schritten; ohne Inhalt bleibt es leer. Klick zeigt das Regal
   - Statistik Tower: vorn wechselnde Zahlen (Klausur, Lernzeit, Serie, Semester), links fest das gewählte Semester, Klick öffnet die Anzeigetafel
   - Park: fünf Stufen nach der Lernzeit der letzten sieben Tage */
const gebR={stufe:1,dach:1},gebStatisch=[],gebBewegt=[],gebLaeufer=[];
const gebHell=[]; // nachts leuchten die Gebäude etwas von innen, die Bibliothek am meisten
let gebLicht=null,gebWuermer=null,parkWurzel=null,gebZeit=0;

/* --- Werte aus den Daten --- */
const fuell=(n,s)=>n>0?1+s.filter(x=>n>=x).length:0;
// Stufe, die die letzten 7 Tage bis einschließlich Tag d hergeben (ohne die Regel „höchstens eine Stufe pro Tag zurück“)
function parkZiel(d){const h=actualHours(addD(d,-6),addD(d,1)),tage=[...Array(7)].filter((_,i)=>{const x=iso(addD(d,-i));return learnDays.has(x)||reviewsByDay.some(r=>r[0]===x&&r[1]>0)}).length;
  // Wer ohne Stoppuhr lernt, bringt den Park über die Lerntage bis Stufe 4; die höchste Stufe braucht Lernzeit
  return {h,tage,ziel:Math.max(1+[1,4,8,14].filter(x=>h>=x).length,1+[1,3,5].filter(x=>tage>=x).length)}}
function parkStufe(){const {h,tage,ziel}=parkZiel(T0),heute=iso(T0),alt=store.get('kanzlei.park',null);
  let stufe=ziel;if(alt&&alt.stufe>ziel){const her=Math.max(0,Math.round((T0-new Date(alt.tag+'T00:00'))/864e5));stufe=Math.max(ziel,alt.stufe-her)} // höchstens eine Stufe pro Tag zurück
  if(!sampleNotes&&(!alt||alt.stufe!==stufe||alt.tag!==heute))store.set('kanzlei.park',{stufe,tag:heute});
  return {stufe,h,tage}}
// Ab wann fällt der Park eine Stufe, wenn ab jetzt nicht mehr gelernt wird? Mitternacht des Tages, oder null
function parkAbstieg(s){let st=s;for(let k=1;k<=8;k++){const d=addD(T0,k);st=Math.max(parkZiel(d).ziel,st-1);if(st<s)return d}return null}
function gebaeudeWerte(){const p=parkStufe(),karten=ankiOk?decks.reduce((a,d)=>a+((deckStats[d]||{}).total_in_deck||0),0)||decks.length:0,zahl={obsidian:notesAll.filter(n=>n.src!=='notion').length,anki:karten,notion:notesAll.filter(n=>n.src==='notion').length,pdf:pdfs.length,kalender:events.length};
  return {park:p,quellen:zahl,woche:{act:actualHours(monday(T0),addD(monday(T0),7)),goal:lernHours(null,monday(T0),addD(monday(T0),7))}}}

/* --- Banner am Gericht --- */
const banner=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const t=new THREE.CanvasTexture(c);t.flipY=false;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;return {c,x:c.getContext('2d'),t,n:null}})();
function bannerZeichnen(n){if(n===banner.n)return;banner.n=n;const x=banner.x;x.fillStyle='#3c4173';x.fillRect(0,0,512,512);x.strokeStyle='#ffba4e';x.lineWidth=7;x.strokeRect(24,24,464,464);
  x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';const f=(g,s,y)=>{x.font=`700 ${g}px Geist, system-ui, sans-serif`;x.fillText(s,256,y)};
  if(n){f(n>99?190:240,String(n),205);f(76,n===1?'Fall offen':'Fälle offen',385)}else{f(92,'Keine',170);f(92,'offenen',270);f(92,'Fälle',370)}
  banner.t.needsUpdate=true;poke()}

/* --- Anzeige am Statistik Tower --- */
const LED_T=6,neueLed=()=>{const c=document.createElement('canvas');c.width=512;c.height=640;const t=new THREE.CanvasTexture(c);t.flipY=false;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;return {c,x:c.getContext('2d'),t,tafeln:[],i:0,z:0,k:1,alt:null}},led=neueLed(),led2=neueLed(); // vorn und linke Seite
const ledRaster=(()=>{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.fillStyle='rgba(9,11,18,.5)';x.fillRect(0,0,8,1);x.fillRect(0,0,1,8);return led.x.createPattern(c,'repeat')})();
function ledTafeln(h,w){const a=[],std=x=>x.toLocaleString('de-DE',{maximumFractionDigits:1});
  if(h.exam)a.push(h.exam.days<=0?['Heute',h.exam.title]:[String(h.exam.days),`${h.exam.days===1?'Tag':'Tage'} bis: ${h.exam.title}`]);
  a.push([std(w.woche.act)+' h',w.woche.goal?`diese Woche von ${std(w.woche.goal)} h gelernt`:'diese Woche gelernt']);
  if(h.streak.n)a.push([String(h.streak.n),h.streak.n===1?'Tag in Folge gelernt':'Tage in Folge gelernt']);
  a.push([h.sem.pct+' %',`vom ${h.sem.n}. Semester geschafft`]);
  if(w.woche.goal&&w.woche.act>=w.woche.goal)a.push(['Stark!','Wochenziel geschafft']);
  return a}
function ledMalen(x,t,dy,a){x.globalAlpha=a;x.textAlign='center';x.textBaseline='middle';
  let g=230;x.fillStyle='#ffba4e';do{x.font=`700 ${g}px Geist, system-ui, sans-serif`;g-=8}while(x.measureText(t[0]).width>450);x.fillText(t[0],256,220+dy);
  x.fillStyle='#fff';x.font='600 58px Geist, system-ui, sans-serif';const z=[''];t[1].split(' ').forEach(w=>{const s=(z[z.length-1]+' '+w).trim();if(x.measureText(s).width>450&&z[z.length-1])z.push(w);else z[z.length-1]=s});
  if(z.length>3){z.length=3;z[2]+=' …'}z.forEach((s,i)=>x.fillText(s,256,410+i*70+dy,470));
  if(t[2]){x.fillStyle='#9aa3b8';x.font='500 46px Geist, system-ui, sans-serif';x.fillText(t[2],256,410+z.length*70+dy,470)}x.globalAlpha=1}
function ledZeichnen(l){const x=l.x,e=l.k<1?1-(1-l.k)**3:1;x.fillStyle='#171a24';x.fillRect(0,0,512,640);
  if(l.alt&&e<1)ledMalen(x,l.alt,-640*e,1-e);const t=l.tafeln[l.i];if(t)ledMalen(x,t,640*(1-e),e);
  x.fillStyle=ledRaster;x.fillRect(0,0,512,640);l.t.needsUpdate=true}
function ledStep(dt){[led,led2].forEach(l=>{if(!l.tafeln.length)return;l.z+=dt;
  if(l.k<1){l.k=Math.min(1,l.k+dt/.7);ledZeichnen(l)}
  else if(l.z>LED_T&&l.tafeln.length>1){l.z=0;l.alt=l.tafeln[l.i];l.i=(l.i+1)%l.tafeln.length;l.k=reduce?1:0;ledZeichnen(l)}})}
// Vorn wechseln die Zahlen, links steht fest das gewählte Semester (wechselt mit der Etage)
function ledDaten(t,s){led.tafeln=t;led.i%=t.length;
  if(s){const b=[s.view+'.','Semester',s.label||''],a=led2.tafeln[0];
    if(!a||a.join()!==b.join()){led2.alt=a||null;led2.tafeln=[b];led2.i=0;led2.z=0;led2.k=a&&!reduce?0:1}}
  [led,led2].forEach(l=>{if(l.k>=1)ledZeichnen(l)})}

/* --- Was gerade zu sehen ist --- */
const gebAn=g=>!g.regler||(gebR[g.regler]||0)>=g.ab;
function gebaeudeSichtbar(){gebStatisch.forEach(m=>{m.visible=gebAn(m.userData)});const nacht=(sky.L||0)>.4;
  gebBewegt.forEach(b=>{b.bild.visible=gebAn(b)&&(!b.nachts||nacht)});gebLaeufer.forEach(l=>{l.fig.p.visible=gebAn(l)});dirtyShadow();poke()}
function gebaeudeDaten(h){if(!h||!h.sem||!h.quellen)return;
  bannerZeichnen(h.fplan&&h.fplan.plan?h.fplan.heute+h.fplan.offen:h.fehler||0);ledDaten(ledTafeln(h,h),h.sem);
  const s={obsidian:[10,40,100],anki:[50,250,1000],notion:[10,40,100],pdf:[5,15,40],kalender:[10,40,100]},neu={stufe:h.park.stufe};
  Object.entries(h.quellen).forEach(([q,n])=>{neu['fuellung_'+q]=fuell(n,s[q])});
  if(Object.entries(neu).some(([k,v])=>gebR[k]!==v)){Object.assign(gebR,neu);gebaeudeSichtbar()}}
addEventListener('jt:hud',e=>gebaeudeDaten(e.detail));
function gebaeudeSky(){const L=sky.L||0;if(gebLicht){gebLicht.emissiveIntensity=.35+.65*L;gebHell.forEach(([m,k])=>{m.emissiveIntensity=k*L});gebaeudeSichtbar()}}

/* --- Bewegungen: Werte stehen als kurze Listen im Modell (Eigenschaft anim), Achsen wie in Blender --- */
const gebAchse=(v,o)=>{o.position.set(v.l[0],v.l[2],-v.l[1]);o.rotation.set(v.r[0],v.r[2],-v.r[1],'YZX');o.scale.set(v.s[0],v.s[2],v.s[1])};
function gebaeudeStep(dt){
  ledStep(dt);if(reduce||!parkWurzel||gebR.stufe<2||cam.zoom>1.9)return;gebZeit+=dt;
  gebKnoten.forEach(k=>{if(!gebAn(k))return;k.anim.forEach(a=>{const q=(((gebZeit-a.s)/a.t)%1+1)%1*(a.v.length-1),i=Math.floor(q);k.v[a.p][a.i]=a.v[i]+(a.v[i+1]-a.v[i])*(q-i)});gebAchse(k.v,k.o)});
  parkWurzel.updateMatrixWorld();
  gebBewegt.forEach(b=>{if(!b.bild.visible)return;b.knoten.forEach((o,i)=>b.bild.setMatrixAt(i,o.matrixWorld));b.bild.instanceMatrix.needsUpdate=true});
  gebLaeufer.forEach(l=>{if(l.fig.p.visible){l.fig.p.matrix.copy(l.o.matrixWorld);l.fig.p.matrixWorldNeedsUpdate=true}})}
const gebKnoten=[];

// Wird von district.js aufgerufen, sobald Straßen und Felder stehen. platz: Feldname -> Matrix
function gebaeudeLaden(platz,map){
  const nul=()=>{},L=o=>new THREE.MeshLambertMaterial(o);
  gebLicht=gedaempft(L({map,emissive:0xffffff,emissiveMap:map}));
  const glas=L({map,transparent:true,opacity:.11,depthWrite:false}),wasser=gedaempft(L({map,transparent:true,opacity:.85})),bunt=L({vertexColors:true});
  gebWuermer=new THREE.MeshBasicMaterial({color:0xffe27a});
  const bannerM=L({map:banner.t,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:banner.t,emissiveIntensity:0});gebHell.push([bannerM,.45]);const [ledM,ledM2]=[led,led2].map(l=>new THREE.MeshBasicMaterial({map:l.t,toneMapped:false,fog:false})),istLed=m=>m===ledM||m===ledM2;
  const stoff={M_Licht:gebLicht,M_Glas_Klar:glas,M_Wasser:wasser,M_Gluehwuermchen:gebWuermer,M_Banner_Dynamisch:bannerM,M_LED_Dynamisch:ledM,M_LED_Dynamisch_2:ledM2};
  const KLICK={Baukoerper:1,Gebaelk_Dach:1,Turm:1,LED_Rahmen:1,Kern:1,Glashalle_Rahmen:1,Pavillon_Bau:1};
  const bau=(datei,feld,act,hell)=>new THREE.GLTFLoader().load(`/legacy/modelle/${datei}.glb`,g=>{
    const root=g.scene,mat=gedaempft(L({map,emissive:0xffd9a0,emissiveMap:map,emissiveIntensity:0}));gebHell.push([mat,hell]);
    platz[feld].decompose(root.position,root.quaternion,root.scale);root.position.y+=.03; // knapp über dem Gehweg, sonst flimmert der Rand
    root.updateMatrixWorld(true);
    const gruppen=new Map(),bewegt=new Map(),still=m=>{m.raycast=nul;district.add(m);return m};
    // Regler und Bewegung gelten auch für alles darunter
    const von=o=>{const r={ab:0,bewegt:false};for(let e=o;e;e=e.parent){const u=e.userData;if(u.regler&&!r.regler){r.regler=u.regler;r.ab=u.sichtbar_ab}if(u.anim)r.bewegt=true}return r};
    const dauerhaft=new Set();
    root.traverse(o=>{const u=o.userData;
      if(u.anim){gebKnoten.push({o,...von(o),anim:JSON.parse(u.anim),v:{l:u.loc,r:u.rot,s:u.gr}})}
      if(/^Laeufer_/.test(o.name)){const i=gebLaeufer.length,r=von(o),fig=person(district,{frau:i%2===0,clip:'Walk',gr:1,schatten:false,farben:BUMMEL[i%BUMMEL.length]});fig.p.matrixAutoUpdate=false;fig.p.matrix.copy(o.matrixWorld);gebLaeufer.push({o,fig,...r});dauerhaft.add(o)}
      if(!o.isMesh)return;const r=von(o),b=!o.material.map&&!stoff[o.material.name],m=b?bunt:stoff[o.material.name]||mat,geo=o.geometry;
      if(b&&!geo.userData.bunt){geo.userData.bunt=true;const c=geo.attributes.color,f=c&&c.normalized?1/(c.array instanceof Uint8Array?255:65535):1,n=geo.attributes.position.count,t=figTon(o.material.color),a=new Float32Array(3*n);
        for(let i=0;i<n;i++){a[3*i]=t[0]*(c?c.getX(i)*f:1);a[3*i+1]=t[1]*(c?c.getY(i)*f:1);a[3*i+2]=t[2]*(c?c.getZ(i)*f:1)}geo.setAttribute('color',new THREE.BufferAttribute(a,3));geo.deleteAttribute('uv')}
      const key=[m.uuid,r.regler,r.ab].join('|');
      if(r.bewegt){const k=key+geo.uuid;if(!bewegt.has(k))bewegt.set(k,{m,geo,r,knoten:[]});bewegt.get(k).knoten.push(o);dauerhaft.add(o);return}
      if(!gruppen.has(key))gruppen.set(key,{m,r,geos:[]});const q=geo.clone();q.applyMatrix4(o.matrixWorld);Object.keys(q.attributes).forEach(n=>{if(!['position','normal',b?'color':'uv'].includes(n))q.deleteAttribute(n)});gruppen.get(key).geos.push(q);
      // Klick: ein Quader um jeden großen Bauteil statt einzelner Dreiecke
      let e=o;while(e&&!KLICK[e.name])e=e.parent;if(e&&!e.userData.klick){e.userData.klick=true;const B=new THREE.Box3().setFromObject(e),s=B.getSize(new THREE.Vector3()),h=new THREE.Mesh(new THREE.BoxGeometry(s.x,s.y,s.z),hitM);B.getCenter(h.position);h.userData.act=act;district.add(h)}});
    gruppen.forEach(G=>{const geo=THREE.BufferGeometryUtils.mergeBufferGeometries(G.geos,false);G.geos.forEach(q=>q.dispose());
      const n=still(new THREE.Mesh(geo,G.m));Object.assign(n.userData,G.r);n.castShadow=G.m!==glas&&G.m!==wasser&&!istLed(G.m);n.receiveShadow=!istLed(G.m);gebStatisch.push(n)});
    bewegt.forEach(b=>{const i=still(new THREE.InstancedMesh(b.geo,b.m,b.knoten.length));i.frustumCulled=false;b.knoten.forEach((o,k)=>i.setMatrixAt(k,o.matrixWorld));gebBewegt.push({bild:i,knoten:b.knoten,nachts:b.m===gebWuermer,...b.r})});
    if(datei==='park'){ // nur bewegte Teile müssen weiter mitgerechnet werden
      const weg=[];root.traverse(o=>{if(o.isMesh&&!dauerhaft.has(o)&&!o.children.length)weg.push(o)});weg.forEach(o=>o.parent.remove(o));parkWurzel=root}
    if(!window.__jtHud||!window.__jtHud.quellen)renderSide();gebaeudeDaten(window.__jtHud);gebaeudeSky();gebaeudeSichtbar()},undefined,
    e=>{console.error(datei,e);toast('Ein Gebäude konnte nicht geladen werden. Starte die App bitte neu.')});
  bau('gericht','Platz_Gericht','court',.05);bau('bibliothek','Platz_Bibliothek','lib',.2);bau('led_turm','Platz_Medienhaus','led',.05);bau('park','Platz_Park','park',.05)}
const BUMMEL=[{Jacket:'#F06644',Trousers:'#595EC0'},{Jacket:'#4BB580',Trousers:'#3c4173'},{Jacket:'#FFBA4E',Trousers:'#6281D0'},{Jacket:'#6281D0',Trousers:'#3c4173'}];
document.fonts&&document.fonts.ready.then(()=>{banner.n=null;gebaeudeDaten(window.__jtHud)});

/* ================= Grundlagen ================= */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5,sod=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()),T0=sod(new Date());
const monday=d=>{const s=sod(d);s.setDate(s.getDate()-((s.getDay()+6)%7));return s};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const daysTo=d=>Math.round((sod(d)-T0)/DAY);
const fDate=d=>d.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short'});
const fLong=d=>d.toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});
const fTime=d=>d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
const tage=n=>n===1?'1 Tag':n+' Tage';
const fNum=(n,k=1)=>n.toLocaleString('de-DE',{maximumFractionDigits:k});
/* ================= Speicher =================
   In der App ist daten.json der eigentliche Speicher. Die native Seite legt den Inhalt beim Start
   als window.__JT_DATA__ bereit, store hält ihn im Arbeitsspeicher und schreibt Änderungen gesammelt
   zurück. Der Browserspeicher (localStorage, in WebKit nur wenige MB) bekommt nur noch eine Kopie,
   damit eine ältere Version der App weiter ihre Daten findet. Im Browser (npm run dev) bleibt alles
   wie früher im localStorage.
   Umzug: Beim ersten Start mit dieser Version fehlt in daten.json die Marke kanzlei.__speicher. Dann
   gilt der localStorage (bis dahin der eigentliche Speicher), ergänzt um Schlüssel, die nur in
   daten.json stehen, und das Ergebnis wird sofort gesichert. */
let storeVoll=false;
const memStore=(()=>{if(!window.__TAURI__||!('__JT_DATA__' in window))return null;
  let file={};try{const raw=window.__JT_DATA__;file=raw?JSON.parse(raw):{};if(!file||typeof file!=='object'||Array.isArray(file))file={}}catch(e){file={}}
  const data={...file};let umzug=false;
  if(!file['kanzlei.__speicher']){umzug=true;
    for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('kanzlei.'))data[k]=localStorage.getItem(k)}
    data['kanzlei.__speicher']='1'}
  return {map:new Map(Object.entries(data).filter(([,v])=>typeof v==='string')),umzug,rev:+(data['kanzlei.__rev']||0)}})();
const store={get(k,f){try{const raw=memStore?(memStore.map.has(k)?memStore.map.get(k):null):localStorage.getItem(k);return JSON.parse(raw)??f}catch(e){return f}},
  set(k,v){let ok=true;const raw=JSON.stringify(v);
    if(memStore){memStore.map.set(k,raw);try{localStorage.setItem(k,raw)}catch(e){/* nur die Kopie, egal */}}
    else try{localStorage.setItem(k,raw)}catch(e){ok=false;
      if(!storeVoll){storeVoll=true;console.warn('Speicher voll',k,e);setTimeout(()=>typeof toast==='function'&&toast('Der App-Speicher ist voll. Neues wird gerade nicht dauerhaft gesichert.'),0)}}
    if(typeof backupSoon==='function')backupSoon();return ok}};
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ================= Tauri ================= */
const T=window.__TAURI__||null;
if(T)document.body.classList.add('tauri');
let backupTimer=null,backupLast=0,backupBusy=false,backupAgain=false,saveWarned=false;
const inv=(cmd,args)=>T.core.invoke(cmd,args);
function dataJson(){if(memStore){memStore.rev++;memStore.map.set('kanzlei.__rev',String(memStore.rev));return JSON.stringify(Object.fromEntries(memStore.map),null,1)}
  const data={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('kanzlei.'))data[k]=localStorage.getItem(k)}return JSON.stringify(data,null,1)}
async function backupNow(){if(!T)return;clearTimeout(backupTimer);backupTimer=null;if(backupBusy){backupAgain=true;return}
  backupBusy=true;backupLast=Date.now();
  try{await inv('save_data',{json:dataJson()});saveWarned=false}
  catch(e){console.warn('Sichern fehlgeschlagen',e);if(!saveWarned){saveWarned=true;const m=String(e);
    typeof toast==='function'&&toast(/STALE/.test(m)?'daten.json ist neuer als dieses Fenster. Bitte Juratower neu starten, damit nichts verloren geht.':'Deine Daten ließen sich gerade nicht sichern: '+m)}}
  finally{backupBusy=false;if(backupAgain){backupAgain=false;backupSoon()}}}
// Höchstens etwa einmal pro Sekunde schreiben, aber nie länger als eine Sekunde warten
function backupSoon(){if(!T||backupTimer)return;backupTimer=setTimeout(backupNow,Math.max(250,1000-(Date.now()-backupLast)))}
if(T){addEventListener('pagehide',()=>{if(backupTimer)backupNow()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&backupTimer)backupNow()})}
if(memStore&&memStore.umzug)setTimeout(backupNow,0);
// Ältere native Seite ohne __JT_DATA__: wie früher aus daten.json wiederherstellen, falls der Browserspeicher leer ist
if(T&&!memStore&&!localStorage.getItem('kanzlei.cfg')&&!sessionStorage.getItem('restored')){(async()=>{try{
  const raw=await inv('load_data');if(!raw)return;
  const data=JSON.parse(raw);Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,v));
  sessionStorage.setItem('restored','1');location.reload()}catch(e){console.warn(e)}})()}

/* ================= Semester ================= */
let start=store.get('kanzlei.start','W2025');
function semStart(i){const W=start[0]==='W',y=+start.slice(1);return new Date(y,(W?9:3)+6*(i-1),1)}
function semLabel(i){const d=semStart(i),y=d.getFullYear();return d.getMonth()===9?`WiSe ${String(y).slice(2)}/${String(y+1).slice(2)}`:`SoSe ${y}`}
let curSem=1,FLOORS=10,floor=1,locked=false;
function calcSem(){curSem=1;for(let i=1;i<40;i++)if(semStart(i)<=T0)curSem=i;FLOORS=Math.max(10,curSem+1)}
function semOfDate(d){let s=1;for(let i=1;i<=FLOORS+1;i++)if(semStart(i)<=d)s=i;return s}
function semFromPath(p){let m;
  if(m=p.match(/(?:^|[\/\s_-])(\d{1,2})\.?\s*(?:fach)?sem(?:ester)?\b/i))return +m[1];
  if(m=p.match(/sem(?:ester)?\s*(\d{1,2})\b/i))return +m[1];
  if(m=p.match(/\b(wise|ws)\s*(\d{2,4})/i)){const y=+m[2]<100?2000+ +m[2]:+m[2];for(let i=1;i<40;i++){const d=semStart(i);if(d.getMonth()===9&&d.getFullYear()===y)return i}}
  if(m=p.match(/\b(sose|ss)\s*(\d{2,4})/i)){const y=+m[2]<100?2000+ +m[2]:+m[2];for(let i=1;i<40;i++){const d=semStart(i);if(d.getMonth()===3&&d.getFullYear()===y)return i}}
  return null}
calcSem();
const SEKS=['Frau Albers','Herr Yilmaz','Frau Nowak','Herr Petersen','Frau Okafor','Frau Lindqvist','Herr Bauer','Frau Demir','Herr Haas','Frau Vogt','Herr Sommer','Frau Kranz'];
const sekName=i=>SEKS[(i-1)%SEKS.length];
const DEFNAMES={bgbat:'Jonas Weber',schuld:'Mira Schulz',sachen:'Paul Becker',stgbat:'Clara Wagner',stgbbt:'Tom Richter',stpo:'Emma Koch',grr:'Noah Klein',staat:'Sophie Wolf',verw:'Ben Neumann',chef:'Dr. Brandt',sek:'Frau Nowak'};
// Nachname für die Schilder, samt „von“, „de“ und Ähnlichem
const nachname=n=>{const w=n.trim().split(/\s+/);let i=w.length-1;while(i>1&&/^(von|van|vom|de|der|den|del|della|di|da|la|le|zu|zum|zur|ten|ter)$/i.test(w[i-1]))i--;return w.slice(i).join(' ')};
const personName=id=>(typeof cfg!=='undefined'&&cfg.names&&cfg.names[id])||DEFNAMES[id]||id;
const chefName=()=>personName('chef');
const CHEF='Dr. Brandt';

/* ================= Räume & Figuren ================= */
const ZONES=[
 {id:'zivil',name:'Zivilrecht',c:'#16a34a',x:-9,z:-9,kw:/zivil|bgb|privatrecht|schuldrecht|sachenrecht|zpo|^prozessrecht|arbeitsrecht|handelsrecht|gesellschaftsrecht|familienrecht|erbrecht|mietrecht|zivr|schuldr|sachenr|famr|erbr|arbr|gesr|handelsr|zpr/i,sign:[-12.4,3.2,-12.4]},
 {id:'straf',name:'Strafrecht',c:'#dc2626',x:9,z:-9,kw:/straf|stgb|stpo/i,sign:[12.4,3.2,-12.4]},
 {id:'oeff',name:'Öffentliches Recht',c:'#2563eb',x:-9,z:9,kw:/öffentlich|oeff|öff\.? ?recht|grundrecht|staats|verwaltung|verfassung|vwgo|europarecht|völkerrecht|baurecht|kommunalrecht|polizeirecht|verwr|öffr|staatsr|baur|kommr|polr|europar|eur\b|vwr/i,sign:[-12.4,3.2,12.4]},
 {id:'chef',name:'Kanzleichef',c:'#ca8a04',x:9,z:9,kw:/methodik|klausurtechnik|gutachten/i}
];
const zoneMap=Object.fromEntries(ZONES.map(z=>[z.id,z]));
const LAW=ZONES.slice(0,3);
/* Ein Symbol pro Rechtsgebiet (0.13.31), von Hand auf 24er-Raster gezeichnet: flache Flächen in der
   aufgehellten Gebietsfarbe (.m), Details dunkel (.d Fläche, .ds Strich). Öffentliches Recht ein Polizist,
   Strafrecht eine Pistole, Zivilrecht zwei Menschen nebeneinander, die Kanzlei eine Aktentasche.
   var, damit die React-Teile sie über window erreichen. */
var ZICON={
 oeff:'<path class="m" d="M4.2 21.2v-1.4a5.3 5.3 0 0 1 5.3-5.3h5a5.3 5.3 0 0 1 5.3 5.3v1.4a.8.8 0 0 1-.8.8H5a.8.8 0 0 1-.8-.8Z"/><path class="m" d="M7.4 9.6h9.2v1.5a4.6 4.6 0 0 1-9.2 0Z"/><path class="d" d="M5.6 7.6C5.6 5 8.4 3 12 3s6.4 2 6.4 4.6v.6H5.6Z"/><rect class="d" x="4.6" y="8" width="14.8" height="2" rx="1"/><circle class="m" cx="12" cy="5.7" r="1.1"/><path class="d" d="M10.9 14.5h2.2l-.35 3.6-.75.9-.75-.9Z"/><circle class="d" cx="16.4" cy="18" r="1"/>',
 straf:'<path class="d" d="M12.9 11h6.8l.95 7.6a1.3 1.3 0 0 1-1.3 1.4h-3.5a1.3 1.3 0 0 1-1.28-1.1Z"/><path class="ds" stroke-width="1.7" d="M13.2 11.4v1.4a2 2 0 0 1-2 2h-1"/><path class="m" d="M2.8 8.3a1.9 1.9 0 0 1 1.9-1.9h14.7a1.9 1.9 0 0 1 1.9 1.9v1.4a1.9 1.9 0 0 1-1.9 1.9H4.7a1.9 1.9 0 0 1-1.9-1.9Z"/><path class="ds" stroke-width="1.2" d="M15.6 8.2v1.6M17.6 8.2v1.6"/><rect class="d" x="3.6" y="5.2" width="1.6" height="1.6" rx=".5"/>',
 zivil:'<circle class="d" cx="7.3" cy="6.3" r="2.8"/><circle class="d" cx="16.7" cy="6.3" r="2.8"/><path class="m" d="M2.8 13.3a3.3 3.3 0 0 1 3.3-3.3h2.4a3.3 3.3 0 0 1 3.3 3.3v3.4a1.4 1.4 0 0 1-1.4 1.4h-.2l-.35 2.8a1 1 0 0 1-1 .9H6.7a1 1 0 0 1-1-.9l-.35-2.8h-.2a1.4 1.4 0 0 1-1.4-1.4Z"/><path class="m" d="M12.2 13.3a3.3 3.3 0 0 1 3.3-3.3h2.4a3.3 3.3 0 0 1 3.3 3.3v3.4a1.4 1.4 0 0 1-1.4 1.4h-.2l-.35 2.8a1 1 0 0 1-1 .9h-2.1a1 1 0 0 1-1-.9l-.35-2.8h-.2a1.4 1.4 0 0 1-1.4-1.4Z"/>',
 chef:'<path class="ds" stroke-width="1.9" d="M9 8.2V6.7A1.7 1.7 0 0 1 10.7 5h2.6A1.7 1.7 0 0 1 15 6.7v1.5"/><rect class="m" x="2.8" y="8" width="18.4" height="12" rx="3.2"/><path class="ds" stroke-width="1.6" d="M3 13.2h18"/><rect class="d" x="10.8" y="11.8" width="2.4" height="3.2" rx=".9"/>'};
// Runder Knopf mit dem Symbol des Gebiets; ohne bekanntes Gebiet die Aktentasche
function zIco(z,cls){const k=ZICON[z]?z:'chef',c=(zoneMap[k]||zoneMap.chef).c;
  return `<span class="zi${cls?' '+cls:''}" style="--zc:${c}" aria-hidden="true"><svg viewBox="0 0 24 24">${ZICON[k]}</svg></span>`}
window.zIco=zIco;
// Alle Rechtsgebiete gibt es in jedem Semester; welche Person wann sitzt, steht bei den Personen
const zoneOn=()=>true;
const FIGS=[
 {id:'bgbat',name:'BGB AT',zone:'zivil',d:[-2.4,-2.4],role:'Willenserklärungen, Anfechtung, Stellvertretung',kw:/willenserkl|anfecht|geschäftsfähig|stellvertret|vertragsschluss|bgb at|§\s?1[0-9]{2}\b/g},
 {id:'schuld',name:'Schuldrecht',zone:'zivil',d:[2.6,-2.0],role:'Kaufrecht, Leistungsstörungen, Delikt',kw:/schuldrecht|kaufvertrag|kaufrecht|kaufpreis|käufer|verkäufer|mangel|mängel|§\s?4[3-9][0-9]|leistungsstör|rücktritt|werkvertrag|§\s?823|schadensersatz/g},
 {id:'sachen',name:'Sachenrecht',zone:'zivil',d:[-2.0,2.6],role:'Eigentum, Besitz, Sicherheiten',kw:/sachenrecht|eigentum|besitz|§\s?9[0-9]{2}|abstraktion|hypothek|grundschuld|übereignung/g},
 {id:'stgbat',name:'StGB AT',zone:'straf',d:[-2.4,-2.4],role:'Deliktsaufbau, Vorsatz, Rechtfertigung',kw:/stgb at|strafrecht at|deliktsaufbau|vorsatz|fahrlässig|rechtfertig|notwehr|versuch|täterschaft|teilnahme|irrtum/g},
 {id:'stgbbt',name:'StGB BT',zone:'straf',d:[2.6,-2.0],role:'Vermögens- und Körperdelikte',kw:/stgb bt|strafrecht bt|diebstahl|betrug|raub|untreue|körperverletz|totschlag|mord|§\s?2[0-9]{2}\s?stgb/g},
 {id:'stpo',name:'StPO',zone:'straf',d:[-2.0,2.6],role:'Strafprozessrecht',kw:/stpo|strafprozess|strafverfahren|ermittlungsverfahren|hauptverhandlung|beweisverwert/g},
 {id:'grr',name:'Grundrechte',zone:'oeff',d:[-2.4,-2.4],role:'Verfassungsbeschwerde, Schutzbereiche',kw:/grundrecht|verfassungsbeschwerde|schutzbereich|verhältnismäß|art\.?\s?(1|2|3|4|5|8|12|14)\s?gg/g},
 {id:'staat',name:'Staatsorga',zone:'oeff',d:[2.6,-2.0],role:'Organe, Gesetzgebung, Organstreit',kw:/staatsorga|bundestag|bundesrat|gesetzgebung|organstreit|bundespräsident|staatsstruktur/g},
 {id:'verw',name:'Verwaltungsrecht',zone:'oeff',d:[-2.0,2.6],role:'VwGO, Verwaltungsakt, Polizeirecht',kw:/verwaltungsrecht|vwgo|vwvfg|verwaltungsakt|anfechtungsklage|verpflichtungsklage|polizei/g},
 {id:'chef',name:CHEF,zone:'chef',role:'Kanzleichef · fragt dich ab, kennt deine Akte',kw:/gutachten|klausurtechnik|subsumtion|methodik|obersatz|anspruchsaufbau/g,special:true},
 {id:'sek',name:'Sekretariat',zone:null,role:'Posteingang, Termine, Noten, Ablage',kw:null,special:true}
];
const figOf=id=>FIGS.find(f=>f.id===id)||(id&&id!=='sek'?FIGS.find(f=>f.id==='sek'):undefined);
const zoneOfFig=id=>(figOf(id)||{}).zone;
// Standard-Besetzung; in den Einstellungen lassen sich bis zu 10 Personen pro Gebiet anlegen
const DEF_PEOPLE=FIGS.filter(f=>!f.special).map(f=>({id:f.id,zone:f.zone,name:f.name,role:f.role,words:''})),DEF_KW=Object.fromEntries(FIGS.filter(f=>f.kw).map(f=>[f.id,f.kw.source]));
const escRe=w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function peopleList(){return (typeof cfg!=='undefined'&&cfg.people)||DEF_PEOPLE}
function figFromPerson(p){const words=[p.name,...String(p.words||'').split(',')].map(w=>w.trim().toLowerCase()).filter(w=>w.length>2).map(escRe);
  const src=[DEF_KW[p.id],...words].filter(Boolean).join('|');return {id:p.id,name:p.name||'Fach',zone:p.zone,role:p.role||'',sems:(p.sems||[]).map(Number),kw:src?new RegExp(src,'g'):null}}
const STATUS=[{k:'sitzt',v:1,c:'#16a34a'},{k:'gelernt',v:.66,c:'#84cc16'},{k:'gelesen',v:.33,c:'#f59e0b'},{k:'neu',v:0,c:'#d4d4d4'}];
const stInfo=s=>STATUS.find(x=>x.k===s)||STATUS[3];
const pillFor=s=>{const i=stInfo(s);return `<span class="pill" style="background:${i.c}1f;color:${i.k==='neu'?'#525252':i.k==='gelernt'?'#3f6212':i.k==='gelesen'?'#92400e':'#166534'}">${esc(i.k)}</span>`};

/* ================= Beispieldaten ================= */
const SAMPLE=[
['Willenserklärung','BGB AT','sitzt',4,1,'Die Willenserklärung ist die Äußerung eines auf einen Rechtserfolg gerichteten Willens.\n\n## Objektiver Tatbestand\n- Handlung, die nach außen auf einen Rechtsbindungswillen schließen lässt\n\n## Subjektiver Tatbestand\n- Handlungswille\n- Erklärungsbewusstsein (str., fehlt es: [[Anfechtung]] analog § 119 I)\n- Geschäftswille\n\nWirksam wird sie mit **Abgabe** und, wenn empfangsbedürftig, mit **Zugang** (§ 130 BGB).\n\n#bgb #vorlesung'],
['Anfechtung','BGB AT','gelernt',19,1,'## Prüfung §§ 119 ff. BGB\n1. Anfechtungserklärung (§ 143)\n2. Anfechtungsgrund (§§ 119, 120, 123)\n3. Anfechtungsfrist (§§ 121, 124)\n4. Kein Ausschluss\n\nRechtsfolge: Nichtigkeit ex tunc (§ 142 I). Bei Irrtum ggf. Ersatz des Vertrauensschadens nach § 122.\n\nSiehe [[Willenserklärung]].\n\n#bgb'],
['Kaufvertrag § 433','Schuldrecht','gelernt',9,2,'Pflichten des Verkäufers: Übergabe und Übereignung **frei von Sach- und Rechtsmängeln** (§ 433 I).\nPflichten des Käufers: Kaufpreis zahlen, Sache abnehmen (§ 433 II).\n\nBei Mangel: [[Mängelrechte § 437]].\nTrennen vom Verfügungsgeschäft, siehe [[Abstraktionsprinzip]].\n\n#schuldrecht'],
['Mängelrechte § 437','Schuldrecht','gelesen',null,2,'## Überblick\n- Nacherfüllung (§ 439) – grundsätzlich vorrangig\n- Rücktritt oder Minderung\n- Schadensersatz / Aufwendungsersatz\n\nVoraussetzung: wirksamer [[Kaufvertrag § 433]], Sachmangel bei Gefahrübergang (§ 434).\n\n#schuldrecht #klausurrelevant'],
['Abstraktionsprinzip','Sachenrecht','sitzt',22,3,'Verpflichtungs- und Verfügungsgeschäft sind **getrennt** zu beurteilen (Trennungsprinzip) und in ihrer Wirksamkeit voneinander **unabhängig** (Abstraktionsprinzip).\n\nBeispiel: [[Kaufvertrag § 433]] nichtig, Übereignung nach [[Eigentumserwerb § 929]] trotzdem wirksam → Rückabwicklung über § 812.\n\n#sachenrecht'],
['Eigentumserwerb § 929','Sachenrecht','neu',null,3,'## § 929 S. 1 BGB\n1. Einigung\n2. Übergabe\n3. Einigsein im Zeitpunkt der Übergabe\n4. Berechtigung (sonst §§ 932 ff.)\n\nVgl. [[Abstraktionsprinzip]].\n\n#sachenrecht'],
['Deliktsaufbau','StGB AT','sitzt',6,1,'## Vorsätzliches Begehungsdelikt\n1. Tatbestand\n   - objektiv\n   - subjektiv: [[Vorsatz]]\n2. Rechtswidrigkeit\n3. Schuld\n\n#strafrecht #aufbau'],
['Vorsatz','StGB AT','gelernt',16,1,'Wissen und Wollen der Tatbestandsverwirklichung.\n\n- dolus directus 1. Grades (Absicht)\n- dolus directus 2. Grades (Wissentlichkeit)\n- dolus eventualis: für möglich halten und billigend in Kauf nehmen\n\nAbgrenzung zur bewussten Fahrlässigkeit ist Klausurklassiker.\n\nGehört in den [[Deliktsaufbau]].\n\n#strafrecht'],
['Notwehr § 32','StGB AT','gelesen',null,3,'## Notwehrlage\n- gegenwärtiger, rechtswidriger Angriff\n\n## Notwehrhandlung\n- erforderlich\n- geboten (sozialethische Einschränkungen)\n\nSubjektiv: Verteidigungswille.\n\nPrüfungsort im [[Deliktsaufbau]]: Rechtswidrigkeit.\n\n#strafrecht'],
['Diebstahl § 242','StGB BT','gelernt',3,3,'## Objektiver Tatbestand\n- fremde bewegliche Sache\n- Wegnahme: Bruch fremden und Begründung neuen Gewahrsams\n\n## Subjektiver Tatbestand\n- [[Vorsatz]]\n- Absicht rechtswidriger Zueignung\n\n#strafrecht #stgb'],
['Betrug § 263','StGB BT','gelesen',null,3,'Prüfungskette: Täuschung → Irrtum → Vermögensverfügung → Vermögensschaden, verbunden durch Kausalität.\n\nSubjektiv: [[Vorsatz]] und Bereicherungsabsicht (Stoffgleichheit!).\n\n#strafrecht #stgb'],
['Verfassungsbeschwerde','Grundrechte','gelernt',11,2,'## Zulässigkeit\n1. Zuständigkeit BVerfG (Art. 93 I Nr. 4a GG)\n2. Beschwerdefähigkeit\n3. Beschwerdegegenstand\n4. Beschwerdebefugnis\n5. Rechtswegerschöpfung, Subsidiarität\n6. Form und Frist\n\n## Begründetheit\nSchutzbereich → Eingriff → Rechtfertigung. Beispiel: [[Berufsfreiheit Art. 12 GG]].\n\n#öffrecht'],
['Berufsfreiheit Art. 12 GG','Grundrechte','gelesen',null,2,'Einheitliches Grundrecht der Berufsfreiheit.\n\n## Drei-Stufen-Theorie\n1. Berufsausübungsregelungen\n2. subjektive Berufswahlregelungen\n3. objektive Berufswahlregelungen\n\nJe höher die Stufe, desto strenger die Anforderungen an die Verhältnismäßigkeit.\n\n#öffrecht #grundrechte'],
['Gesetzgebungsverfahren','Staatsorga','gelernt',40,1,'## Formelle Verfassungsmäßigkeit\n- Zuständigkeit (Art. 70 ff. GG)\n- Verfahren (Art. 76 ff. GG): Einbringung, Beschluss Bundestag, Beteiligung Bundesrat\n- Form: Ausfertigung und Verkündung (Art. 82 GG)\n\n#staatsorga'],
['Anfechtungsklage','Verwaltungsrecht','neu',null,3,'Statthaft, wenn Kläger die Aufhebung eines Verwaltungsakts begehrt (§ 42 I Alt. 1 VwGO).\n\nBegründet, soweit der VA rechtswidrig und der Kläger dadurch in seinen Rechten verletzt ist (§ 113 I 1 VwGO).\n\nAufbau im [[Gutachtenstil]].\n\n#verwaltungsrecht'],
['Gutachtenstil','Klausurtechnik','sitzt',30,1,'Obersatz → Definition → Subsumtion → Ergebnis.\n\nUrteilsstil nur bei unproblematischen Punkten. Anwendung z. B. im [[Deliktsaufbau]] oder bei der [[Anfechtungsklage]].\n\n#klausur #methodik'],
['Fragen zur Vorlesung','','neu',null,3,'Unklar geblieben:\n- Warum ist das Erklärungsbewusstsein umstritten? → [[Willenserklärung]]\n- Literatur für die Hausarbeit raussuchen\n- [[Notizen Hausarbeit]] anlegen\n\n#todo']
];
const SAMPLE_PDFS=[['Skript Schuldrecht BT.pdf',4.2,3],['Grundrechte Fallsammlung.pdf',2.8,2],['Probeklausur StGB AT.pdf',0.6,3],['Vorlesungsfolien Staatsorga.pdf',7.1,1],['Lehrbuch Sachenrecht Kap. 3.pdf',11.4,3],['BGB AT Übersicht.pdf',1.3,1]];
const WEEKLY=[
 [0,10,12,'Vorlesung Schuldrecht BT'],[0,14,16,'Lernen: Mängelrechte § 437'],
 [1,9,11,'Lernen: StGB BT Betrug'],[1,16,17.5,'AG Grundrechte'],
 [2,10,13,'Lernen: Verfassungsbeschwerde'],[2,14,16,'Vorlesung Staatsorga'],
 [3,8.5,10,'Vorlesung Strafrecht AT'],[3,13,14,'Anki-Wiederholung'],[3,15,17,'Lernen: Notwehr und Vorsatz'],
 [4,9,12,'Lernen: Sachenrecht § 929'],[4,13,14.5,'Tutorium BGB AT'],
 [5,10,12,'Wiederholung: Klausurtechnik Gutachtenstil']
];
// Klausuren relativ zum Start des Semesters bzw. zu heute
const SAMPLE_EXAMS=[[12,10,12,'Klausur Strafrecht AT'],[26,9,11,'Klausur Zivilrecht (Schuldrecht)'],[41,10,12,'Klausur Öffentliches Recht']];
const PAST_EXAMS=[[1,128,'Klausur BGB AT',11],[1,135,'Klausur Strafrecht AT I',8],[1,142,'Klausur Staatsorganisationsrecht',13],[2,120,'Klausur Grundrechte',9],[2,127,'Klausur Schuldrecht AT',7]];

/* ================= Zustand ================= */
let notesAll=[],notes=[],pdfs=[],byTitle=new Map(),sampleNotes=true,sampleCal=false,events=[];
let hiddenEv=new Set(store.get('kanzlei.hidden',[]));
let manualExams=store.get('kanzlei.exams',[]),grades=store.get('kanzlei.grades',{});

function parseNote(title,path,body){
  const fmM=body.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);const fm={};
  if(fmM)fmM[1].split('\n').forEach(l=>{const m=l.match(/^([\wäöüÄÖÜ-]+):\s*(.*)$/);if(m)fm[m[1].toLowerCase()]=m[2].trim().replace(/^["']|["']$/g,'')});
  const b=fmM?body.slice(fmM[0].length):body;
  const links=[...b.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)].map(m=>m[1].trim());
  const tags=[...new Set([...b.matchAll(/(?:^|\s)#([\p{L}\d_\/-]+)/gu)].map(m=>m[1]))];
  const fmTags=(fm.tags||'').replace(/[\[\]]/g,'').split(',').map(s=>s.trim()).filter(Boolean);
  let status=(fm.status||'neu').toLowerCase();if(!STATUS.some(s=>s.k===status))status=/sitz|fertig|kann/.test(status)?'sitzt':/lern/.test(status)?'gelernt':/les/.test(status)?'gelesen':'neu';
  let rep=null;const r=(fm.wiederholt||'').match(/(\d{4})-(\d{2})-(\d{2})/);if(r)rep=new Date(+r[1],r[2]-1,+r[3]);
  return {title,path,body:b,links,tags:[...new Set([...tags,...fmTags])],status,rep,fig:null,fmSem:fm.semester?parseInt(fm.semester):null};
}
const figInSem=(f,sem)=>f.special||!f.sems||!f.sems.length||sem==null||f.sems.includes(+sem);
function scoreFig(hay,strong,sem){let best=null,score=0;
  for(const f of FIGS){if(!f.kw||!figInSem(f,sem)||(sem!=null&&f.zone&&!zoneOn(f.zone,sem)))continue;f.kw.lastIndex=0;const s=(hay.match(f.kw)||[]).length+((strong||'').match(f.kw)||[]).length*3;if(s>score){score=s;best=f}}
  return best}
function classify(n){const b=scoreFig((n.path+' '+n.title+' '+n.tags.join(' ')+' '+n.body.slice(0,3000)).toLowerCase(),(n.path+' '+n.title).toLowerCase(),n.sem);return b?b.id:'sek'}
/* Akten: Vorlesungen (Obsidian-Ordner und Notion) und Skripte; Definitionen bleiben außen vor */
const akDir=()=>((typeof cfg!=='undefined'&&cfg.akDir)||'Vorlesungen').trim().toLowerCase();
const skDir=()=>((typeof cfg!=='undefined'&&cfg.skDir)||'PDF_Skripte').trim();
const inAk=p=>{const seg=String(p||'').split('/');return seg.slice(0,-1).some(x=>x.trim().toLowerCase()===akDir())};
let hasAk=false;
const isAkte=n=>n.src==='notion'||!hasAk||inAk(n.path);
function lectureKey(n){if(n.src==='notion')return n.course||n.title;if(!inAk(n.path))return null;
  const seg=n.path.split('/'),i=seg.findIndex(x=>x.trim().toLowerCase()===akDir()),rest=seg.slice(i+1);return rest.length>1?rest[0]:n.title}
const lectOf=k=>k&&typeof cfg!=='undefined'&&cfg.lect?cfg.lect[k]:null;
// Wem ein Ordner (Vorlesung, Skriptordner, Notion-Oberseite) fest zugeordnet ist
const folderOwner=k=>{if(!k)return null;const p=peopleList().find(p=>(p.folders||[]).includes(k));return p&&FIGS.find(f=>f.id===p.id)?p.id:null};
function assignSem(){notesAll.forEach(n=>{n.lect=lectureKey(n);const L=lectOf(n.lect);const p=(L&&+L.sem)||n.fmSem||semFromPath(n.path);n.sem=p||curSem;n.noSem=!p})}

// Vorlesungen heißen im Kalender oft nur wie das Fach („Strafverfahrensrecht“), deshalb auch Fachnamen erkennen
const SUBJ_ABBR=/(^|[\s.(/-])[A-ZÄÖÜ][a-zäöüß]{1,9}R(\b|$)/;
const SUBJ=/recht\b|rechts|prozess|verfahren|\bzpo\b|\bstpo\b|\bvwgo\b|\bbgb\b|\bstgb\b|\bgg\b|grundrechte|staatsorga|kriminologie|methodenlehre|propädeutik|grundkurs|kolloquium|rechtsgeschichte|rechtsphilosophie|schlüsselqualifikation|fallbesprechung|konversatorium|klausurenkurs/i;
function kindOf(t){if(/anki|karteikarte/i.test(t))return 'anki';if(/lern|wiederhol|repetitor/i.test(t))return 'lern';if(/klausur(?!technik|enkurs)|prüfung|examen|exam\b/i.test(t))return 'exam';
  if(/vorlesung|\bvl\b|\bag\b|arbeitsgemeinschaft|tutorium|übung|seminar|klausurenkurs/i.test(t))return 'vl';
  if(SUBJ.test(t)||SUBJ_ABBR.test(t)||LAW.some(z=>z.kw.test(t))||(typeof notesAll!=='undefined'&&notesAll.some(n=>n.lect&&n.lect.length>3&&t.toLowerCase().includes(n.lect.toLowerCase()))))return 'vl';return 'other'}
function tagEvent(e){e.kind=kindOf(e.title);const sem=semOfDate(e.start),f=scoreFig(e.title.toLowerCase(),e.title.toLowerCase(),sem);
  e.fig=f&&!f.special?f.id:null;e.zone=f&&f.zone!=='chef'?f.zone:(LAW.find(z=>z.kw.test(e.title))||{}).id||null;e.sem=semOfDate(e.start);return e}
function buildSampleEvents(){
  const out=[],m0=monday(T0),h=(day,s,e,t)=>out.push({title:t,start:new Date(day.getTime()+s*36e5),end:new Date(day.getTime()+e*36e5)});
  for(let w=-2;w<=7;w++)WEEKLY.forEach(([d,s,e,t])=>h(addD(m0,w*7+d),s,e,t));
  SAMPLE_EXAMS.forEach(([d,s,e,t])=>h(addD(T0,d),s,e,t));
  PAST_EXAMS.forEach(([sem,d,t])=>{if(sem<curSem)h(addD(semStart(sem),d),10,12,t)});
  return out;
}
let EV=[];
function allEvents(){
  const man=manualExams.filter(x=>x.d).map(x=>{const [y,mo,d]=x.d.split('-').map(Number),[hh,mi]=(x.h||'09:00').split(':').map(Number),s=new Date(y,mo-1,d,hh||9,mi||0);return {title:x.t,start:s,end:new Date(s.getTime()+2*36e5),manual:x.id,mFig:x.fig||null,mZone:x.zone||null}});
  return [...events.filter(e=>!hiddenEv.has(evKey(e))),...man].map(tagEvent).map(e=>{if(e.manual){e.kind='exam';if(e.mZone){e.zone=e.mZone;e.fig=e.mFig}}return e}).sort((a,b)=>a.start-b.start);
}
const exams=()=>EV.filter(e=>e.kind==='exam'&&e.end>=new Date());
const semExams=i=>EV.filter(e=>e.kind==='exam'&&e.sem===i);
const gKey=e=>e.title+'|'+iso(e.start);
const evKey=e=>e.title+'|'+(+e.start);
function semAvg(i){const g=semExams(i).map(e=>grades[gKey(e)]).filter(v=>v!=null&&v!=='');return g.length?g.reduce((a,b)=>a+ +b,0)/g.length:null}
if(sampleCal&&!Object.keys(grades).length)PAST_EXAMS.forEach(([sem,d,t,p])=>{grades[t+'|'+iso(addD(semStart(sem),d))]=p});

/* ================= ICS ================= */
function icsDate(v){const m=v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);if(!m)return null;
  if(!m[4])return {d:new Date(+m[1],m[2]-1,+m[3]),allDay:true};
  const a=[+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]];return {d:m[7]?new Date(Date.UTC(...a)):new Date(...a),allDay:false}}
/* Liest VEVENTs. Wiederholungen: täglich, wöchentlich (auch mehrere Wochentage), monatlich, jährlich;
   EXDATE und verschobene Einzeltermine (RECURRENCE-ID) ersetzen die Serie, abgesagte Termine fallen weg.
   parseICS.neu ist die jüngste Änderung im Kalender (LAST-MODIFIED/CREATED): zeigt, ob der Anbieter Neues schon liefert. */
function parseICS(txt){
  txt=txt.replace(/\r?\n[ \t]/g,'');const out=[],lo=addD(T0,-1500),hi=addD(T0,800),ev=[],weg=new Set();let neu=0;
  const BYD={SU:0,MO:1,TU:2,WE:3,TH:4,FR:5,SA:6};
  for(const blk of txt.split('BEGIN:VEVENT').slice(1)){
    const P={},M={};blk.split('END:VEVENT')[0].split(/\r?\n/).forEach(l=>{const m=l.match(/^([A-Z-]+)((?:;[^:]*)?):(.*)$/);if(!m)return;
      if(m[1]==='EXDATE')(M.EXDATE=M.EXDATE||[]).push(...m[3].split(','));else if(!(m[1] in P))P[m[1]]=m[3]});
    for(const k of ['LAST-MODIFIED','CREATED']){const d=P[k]&&icsDate(P[k]);if(d&&+d.d>neu)neu=+d.d}
    if(!P.DTSTART)continue;const s=icsDate(P.DTSTART);if(!s)continue;
    const uid=P.UID||'';if(P['RECURRENCE-ID']){const r=icsDate(P['RECURRENCE-ID']);if(r)weg.add(uid+'|'+(+r.d))}
    if(/^CANCELLED$/i.test(P.STATUS||'')){continue}
    ev.push({P,s,uid,ex:new Set((M.EXDATE||[]).map(v=>{const d=icsDate(v);return d?+d.d:0}))})}
  for(const {P,s,uid,ex} of ev){
    const e=P.DTEND?icsDate(P.DTEND):null,dur=e?e.d-s.d:(s.allDay?DAY:36e5);
    const title=(P.SUMMARY||'Termin').replace(/\\n/g,' ').replace(/\\([,;\\])/g,'$1');
    const push=st=>{if(st>=lo&&st<=hi&&!ex.has(+st)&&(P['RECURRENCE-ID']||!weg.has(uid+'|'+(+st))))out.push({title,start:st,end:new Date(st.getTime()+dur),allDay:s.allDay})};
    if(P.RRULE&&!P['RECURRENCE-ID']){const R=Object.fromEntries(P.RRULE.split(';').map(x=>x.split('=')));
      const iv=+R.INTERVAL||1,cnt=+R.COUNT||1000,until=R.UNTIL&&icsDate(R.UNTIL)?icsDate(R.UNTIL).d:hi,end=until<hi?until:hi;let k=0;
      const nimm=st=>{if(st<s.d||st>end||k>=cnt)return false;k++;push(new Date(st));return true};
      if(R.FREQ==='DAILY'){for(let st=new Date(s.d);st<=end&&k<cnt;st=addD(st,iv))nimm(st);continue}
      if(R.FREQ==='WEEKLY'){const tage=R.BYDAY?R.BYDAY.split(',').map(x=>BYD[x.slice(-2)]).filter(x=>x!=null).sort():[s.d.getDay()];
        const w0=addD(s.d,-s.d.getDay());for(let w=w0;w<=end&&k<cnt;w=addD(w,7*iv))for(const t of tage){const st=addD(w,t);st.setHours(s.d.getHours(),s.d.getMinutes(),s.d.getSeconds());nimm(st)}continue}
      if(R.FREQ==='MONTHLY'&&!R.BYDAY){for(let i=0;k<cnt;i+=iv){const st=new Date(s.d.getFullYear(),s.d.getMonth()+i,s.d.getDate(),s.d.getHours(),s.d.getMinutes());if(st>end)break;if(st.getDate()===s.d.getDate())nimm(st)}continue}
      if(R.FREQ==='YEARLY'){for(let i=0;k<cnt;i+=iv){const st=new Date(s.d.getFullYear()+i,s.d.getMonth(),s.d.getDate(),s.d.getHours(),s.d.getMinutes());if(st>end)break;nimm(st)}continue}}
    push(s.d)}
  parseICS.neu=neu;return out}


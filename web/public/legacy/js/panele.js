/* ================= Panels der vier Gebäude =================
   Ein Klick auf Gericht, Bibliothek, LED-Turm oder Park ersetzt die Karten links durch das Panel des
   Gebäudes, die Kamera fährt hin. Zurück geht es mit dem Pfeil, mit Escape oder einem Klick ins Leere.
   Rahmen und Schrift sind überall gleich, nur die Oberfläche wechselt (style.css, #panel[data-geb]). */
const GEB={court:{zeig:gerichtZeigen,hoch:7},lib:{zeig:bibZeigen,hoch:6},led:{zeig:ledZeigen,hoch:11},park:{zeig:parkZeigen,hoch:3}};
let gebOffen=null;
function openGeb(act){if(locked||!GEB[act])return;
  const neu=panelMode!==gebNeu||gebOffen!==act;gebOffen=act;
  if(neu){select(null);const f=district.children.find(m=>m.userData.act===act);
    if(f){const p=f.getWorldPosition(new THREE.Vector3());p.y+=GEB[act].hoch;focused='geb:'+act;flyTo(p,.92)}
    if(act==='court')ger=null;if(act==='park')parkBild=0;if(act==='lib')bib.buch=null}
  const oben=neu?0:pb.scrollTop;panelMode=gebNeu;GEB[act].zeig();panel.dataset.geb=act;panel.classList.toggle('ruhig',!neu);pb.scrollTop=oben}
function gebNeu(){openGeb(gebOffen)}
const klick=(id,f)=>{const b=$(id);if(b)b.onclick=f};
const stdText=h=>fNum(h)+' h';

/* ---------- Gericht: die Fehlerakte als Gerichtsakte ---------- */
let ger=null; // laufende Verhandlung: {liste,i,auf,txt,frei,vertagt,stempel}
const ART={schema:'Schema',def:'Definition',abfrage:'Abfrage'};
const HAMMER='<svg viewBox="0 0 72 64" aria-hidden="true"><rect x="4" y="54" width="34" height="7" rx="2.5" fill="#6e4526"/><g class="hm"><rect x="26" y="35.5" width="42" height="5" rx="2.5" fill="#a87446"/><rect x="13" y="24" width="16" height="28" rx="3" fill="#8a5a33"/><rect x="11" y="22" width="20" height="6" rx="2" fill="#6e4526"/><rect x="11" y="48" width="20" height="6" rx="2" fill="#6e4526"/></g></svg>';
const SIEGEL='<div class="siegel" aria-hidden="true">§</div>';
function gerichtZeigen(){
  const datum='Sitzung vom '+T0.toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});
  if(ger)return verhandlung(datum);
  const n=fehler.length;let h=SIEGEL+`<p class="gzahl"><b>${n||'Keine'}</b> ${n===1?'offener Fall':n?'offene Fälle':'offenen Fälle'}</p>`;
  h+=n?`<button class="act" id="gAuf">Verhandlung eröffnen</button><div class="faelle">`+fehler.map((f,i)=>{const z=zoneMap[zoneOfNote(f.note)];
      return `<div class="fall" style="--c:${z?z.c:'#a8977a'}"><button class="fk" data-fall="${i}"><small>${esc(ART[f.type]||'')}${z?' · '+esc(z.name):''}</small><strong>${esc(f.key||f.note)}</strong><span>${f.key&&f.key!==f.note?esc(f.note)+' · ':''}${(f.n||1)>1?f.n+'× daneben · ':''}${esc(new Date(f.date).toLocaleDateString('de-DE'))}</span>${f.detail?`<em>${esc(f.detail)}</em>`:''}</button><button class="fx" data-weg="${i}" title="Fall schließen" aria-label="Fall schließen: ${esc(f.key||f.note)}">✕</button></div>`}).join('')+'</div>'
    :`<p class="note">Heute wird nicht verhandelt. Was beim Training oder beim Abfragen danebengeht, landet hier.</p><button class="ghost" id="gTrain">Training öffnen</button>`;
  show('Gericht',datum,h);
  klick('gAuf',()=>eroeffnen(0));klick('gTrain',()=>openTrain('schema'));
  pb.querySelectorAll('[data-fall]').forEach(b=>b.onclick=()=>eroeffnen(+b.dataset.fall));
  pb.querySelectorAll('[data-weg]').forEach(b=>b.onclick=()=>{fehler.splice(+b.dataset.weg,1);saveF();refreshAll()})}
function eroeffnen(i){ger={liste:[...fehler.slice(i),...fehler.slice(0,i)],i:0,auf:false,txt:'',frei:0,vertagt:0,stempel:null};gebNeu();pb.scrollTop=0}
function verhandlung(datum){
  const g=ger,f=g.liste[g.i];
  if(!f){show('Gericht',datum,SIEGEL+`<p class="gzahl">Die Sitzung ist geschlossen.</p><p>${g.frei} ${g.frei===1?'Freispruch':'Freisprüche'}, ${g.vertagt} vertagt.</p><button class="act" id="gEnde">Zurück zur Akte</button>`);
    klick('gEnde',()=>{ger=null;gebNeu()});return}
  const n=byTitle.get(String(f.note).toLowerCase()),it=f.type==='abfrage'?null:pool(f.type).find(x=>x.note===f.note&&x.key===f.key),da=f.type==='abfrage'?n:it,z=zoneMap[zoneOfNote(f.note)],U=g.txt.trim();
  let h=`<div class="verh"><p class="gnr">Fall ${g.i+1} von ${g.liste.length}</p><small class="fz" style="--c:${z?z.c:'#a8977a'}">${esc(ART[f.type]||'')} · ${esc(f.note)}</small><h3>${esc(f.key||f.note)}</h3>`;
  if(!da&&!g.stempel)h+=`<p class="note">Die Notiz dazu gibt es nicht mehr.</p><button class="act" id="gWeg">Fall schließen</button>`;
  else if(!g.auf)h+=`<p class="note">${f.type==='schema'?`${it.items.length} Punkte, einer pro Zeile. Im Kopf geht auch.`:f.type==='def'?'Wie lautet die Definition? Im Kopf geht auch.':'Was weißt du darüber? Im Kopf geht auch.'}</p><textarea id="gTxt" rows="5" aria-label="Deine Aussage" placeholder="Deine Aussage">${esc(g.txt)}</textarea><button class="act" id="gZeig">Beweis aufdecken</button>`;
  else if(da){
    if(U)h+=`<p class="gnr">Deine Aussage</p><p class="aus">${esc(U)}</p>`;
    h+=`<p class="gnr">Aus deiner Notiz</p>`;
    if(f.type==='schema'){const zl=U.split('\n');h+=`<ol class="bew">`+it.items.map(p=>`<li${U?` class="${zl.some(l=>overlap(p,l)>=.5)?'ok':'weg'}"`:''}>${esc(p)}</li>`).join('')+'</ol>'}
    else if(f.type==='def')h+=`<p class="aus">${esc(clean(it.def))}</p>`;
    else h+=`<div class="bew md">${md(n.body)}</div>`;
    h+=`<div class="urteil"><button class="act" id="gFrei">Gewusst</button><button class="ghost" id="gVert">Nicht gewusst</button></div>`}
  h+=`</div><button class="ghost" id="gStop">Sitzung beenden</button>${g.stempel?`<div class="spruch ${g.stempel}" role="status">${HAMMER}<b>${g.stempel==='frei'?'Freispruch ⚖︎':'Vertagt'}</b></div>`:''}`;
  show('Gericht',datum,h);
  const weiter=()=>{if(ger===g){g.i++;g.auf=false;g.txt='';g.stempel=null}refreshAll();if(ger===g&&panelMode===gebNeu)pb.scrollTop=0};
  const spruch=s=>{if(g.stempel)return;markLearned();g.stempel=s;g[s==='frei'?'frei':'vertagt']++;
    if(s==='frei')clearFehler(f.type,f.note,f.key);else addFehler({type:f.type,note:f.note,key:f.key,detail:f.detail});
    gebNeu();pb.scrollTop=0;setTimeout(weiter,reduce?900:1500)};
  const t=$('gTxt');if(t)t.oninput=()=>{g.txt=t.value};
  klick('gZeig',()=>{g.auf=true;gebNeu()});klick('gFrei',()=>spruch('frei'));klick('gVert',()=>spruch('vertagt'));
  klick('gWeg',()=>{clearFehler(f.type,f.note,f.key);weiter()});klick('gStop',()=>{ger=null;refreshAll()});
  if(g.stempel)pb.querySelectorAll('button').forEach(b=>{b.disabled=true})}

/* ---------- Bibliothek: jede Datei ein Buch, Farbe nach Rechtsgebiet ---------- */
const bib={quelle:'alle',zone:'',buch:null,max:240};
function buecher(){
  const a=notesAll.map(n=>({id:'n:'+n.title,t:n.title,q:n.src==='notion'?'notion':'notiz',zone:zoneOfFig(n.fig)||'',fig:n.fig,sem:n.sem,dick:(n.body||'').length/260,n}));
  pdfs.forEach((p,i)=>a.push({id:'p:'+i,t:p.name.replace(/\.pdf$/i,''),q:'pdf',zone:zoneOfFig(p.fig)||'',fig:p.fig,sem:p.sem||curSem,dick:p.mb*2||0,p}));
  const r=Object.fromEntries(LAW.map((z,i)=>[z.id,i]));a.forEach(b=>{if(!(b.zone in r))b.zone=''});
  return a.sort((x,y)=>(r[x.zone]??99)-(r[y.zone]??99)||x.sem-y.sem||x.t.localeCompare(y.t,'de'))}
function bibZeigen(){
  const alle=buecher(),qs=[['alle','Alle'],['notiz','Notizen'],['notion','Notion'],['pdf','PDFs']].filter(([k])=>k==='alle'||alle.some(b=>b.q===k));
  const l=alle.filter(b=>(bib.quelle==='alle'||b.q===bib.quelle)&&(!bib.zone||b.zone===bib.zone)),buch=alle.find(b=>b.id===bib.buch);
  let h=`<div class="filt">${qs.length>2?qs.map(([k,t])=>`<button data-q="${k}" class="${k===bib.quelle?'on':''}" aria-pressed="${k===bib.quelle}">${t}</button>`).join('')+'<i></i>':''}${LAW.filter(z=>alle.some(b=>b.zone===z.id)).map(z=>`<button data-z="${esc(z.id)}" class="${z.id===bib.zone?'on':''}" aria-pressed="${z.id===bib.zone}" style="--c:${z.c}"><s></s>${esc(z.name)}</button>`).join('')}</div>`;
  h+=l.length?`<div class="regal">`+l.slice(0,bib.max).map(b=>{const s=[...b.t].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
      return `<button class="buch${b===buch?' raus':''}" data-b="${esc(b.id)}" title="${esc(b.t)}" aria-label="${esc(b.t)}" style="--c:${b.zone?zoneMap[b.zone].c:'#8b8378'};width:${Math.round(26+Math.min(16,b.dick))}px;height:${112+s%5*6}px"><span>${esc(b.t)}</span></button>`}).join('')+'</div>'
    :'<p class="note">Hier steht noch nichts.</p>';
  if(l.length>bib.max)h+=`<button class="ghost" id="bMehr">Weitere ${l.length-bib.max} Bücher zeigen</button>`;
  let fuss='';
  if(buch){const z=zoneMap[buch.zone],f=figOf(buch.fig),n=buch.n;
    fuss=`<div class="bd" style="--c:${z?z.c:'#8b8378'}"><strong>${esc(buch.t)}</strong><small>${[z&&z.name,f&&!f.special&&f.name,buch.sem+'. Semester',buch.p&&fNum(buch.p.mb)+' MB'].filter(Boolean).map(esc).join(' · ')}</small>${n?`<small>${pillFor(n.status)}${isDue(n)?'Wiederholung fällig':''}</small>`:''}<div><button class="act" id="bLies">${buch.p?'PDF öffnen':'Lesen'}</button>${n&&n.fig!=='sek'?'<button class="ghost" id="bFrag">Abfragen lassen</button>':''}</div></div>`}
  show('Bibliothek',`${l.length.toLocaleString('de-DE')} ${l.length===1?'Buch':'Bücher'} im Regal`,h,fuss);
  pb.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{bib.quelle=b.dataset.q;bib.max=240;gebNeu()});
  pb.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{bib.zone=bib.zone===b.dataset.z?'':b.dataset.z;bib.max=240;gebNeu()});
  pb.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{bib.buch=bib.buch===b.dataset.b?null:b.dataset.b;gebNeu()});
  klick('bMehr',()=>{bib.max+=240;gebNeu()});
  klick('bLies',()=>buch.p?openPdf(buch.p):openNoteReader(buch.n));klick('bFrag',()=>openChef({note:buch.n},true))}

/* ---------- LED-Turm: Anzeigetafel ---------- */
const uhr=ms=>{const s=Math.max(0,Math.floor(ms/1000)),z=n=>String(n).padStart(2,'0');return `${Math.floor(s/3600)}:${z(Math.floor(s/60)%60)}:${z(s%60)}`};
function ledZeigen(){
  const ex=exams()[0],m0=monday(T0),act=actualHours(m0,addD(m0,7)),goal=lernHours(null,m0,addD(m0,7)),st=streak(),d=ex?daysTo(ex.start):null,wahl=$('lFig')&&$('lFig').value;
  const tage=[...Array(7)].map((_,i)=>{const a=addD(m0,i);return {a,h:actualHours(a,addD(a,1))}}),mx=Math.max(1,...tage.map(t=>t.h));
  const tafel=(b,s,k='')=>`<div class="tf ${k}"><b>${b}</b><span>${s}</span></div>`;
  let h='<div class="tafeln">'+(ex?tafel(d<=0?'Heute':d,`${d<=0?'':d===1?'Tag bis: ':'Tage bis: '}${esc(ex.title)}`,'breit'):tafel('–','keine Klausur eingetragen','breit'))
    +tafel(stdText(act),goal?`diese Woche von ${stdText(goal)}`:'diese Woche gelernt')+tafel(st,st===1?'Tag in Folge':'Tage in Folge')+'</div>';
  h+=`<div class="woche" role="img" aria-label="Lernzeit diese Woche: ${tage.map(t=>t.a.toLocaleDateString('de-DE',{weekday:'long'})+' '+stdText(t.h)).join(', ')}">${tage.map(t=>`<div class="${+t.a===+T0?'heute':''}"><em>${t.h?fNum(t.h):''}</em><i style="height:${Math.round(t.h/mx*80)}px"></i><small>${t.a.toLocaleDateString('de-DE',{weekday:'short'})}</small></div>`).join('')}</div>`;
  h+=running?`<div class="tf breit lauf"><b data-uhr>${uhr(Date.now()-running.start)}</b><span>${esc(figOf(running.fig).name)}</span></div><button class="act" id="lStop">Stoppen und speichern</button>`
    :`<div class="lstart"><select id="lFig" aria-label="Thema">${FIGS.filter(f=>!f.special&&!f.hidden).map(f=>`<option value="${esc(f.id)}"${f.id===wahl?' selected':''}>${esc(zoneMap[f.zone].name)} · ${esc(f.name)}</option>`).join('')}</select><button class="act" id="lStart">Lernzeit starten</button></div>`;
  show('LED-Turm',`Woche ab ${m0.toLocaleDateString('de-DE',{day:'numeric',month:'long'})}`,h);
  klick('lStop',()=>stopTimer());klick('lStart',()=>{startTimer($('lFig').value);gebNeu()})}

/* ---------- Park: Stufe und was bis zur nächsten fehlt ---------- */
const PARK_H=[1,4,8,14],PARK_T=[1,3,5];let parkBild=0; // Schwellen wie in parkStufe()
function parkZeigen(){
  const p=parkStufe(),s=p.stufe,i=parkBild||s,tg=n=>n===1?'1 Tag':n+' Tagen';
  const soll=n=>n===1?'So sieht der Park ohne Lernzeit aus.':`Ab ${PARK_H[n-2]} h Lernzeit in 7 Tagen${PARK_T[n-2]?`, oder wenn du an ${tg(PARK_T[n-2])} lernst`:''}.`;
  let h=`<img class="pbild" src="/legacy/bilder/park_${i}.webp" width="880" height="660" alt="Der Park auf Stufe ${i}"><div class="stufen">${[1,2,3,4,5].map(n=>`<button data-s="${n}" class="${n<=s?'an':''}${n===i?' on':''}" aria-pressed="${n===i}" aria-label="Stufe ${n} ansehen">${n}</button>`).join('')}</div>`;
  if(i!==s)h+=`<p class="gzahl">Stufe ${i}</p><p>${soll(i)}</p>`;
  else if(s<5){const fh=PARK_H[s-1]-p.h,ft=PARK_T[s-1]?PARK_T[s-1]-p.tage:0;
    h+=`<p class="gzahl">Noch ${fh>=1?fNum(fh)+' Std.':Math.max(1,Math.ceil(fh*60))+' Min.'} bis Stufe ${s+1}</p>${ft>0?`<p>Oder du lernst an ${ft===1?'einem weiteren Tag':ft+' weiteren Tagen'}.</p>`:''}`}
  else h+='<p class="gzahl">Mehr Trubel geht nicht</p>';
  h+=`<p class="note">Letzte 7 Tage: ${stdText(p.h)} Lernzeit, an ${tg(p.tage)} gelernt.</p>`;
  show('Park',`Stufe ${s} von 5`,h);
  pb.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{parkBild=+b.dataset.s;gebNeu()})}

/* ================= Lernzeit bei einer Person =================
   Steht im Panel jeder Person im Rechtsgebiet: starten, notieren, stoppen und was diese Woche dazu gelernt wurde. */
const figText={};
function figZeit(){const el=$('figZeit');if(!el)return;const id=el.dataset.fig,an=running&&running.fig===id,m0=+monday(T0),m1=+addD(monday(T0),7);
  const N=learnLog.filter(n=>n.fig===id&&n.at>=m0&&n.at<m1),S=sessions.filter(s=>s.fig===id&&s.start>=m0&&s.start<m1);
  const L=[...N.map(n=>({at:n.von||n.at,n,s:S.find(s=>s.start===n.von)})),...S.filter(s=>!N.some(n=>n.von===s.start)).map(s=>({at:s.start,s}))].sort((a,b)=>b.at-a.at);
  const dauer=ms=>{const m=Math.round(ms/6e4);return m<60?m+' Min.':`${Math.floor(m/60)} Std.${m%60?' '+m%60+' Min.':''}`},sum=S.reduce((a,s)=>a+s.end-s.start,0);
  let h=`<div class="gh">${pic('clock')}<span>Lernzeit</span>${sum?`<em>${dauer(sum)}</em>`:''}</div>`;
  h+=an?`<p class="lz"><b data-uhr>${uhr(Date.now()-running.start)}</b> seit ${esc(fTime(new Date(running.start)))} Uhr</p>`:running?`<p class="note">Gerade läuft ${esc(figOf(running.fig).name)}. Startest du hier, wird das gestoppt und gespeichert.</p>`:'';
  h+=`<textarea id="fzText" rows="2" aria-label="Woran hast du gearbeitet?" placeholder="Woran hast du gearbeitet?">${esc(figText[id]||'')}</textarea><div class="fzk">${an?'<button class="act" id="fzStop">Stoppen und speichern</button>':'<button class="act" id="fzStart">Lernzeit starten</button>'}<button class="ghost" id="fzNote">Nur notieren</button></div>`;
  h+=`<div class="sec">Diese Woche gelernt</div>`;
  let tag='';h+=L.length?L.map(x=>{const d=new Date(x.at),k=iso(d),kopf=k!==tag?`<p class="fzt">${k===iso(new Date())?'Heute':esc(d.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'short'}))}</p>`:'';tag=k;
      return kopf+`<div class="fze"><div>${x.n?`<p>${esc(x.n.text)}</p>`:''}<small>${x.s?`${esc(fTime(new Date(x.s.start)))} bis ${esc(fTime(new Date(x.s.end)))} Uhr · ${dauer(x.s.end-x.s.start)}`:esc(fTime(new Date(x.n.at)))+' Uhr'}</small></div>${x.n?`<button data-nw="${esc(x.n.id)}" aria-label="Notiz löschen" title="Notiz löschen">✕</button>`:''}</div>`}).join(''):'<p class="note">Noch nichts.</p>';
  el.innerHTML=h;
  const t=$('fzText'),b=$('fzNote'),nimm=()=>{const v=t.value.trim();figText[id]='';return v};
  t.oninput=()=>{figText[id]=t.value;b.disabled=!t.value.trim()};b.disabled=!t.value.trim();
  klick('fzStart',()=>{if(running)stopTimer();startTimer(id)});klick('fzStop',()=>stopTimer(nimm()));klick('fzNote',()=>addLearnNote(nimm(),id));
  el.querySelectorAll('[data-nw]').forEach(x=>x.onclick=()=>{if(confirm('Diese Notiz löschen?'))removeLearnNote(x.dataset.nw)})}
setInterval(()=>{if(running)document.querySelectorAll('[data-uhr]').forEach(e=>{e.textContent=uhr(Date.now()-running.start)})},1000);

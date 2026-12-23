/* ================= Ersteinrichtung ================= */
let onbStep=0;
function semOptions(sel){let o='';for(let y=2019;y<=2027;y++)o+=`<option value="S${y}">SoSe ${y}</option><option value="W${y}">WiSe ${String(y).slice(2)}/${String(y+1).slice(2)}</option>`;return o}
function renderOnb(){const st=onbStep,n=esc(cfg.name||'Nina');
  let h=`<div class="onbDots">${[0,1,2].map(i=>`<i class="${i<=st?'on':''}"></i>`).join('')}</div><div id="onbStep">`;
  if(st===0)h+=`<h2 id="onbT">Hallo ${n}</h2><p>Das hier ist deine Kanzlei. Zuerst ein paar Angaben, damit alles stimmt.</p>
    <label for="oName">Dein Name</label><input id="oName" value="${n}" autocomplete="off">
    <label for="oOff">Name der Kanzlei</label><input id="oOff" value="${esc(cfg.office||'')}" placeholder="${n}s Kanzlei" autocomplete="off">
    <label for="oStart">Erstes Semester</label><select id="oStart">${semOptions()}</select>`;
  else if(st===1)h+=`<h2 id="onbT">Deine Unterlagen</h2><p>Die Kanzlei liest deinen Obsidian-Vault und deinen PDF-Ordner, zum Beispiel auf dem USB-Stick. Notizen ändert sie nur, wenn du sie in der App bearbeitest und speicherst.</p>
    <label for="oV">Obsidian-Vault</label><div class="row"><input id="oV" value="${esc(cfg.vault||'')}" placeholder="Ordner wählen"><button class="ghost" id="oVb">Wählen</button></div>
    <label for="oP">PDF-Ordner</label><div class="row"><input id="oP" value="${esc(cfg.pdf||'')}" placeholder="Optional"><button class="ghost" id="oPb">Wählen</button></div>`;
  else h+=`<h2 id="onbT">Anki</h2><p>Wenn du Anki mit dem Add-on AnkiConnect nutzt, zeigt die Kanzlei fällige Karten pro Rechtsgebiet. Das geht auch später in den Einstellungen.</p>
    <p style="font-size:13.5px;line-height:1.6">In Anki: Extras → Erweiterungen → Erweiterungen herunterladen → Code <code>2055492159</code>. Danach Anki neu starten und offen lassen.</p>
    <p id="oAnki" style="font-size:13.5px;color:var(--mute)"></p><button class="ghost" id="oAt">Verbindung testen</button>`;
  h+=`</div><div class="onbNav"><button class="skip" id="oSkip">${st?'Zurück':'Überspringen'}</button><button class="btn" id="oNext">${st===2?'Kanzlei öffnen':'Weiter'}</button></div>`;
  $('onbIn').innerHTML=h;
  if(st===0){$('oStart').value=start;setTimeout(()=>$('oName').focus(),50)}
  const pick=async(id,title)=>{try{if(!T)return;const pth=await T.dialog.open({directory:true,multiple:false,title});if(pth)$(id).value=pth}catch(e){}};
  if(st===1){$('oVb').onclick=()=>pick('oV','Obsidian-Vault wählen');$('oPb').onclick=()=>pick('oP','PDF-Ordner wählen')}
  if(st===2)$('oAt').onclick=async()=>{$('oAnki').textContent='Prüfe …';try{const v=await inv('anki',{action:'version',params:{}});$('oAnki').textContent=v?'Anki ist verbunden.':'Keine Antwort.'}catch(e){$('oAnki').textContent='Anki antwortet nicht. Ist es geöffnet?'}};
  $('oSkip').onclick=()=>{if(st)onbStep--,renderOnb();else finishOnb()};
  $('oNext').onclick=()=>{saveOnb();if(st<2){onbStep++;renderOnb()}else finishOnb()};
  $('onbIn').onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();$('oNext').click()}}}
function saveOnb(){if(onbStep===0){cfg.name=$('oName').value.trim()||'Nina';cfg.office=$('oOff').value.trim();const v=$('oStart').value;if(v!==start){start=v;store.set('kanzlei.start',start);calcSem();assignSem();floor=curSem}}
  if(onbStep===1){cfg.vault=$('oV').value.trim();cfg.pdf=$('oP').value.trim()}saveCfg()}
async function finishOnb(){cfg.onboarded=true;saveCfg();$('onb').classList.remove('open');renderSide();applyCrumb();refreshLabels();applyFloor();
  if(T&&(cfg.vault||cfg.pdf))connectAll(false);
  if(!reduce){switching=true;labelsEl.style.opacity=0;setBuild(0);await tween(1300,k=>setBuild(k));setBuild(1);labelsEl.style.opacity=1;switching=false}}
function maybeOnboard(){if(cfg.onboarded)return;if(cfg.vault){cfg.onboarded=true;saveCfg();return}onbStep=0;renderOnb();$('onb').classList.add('open')}

/* ================= Tastenkürzel ================= */
document.addEventListener('keydown',e=>{
  // ⌘K (oder Strg+K) springt von überall in die Suche
  if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'){if(sheetMode||$('onb').classList.contains('open'))return;
    e.preventDefault();if(view!=='kanzlei')setView('kanzlei');if(!$('reader').hidden){if(rd.edit||ankiQ)return;closeReader()} // beim Schreiben und Abfragen nicht herausreißen
    $('q').focus();$('q').select();return}
  const t=e.target;if(e.metaKey||e.ctrlKey||e.altKey||$('onb').classList.contains('open'))return;
  if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
  if(sheetMode)return;
  if(e.key==='1')setView('kanzlei');else if(e.key==='2')setView('cal');else if(e.key==='3')setView('set');
  else if(e.key==='Escape'){if(view!=='kanzlei')setView('kanzlei');else if(panelMode||focused)closePanel(),focused=null,flyTo(HOME_T,1)}
  else if(view==='kanzlei'&&(e.key==='ArrowUp'||e.key==='ArrowRight')){e.preventDefault();if(floor<FLOORS)goFloor(floor+1)}
  else if(view==='kanzlei'&&(e.key==='ArrowDown'||e.key==='ArrowLeft')){e.preventDefault();if(floor>1)goFloor(floor-1)}
  else if(view==='kanzlei'&&(e.key==='+'||e.key==='='))zoomBy(1.15);else if(view==='kanzlei'&&e.key==='-')zoomBy(1/1.15);
  else return;poke()},true);

/* ================= Laden ================= */
let vaultNotes=[],notionNotes=[];
// Baut die Personen nach den Einstellungen neu auf (3D, Schilder, Zuordnung)
function rebuildPeople(initial){
  FIGS.filter(f=>!f.special).forEach(f=>{if(f.g){personWeg(f.figur);furn.remove(f.g);f.g.traverse(o=>{if(o.geometry&&!o.userData.geteilt)o.geometry.dispose()})}if(f.el)f.el.remove()});
  const zone=peopleList().filter(p=>zoneMap[p.zone]).map(figFromPerson);
  FIGS.splice(0,FIGS.length,...zone,...FIGS.filter(f=>f.special));
  zone.forEach(f=>{buildFig(f);makeLabel(f)});
  if(focused&&!figOf(focused)&&!String(focused).startsWith('zone:'))focused=null;
  dirtyShadow();if(!initial&&notesAll.length)rebuildNotes()}
if(cfg.semZones){delete cfg.semZones;saveCfg()}
if(cfg.people)rebuildPeople(true);
function setNotes(list){list.forEach(applyProgress);notesAll=list;hasAk=list.some(n=>n.src!=='notion'&&inAk(n.path));byTitle=new Map(list.map(n=>[n.title.toLowerCase(),n]));
  assignSem();list.forEach(n=>{const L=lectOf(n.lect),o=folderOwner(n.lect);n.fig=o||((L&&L.fig&&FIGS.find(f=>f.id===L.fig))?L.fig:classify(n))});applyFloor()}
function rebuildNotes(){setNotes([...vaultNotes,...notionNotes])}
function reassignAll(){rebuildNotes();assignPdfs();refreshAll();if(typeof rd!=='undefined'&&rd.note&&!rd.edit){const n=byTitle.get(rd.note.title.toLowerCase());if(n)openNoteReader(n)}}
$('vaultIn').addEventListener('change',async e=>{
  const files=[...e.target.files].filter(f=>/\.md$/i.test(f.name)&&!/(^|\/)\.(obsidian|trash)\//.test(f.webkitRelativePath));
  if(!files.length){$('stats').textContent='In diesem Ordner wurden keine .md-Dateien gefunden.';return}
  $('stats').textContent=`Lese ${files.length} Notizen …`;
  const list=[];for(const f of files)list.push(parseNote(f.name.replace(/\.md$/i,''),f.webkitRelativePath||f.name,await f.text()));
  if(sampleNotes)pdfs=[];sampleNotes=false;chat=[];$('hint').textContent='Dein Vault · Strg + Mausrad zoomt';
  vaultNotes=list;rebuildNotes();openVault();e.target.value='';
});
$('pdfIn').addEventListener('change',e=>{
  pdfs=[...e.target.files].filter(f=>/\.pdf$/i.test(f.name)).map(f=>{const p=f.webkitRelativePath||f.name,parts=p.split('/');return {name:f.name,dir:parts.length>2?parts.slice(1,-1).join(' / ')+' · ':'',mb:f.size/1048576,sem:semFromPath(p)||curSem}});
  e.target.value='';refreshAll();openSek('ablage');
});
$('icsIn').addEventListener('change',async e=>{
  let list=[];for(const f of e.target.files)list=list.concat(parseICS(await f.text()));e.target.value='';
  if(!list.length){$('stats').textContent='In der Kalenderdatei wurden keine Termine gefunden.';return}
  store.set('kanzlei.ics',list.map(x=>({t:x.title,s:+x.start,e:+x.end,a:!!x.allDay})));rebuildEvents();refreshAll();toast(`${list.length} Termine geladen`);setView('cal');
});

/* ================= Gleitende Markierung (nach Animate UI / Motion Primitives, nachgebaut) ================= */
const PILL_SEL='.tabs',pillMem=new Map();
function pillKey(c){const host=c.id?c:c.closest('[id]');const same=host?[...host.querySelectorAll('.tabs')]:[];return (host?host.id:'')+'|'+(c.id?'':same.indexOf(c))+'|'+(c.dataset.k||'')}
function placePill(c,snap){const on=c.querySelector(':scope > .on');let hl=c.querySelector(':scope > .hl');
  if(!on||!c.getClientRects().length){if(hl)hl.style.opacity=0;return}
  const key=pillKey(c),r={x:on.offsetLeft,y:on.offsetTop,w:on.offsetWidth,h:on.offsetHeight};
  const set=v=>{hl.style.transform=`translate(${v.x}px,${v.y}px)`;hl.style.width=v.w+'px';hl.style.height=v.h+'px';hl.style.opacity=1};
  if(!hl){hl=document.createElement('span');hl.className='hl';hl.setAttribute('aria-hidden','true');c.prepend(hl);const m=pillMem.get(key);hl.style.transition='none';set(m||r);hl.offsetWidth;hl.style.transition=''}
  if(snap){hl.style.transition='none';set(r);hl.offsetWidth;hl.style.transition=''}else set(r);pillMem.set(key,r)}
let pillUntil=0,pillRaf=0;
function pillLoop(){document.querySelectorAll(PILL_SEL).forEach(c=>placePill(c));if(performance.now()<pillUntil)pillRaf=requestAnimationFrame(pillLoop);else pillRaf=0}
function kickPills(){pillUntil=performance.now()+480;if(!pillRaf)pillRaf=requestAnimationFrame(pillLoop)}
new MutationObserver(ms=>{if(ms.some(m=>m.type==='childList'?!(m.target.closest&&m.target.closest('#labels')):(m.target.matches&&m.target.matches('.tabs>*,.view'))))kickPills()})
  .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
addEventListener('resize',()=>document.querySelectorAll(PILL_SEL).forEach(c=>placePill(c,true)));
kickPills();

/* ================= Kalender-Abos (iCloud, Google …) ================= */
const CAL_COLS=['#2563eb','#16a34a','#9333ea','#0891b2','#db2777','#ca8a04'];
const cals=()=>cfg.cals||(cfg.cals=[]);
const fromStore=(arr,src)=>(arr||[]).map(x=>({title:x.t,start:new Date(x.s),end:new Date(x.e),allDay:x.a,src}));
// calMem: frisch geladene Termine. Sie gelten auch dann, wenn der Browserspeicher voll ist und das Speichern scheitert
const calMem={};
function rebuildEvents(){events=[...fromStore(store.get('kanzlei.ics',[]),'file'),...cals().flatMap(c=>fromStore(calMem[c.id]||store.get('kanzlei.cal.'+c.id,[]),c.id))];EV=allEvents()}
function calName(src){return src==='file'?'Importierte Datei':(cals().find(c=>c.id===src)||{}).name||'Kalender'}
let syncing=false;
async function syncCal(c){const txt=await inv('fetch_ics',c.url?{url:c.url}:{cal:c.id});const list=parseICS(txt);
  if(!/BEGIN:VCALENDAR/i.test(txt))throw new Error('Unter der Adresse liegt kein Kalender.');
  const kurz=list.map(x=>({t:x.title,s:+x.start,e:+x.end,a:!!x.allDay}));calMem[c.id]=kurz;
  const ok=store.set('kanzlei.cal.'+c.id,kurz);
  c.sync=Date.now();c.n=list.length;c.neu=parseICS.neu||0;c.err=ok?'':'Geladen, aber der App-Speicher ist voll: nach einem Neustart fehlen die neuen Termine.';return list.length}
// Läuft schon ein Abgleich, wird ein erzwungener danach nachgeholt statt verworfen
let syncNochmal=false;
async function syncCals(force){if(!T||!cals().length)return;if(syncing){if(force)syncNochmal=true;while(syncing)await new Promise(r=>setTimeout(r,200));return}syncing=true;
  try{for(const c of cals()){if(!force&&c.sync&&Date.now()-c.sync<25*60*1000)continue;try{await syncCal(c)}catch(e){c.err=String(e&&e.message||e)}}}
  finally{syncing=false}
  saveCfg();rebuildEvents();refreshAll();if(view==='set')renderSetup();
  if(syncNochmal){syncNochmal=false;return syncCals(true)}}
async function addCal(name,url){const c={id:'c'+Date.now().toString(36),name:name||'Kalender',url:url.trim(),color:CAL_COLS[cals().length%CAL_COLS.length]};
  const n=await syncCal(c);cals().push(c);saveCfg();moveSecrets();rebuildEvents();refreshAll();return n}
function removeCal(id){if(T)inv('secret_delete',{name:'cal.'+id}).catch(e=>console.warn(e));cfg.cals=cals().filter(c=>c.id!==id);store.set('kanzlei.cal.'+id,[]);saveCfg();rebuildEvents();refreshAll()}
function removeFileCal(){store.set('kanzlei.ics',[]);rebuildEvents();refreshAll()}
// Löschen (eigene Einträge) oder Ausblenden (Termine aus Abos)
function dropEvent(e){closeEvPop();if(e.manual)return dropExam(e.manual);
  const k=evKey(e),neu=()=>{store.set('kanzlei.hidden',[...hiddenEv]);refreshAll()};
  hiddenEv.add(k);neu();toast('Termin ausgeblendet',{text:'Rückgängig',fn:()=>{hiddenEv.delete(k);neu()}})}
function dropExam(id){const weg=manualExams.find(x=>x.id===id);if(!weg)return;
  const neu=l=>{manualExams=l;store.set('kanzlei.exams',manualExams);refreshAll()};
  neu(manualExams.filter(x=>x!==weg));toast(`„${weg.t}“ gelöscht`,{text:'Rückgängig',fn:()=>neu([...manualExams,weg])})}
function restoreHidden(){hiddenEv=new Set();store.set('kanzlei.hidden',[]);EV=allEvents();refreshAll()}
let evPop=null;function closeEvPop(){if(evPop){evPop.remove();evPop=null}}
function openEvPop(e,anchor){closeEvPop();const r=anchor.getBoundingClientRect(),d=document.createElement('div');d.className='evpop';
  const when=e.allDay?e.start.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short'})+' · ganztägig':e.start.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short'})+' · '+fTime(e.start)+'–'+fTime(e.end);
  d.innerHTML=`<b>${esc(e.title)}</b><small>${esc(when)}</small><small>${e.manual?'Selbst eingetragen':esc(calName(e.src))}</small><div><button class="ghost" data-a="drop">${e.manual?'Löschen':'Ausblenden'}</button><button class="ghost" data-a="x">Schließen</button></div>`;
  document.body.appendChild(d);evPop=d;const w=d.offsetWidth,h=d.offsetHeight;
  d.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';d.style.top=(r.bottom+8+h>innerHeight?r.top-h-8:r.bottom+8)+'px';
  d.querySelector('[data-a=drop]').onclick=()=>dropEvent(e);d.querySelector('[data-a=x]').onclick=closeEvPop}
document.addEventListener('pointerdown',e=>{if(evPop&&!evPop.contains(e.target)&&!e.target.closest('.blk,.ev'))closeEvPop()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&evPop){closeEvPop();e.stopPropagation()}},true);

/* ================= Start ================= */
rebuildEvents();
pdfs=SAMPLE_PDFS.map(([name,mb,sem])=>({name,dir:'',mb,sem}));
if(cfg.theme&&cfg.theme.card==='dunkel'){delete cfg.theme.card;saveCfg()} // das dunkle Thema gibt es nicht mehr
applyTheme();
floor=curSem;
vaultNotes=(SAMPLE.map(([t,folder,st,ago,sem,b])=>parseNote(t,`${sem}. Semester/`+(folder?folder+'/':'')+t+'.md',`---\nstatus: ${st}\n${ago!=null?'wiederholt: '+iso(addD(T0,-ago))+'\n':''}---\n`+b)));rebuildNotes();
frame();
maybeOnboard();
syncCals();setInterval(()=>syncCals(),30*60*1000);

/* Für die React-Teile (web/src/legacy.ts): Etagen- und Ansichtswechsel */
window.legacy={goFloor:n=>goFloor(n),setView:v=>setView(v),
  // für die Karten „Heute“ und „Wackelig“
  openNote:t=>{setView('kanzlei');openNote(t)},
  quizNote:t=>{const n=byTitle.get(String(t).toLowerCase());setView('kanzlei');if(n)openChef({note:n},true);else openChef()},
  quizWeak:()=>{setView('kanzlei');openChef({weak:true},true)},
  ankiQuiz:()=>{setView('kanzlei');openChef();const d=[...decks].sort((x,y)=>((deckStats[y]||{}).review_count||0)+((deckStats[y]||{}).learn_count||0)-((deckStats[x]||{}).review_count||0)-((deckStats[x]||{}).learn_count||0))[0];if(d)startAnkiQuiz(d)},
  openChef:()=>{setView('kanzlei');openChef()},openGeb:(act,taste)=>{openGeb(act);if(taste)fokusPanel()},openRaum:(zid,taste)=>{backToZone(zid);if(taste)fokusPanel()},openEinst:tab=>zeigeEinst(tab),openFig:id=>{setView('kanzlei');openFig(id)},openSek:()=>{setView('kanzlei');openSek('brief')},
  markLearned:()=>{markLearned();renderSide()},
  // Lernnotizen in der Lernzeit (features/learnlog)
  addLearnNote:t=>addLearnNote(t),removeLearnNote:id=>removeLearnNote(id),
  figName:id=>{const f=FIGS.find(x=>x.id===id);return f?f.name:''}};

/* ================= Ersteinrichtung ================= */
let onbStep=0;
function semOptions(sel){let o='';for(let y=2019;y<=2027;y++)o+=`<option value="S${y}">SoSe ${y}</option><option value="W${y}">WiSe ${String(y).slice(2)}/${String(y+1).slice(2)}</option>`;return o}
function renderOnb(){const st=onbStep,n=esc(cfg.name||'Nina');
  let h=`<div class="onbDots">${[0,1,2].map(i=>`<i class="${i<=st?'on':''}"></i>`).join('')}</div><div id="onbStep">`;
  if(st===0)h+=`<h2 id="onbT">Hallo ${n}</h2><p>Das hier ist deine Kanzlei. Zuerst ein paar Angaben, damit alles stimmt.</p>
    <label for="oName">Dein Name</label><input id="oName" value="${n}" autocomplete="off">
    <label for="oOff">Name der Kanzlei</label><input id="oOff" value="${esc(cfg.office||'')}" placeholder="${n}s Kanzlei" autocomplete="off">
    <label for="oStart">Erstes Semester</label><select id="oStart">${semOptions()}</select>`;
  else if(st===1)h+=`<h2 id="onbT">Deine Unterlagen</h2><p>Die Kanzlei liest deinen Obsidian-Vault und deinen PDF-Ordner, zum Beispiel auf dem USB-Stick. Sie verändert dabei nichts.</p>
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
  const t=e.target;if(e.metaKey||e.ctrlKey||e.altKey||$('onb').classList.contains('open'))return;
  if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
  if(sheetMode)return;
  if(e.key==='1')setView('kanzlei');else if(e.key==='2')setView('cal');else if(e.key==='3')setView('set');
  else if(e.key==='Escape'){if(view!=='kanzlei')setView('kanzlei');else if(panelMode||focused)closePanel(),$("zreset").click()}
  else if(view==='kanzlei'&&(e.key==='ArrowUp'||e.key==='ArrowRight')){e.preventDefault();if(floor<FLOORS)goFloor(floor+1)}
  else if(view==='kanzlei'&&(e.key==='ArrowDown'||e.key==='ArrowLeft')){e.preventDefault();if(floor>1)goFloor(floor-1)}
  else if(view==='kanzlei'&&(e.key==='+'||e.key==='='))zoomBy(1.15);else if(view==='kanzlei'&&e.key==='-')zoomBy(1/1.15);
  else return;poke()},true);

/* ================= Laden ================= */
function setNotes(list){notesAll=list;byTitle=new Map(list.map(n=>[n.title.toLowerCase(),n]));list.forEach(n=>n.fig=classify(n));assignSem();applyFloor()}
$('vaultIn').addEventListener('change',async e=>{
  const files=[...e.target.files].filter(f=>/\.md$/i.test(f.name)&&!/(^|\/)\.(obsidian|trash)\//.test(f.webkitRelativePath));
  if(!files.length){$('stats').textContent='In diesem Ordner wurden keine .md-Dateien gefunden.';return}
  $('stats').textContent=`Lese ${files.length} Notizen …`;
  const list=[];for(const f of files)list.push(parseNote(f.name.replace(/\.md$/i,''),f.webkitRelativePath||f.name,await f.text()));
  if(sampleNotes)pdfs=[];sampleNotes=false;chat=[];$('hint').textContent='Dein Vault · nur gelesen · Strg + Mausrad zoomt';
  setNotes(list);openVault();e.target.value='';
});
$('pdfIn').addEventListener('change',e=>{
  pdfs=[...e.target.files].filter(f=>/\.pdf$/i.test(f.name)).map(f=>{const p=f.webkitRelativePath||f.name,parts=p.split('/');return {name:f.name,dir:parts.length>2?parts.slice(1,-1).join(' / ')+' · ':'',mb:f.size/1048576,sem:semFromPath(p)||curSem}});
  e.target.value='';refreshAll();openSek('ablage');
});
$('icsIn').addEventListener('change',async e=>{
  let list=[];for(const f of e.target.files)list=list.concat(parseICS(await f.text()));e.target.value='';
  if(!list.length){$('stats').textContent='In der Kalenderdatei wurden keine Termine gefunden.';return}
  events=list;sampleCal=false;store.set('kanzlei.ics',list.map(x=>({t:x.title,s:+x.start,e:+x.end,a:!!x.allDay})));refreshAll();toast(`${list.length} Termine geladen`);setView('cal');
});

/* ================= Start ================= */
const savedIcs=store.get('kanzlei.ics',null);
if(savedIcs&&savedIcs.length){events=savedIcs.map(x=>({title:x.t,start:new Date(x.s),end:new Date(x.e),allDay:x.a}));sampleCal=false}else events=buildSampleEvents();
pdfs=SAMPLE_PDFS.map(([name,mb,sem])=>({name,dir:'',mb,sem}));
applyTheme();
floor=curSem;
setNotes(SAMPLE.map(([t,folder,st,ago,sem,b])=>parseNote(t,`${sem}. Semester/`+(folder?folder+'/':'')+t+'.md',`---\nstatus: ${st}\n${ago!=null?'wiederholt: '+iso(addD(T0,-ago))+'\n':''}---\n`+b)));
frame();
maybeOnboard();

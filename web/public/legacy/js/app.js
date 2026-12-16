/* ================= Mac-App (desktop) ================= */
let D=null,fullAccess='unavailable';
let cfg=store.get('kanzlei.cfg',{vault:'',pdf:'',deckMap:{},defaultDeck:'',name:'Nina'});
const saveCfg=()=>store.set('kanzlei.cfg',cfg);
if(T){
  D={fs:{},shell:{openPath:p=>T.opener.openPath(p)},permissions:{state:async()=>'granted',request:async()=>({'full-access':'granted'}),manage:async()=>{}}};
  fullAccess='granted';
  setTimeout(()=>connectAll(false,true).finally(()=>bootStep('done')),400);
}else bootStep('done');
/* Updates: Anzeige und Logik liegen jetzt in React (web/src/features/update.ts).
   Die Einstellungen bekommen Version und Meldungen über das Ereignis jt:update. */
let appVersion='';
const checkUpdate=m=>window.jt&&window.jt.checkUpdate(m);
addEventListener('jt:update',e=>{const d=e.detail||{};if(d.version)appVersion=d.version;if(d.msg!=null)setupMsgs.upd=d.msg;if(view==='set')renderSetup()});
$('reloadBtn').hidden=!T;$('reloadBtn').onclick=()=>refreshEverything();
/* Ein Knopf für alles: Obsidian, PDFs, Anki, Kalender-Abos und Notion auf einmal neu laden.
   Vorher las er nur Notizen, PDFs und Anki; Kalender und Notion kamen erst nach 30 Minuten. */
let refreshing=false,quietVault=false;const nWord=(n,one,many)=>`${n} ${n===1?one:many}`;
async function refreshEverything(){if(!T||refreshing)return;refreshing=true;const b=$('reloadBtn');b.classList.add('spin');b.disabled=true;
  const label=t=>{b.title=t;b.setAttribute('aria-label',t)},bad=[],ok=[],step=async(name,fn)=>{label(name+' wird aktualisiert …');try{await fn()}catch(e){bad.push(name)}};
  try{
    if(cfg.vault)await step('Obsidian',async()=>{quietVault=true;try{await loadVaultPath(true)}finally{quietVault=false}ok.push(nWord(notesAll.filter(n=>n.src!=='notion').length,'Notiz','Notizen'))});
    if(cfg.pdf)await step('PDFs',()=>loadPdfPath());
    await step('Anki',async()=>{ankiProgAt=0;await refreshAnki();if(!ankiOk)throw new Error(ankiErr);ok.push(nWord(ankiDueTotal(),'Karte','Karten')+' fällig')});
    if(cals().length)await step('Kalender',async()=>{await syncCals(true);if(cals().some(c=>c.err))throw new Error('Kalender');ok.push(nWord(events.length,'Termin','Termine'))});
    if(cfg.notionToken)await step('Notion',async()=>{await syncNotion(false);if(/^Notion:/.test(setupMsgs.notion||''))throw new Error('Notion');ok.push(nWord(notionNotes.length,'Notion-Seite','Notion-Seiten'))});
    refreshAll();
    toast(bad.length?`Aktualisiert${ok.length?': '+ok.join(' · '):''}. Nicht erreichbar: ${bad.join(', ')}`:`Alles aktualisiert${ok.length?': '+ok.join(' · '):''}`)}
  finally{refreshing=false;b.classList.remove('spin');b.disabled=false;label('Alles aktualisieren: Obsidian, PDFs, Anki, Kalender, Notion')}}
/* Meldet dem Startbildschirm, was gerade geladen wird (web/src/features/splash) */
function bootStep(s){window.__jtBoot=s;dispatchEvent(new CustomEvent('jt:boot',{detail:s}))}
async function connectAll(fromClick,boot){
  if(!D||!D.fs)return;
  if(fromClick){try{const r=await D.permissions.request(['full-access']);fullAccess=r['full-access']}catch(e){fullAccess='denied'}}
  if(fullAccess!=='granted'){if(view==='set')renderSetup();return}
  if(boot)bootStep('notes');
  if(cfg.vault)await loadVaultPath().catch(e=>setupMsg('vault','Vault nicht lesbar: '+(e.message||e)));
  if(boot)bootStep('pdf');
  if(cfg.pdf)await loadPdfPath().catch(e=>setupMsg('pdf','PDF-Ordner nicht lesbar: '+(e.message||e)));
  if(boot)bootStep('anki');
  await refreshAnki();
  if(view==='set')renderSetup();
}
let setupMsgs={};function setupMsg(k,t){setupMsgs[k]=t;if(view==='set')renderSetup()}
let watching='';
const noteFromRust=n=>{const r=n.rep&&n.rep.match(/(\d{4})-(\d{2})-(\d{2})/);
  return {title:n.title,path:n.path,body:n.body,links:n.links,tags:n.tags,status:n.status,rep:r?new Date(+r[1],r[2]-1,+r[3]):null,fig:null,fmSem:n.fmSem,
    defs:n.defs.map(x=>({note:n.title,key:x.term,term:x.term,def:x.def}))}};
async function loadVaultPath(quiet){
  const raw=await inv('scan_vault',{path:cfg.vault});const list=raw.map(noteFromRust);
  if(!list.length)throw new Error('keine .md-Dateien gefunden');
  if(sampleNotes)pdfs=pdfs.filter(p=>p.full);sampleNotes=false;
  vaultNotes=list;rebuildNotes();setupMsgs.vault=`${list.length} Notizen gelesen`;loadVaultPdfs();if(!quietVault)toast(quiet?'Notizen aktualisiert':`${list.length} Notizen eingelesen`);
  stamps.vault=await stampOf(cfg.vault,'md');
  if(watching!==cfg.vault){try{await inv('watch_vault',{path:cfg.vault});watching=cfg.vault}catch(e){console.warn('Wächter',e)}}
}
/* Zweite Absicherung neben dem Wächter: macOS meldet Änderungen in iCloud-Ordnern, auf
   externen Laufwerken oder nach dem Ruhezustand nicht immer. Darum beim Zurückwechseln ins
   Fenster und jede Minute einen Fingerabdruck (nur Anzahl, Größe, Änderungszeit) vergleichen. */
const stamps={vault:'',pdf:''};let stampBusy=false,stampAt=0;
async function stampOf(path,kind){if(!T||!path)return'';try{return await inv('dir_stamp',{path,kind})}catch(e){return''}}
async function freshCheck(force){
  if(!T||stampBusy||fullAccess!=='granted')return;const now=Date.now();if(!force&&now-stampAt<5000)return;stampAt=now;stampBusy=true;
  try{
    if(cfg.vault&&stamps.vault){const s=await stampOf(cfg.vault,'md');if(s&&s!==stamps.vault)await loadVaultPath(true)}
    if(cfg.pdf&&stamps.pdf){const s=await stampOf(cfg.pdf,'pdf');if(s&&s!==stamps.pdf)await loadPdfPath()}
  }catch(e){console.warn('Aktualisieren',e)}finally{stampBusy=false}
}
addEventListener('focus',()=>freshCheck());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)freshCheck()});
setInterval(()=>{if(!document.hidden)freshCheck()},60000);
if(T&&T.event){let t=null;T.event.listen('vault-changed',()=>{clearTimeout(t);t=setTimeout(()=>loadVaultPath(true).catch(e=>toast('Vault nicht lesbar: '+e)),400)})}
let usbPdfs=[],vaultPdfs=[];
function pdfFrom(f,src){const parts=f.rel.split('/');return {name:f.name,rel:f.rel,dir:parts.length>1?parts.slice(0,-1).join(' / ')+' · ':'',mb:f.size/1048576,full:f.full,src,key:parts.length>1?parts[0]:f.name.replace(/\.pdf$/i,'')}}
function assignPdfs(){const all=[...vaultPdfs,...usbPdfs];all.forEach(p=>{const L=lectOf(p.key);p.sem=(L&&+L.sem)||semFromPath(p.rel||'')||curSem;
  const o=folderOwner(p.key),g=o?figOf(o):L&&L.fig&&figOf(L.fig)?figOf(L.fig):scoreFig((p.rel||p.name).toLowerCase(),p.name.toLowerCase(),p.sem);p.fig=g&&!g.special?g.id:null});
  if(all.length||!sampleNotes)pdfs=all}
async function loadVaultPdfs(){if(!T||!cfg.vault)return;try{const files=await inv('scan_pdfs',{path:cfg.vault.replace(/\/+$/,'')+'/'+skDir()});vaultPdfs=files.map(f=>pdfFrom(f,'vault'))}catch(e){vaultPdfs=[]}assignPdfs();refreshAll()}
async function loadPdfPath(){
  const files=await inv('scan_pdfs',{path:cfg.pdf});
  usbPdfs=files.map(f=>pdfFrom(f,'usb'));
  setupMsgs.pdf=`${usbPdfs.length} PDFs gefunden`;assignPdfs();refreshAll();
  stamps.pdf=await stampOf(cfg.pdf,'pdf');
}
function openPdfExternal(p){if(D&&D.shell&&p.full)D.shell.openPath(p.full).catch(e=>alertLine('PDF ließ sich nicht öffnen: '+e.message))}
function openPdf(p){if(T&&p.full)openReader(p);else openPdfExternal(p)}

/* ================= PDF-Leser (pdf.js, lokal) ================= */
let pdfLib=null,rd={doc:null,p:null,note:null,zoom:1,obs:null,token:0};
function readerMode(m){const n=rd.note;$('reader').dataset.mode=m;document.querySelector('#reader .zg').hidden=m!=='pdf';const ed=m==='edit',an=m==='anki';
  $('rdQuiz').hidden=m!=='note'||!n||n.fig==='sek';$('rdOpen').hidden=ed||an;$('rdOpen').textContent=m==='pdf'?'In Vorschau öffnen':n&&n.src==='notion'?'In Notion öffnen':'In Obsidian öffnen';
  $('rdEdit').hidden=!(m==='note'&&canEdit(n));$('rdSave').hidden=$('rdDone').hidden=!ed}
const canEdit=n=>!!(n&&T&&cfg.vault&&!sampleNotes&&n.src!=='notion');
// Ordner des bisherigen Codes (…/legacy/), vom Skript selbst bestimmt: so stimmen die Pfade zu
// pdf.js, egal wo die Seite liegt (früher src/, jetzt web/public/legacy/ im Vite-Build)
const LEGACY_BASE=new URL('../',document.currentScript?document.currentScript.src:location.href).href;
async function loadPdfLib(){if(!pdfLib){pdfLib=await import(LEGACY_BASE+'pdfjs/pdf.min.mjs');pdfLib.GlobalWorkerOptions.workerSrc=LEGACY_BASE+'pdfjs/pdf.worker.min.mjs'}return pdfLib}
function closeReader(force){const r=$('reader');if(r.hidden)return;if(!force&&typeof ankiQ!=='undefined'&&ankiQ){finishAnki(false);return}if(rd.edit&&!force&&edDirty()){if(rd.warn&&Date.now()-rd.warn<4000){rd.warn=0}else{rd.warn=Date.now();$('rdP').textContent='Ungespeicherte Änderungen. Nochmal schließen, um sie zu verwerfen.';$('rdP').classList.add('warn');return}}rd.edit=null;rd.note=null;document.querySelectorAll('[data-n].on').forEach(b=>b.classList.remove('on'));r.classList.remove('in');setTimeout(()=>{r.hidden=true;$('rdB').innerHTML=''},200);if(rd.obs)rd.obs.disconnect();if(rd.doc)rd.doc.destroy();rd.doc=null;rd.p=null;
  document.querySelectorAll('[data-pdf].on').forEach(b=>b.classList.remove('on'));poke()}
async function openReader(p){const r=$('reader'),tok=++rd.token;
  if(rd.obs)rd.obs.disconnect();if(rd.doc){rd.doc.destroy();rd.doc=null}
  rd.p=p;rd.note=null;rd.zoom=1;readerMode('pdf');document.querySelectorAll('[data-n].on').forEach(b=>b.classList.remove('on'));$('rdT').textContent=p.name.replace(/\.pdf$/i,'');$('rdP').textContent='Wird geöffnet …';$('rdB').innerHTML='';
  r.hidden=false;void r.offsetWidth;r.classList.add('in');
  document.querySelectorAll('[data-pdf]').forEach(b=>b.classList.toggle('on',pdfs[+b.dataset.pdf]===p));
  try{const [lib,buf]=await Promise.all([loadPdfLib(),inv('read_pdf',{path:p.full})]);if(tok!==rd.token)return;
    const data=buf instanceof ArrayBuffer?new Uint8Array(buf):new Uint8Array(buf);
    rd.doc=await lib.getDocument({data,isEvalSupported:false,enableXfa:false}).promise;if(tok!==rd.token)return;
    await layoutPages(tok)}catch(e){if(tok===rd.token){$('rdP').textContent='';$('rdB').innerHTML=`<p class="rdErr">Die PDF ließ sich hier nicht anzeigen. <button class="ghost" id="rdErrO">In Vorschau öffnen</button></p>`;$('rdErrO').onclick=()=>openPdfExternal(p)}}}
async function layoutPages(tok){const doc=rd.doc,B=$('rdB'),n=doc.numPages,first=await doc.getPage(1),vp0=first.getViewport({scale:1});
  const W=Math.min(B.clientWidth-48,880)*rd.zoom;B.innerHTML='';
  for(let i=1;i<=n;i++){const d=document.createElement('div');d.className='pg';d.dataset.n=i;d.style.width=W+'px';d.style.height=(W*vp0.height/vp0.width)+'px';B.appendChild(d)}
  rd.obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&!e.target.dataset.done)renderPage(e.target,tok)}),{root:B,rootMargin:'600px 0px'});
  B.querySelectorAll('.pg').forEach(d=>rd.obs.observe(d));
  const upd=()=>{const pgs=B.querySelectorAll('.pg');let cur=1;const mid=B.scrollTop+B.clientHeight/3;pgs.forEach(d=>{if(d.offsetTop<=mid)cur=+d.dataset.n});$('rdP').textContent=`Seite ${cur} von ${n}`};
  B.onscroll=upd;upd()}
async function renderPage(d,tok){d.dataset.done='1';const pg=await rd.doc.getPage(+d.dataset.n);if(tok!==rd.token)return;
  const w=parseFloat(d.style.width),vp1=pg.getViewport({scale:1}),sc=w/vp1.width,dpr=Math.min(devicePixelRatio||1,2),vp=pg.getViewport({scale:sc*dpr});
  const c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.style.width='100%';c.style.height='100%';
  await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;if(tok!==rd.token)return;d.innerHTML='';d.appendChild(c);d.classList.add('ok')}
function zoomReader(k){if(!rd.doc)return;const B=$('rdB'),rel=B.scrollTop/(B.scrollHeight||1);rd.zoom=Math.max(.5,Math.min(3,rd.zoom*k));rd.obs&&rd.obs.disconnect();
  layoutPages(rd.token).then(()=>{B.scrollTop=rel*B.scrollHeight})}
function openNoteReader(n){const r=$('reader'),tok=++rd.token;if(rd.obs)rd.obs.disconnect();if(rd.doc){rd.doc.destroy();rd.doc=null}
  if(rd.edit&&edDirty()&&rd.edit.n!==n){if(!rd.warnOpen){rd.warnOpen=1;$('rdP').textContent='Erst speichern oder Abbrechen.';$('rdP').classList.add('warn');setTimeout(()=>rd.warnOpen=0,1500)}return}
  rd.edit=null;$('rdP').classList.remove('warn');rd.p=null;rd.note=n;readerMode('note');const f=figOf(n.fig);
  $('rdT').textContent=n.title;$('rdP').textContent=`${n.sem}. Semester · ${n.fig==='sek'?'Posteingang':f.name}${n.src==='notion'?' · aus Notion':''}`;
  const back=notesAll.filter(o=>o.links.some(l=>l.toLowerCase()===n.title.toLowerCase()));
  const B=$('rdB');B.onscroll=null;
  B.innerHTML=`<article class="md doc"><div class="stset" role="group" aria-label="Lernstand dieser Akte">${ST_ORDER.map(k=>`<button type="button" data-st="${k}" class="${k===n.status?'on':''}" style="--sc:${stInfo(k).c}" aria-pressed="${k===n.status}">${k}</button>`).join('')}</div><p class="meta">${n.rep?'zuletzt wiederholt '+esc(fDate(n.rep)):'noch nicht wiederholt'}${n.tags.length?' · '+n.tags.slice(0,6).map(t=>'<span class="tg">#'+esc(t)+'</span>').join(' '):''}</p>${md(n.body)||'<p style="color:var(--mute)">Diese Notiz ist leer.</p>'}${back.length?`<div class="backl"><small>Verlinkt von</small>${back.map(o=>`<span class="wl" data-l="${esc(o.title)}">${esc(o.title)}</span>`).join('')}</div>`:''}</article>`;
  B.scrollTop=0;r.hidden=false;void r.offsetWidth;r.classList.add('in');
  B.querySelectorAll('.wl[data-l]').forEach(x=>x.onclick=()=>openNote(x.dataset.l,n.fig));
  B.querySelectorAll('[data-st]').forEach(x=>x.onclick=()=>{setProgress(n,x.dataset.st,{manual:true});B.querySelectorAll('[data-st]').forEach(y=>{y.classList.toggle('on',y===x);y.setAttribute('aria-pressed',y===x)});refreshAll();toast(`„${n.title}“: ${x.dataset.st}`)});
  // 30 Sekunden offen gelesen: aus „neu“ wird „gelesen“
  if(n.status==='neu')setTimeout(()=>{if(rd.token===tok&&rd.note===n&&!$('reader').hidden&&n.status==='neu'){setProgress(n,'gelesen');const b=B.querySelector('[data-st="gelesen"]');if(b){B.querySelectorAll('[data-st]').forEach(y=>y.classList.toggle('on',y===b))}refreshAll()}},30000);
  B.querySelectorAll('.xl[data-u]').forEach(x=>x.onclick=e=>{e.preventDefault();if(T&&T.opener&&T.opener.openUrl)T.opener.openUrl(x.dataset.u).catch(()=>{})});
  document.querySelectorAll('[data-pdf].on').forEach(b=>b.classList.remove('on'));
  document.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('on',b.dataset.n===n.title))}
function openInObsidian(n){if(!T||!cfg.vault)return;const vault=cfg.vault.replace(/\/+$/,'').split('/').pop(),file=n.path.replace(/\.md$/i,'');
  T.opener.openUrl(`obsidian://open?vault=${encodeURIComponent(vault)}&file=${encodeURIComponent(file)}`).catch(()=>toast('Obsidian ließ sich nicht öffnen'))}
$('rdX').onclick=()=>closeReader();$('rdOpen').onclick=()=>{if(rd.p)openPdfExternal(rd.p);else if(rd.note&&rd.note.src==='notion'){if(rd.note.url)T.opener.openUrl(rd.note.url).catch(()=>{})}else if(rd.note)openInObsidian(rd.note)};

/* ---------- Bearbeiten: Markdown wie im Obsidian-Quellmodus, speichert in die .md-Datei ---------- */
const edDirty=()=>rd.edit&&$('edT')&&$('edT').value!==rd.edit.orig;
const stripFm=t=>t.replace(/^---\s*\n[\s\S]*?\n---\s*\n?/,'');
async function enterEdit(){const n=rd.note;if(!canEdit(n))return;
  try{const f=await inv('read_note',{vault:cfg.vault,path:n.path});
    rd.edit={n,mtime:f.mtime,orig:f.content};readerMode('edit');$('rdP').textContent='Bearbeiten · Obsidian übernimmt gespeicherte Änderungen';
    const B=$('rdB');B.onscroll=null;B.innerHTML=`<div class="ed"><div class="edl"><textarea id="edT" spellcheck="true" lang="de" aria-label="Notiz bearbeiten"></textarea></div><div class="edr"><div class="md doc" id="edP"></div></div><div class="edbar" id="edBar" hidden></div></div>`;
    const ta=$('edT');ta.value=f.content;let tm=0;const prev=()=>{$('edP').innerHTML=md(stripFm(ta.value))||'<p style="color:var(--mute)">Leer</p>'};prev();
    ta.oninput=()=>{clearTimeout(tm);tm=setTimeout(prev,160);$('rdSave').classList.toggle('dirty',edDirty())};
    ta.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveEdit()}
      else if(e.key==='Tab'&&!e.metaKey){e.preventDefault();const s=ta.selectionStart,en=ta.selectionEnd;ta.setRangeText('\t',s,en,'end');ta.dispatchEvent(new Event('input'))}};
    ta.focus();ta.setSelectionRange(0,0)}
  catch(e){toast('Bearbeiten nicht möglich: '+e)}}
async function saveEdit(force){const E=rd.edit;if(!E)return;const ta=$('edT'),content=ta.value;$('rdSave').disabled=true;$('rdSave').textContent='Speichert …';
  try{const m=await inv('write_note',{vault:cfg.vault,path:E.n.path,content,mtime:force?null:E.mtime});E.mtime=m;E.orig=content;$('edBar').hidden=true;
    const fresh=parseNote(E.n.title,E.n.path,content);Object.assign(E.n,{body:fresh.body,status:fresh.status,rep:fresh.rep,tags:fresh.tags,links:fresh.links});
    toast('Gespeichert');markLearned();$('rdSave').classList.remove('dirty')}
  catch(e){const msg=String(e);if(msg.startsWith('KONFLIKT')){const b=$('edBar');b.hidden=false;b.innerHTML=`<span>${esc(msg.replace('KONFLIKT: ',''))}</span><button class="rb" id="edReload">Neu laden</button><button class="rb" id="edForce">Meine Fassung speichern</button>`;
      $('edReload').onclick=()=>{rd.edit.orig=$('edT').value;enterEdit()};$('edForce').onclick=()=>saveEdit(true)}else toast(msg)}
  $('rdSave').disabled=false;$('rdSave').textContent='Speichern'}
function leaveEdit(){if(edDirty()){if(!(rd.warn&&Date.now()-rd.warn<4000)){rd.warn=Date.now();$('rdP').textContent='Ungespeicherte Änderungen. Nochmal „Fertig“, um sie zu verwerfen.';$('rdP').classList.add('warn');return}}
  const n=rd.edit.n;rd.edit=null;rd.warn=0;openNoteReader(byTitle.get(n.title.toLowerCase())||n)}
$('rdEdit').onclick=enterEdit;$('rdSave').onclick=()=>saveEdit();$('rdDone').onclick=leaveEdit;

/* ---------- Notion: Vorlesungsmitschriften live und nur lesend ---------- */
let notionBusy=false,nLast=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function nreq(method,path,body){for(let k=0;k<4;k++){const w=nLast+350-Date.now();if(w>0)await sleep(w);nLast=Date.now();
    try{return await inv('notion',{token:cfg.notionToken,method,path,body:body||null})}catch(e){if(String(e)==='RATE'){await sleep(1500*(k+1));continue}throw e}}throw new Error('Notion ist gerade überlastet.')}
const nText=rt=>(rt||[]).map(t=>{let x=t.plain_text||'';if(!x.trim())return x;const a=t.annotations||{};if(a.code)x='`'+x+'`';if(a.bold)x='**'+x+'**';if(a.italic)x='*'+x+'*';if(a.strikethrough)x='~~'+x+'~~';if(t.href)x=`[${x}](${t.href})`;return x}).join('');
async function nChildren(id){let out=[],cur=null;do{const r=await nreq('GET',`/v1/blocks/${id}/children?page_size=100${cur?'&start_cursor='+cur:''}`);out=out.concat(r.results||[]);cur=r.has_more?r.next_cursor:null}while(cur&&out.length<2000);return out}
async function nBlocksMd(blocks,depth=0){const L=[],pad='    '.repeat(depth);let num=0;
  for(const b of blocks){const t=b.type,v=b[t]||{},txt=nText(v.rich_text);if(t!=='numbered_list_item')num=0;
    let kids='';if(b.has_children&&!['child_page','child_database'].includes(t)&&depth<4)kids=await nBlocksMd(await nChildren(b.id),['bulleted_list_item','numbered_list_item','to_do','toggle'].includes(t)?depth+1:depth);
    if(t==='paragraph')L.push(pad+txt+(kids?'\n'+kids:''));
    else if(/^heading_[123]$/.test(t)){const h='#'.repeat(+t.slice(-1));if(v.is_toggleable)L.push(`${pad}> [!note]- ${txt}\n`+kids.split('\n').map(x=>pad+'> '+x).join('\n'));else L.push(`${pad}${h} ${txt}`+(kids?'\n'+kids:''))}
    else if(t==='bulleted_list_item')L.push(`${pad}- ${txt}`+(kids?'\n'+kids:''));
    else if(t==='numbered_list_item')L.push(`${pad}${++num}. ${txt}`+(kids?'\n'+kids:''));
    else if(t==='to_do')L.push(`${pad}- [${v.checked?'x':' '}] ${txt}`+(kids?'\n'+kids:''));
    else if(t==='toggle')L.push(`${pad}> [!note]- ${txt||'Mehr'}`+(kids?'\n'+kids.split('\n').map(x=>pad+'> '+x).join('\n'):''));
    else if(t==='quote')L.push(`${pad}> ${txt}`+(kids?'\n'+kids.split('\n').map(x=>pad+'> '+x).join('\n'):''));
    else if(t==='callout')L.push(`${pad}> [!note] ${txt}`+(kids?'\n'+kids.split('\n').map(x=>pad+'> '+x).join('\n'):''));
    else if(t==='code')L.push(`${pad}\`\`\`\n${(v.rich_text||[]).map(x=>x.plain_text).join('')}\n${pad}\`\`\``);
    else if(t==='divider')L.push(pad+'---');
    else if(t==='equation')L.push(pad+'$'+(v.expression||'')+'$');
    else if(t==='table'){const rows=(await nChildren(b.id)).filter(r=>r.type==='table_row').map(r=>r.table_row.cells.map(c=>nText(c).replace(/\|/g,'\\|')));
      if(rows.length){L.push(`| ${rows[0].join(' | ')} |\n|${rows[0].map(()=>' --- ').join('|')}|\n`+rows.slice(1).map(r=>`| ${r.join(' | ')} |`).join('\n'))}}
    else if(t==='bookmark'||t==='link_preview'||t==='embed')L.push(`${pad}[${v.url}](${v.url})`);
    else if(t==='image'||t==='file'||t==='pdf'||t==='video')L.push(`${pad}![${nText(v.caption)}](notion)`);
    else if(t==='column_list'||t==='column'||t==='synced_block')L.push(kids);
    L.push('')}
  return L.join('\n').replace(/\n{3,}/g,'\n\n')}
const nTitle=p=>{const pr=Object.values(p.properties||{}).find(x=>x.type==='title');return pr?nText(pr.title).replace(/[*`~]/g,'').trim():''};
async function syncNotion(manual){if(!T||!cfg.notionToken||notionBusy)return;notionBusy=true;setupMsgs.notion='Gleiche mit Notion ab …';if(view==='set')renderSetup();
  try{let pages=[],cur=null;do{const r=await nreq('POST','/v1/search',{filter:{property:'object',value:'page'},page_size:100,...(cur?{start_cursor:cur}:{})});pages=pages.concat(r.results||[]);cur=r.has_more?r.next_cursor:null}while(cur&&pages.length<3000);
    pages=pages.filter(p=>!p.archived&&!p.in_trash);const cache=store.get('kanzlei.notion',{}),next={},byId=new Map(pages.map(p=>[p.id,p]));let done=0;
    for(const p of pages){const c=cache[p.id];let mdTxt;if(c&&c.edited===p.last_edited_time)mdTxt=c.md;else{mdTxt=await nBlocksMd(await nChildren(p.id));done++;if(done%5===0){setupMsgs.notion=`Notion: ${done} Seiten geladen …`;if(view==='set')renderSetup()}}
      next[p.id]={title:nTitle(p)||'Ohne Titel',parent:p.parent&&p.parent.page_id||null,edited:p.last_edited_time,url:p.url,md:mdTxt}}
    store.set('kanzlei.notion',next);applyNotion(next);setupMsgs.notion=`${notionNotes.length} Seiten aus Notion · zuletzt ${new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})} Uhr`;if(manual)toast(`Notion: ${notionNotes.length} Seiten`)}
  catch(e){setupMsgs.notion='Notion: '+(e.message||e)}
  notionBusy=false;if(view==='set')renderSetup()}
function applyNotion(map){const pg=Object.entries(map||{});
  notionNotes=pg.filter(([id,p])=>p.md&&p.md.trim()).map(([id,p])=>{const par=p.parent&&map[p.parent]?map[p.parent].title:null,course=par||p.title;
    const n=parseNote(p.title,`Notion/${course}/${p.title}.md`,p.md);n.src='notion';n.course=course;n.url=p.url;return n});
  reassignAll()}
if(T)setTimeout(()=>{applyNotion(store.get('kanzlei.notion',{}));syncNotion()},1500),setInterval(()=>syncNotion(),30*60*1000);
$('rdQuiz').onclick=()=>{if(rd.note&&rd.note.fig!=='sek')openChef({note:rd.note},true)};$('rdIn').onclick=()=>zoomReader(1.2);$('rdOut').onclick=()=>zoomReader(1/1.2);
// Escape schließt zuerst die oberste Ebene: liegt ein Blatt (Training …) über dem Leser, zuerst das Blatt
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('reader').hidden&&!(typeof sheetMode!=='undefined'&&sheetMode)){if(rd.edit)leaveEdit();else closeReader();e.stopPropagation();e.preventDefault()}},true);
function alertLine(t){toast(t)}
function toast(t){const el=document.createElement('div');el.className='toast';el.textContent=t;$('toasts').appendChild(el);setTimeout(()=>el.remove(),3800)}

/* ================= Anki ================= */
let ankiRootFound=false,ankiOk=false,ankiErr='',decks=[],deckStats={},reviewsByDay=[],dueFig={},dueZone={},ankiModel=null;
async function anki(action,params={}){
  if(!T)throw new Error('Anki ist nur in der App erreichbar.');
  try{return await inv('anki',{action,params})}catch(e){throw new Error(String(e))}}
function deckTarget(name){
  if(cfg.deckMap[name])return cfg.deckMap[name];
  const low=name.toLowerCase(),f=scoreFig(low,low);
  if(f&&!f.special)return 'fig:'+f.id;
  const z=LAW.find(z=>z.kw.test(name));return z?'zone:'+z.id:'';
}
async function refreshAnki(){
  try{
    const names=await anki('deckNames');
    // Nur Stapel unter dem Oberstapel (Standard „Rechtswissenschaft“), nie etwas aus „ALT“
    const root=(cfg.ankiRoot||'Rechtswissenschaft').trim(),hasRoot=root&&names.some(n=>n===root||n.startsWith(root+'::'));
    const usable=names.filter(n=>!n.split('::').some(x=>x.trim().toUpperCase()==='ALT')&&(!hasRoot||n===root||n.startsWith(root+'::')));
    decks=usable.filter(n=>!usable.some(o=>o.startsWith(n+'::'))&&n!=='Default'&&n!=='Standard');ankiRootFound=hasRoot;
    const st=await anki('getDeckStats',{decks:names});const ids=await anki('deckNamesAndIds').catch(()=>({}));const byId=Object.fromEntries(Object.entries(ids).map(([n,i])=>[String(i),n]));
    deckStats={};Object.entries(st).forEach(([k,s])=>{const full=byId[String(s.deck_id||k)]||s.name;deckStats[full]=s});
    reviewsByDay=await anki('getNumCardsReviewedByDay').catch(()=>[]);
    dueFig={};dueZone={};
    decks.forEach(d=>{const s=deckStats[d];if(!s)return;const due=(s.review_count||0)+(s.learn_count||0),t=deckTarget(d);
      if(t.startsWith('fig:')){const id=t.slice(4);dueFig[id]=(dueFig[id]||0)+due;const z=zoneOfFig(id);dueZone[z]=(dueZone[z]||0)+due}
      else if(t.startsWith('zone:')){const z=t.slice(5);dueZone[z]=(dueZone[z]||0)+due}});
    ankiOk=true;ankiErr='';
    await ankiProgress(hasRoot?root:'');
  }catch(e){ankiOk=false;ankiErr=e.message}
  refreshAll();if(view==='set')renderSetup();
}
/* Lernstand aus Anki: pro Thema der Anteil der Karten, die Nina schon gelernt hat.
   Junge Karten (schon gesehen, Abstand unter 21 Tagen) zählen halb, reife Karten ganz. */
let ankiFig={},ankiProgAt=0;
async function ankiProgress(root){
  if(Date.now()-ankiProgAt<4*60*1000&&Object.keys(ankiFig).length)return;
  try{const q=root?`deck:"${root.replace(/"/g,'')}" `:'';
    const count=async query=>{const ids=await anki('findCards',{query});if(!ids.length)return {};const by=await anki('getDecks',{cards:ids});
      return Object.fromEntries(Object.entries(by).map(([d,c])=>[d,c.length]))};
    const seen=await count(q+'-is:new -is:suspended'),mature=await count(q+'prop:ivl>=21 -is:suspended');
    const next={};decks.forEach(d=>{const t=deckTarget(d);if(!t.startsWith('fig:'))return;const f=t.slice(4),tot=(deckStats[d]||{}).total_in_deck||0;if(!tot)return;
      const m=mature[d]||0,y=Math.max(0,(seen[d]||0)-m);const a=next[f]||(next[f]={v:0,n:0,seen:0});a.v+=m+y*.5;a.n+=tot;a.seen+=m+y});
    ankiFig=next;ankiProgAt=Date.now()}catch(e){}}
setInterval(()=>{if(ankiOk)refreshAnki()},5*60*1000);
// Zurück aus Anki: Zahlen sofort auffrischen, nicht erst nach 5 Minuten
let ankiFocusAt=0;addEventListener('focus',()=>{if(ankiOk&&Date.now()-ankiFocusAt>15000){ankiFocusAt=Date.now();refreshAnki()}});
const ankiDueTotal=()=>decks.reduce((a,d)=>a+deckDue(d),0);
let learnDays=new Set(store.get('kanzlei.learndays',[]));
function markLearned(){const d=iso(new Date());if(learnDays.has(d))return;const before=streak();learnDays.add(d);store.set('kanzlei.learndays',[...learnDays]);const now=streak();
  if(now>before){toast(now===1?'Lerntag gezählt. Die Serie beginnt.':`Lernserie: ${now} Tage in Folge`);applyStreak(true)}renderSide()}
function streak(){
  const days=new Set([...reviewsByDay.filter(r=>r[1]>0).map(r=>r[0]),...learnDays]);
  sessions.forEach(s=>days.add(iso(new Date(s.start))));
  let n=0,d=new Date(T0);if(!days.has(iso(d)))d=addD(d,-1);
  while(days.has(iso(d))){n++;d=addD(d,-1)}return n}
function decksFor(zid,fid){return decks.filter(d=>{const t=deckTarget(d);return fid?t==='fig:'+fid:(t==='zone:'+zid||(t.startsWith('fig:')&&zoneOfFig(t.slice(4))===zid))})}
const deckDue=d=>{const s=deckStats[d]||{};return (s.review_count||0)+(s.learn_count||0)};
const byDue=ds=>[...ds].sort((a,b)=>deckDue(b)-deckDue(a)||((deckStats[b]||{}).new_count||0)-((deckStats[a]||{}).new_count||0));
/* Welchen Stapel öffnet „In Anki lernen“? Erst frisch zählen (die Zahl im Panel kann bis zu
   5 Minuten alt sein), dann den Stapel mit fälligen Karten. Liegen die fälligen Karten in
   mehreren Stapeln mit gemeinsamem Oberstapel, der nur dieses Thema enthält, öffnet sich
   der Oberstapel, damit Anki alle fälligen Karten des Themas am Stück zeigt. */
function ankiTargetDeck(ds){
  const due=byDue(ds).filter(d=>deckDue(d)>0);
  if(due.length>1){const parts=due.map(d=>d.split('::'));let k=0;while(parts.every(p=>p.length>k+1&&p[k]===parts[0][k]))k++;
    const parent=parts[0].slice(0,k).join('::');
    if(k&&decks.filter(d=>d.startsWith(parent+'::')).every(d=>ds.includes(d)))return {deck:parent,due:due.reduce((a,d)=>a+deckDue(d),0),rest:[]}}
  if(due.length)return {deck:due[0],due:deckDue(due[0]),rest:due.slice(1)};
  const fresh=byDue(ds).find(d=>((deckStats[d]||{}).new_count||0)>0);
  return fresh?{deck:fresh,due:0,fresh:(deckStats[fresh]||{}).new_count,rest:[]}:null}
async function reviewIn(zid,fid){
  if(!decksFor(zid,fid).length)return alertLine('Kein Anki-Stapel diesem Bereich zugeordnet. Zuordnung unter „Einrichtung“.');
  await refreshAnki();if(!ankiOk)return alertLine('Anki: '+ankiErr);
  const t=ankiTargetDeck(decksFor(zid,fid));
  if(!t)return toast(`Heute ist hier nichts mehr fällig. Gut gemacht, ${nm()}.`);
  try{await anki('guiDeckReview',{name:t.deck});
    const short=d=>d.split('::').pop();
    toast(t.due?`Anki: ${short(t.deck)} · ${t.due} fällig`+(t.rest.length?` · danach noch ${t.rest.map(d=>short(d)+' ('+deckDue(d)+')').join(', ')}`:''):`Anki: ${short(t.deck)} · nichts fällig, ${t.fresh} neue Karten`)}
  catch(e){alertLine('Anki: '+e.message)}}
async function addCard(front,back,zid){
  if(!ankiModel){const ms=await anki('modelNames');const m=ms.find(x=>/^(basic|einfach)$/i.test(x))||ms.find(x=>/basic|einfach/i.test(x))||ms[0];
    const fs=await anki('modelFieldNames',{modelName:m});ankiModel={m,f:fs}}
  const deck=(zid&&decksFor(zid)[0])||cfg.defaultDeck||decks[0]||'Default';
  await anki('addNote',{note:{deckName:deck,modelName:ankiModel.m,fields:{[ankiModel.f[0]]:front,[ankiModel.f[1]]:back},options:{allowDuplicate:false},tags:['kanzlei']}});
  return deck}

/* ================= Lernstand aus der App =================
   Bisher kam der Lernstand nur aus „status:“ in der Obsidian-Notiz, und den setzt niemand von Hand.
   Jetzt schreibt die App mit: Lesen (30 s offen) hebt „neu“ auf „gelesen“, „Saß“ beim Abfragen
   hebt eine Stufe, „Saß nicht“ nimmt „sitzt“ zurück. Im Reader lässt sich der Stand auch direkt setzen.
   Gespeichert in kanzlei.progress (landet mit im Backup daten.json); die Notiz selbst bleibt unberührt. */
let progress=store.get('kanzlei.progress',{});
const ST_ORDER=['neu','gelesen','gelernt','sitzt'],stRank=s=>Math.max(0,ST_ORDER.indexOf(s));
function applyProgress(n){if(!('fmStatus' in n)){n.fmStatus=n.status;n.fmRep=n.rep}
  const p=progress[n.title.toLowerCase()];let st=n.fmStatus,rep=n.fmRep;
  if(p){if(p.set||stRank(p.s)>stRank(st))st=p.s;if(p.d){const d=new Date(p.d+'T00:00:00');if(!rep||d>rep)rep=d}}
  n.status=st;n.rep=rep}
function setProgress(n,st,{manual=false,repeated=false}={}){if(!n)return;
  const k=n.title.toLowerCase(),old=progress[k]||{},down=stRank(st)<stRank(n.fmStatus);
  const p={s:st,set:manual||down};if(repeated)p.d=iso(new Date());else if(old.d)p.d=old.d;
  if(!sampleNotes){progress[k]=p;store.set('kanzlei.progress',progress)}
  notesAll.filter(x=>x.title.toLowerCase()===k).forEach(x=>{if(sampleNotes){x.status=st;if(repeated)x.rep=sod(new Date())}else applyProgress(x)})}
function rateNote(n,r){const s=stRank(n.status);
  setProgress(n,r==='ok'?ST_ORDER[Math.min(3,Math.max(2,s+1))]:r==='part'?ST_ORDER[Math.max(1,s)]:ST_ORDER[Math.min(Math.max(1,s),2)],{repeated:true})}
/* ================= Lernzeit ================= */
let sessions=store.get('kanzlei.sessions',[]),running=store.get('kanzlei.running',null);
function actualHours(a,b,zid){return sessions.filter(s=>s.start>=+a&&s.start<+b&&(!zid||s.zone===zid)).reduce((x,s)=>x+(s.end-s.start)/36e5,0)}
function startTimer(fid){const f=figOf(fid);running={fig:fid,zone:f.zone,start:Date.now()};store.set('kanzlei.running',running);renderTimerBtn()}
function stopTimer(){if(!running)return;const s={...running,end:Date.now()};if(s.end-s.start>60000){sessions.push(s);markLearned()}store.set('kanzlei.sessions',sessions);running=null;store.set('kanzlei.running',null);renderTimerBtn();refreshAll()}
/* Lernnotizen: was Nina an einem Tag gelernt hat. Oberfläche in React (features/learnlog),
   die Daten bleiben hier, damit sie mit den übrigen kanzlei.*-Daten in daten.json landen. */
let learnLog=store.get('kanzlei.learnlog',[]);
function emitLearnLog(){window.__jtLearnLog=learnLog;dispatchEvent(new CustomEvent('jt:learnlog',{detail:learnLog}))}
function addLearnNote(text,forFig){text=String(text||'').trim();if(!text)return;
  const now=new Date(),fig=forFig||(running?running.fig:null);
  learnLog.push({id:now.getTime().toString(36)+Math.random().toString(36).slice(2,6),day:iso(now),at:now.getTime(),text,fig,zone:fig?figOf(fig).zone:null});
  store.set('kanzlei.learnlog',learnLog);markLearned();emitLearnLog()}
function removeLearnNote(id){learnLog=learnLog.filter(x=>x.id!==id);store.set('kanzlei.learnlog',learnLog);emitLearnLog()}
emitLearnLog();
/* Lernzeit-Zähler ganz oben mittig, mit Sekunden; tickt jede Sekunde, solange die Lernzeit läuft */
let timerTick=0;
function renderTimerBtn(){const b=$('timerChip');if(!running){b.hidden=true;clearInterval(timerTick);timerTick=0;return}
  const s=Math.max(0,Math.floor((Date.now()-running.start)/1000)),p=n=>String(n).padStart(2,'0');b.hidden=false;
  b.innerHTML=`<span class="tdot"></span><b>${Math.floor(s/3600)}:${p(Math.floor(s/60)%60)}:${p(s%60)}</b><span>${esc(personName(running.fig))}</span><em>Stopp</em>`;
  b.title='Lernzeit stoppen und notieren';if(!timerTick)timerTick=setInterval(renderTimerBtn,1000);
  // Stopp führt zur Person, dort lässt sich gleich notieren, woran gearbeitet wurde
  b.onclick=()=>{const fid=running.fig;if(view!=='kanzlei')setView('kanzlei');if(locked||!FIGS.some(f=>f.id===fid)){stopTimer();return}openFig(fid);setTimeout(()=>{const t=$('stopNote');if(t)t.focus()},60)}}

/* ================= Fehlerakte ================= */
// Schema-Training gibt es nicht mehr. Alte Schema-Einträge bleiben gespeichert, werden aber nicht mehr gezeigt.
let fehler=store.get('kanzlei.fehler',[]);const fehlerSchema=fehler.filter(f=>f.type==='schema');fehler=fehler.filter(f=>f.type!=='schema');
const saveF=()=>store.set('kanzlei.fehler',[...fehler,...fehlerSchema]);
function addFehler(e){const key=e.type+'|'+e.note+'|'+(e.key||'');const old=fehler.find(x=>x.id===key);
  if(old){old.n=(old.n||1)+1;old.date=Date.now();old.detail=e.detail}else fehler.unshift({...e,id:key,date:Date.now(),n:1});saveF()}
function clearFehler(type,note,key){const id=type+'|'+note+'|'+(key||'');fehler=fehler.filter(x=>x.id!==id);saveF()}
const zoneOfNote=t=>{const n=byTitle.get(String(t).toLowerCase());return n?zoneOfFig(n.fig):null};

/* ================= Training: Extraktion ================= */
const STOP=new Set('der die das ein eine einer eines einem einen und oder nicht ist sind wird werden mit von vom zum zur auf für bei aus als auch des den dem im in an es sie er wenn dass nach bis über unter sowie bzw ggf etc durch'.split(' '));
const clean=s=>s.replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g,(m,a,b)=>b||a).replace(/[*_`]/g,'').trim();
const toks=s=>clean(s).toLowerCase().replace(/[^\p{L}\d§ ]/gu,' ').split(/\s+/).filter(w=>w&&(w.length>=3||/\d|§/.test(w))&&!STOP.has(w));
const tokMatch=(a,b)=>a===b||(a.length>=5&&b.length>=5&&(a.startsWith(b.slice(0,5))&&b.startsWith(a.slice(0,5))));
function overlap(exp,got){const T=toks(exp),U=toks(got);if(!T.length)return 0;return T.filter(t=>U.some(u=>tokMatch(t,u))).length/T.length}
function defsOf(n){
  const out=[],seen=new Set();
  const add=(term,def)=>{term=clean(term);def=clean(def);const k=term.toLowerCase();if(seen.has(k)||def.split(' ').length<3)return;seen.add(k);out.push({note:n.title,key:term,term,def})};
  const first=n.body.split('\n').find(l=>l.trim()&&!/^[#\-*\d]/.test(l.trim()));
  if(first){const m=clean(first).match(/^(?:(?:Der|Die|Das|Eine?|Unter)\s+)?([A-ZÄÖÜ][\wäöüß-]+(?:\s[\wäöüß-]+)?)\s+(?:ist|sind|bezeichnet|meint|bedeutet)\s+(.+?[.!])(\s|$)/);if(m)add(m[1],clean(first).split(/(?<=[.!])\s/)[0])}
  for(const l of n.body.split('\n')){const m=l.match(/^\s*(?:[-*]\s+)?\*{0,2}([^:*\n\[\]]{2,40}?)\*{0,2}:\s+(.{15,})$/);
    if(m&&m[1].trim().split(/\s+/).length<=5&&!/^(beispiel|siehe|vgl|hinweis|quelle|todo|unklar|\d)/i.test(m[1].trim()))add(m[1],m[2])}
  return out}
const pool=(kind,filter)=>{
  const src=notesAll.filter(n=>n.sem<=curSem&&n.fig!=='sek');
  let items=src.flatMap(n=>n.defs||defsOf(n)).map(x=>({...x,zone:zoneOfNote(x.note)}));
  if(filter==='fehler'){const ids=new Set(fehler.filter(f=>f.type===kind).map(f=>f.note+'|'+f.key));items=items.filter(x=>ids.has(x.note+'|'+x.key))}
  else if(filter==='exam'){const ex=exams()[0];items=items.filter(x=>ex&&x.zone===ex.zone)}
  else if(filter&&filter!=='mix')items=items.filter(x=>x.zone===filter);
  return items};

/* ================= Training: Oberfläche ================= */
let trTab='def',trFilter='mix',trItem=null,trDone=null;
function trainFilterSel(){const ex=exams()[0];
  return `<select id="trF" aria-label="Auswahl" style="height:34px;border-radius:999px;border:1px solid var(--input);background:var(--card);padding:0 14px">
  <option value="mix">Gemischt aus allen Gebieten</option>${ex&&ex.zone?`<option value="exam">Für ${esc(ex.title)}</option>`:''}${LAW.map(z=>`<option value="${z.id}">${esc(z.name)}</option>`).join('')}<option value="fehler">Nur aus der Fehlerakte</option></select>`}
function openTrain(tab,item){if(tab)trTab=tab==='schema'?'def':tab;trItem=item||null;trDone=null;openSheet('train')}
function renderTrain(){
  const tabs=[['def','Definitionen'],['fehler',`Fehlerakte · ${fehler.length}`]];
  $('sheetH').innerHTML=`<h2>Training</h2><div class="tabs" style="margin:0">${tabs.map(([k,l])=>`<button data-tt="${k}" class="${k===trTab?'on':''}">${esc(l)}</button>`).join('')}</div><button data-close aria-label="Schließen">✕</button>`;
  $('sheetH').querySelectorAll('[data-tt]').forEach(b=>b.onclick=()=>{trTab=b.dataset.tt;trItem=null;trDone=null;renderTrain()});
  $('sheetH').querySelector('[data-close]').onclick=closeSheet;
  const B_=$('sheetB');
  if(trTab==='fehler'){
    B_.innerHTML=
      (fehler.length?fehler.map((f,i)=>`<div class="grow"><div class="x"><strong>${esc(f.key||f.note)}</strong><small>${esc({def:'Definition',abfrage:'Abfrage'}[f.type])} · ${esc(f.note)} · ${f.n>1?f.n+'× daneben · ':''}${esc(new Date(f.date).toLocaleDateString('de-DE'))}${f.detail?' · '+esc(f.detail):''}</small></div><button class="ghost" data-fp="${i}">Üben</button><button class="ghost" data-fx="${i}">Erledigt</button></div>`).join('')
       :`<p style="color:var(--mute)">Leer. Stark, ${esc(nm())}.</p>`);
    B_.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{fehler.splice(+b.dataset.fx,1);saveF();renderTrain();refreshAll()});
    B_.querySelectorAll('[data-fp]').forEach(b=>b.onclick=()=>{const f=fehler[+b.dataset.fp];
      if(f.type==='abfrage'){closeSheet();const n=byTitle.get(f.note.toLowerCase());openChef(n?{note:n}:undefined,true);return}
      const it=pool(f.type).find(x=>x.note===f.note&&x.key===f.key);trTab=f.type;trItem=it||null;trDone=null;renderTrain()});
    return}
  const items=pool(trTab,trFilter);
  if(!trItem||!items.some(x=>x.note===trItem.note&&x.key===trItem.key))trItem=items.length?items[Math.floor(Math.random()*items.length)]:null;
  let h=`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px">${trainFilterSel()}<span style="color:var(--mute);font-size:13px">${items.length}</span></div>`;
  if(!trItem){B_.innerHTML=h+`<p class="note">${'Keine Definitionen gefunden. Erkannt werden Zeilen wie „Wegnahme: Bruch fremden …“ und erste Sätze wie „Die Willenserklärung ist …“.'}</p>`;bindTrF();return}
  const z=zoneMap[trItem.zone];
  h+=`<p style="margin:0;color:${z?z.c:'var(--mute)'};font-weight:700;font-size:14px">${esc(z?z.name:'')} · ${esc(trItem.note)}</p>`;
  {
    h+=`<h3 style="font-size:20px;font-weight:600;line-height:1.25;margin:4px 0 10px;letter-spacing:-.01em">${esc(trItem.term)}</h3>`;
    if(!trDone)h+=`<textarea id="trIn" rows="4" style="width:100%;border-radius:16px;border:1px solid var(--line);background:var(--bg);padding:12px 14px;font-size:16px" placeholder="Definition aus dem Kopf …"></textarea><div style="margin-top:10px"><button class="act" id="trCheck">Aufdecken und vergleichen</button> <button class="ghost" id="trSkip">Andere Definition</button></div>`;
    else{const ks=[...new Set(toks(trItem.def))],U=toks(trDone.txt);
      h+=`<p style="margin:0 0 6px;color:var(--mute);font-size:13px">Aus deiner Notiz</p><p style="font-size:17px;margin:0 0 12px">${esc(clean(trItem.def)).replace(/[\p{L}\d§]+/gu,w=>{const t=w.toLowerCase();if(!ks.includes(t))return w;return U.some(u=>tokMatch(t,u))?`<span style="color:#16a34a;font-weight:700">${w}</span>`:`<span style="color:#dc2626;font-weight:700;text-decoration:underline">${w}</span>`})}</p>`+
       `<p style="margin:0 0 12px">${Math.round(trDone.score*100)} % der Schlüsselbegriffe getroffen. Wie war's?</p><button class="act" id="trOk">Saß</button> <button class="ghost" id="trBad">Saß nicht</button>`+
       (ankiOk?` <button class="ghost" id="trAnki">Als Anki-Karte anlegen</button><span id="trAnkiMsg" style="font-size:13px;color:var(--mute)"></span>`:'')}
  }
  B_.innerHTML=h;bindTrF();
  const nx=()=>{trItem=null;trDone=null;renderTrain()};
  $('trSkip')&&($('trSkip').onclick=nx);
  $('trIn')&&$('trIn').focus();
  $('trCheck')&&($('trCheck').onclick=()=>{const txt=$('trIn').value;
    trDone={txt,score:overlap(trItem.def,txt)};
    renderTrain()});
  $('trOk')&&($('trOk').onclick=()=>{clearFehler('def',trItem.note,trItem.key);refreshAll();nx()});
  $('trBad')&&($('trBad').onclick=()=>{addFehler({type:'def',note:trItem.note,key:trItem.key});refreshAll();nx()});
  $('trAnki')&&($('trAnki').onclick=async()=>{const b=$('trAnki');b.disabled=true;try{const d=await addCard(trItem.term,clean(trItem.def)+`<br><small>${esc(trItem.note)}</small>`,trItem.zone);$('trAnkiMsg').textContent='';toast('Karte in „'+d+'“ angelegt')}catch(e){$('trAnkiMsg').textContent=' '+(/duplicate/i.test(e.message)?'Karte gibt es schon':e.message);b.disabled=false}});
}
function bindTrF(){const s=$('trF');if(!s)return;s.value=trFilter;s.onchange=()=>{trFilter=s.value;trItem=null;trDone=null;renderTrain()}}

/* ================= Klausurplan ================= */
function examPlan(ex){
  const zn=notesAll.filter(n=>n.sem===ex.sem&&zoneOfFig(n.fig)===ex.zone),open=zn.filter(n=>n.status!=='sitzt').length,d=Math.max(1,daysTo(ex.start));
  const fe=fehler.filter(f=>zoneOfNote(f.note)===ex.zone).length,due=dueZone[ex.zone]||0;
  return `${open} von ${zn.length} Akten sitzen noch nicht: etwa ${fNum(open/d,1)} pro Tag bis ${esc(fDate(ex.start))}`+
    (fe?`. ${fe} ${fe===1?'Eintrag':'Einträge'} in der Fehlerakte.`:'.')+(ankiOk?` ${due} Anki-Karten heute fällig.`:'')+
    ` Geplant: ${fNum(lernHours(ex.zone,T0,ex.start))} h, gelernt seit Montag: ${fNum(actualHours(monday(T0),addD(T0,1),ex.zone))} h.`}


/* ================= Anki-Abfrage beim Kanzleichef ================= */
let ankiQ=null;
function cleanCardHtml(html){const doc=new DOMParser().parseFromString('<div>'+String(html||'').replace(/\[sound:[^\]]*\]/g,'')+'</div>','text/html'),root=doc.body.firstChild;
  root.querySelectorAll('script,style,link,iframe,object,embed,form,input,button,audio,video,meta,base').forEach(x=>x.remove());
  root.querySelectorAll('*').forEach(el=>{[...el.attributes].forEach(a=>{const n=a.name.toLowerCase(),v=a.value.trim().toLowerCase();if(n.startsWith('on')||n==='style'&&/url\(|expression/.test(v)||((n==='href'||n==='src')&&/^(javascript|data:text)/.test(v)))el.removeAttribute(a.name)})});
  return root}
async function fillMedia(root){for(const img of root.querySelectorAll('img')){const src=img.getAttribute('src')||'';if(/^(https?:|data:image)/i.test(src))continue;
  try{const b64=await anki('retrieveMediaFile',{filename:decodeURIComponent(src)});const ext=(src.split('.').pop()||'png').toLowerCase();
    if(b64)img.src=`data:image/${ext==='jpg'?'jpeg':ext==='svg'?'svg+xml':ext};base64,${b64}`;else img.remove()}catch(e){img.remove()}}}
/* Anki-Abfrage in der App. Bisher bewertete die App Karten mit answerCards im Hintergrund: Das gab bei
   Fehlern nur „false“ zurück (z. B. wenn Anki dieselbe Karte gerade selbst zeigte), was niemand bemerkte,
   und Add-ons, die auf Ankis Lernbildschirm hören (XP, Statistiken), bekamen die Antworten nie mit.
   Jetzt läuft die Runde über Ankis eigenen Lernbildschirm: Anki wählt die Karte, die App zeigt sie,
   „Aufdecken“ und die Bewertung gehen an Anki, als hätte Nina dort geklickt. Klappt das nicht
   (alte AnkiConnect-Version), bleibt answerCards als Ersatz, aber mit Rückmeldung bei Fehlern.
   Nach der Runde gleicht die App mit AnkiWeb ab, damit Handy und Web die Wiederholungen sehen. */
const sleep_=ms=>new Promise(r=>setTimeout(r,ms));
async function guiCard(){try{return await anki('guiCurrentCard')}catch(e){return null}}
async function startAnkiQuiz(deck){try{
    const st=deckStats[deck]||{},due=(st.review_count||0)+(st.learn_count||0)+(st.new_count||0);
    let card=null;
    try{if(await anki('guiDeckReview',{name:deck})!==false){for(let k=0;k<12&&!card;k++){await sleep_(150);card=await guiCard()}}}catch(e){}
    if(card){ankiQ={mode:'gui',deck,ids:[],n:Math.max(due,1),i:0,shown:false,info:card,fresh:false,stats:{1:0,2:0,3:0,4:0},rated:true,fail:0,hist:[]};
      await showAnkiCard(card);openChef();renderAnkiReader();return}
    // Ersatz: ohne Lernbildschirm direkt bewerten
    let ids=await anki('findCards',{query:`deck:"${deck.replace(/"/g,'')}" (is:due OR is:learn)`});let fresh=false;
    if(!ids.length){ids=(await anki('findCards',{query:`deck:"${deck.replace(/"/g,'')}" is:new`})).slice(0,20);fresh=true}
    if(!ids.length){toast('In diesem Stapel ist gerade nichts fällig.');return}
    ankiQ={mode:'api',deck,ids:ids.slice(0,200),n:Math.min(ids.length,200),i:0,shown:false,info:null,fresh,stats:{1:0,2:0,3:0,4:0},rated:true,fail:0,hist:[]};await loadAnkiCard();openChef();renderAnkiReader()}
  catch(e){toast('Anki: '+e.message)}}
async function showAnkiCard(info){ankiQ.info=info;ankiQ.shown=false;
  const q=cleanCardHtml(info.question),a=cleanCardHtml(info.answer);const hr=a.querySelector('hr#answer');if(hr){let n=a.firstChild;while(n&&n!==hr){const x=n.nextSibling;n.remove();n=x}hr.remove()}
  await fillMedia(q);await fillMedia(a);ankiQ.qh=q.innerHTML;ankiQ.ah=a.innerHTML;ankiQ.qt=(q.textContent||'').replace(/\s+/g,' ').trim().slice(0,90)||'Karte '+(ankiQ.i+1)}
async function loadAnkiCard(){const id=ankiQ.ids[ankiQ.i];const [info]=await anki('cardsInfo',{cards:[id]});await showAnkiCard(info)}
async function revealAnki(){const q=ankiQ;if(!q||q.shown)return;q.shown=true;renderAnkiReader();
  if(q.mode==='gui'){try{await anki('guiShowAnswer')}catch(e){}}}
async function rateAnki(ease){markLearned();const q=ankiQ,id=q.info&&q.info.cardId;let ok=false;
  if(q.mode==='gui'){
    // guiAnswerCard bewertet immer die Karte, die Anki gerade zeigt. Deshalb nur, wenn es noch dieselbe ist
    const jetzt=await guiCard();if(jetzt&&jetzt.cardId!==id){toast('In Anki ist schon eine andere Karte dran. Weiter mit dieser.');await showAnkiCard(jetzt);openChef();renderAnkiReader();return}
    const btns=(q.info.buttons||[1,2,3,4]).length,e=Math.min(ease,btns); // alte Lernkarten haben nur drei Knöpfe
    const dran=async()=>{const c=await guiCard();return !!c&&c.cardId===id};
    try{ok=await anki('guiAnswerCard',{ease:e})===true;
      if(!ok&&await dran()){await anki('guiShowAnswer');ok=await anki('guiAnswerCard',{ease:e})===true}}
    catch(x){const c=await guiCard();ok=!!c&&c.cardId!==id}} // keine Antwort bekommen, Anki ist aber weiter: Bewertung kam an
  else{try{const r=await anki('answerCards',{answers:[{cardId:id,ease}]});ok=Array.isArray(r)?r[0]!==false:r!==false}catch(e){ok=false}}
  q.stats[ease]++;q.hist.push({q:q.qt,ease,ok});q.i++;
  if(!ok){q.fail++;q.rated=false;toast('Diese Bewertung kam in Anki nicht an. Bitte dort nachholen.')}
  if(q.mode==='gui'){let next=null;for(let k=0;k<12;k++){await sleep_(120);next=await guiCard();if(!next||next.cardId!==id)break}
    if(!next){finishAnki(true);return}q.n=Math.max(q.n,q.i+1);await showAnkiCard(next);openChef();renderAnkiReader();return}
  if(q.i>=q.ids.length){finishAnki(true);return}
  await loadAnkiCard();openChef();renderAnkiReader()}
async function syncAnki(){try{await anki('sync');toast('Mit AnkiWeb abgeglichen')}catch(e){if(!/auth/i.test(e.message))console.warn('Anki-Sync',e.message)}}
function finishAnki(done){if(!ankiQ)return;const q=ankiQ,s=q.stats,n=q.hist.length;
  if(n)toast(`${done?'Fertig':'Beendet'}: ${s[3]+s[4]} gewusst, ${s[2]} schwer, ${s[1]} nochmal`+(q.fail?` · ${q.fail} ${q.fail===1?'Bewertung':'Bewertungen'} bitte in Anki nachholen`:''));
  if(q.mode==='gui'){anki('guiDeckBrowser').catch(()=>{})}
  ankiQ=null;closeReader(true);refreshAnki();openChef();if(n)syncAnki()}
const EASE={1:['Nochmal','e1'],2:['Schwer','e2'],3:['Gut','e3'],4:['Einfach','e4']};
// Links: Verlauf aller Karten dieser Runde
function ankiQuizHtml(){const q=ankiQ,s=q.stats,left=q.n-q.i-1;
  let h=`<div class="aqhead"><div><b>${esc(q.deck.split('::').pop())}</b><small>Karte ${q.i+1}${q.mode==='gui'?'':' von '+q.n}${q.fresh?' · neue Karten':''}</small></div><button class="ghost" id="ankiEnd">Beenden</button></div>`;
  h+=`<div class="aqstat"><span class="ok">${s[3]+s[4]}<small>gewusst</small></span><span class="mid">${s[2]}<small>schwer</small></span><span class="bad">${s[1]}<small>nochmal</small></span></div>`;
  h+=`<div class="aqlist">${q.hist.map((c,k)=>`<div class="aqi"><span class="n">${k+1}</span><span class="t">${esc(c.q)}</span><span class="r ${EASE[c.ease][1]}">${EASE[c.ease][0]}</span></div>`).join('')}
    <div class="aqi cur"><span class="n">${q.i+1}</span><span class="t">${esc(q.qt)}</span><span class="r now">jetzt</span></div>
    ${left>0?`<div class="aqmore">noch ${q.mode==='gui'?'etwa ':''}${left} Karte${left===1?'':'n'}</div>`:''}</div>`;
  return h}
// Rechts: die aktive Karte groß über der Kanzlei
function renderAnkiReader(){const q=ankiQ;if(!q)return;const r=$('reader');rd.p=null;rd.note=null;rd.edit=null;
  if(rd.obs)rd.obs.disconnect();if(rd.doc){rd.doc.destroy();rd.doc=null}
  readerMode('anki');$('rdT').textContent='Anki · '+q.deck.split('::').pop();$('rdP').textContent=`Karte ${q.i+1}${q.mode==='gui'?'':' von '+q.n} · ${chefName()} fragt`;
  const B=$('rdB');B.onscroll=null;
  B.innerHTML=`<div class="acard"><div class="aqx">${q.qh}</div>${q.shown?`<div class="aax">${q.ah}</div><div class="aease">${[1,2,3,4].map(e=>`<button class="ab ${EASE[e][1]}" data-ease="${e}"><b>${EASE[e][0]}</b><kbd>${e}</kbd></button>`).join('')}</div>`
    :`<p class="ahint">Erst laut antworten, dann aufdecken.</p><button class="ab show" id="ankiShow"><b>Aufdecken</b><kbd>Leertaste</kbd></button>`}</div>`;
  r.hidden=false;void r.offsetWidth;r.classList.add('in');B.scrollTop=0;
  $('ankiShow')&&($('ankiShow').onclick=()=>revealAnki());
  B.querySelectorAll('[data-ease]').forEach(b=>b.onclick=()=>{B.querySelectorAll('[data-ease]').forEach(x=>x.disabled=true);rateAnki(+b.dataset.ease)})}
function bindAnkiQuiz(){$('ankiEnd')&&($('ankiEnd').onclick=()=>finishAnki(false))}
document.addEventListener('keydown',e=>{if(!ankiQ||$('reader').hidden||$('reader').dataset.mode!=='anki'||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  if(!ankiQ.shown&&(e.key===' '||e.key==='Enter')){e.preventDefault();e.stopImmediatePropagation();revealAnki()}
  else if(ankiQ.shown&&/^[1-4]$/.test(e.key)){e.preventDefault();e.stopImmediatePropagation();const b=document.querySelector(`#rdB [data-ease="${e.key}"]`);if(b&&!b.disabled)b.click()}},true);

/* ================= Belohnung: Lernserie ================= */
function applyStreak(flash){const n=streak(),lit=Math.min(n,streakWins.length),dark=!locked&&floor===curSem;
  streakWins.forEach((m,i)=>{m.userData.off=!(dark&&i<lit);m.visible=!m.userData.off});
  const sek=FIGS.find(f=>f.id==='sek');if(sek&&sek.flowers)sek.flowers.visible=dark&&n>=7;dirtyShadow();poke()}


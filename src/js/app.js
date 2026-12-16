/* ================= Mac-App (desktop) ================= */
let D=null,fullAccess='unavailable';
let cfg=store.get('kanzlei.cfg',{vault:'',pdf:'',deckMap:{},defaultDeck:'',name:'Nina'});
const saveCfg=()=>store.set('kanzlei.cfg',cfg);
if(T){
  D={fs:{},shell:{openPath:p=>T.opener.openPath(p)},permissions:{state:async()=>'granted',request:async()=>({'full-access':'granted'}),manage:async()=>{}}};
  fullAccess='granted';
  setTimeout(()=>{connectAll(false);checkUpdate(false)},400);
  setInterval(()=>checkUpdate(false),6*3600*1000);
}
/* --- Updates über GitHub Releases --- */
let upd=null,appVersion='';
/* Updates: kleine Anzeige oben rechts in der Fensterleiste */
let updState='idle',updPct=0,updMsgT=0;
const IC={ref:'<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',dl:'<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',ok:'<path d="M20 6 9 17l-5-5"/>',go:'<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',err:'<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>'};
const ic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
function renderUpd(){const b=$('updPill');if(!b)return;const v=appVersion?'v'+appVersion:'';b.className='st-'+updState;b.disabled=updState==='checking'||updState==='loading';b.style.setProperty('--p',updPct+'%');
  b.innerHTML={idle:`${ic('ref')}<span>${v||'Updates'}</span>`,checking:`<i class="spin"></i><span>Suche …</span>`,latest:`${ic('ok')}<span>Aktuell ${v}</span>`,
    avail:`${ic('dl')}<span>Update ${upd?esc(upd.version):''} laden</span>`,loading:`<i class="spin"></i><span>Lädt … ${updPct} %</span>`,ready:`${ic('go')}<span>Neu starten</span>`,error:`${ic('err')}<span>Fehlgeschlagen · nochmal</span>`}[updState];
  b.title={idle:'Nach Updates suchen',avail:'Update herunterladen und installieren',ready:'Juratower neu starten, um das Update zu nutzen',error:'Erneut versuchen'}[updState]||''}
async function checkUpdate(manual){
  if(!T||!T.updater||updState==='loading'||updState==='ready')return;
  if(manual){updState='checking';renderUpd()}
  try{upd=await T.updater.check();
    if(upd){updState='avail';setupMsgs.upd=`Version ${upd.version} ist verfügbar.`}
    else{updState=manual?'latest':'idle';if(manual){setupMsgs.upd='Du hast die neueste Version.';clearTimeout(updMsgT);updMsgT=setTimeout(()=>{if(updState==='latest'){updState='idle';renderUpd()}},3500)}}
  }catch(e){if(manual){updState='error';setupMsgs.upd='Update-Prüfung fehlgeschlagen: '+e}else updState='idle'}
  renderUpd();if(view==='set')renderSetup()}
async function installUpdate(){if(!upd)return;updState='loading';updPct=0;renderUpd();
  // Eigener Befehl statt upd.downloadAndInstall: tauscht unter macOS nur den Inhalt der App,
  // damit ein im Dock angehefteter Juratower angeheftet bleibt (src-tauri: install_update)
  let off=null;
  try{off=await T.event.listen('upd-progress',e=>{const [got,total]=e.payload||[];if(total){updPct=Math.min(100,Math.round(got/total*100));renderUpd()}});
    await inv('install_update');updState='ready';renderUpd()}
  catch(e){updState='error';renderUpd();console.error(e)}
  finally{if(off)off()}}
$('updPill').onclick=()=>{if(updState==='avail')installUpdate();else if(updState==='ready')T.process.relaunch();else checkUpdate(true)};
if(T&&T.app)T.app.getVersion().then(v=>{appVersion=v;renderUpd()}).catch(()=>{});
renderUpd();
$('reloadBtn').hidden=!T;$('reloadBtn').onclick=()=>connectAll(false);
async function connectAll(fromClick){
  if(!D||!D.fs)return;
  if(fromClick){try{const r=await D.permissions.request(['full-access']);fullAccess=r['full-access']}catch(e){fullAccess='denied'}}
  if(fullAccess!=='granted'){if(view==='set')renderSetup();return}
  if(cfg.vault)await loadVaultPath().catch(e=>setupMsg('vault','Vault nicht lesbar: '+(e.message||e)));
  if(cfg.pdf)await loadPdfPath().catch(e=>setupMsg('pdf','PDF-Ordner nicht lesbar: '+(e.message||e)));
  await refreshAnki();
  if(view==='set')renderSetup();
}
let setupMsgs={};function setupMsg(k,t){setupMsgs[k]=t;if(view==='set')renderSetup()}
let watching='';
const noteFromRust=n=>{const r=n.rep&&n.rep.match(/(\d{4})-(\d{2})-(\d{2})/);
  return {title:n.title,path:n.path,body:n.body,links:n.links,tags:n.tags,status:n.status,rep:r?new Date(+r[1],r[2]-1,+r[3]):null,fig:null,fmSem:n.fmSem,
    schemas:n.schemas.map(x=>({note:n.title,key:x.key,items:x.items})),defs:n.defs.map(x=>({note:n.title,key:x.term,term:x.term,def:x.def}))}};
async function loadVaultPath(quiet){
  const raw=await inv('scan_vault',{path:cfg.vault});const list=raw.map(noteFromRust);
  if(!list.length)throw new Error('keine .md-Dateien gefunden');
  if(sampleNotes)pdfs=pdfs.filter(p=>p.full);sampleNotes=false;
  vaultNotes=list;rebuildNotes();setupMsgs.vault=`${list.length} Notizen gelesen`;loadVaultPdfs();toast(quiet?'Notizen aktualisiert':`${list.length} Notizen eingelesen`);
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
async function loadPdfLib(){if(!pdfLib){pdfLib=await import('../pdfjs/pdf.min.mjs');pdfLib.GlobalWorkerOptions.workerSrc=new URL('pdfjs/pdf.worker.min.mjs',location.href).href}return pdfLib}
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
  B.innerHTML=`<article class="md doc"><p class="meta">${pillFor(n.status)}${n.rep?'zuletzt wiederholt '+esc(fDate(n.rep)):'noch nicht wiederholt'}${n.tags.length?' · '+n.tags.slice(0,6).map(t=>'<span class="tg">#'+esc(t)+'</span>').join(' '):''}</p>${md(n.body)||'<p style="color:var(--mute)">Diese Notiz ist leer.</p>'}${back.length?`<div class="backl"><small>Verlinkt von</small>${back.map(o=>`<span class="wl" data-l="${esc(o.title)}">${esc(o.title)}</span>`).join('')}</div>`:''}</article>`;
  B.scrollTop=0;r.hidden=false;void r.offsetWidth;r.classList.add('in');
  B.querySelectorAll('.wl[data-l]').forEach(x=>x.onclick=()=>openNote(x.dataset.l,n.fig));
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
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('reader').hidden){if(rd.edit)leaveEdit();else closeReader();e.stopPropagation();e.preventDefault()}},true);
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
  }catch(e){ankiOk=false;ankiErr=e.message}
  refreshAll();if(view==='set')renderSetup();
}
setInterval(()=>{if(ankiOk)refreshAnki()},5*60*1000);
const ankiDueTotal=()=>decks.reduce((a,d)=>a+((deckStats[d]||{}).review_count||0)+((deckStats[d]||{}).learn_count||0),0);
let learnDays=new Set(store.get('kanzlei.learndays',[]));
function markLearned(){const d=iso(new Date());if(learnDays.has(d))return;const before=streak();learnDays.add(d);store.set('kanzlei.learndays',[...learnDays]);const now=streak();
  if(now>before){toast(now===1?'Lerntag gezählt. Die Serie beginnt.':`Lernserie: ${now} Tage in Folge`);applyStreak(true)}renderSide()}
function streak(){
  const days=new Set([...reviewsByDay.filter(r=>r[1]>0).map(r=>r[0]),...learnDays]);
  sessions.forEach(s=>days.add(iso(new Date(s.start))));
  let n=0,d=new Date(T0);if(!days.has(iso(d)))d=addD(d,-1);
  while(days.has(iso(d))){n++;d=addD(d,-1)}return n}
function decksFor(zid,fid){return decks.filter(d=>{const t=deckTarget(d);return fid?t==='fig:'+fid:(t==='zone:'+zid||(t.startsWith('fig:')&&zoneOfFig(t.slice(4))===zid))})}
async function reviewIn(zid,fid){const ds=decksFor(zid,fid).sort((a,b)=>(((deckStats[b]||{}).review_count||0)-((deckStats[a]||{}).review_count||0)));
  if(!ds.length)return alertLine('Kein Anki-Stapel diesem Bereich zugeordnet. Zuordnung unter „Einrichtung“.');
  try{await anki('guiDeckReview',{name:ds[0]})}catch(e){alertLine('Anki: '+e.message)}}
async function addCard(front,back,zid){
  if(!ankiModel){const ms=await anki('modelNames');const m=ms.find(x=>/^(basic|einfach)$/i.test(x))||ms.find(x=>/basic|einfach/i.test(x))||ms[0];
    const fs=await anki('modelFieldNames',{modelName:m});ankiModel={m,f:fs}}
  const deck=(zid&&decksFor(zid)[0])||cfg.defaultDeck||decks[0]||'Default';
  await anki('addNote',{note:{deckName:deck,modelName:ankiModel.m,fields:{[ankiModel.f[0]]:front,[ankiModel.f[1]]:back},options:{allowDuplicate:false},tags:['kanzlei']}});
  return deck}

/* ================= Lernzeit ================= */
let sessions=store.get('kanzlei.sessions',[]),running=store.get('kanzlei.running',null);
function actualHours(a,b,zid){return sessions.filter(s=>s.start>=+a&&s.start<+b&&(!zid||s.zone===zid)).reduce((x,s)=>x+(s.end-s.start)/36e5,0)}
function startTimer(fid){const f=figOf(fid);running={fig:fid,zone:f.zone,start:Date.now()};store.set('kanzlei.running',running);renderTimerBtn()}
function stopTimer(){if(!running)return;const s={...running,end:Date.now()};if(s.end-s.start>60000){sessions.push(s);markLearned()}store.set('kanzlei.sessions',sessions);running=null;store.set('kanzlei.running',null);renderTimerBtn();refreshAll()}
function renderTimerBtn(){const b=$('timerChip');if(!running){b.hidden=true;return}
  const m=Math.floor((Date.now()-running.start)/60000);b.hidden=false;b.textContent=`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')} · ${personName(running.fig)} · Stopp`;b.onclick=stopTimer}

/* ================= Fehlerakte ================= */
let fehler=store.get('kanzlei.fehler',[]);
const saveF=()=>store.set('kanzlei.fehler',fehler);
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
function schemasOf(n){
  const out=[],lines=n.body.split('\n');let head=n.title,cur=null,kind=null;
  const close=()=>{if(cur&&cur.length>=3)out.push({note:n.title,key:head,items:cur});cur=null;kind=null};
  for(const l of lines){let m;
    if(m=l.match(/^#{1,4}\s+(.*)/)){close();head=clean(m[1]);continue}
    if(m=l.match(/^(\d+)[.)]\s+(.*)/)){if(kind!=='ol'){close();cur=[];kind='ol'}cur.push(clean(m[2]));continue}
    if(m=l.match(/^[-*]\s+(.*)/)){if(kind==='ol')continue;if(kind!=='ul'){close();cur=[];kind='ul'}cur.push(clean(m[1]));continue}
    if(/^\s+/.test(l)&&kind)continue;
    if(l.trim())close()}
  close();return out.filter(s=>s.items.every(i=>i.length<160))}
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
  let items=src.flatMap(n=>kind==='schema'?(n.schemas||schemasOf(n)):(n.defs||defsOf(n))).map(x=>({...x,zone:zoneOfNote(x.note)}));
  if(filter==='fehler'){const ids=new Set(fehler.filter(f=>f.type===kind).map(f=>f.note+'|'+f.key));items=items.filter(x=>ids.has(x.note+'|'+x.key))}
  else if(filter==='exam'){const ex=exams()[0];items=items.filter(x=>ex&&x.zone===ex.zone)}
  else if(filter&&filter!=='mix')items=items.filter(x=>x.zone===filter);
  return items};

/* ================= Training: Oberfläche ================= */
let trTab='schema',trFilter='mix',trItem=null,trDone=null;
function trainFilterSel(){const ex=exams()[0];
  return `<select id="trF" aria-label="Auswahl" style="height:34px;border-radius:999px;border:1px solid var(--input);background:var(--card);padding:0 14px">
  <option value="mix">Gemischt aus allen Gebieten</option>${ex&&ex.zone?`<option value="exam">Für ${esc(ex.title)}</option>`:''}${LAW.map(z=>`<option value="${z.id}">${esc(z.name)}</option>`).join('')}<option value="fehler">Nur aus der Fehlerakte</option></select>`}
function openTrain(tab,item){if(tab)trTab=tab;trItem=item||null;trDone=null;openSheet('train')}
function renderTrain(){
  const tabs=[['schema','Schemata'],['def','Definitionen'],['fehler',`Fehlerakte · ${fehler.length}`]];
  $('sheetH').innerHTML=`<h2>Training</h2><div class="tabs" style="margin:0">${tabs.map(([k,l])=>`<button data-tt="${k}" class="${k===trTab?'on':''}">${esc(l)}</button>`).join('')}</div><button data-close aria-label="Schließen">✕</button>`;
  $('sheetH').querySelectorAll('[data-tt]').forEach(b=>b.onclick=()=>{trTab=b.dataset.tt;trItem=null;trDone=null;renderTrain()});
  $('sheetH').querySelector('[data-close]').onclick=closeSheet;
  const B_=$('sheetB');
  if(trTab==='fehler'){
    B_.innerHTML=
      (fehler.length?fehler.map((f,i)=>`<div class="grow"><div class="x"><strong>${esc(f.key||f.note)}</strong><small>${esc({schema:'Schema',def:'Definition',abfrage:'Abfrage'}[f.type])} · ${esc(f.note)} · ${f.n>1?f.n+'× daneben · ':''}${esc(new Date(f.date).toLocaleDateString('de-DE'))}${f.detail?' · '+esc(f.detail):''}</small></div><button class="ghost" data-fp="${i}">Üben</button><button class="ghost" data-fx="${i}">Erledigt</button></div>`).join('')
       :`<p style="color:var(--mute)">Leer. Stark, ${esc(nm())}.</p>`);
    B_.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{fehler.splice(+b.dataset.fx,1);saveF();renderTrain();refreshAll()});
    B_.querySelectorAll('[data-fp]').forEach(b=>b.onclick=()=>{const f=fehler[+b.dataset.fp];
      if(f.type==='abfrage'){closeSheet();const n=byTitle.get(f.note.toLowerCase());openChef(n?{note:n}:undefined,true);return}
      const it=pool(f.type).find(x=>x.note===f.note&&x.key===f.key);trTab=f.type;trItem=it||null;trDone=null;renderTrain()});
    return}
  const items=pool(trTab,trFilter);
  if(!trItem||!items.some(x=>x.note===trItem.note&&x.key===trItem.key))trItem=items.length?items[Math.floor(Math.random()*items.length)]:null;
  let h=`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px">${trainFilterSel()}<span style="color:var(--mute);font-size:13px">${items.length}</span></div>`;
  if(!trItem){B_.innerHTML=h+`<p class="note">${trTab==='schema'?'Keine Schemata gefunden. Nummerierte Listen (1. 2. 3.) oder Aufzählungen unter einer Überschrift werden erkannt.':'Keine Definitionen gefunden. Erkannt werden Zeilen wie „Wegnahme: Bruch fremden …“ und erste Sätze wie „Die Willenserklärung ist …“.'}</p>`;bindTrF();return}
  const z=zoneMap[trItem.zone];
  h+=`<p style="margin:0;color:${z?z.c:'var(--mute)'};font-weight:700;font-size:14px">${esc(z?z.name:'')} · ${esc(trItem.note)}</p>`;
  if(trTab==='schema'){
    h+=`<h3 style="font-size:20px;font-weight:600;line-height:1.25;margin:4px 0 4px;letter-spacing:-.01em">${esc(trItem.key)}</h3><p style="margin:0 0 10px;color:var(--mute)">${trItem.items.length} Punkte, einer pro Zeile.</p>`;
    if(!trDone)h+=`<textarea id="trIn" rows="${Math.max(5,trItem.items.length+1)}" style="width:100%;border-radius:16px;border:1px solid var(--line);background:var(--bg);padding:12px 14px;font-size:16px" placeholder="1. …"></textarea><div style="margin-top:10px"><button class="act" id="trCheck">Prüfen</button> <button class="ghost" id="trSkip">Anderes Schema</button></div>`;
    else{const r=trDone;h+=`<p style="font-size:16px;font-weight:600;margin:6px 0 10px">${r.hit}/${trItem.items.length} Punkte${r.order?'':' · Reihenfolge prüfen'}</p>`+
      trItem.items.map((it,i)=>`<div class="ev" style="--c:${r.res[i]==='ok'?'#16a34a':r.res[i]==='order'?'#e9c24e':'#ff6363'}"><time>${i+1}.</time><span class="dot"></span><span>${esc(it)}${r.res[i]==='miss'?' <span class="pill">fehlte</span>':r.res[i]==='order'?' <span class="pill">falsche Stelle</span>':''}</span></div>`).join('')+
      `<div style="margin-top:12px"><button class="act" id="trNext">Nächstes Schema</button> <button class="ghost" id="trAgain">Nochmal</button></div>`}
  }else{
    h+=`<h3 style="font-size:20px;font-weight:600;line-height:1.25;margin:4px 0 10px;letter-spacing:-.01em">${esc(trItem.term)}</h3>`;
    if(!trDone)h+=`<textarea id="trIn" rows="4" style="width:100%;border-radius:16px;border:1px solid var(--line);background:var(--bg);padding:12px 14px;font-size:16px" placeholder="Definition aus dem Kopf …"></textarea><div style="margin-top:10px"><button class="act" id="trCheck">Aufdecken und vergleichen</button> <button class="ghost" id="trSkip">Andere Definition</button></div>`;
    else{const ks=[...new Set(toks(trItem.def))],U=toks(trDone.txt);
      h+=`<p style="margin:0 0 6px;color:var(--mute);font-size:13px">Aus deiner Notiz</p><p style="font-size:17px;margin:0 0 12px">${esc(clean(trItem.def)).replace(/[\p{L}\d§]+/gu,w=>{const t=w.toLowerCase();if(!ks.includes(t))return w;return U.some(u=>tokMatch(t,u))?`<span style="color:#16a34a;font-weight:700">${w}</span>`:`<span style="color:#dc2626;font-weight:700;text-decoration:underline">${w}</span>`})}</p>`+
       `<p style="margin:0 0 12px">${Math.round(trDone.score*100)} % der Schlüsselbegriffe getroffen. Wie war's?</p><button class="act" id="trOk">Saß</button> <button class="ghost" id="trBad">Saß nicht</button>`+
       (ankiOk?` <button class="ghost" id="trAnki">Als Anki-Karte anlegen</button><span id="trAnkiMsg" style="font-size:13px;color:var(--mute)"></span>`:'')}
  }
  B_.innerHTML=h;bindTrF();
  const nx=()=>{trItem=null;trDone=null;renderTrain()};
  $('trSkip')&&($('trSkip').onclick=nx);$('trNext')&&($('trNext').onclick=nx);$('trAgain')&&($('trAgain').onclick=()=>{trDone=null;renderTrain()});
  $('trIn')&&$('trIn').focus();
  $('trCheck')&&($('trCheck').onclick=()=>{const txt=$('trIn').value;
    if(trTab==='schema'){const lines=txt.split('\n').map(l=>l.replace(/^\s*\d+[.)]\s*/,'').trim()).filter(Boolean),used=new Set(),pos=[];
      const res=trItem.items.map((it,i)=>{let best=-1,sc=0;lines.forEach((l,j)=>{if(used.has(j))return;const s=overlap(it,l);if(s>sc){sc=s;best=j}});if(sc>=.5){used.add(best);pos[i]=best;return 'ok'}return 'miss'});
      let last=-1;res.forEach((r,i)=>{if(r==='ok'){if(pos[i]<last)res[i]='order';else last=pos[i]}});
      const hit=res.filter(r=>r!=='miss').length,order=!res.includes('order');trDone={res,hit,order};
      const missed=trItem.items.filter((_,i)=>res[i]==='miss');
      if(missed.length||!order)addFehler({type:'schema',note:trItem.note,key:trItem.key,detail:missed.length?'fehlte: '+missed.slice(0,3).join(', '):'Reihenfolge'});else clearFehler('schema',trItem.note,trItem.key);
      refreshAll()}
    else trDone={txt,score:overlap(trItem.def,txt)};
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
async function startAnkiQuiz(deck){try{let ids=await anki('findCards',{query:`deck:"${deck.replace(/"/g,'')}" (is:due OR is:learn)`});let fresh=false;
    if(!ids.length){ids=(await anki('findCards',{query:`deck:"${deck.replace(/"/g,'')}" is:new`})).slice(0,20);fresh=true}
    if(!ids.length){toast('In diesem Stapel ist gerade nichts fällig.');return}
    ankiQ={deck,ids:ids.slice(0,200),i:0,shown:false,info:null,fresh,stats:{1:0,2:0,3:0,4:0},rated:true,hist:[]};await loadAnkiCard();openChef();renderAnkiReader()}
  catch(e){toast('Anki: '+e.message)}}
async function loadAnkiCard(){const id=ankiQ.ids[ankiQ.i];const [info]=await anki('cardsInfo',{cards:[id]});ankiQ.info=info;ankiQ.shown=false;
  const q=cleanCardHtml(info.question),a=cleanCardHtml(info.answer);const hr=a.querySelector('hr#answer');if(hr){let n=a.firstChild;while(n&&n!==hr){const x=n.nextSibling;n.remove();n=x}hr.remove()}
  await fillMedia(q);await fillMedia(a);ankiQ.qh=q.innerHTML;ankiQ.ah=a.innerHTML;ankiQ.qt=(q.textContent||'').replace(/\s+/g,' ').trim().slice(0,90)||'Karte '+(ankiQ.i+1)}
async function rateAnki(ease){markLearned();const id=ankiQ.ids[ankiQ.i];ankiQ.stats[ease]++;ankiQ.hist.push({q:ankiQ.qt,ease});
  try{await anki('answerCards',{answers:[{cardId:id,ease}]})}catch(e){ankiQ.rated=false}
  ankiQ.i++;if(ankiQ.i>=ankiQ.ids.length){finishAnki(true);return}
  await loadAnkiCard();openChef();renderAnkiReader()}
function finishAnki(done){if(!ankiQ)return;const s=ankiQ.stats,n=ankiQ.hist.length;
  if(n)toast(`${done?'Fertig':'Beendet'}: ${s[3]+s[4]} gewusst, ${s[2]} schwer, ${s[1]} nochmal`+(ankiQ.rated?'':' · Bewertungen bitte in Anki nachholen'));
  ankiQ=null;closeReader(true);refreshAnki();openChef()}
const EASE={1:['Nochmal','e1'],2:['Schwer','e2'],3:['Gut','e3'],4:['Einfach','e4']};
// Links: Verlauf aller Karten dieser Runde
function ankiQuizHtml(){const q=ankiQ,s=q.stats,left=q.ids.length-q.i-1;
  let h=`<div class="aqhead"><div><b>${esc(q.deck.split('::').pop())}</b><small>Karte ${q.i+1} von ${q.ids.length}${q.fresh?' · neue Karten':''}</small></div><button class="ghost" id="ankiEnd">Beenden</button></div>`;
  h+=`<div class="aqstat"><span class="ok">${s[3]+s[4]}<small>gewusst</small></span><span class="mid">${s[2]}<small>schwer</small></span><span class="bad">${s[1]}<small>nochmal</small></span></div>`;
  h+=`<div class="aqlist">${q.hist.map((c,k)=>`<div class="aqi"><span class="n">${k+1}</span><span class="t">${esc(c.q)}</span><span class="r ${EASE[c.ease][1]}">${EASE[c.ease][0]}</span></div>`).join('')}
    <div class="aqi cur"><span class="n">${q.i+1}</span><span class="t">${esc(q.qt)}</span><span class="r now">jetzt</span></div>
    ${left>0?`<div class="aqmore">noch ${left} Karte${left===1?'':'n'}</div>`:''}</div>`;
  return h}
// Rechts: die aktive Karte groß über der Kanzlei
function renderAnkiReader(){const q=ankiQ;if(!q)return;const r=$('reader');rd.p=null;rd.note=null;rd.edit=null;
  if(rd.obs)rd.obs.disconnect();if(rd.doc){rd.doc.destroy();rd.doc=null}
  readerMode('anki');$('rdT').textContent='Anki · '+q.deck.split('::').pop();$('rdP').textContent=`Karte ${q.i+1} von ${q.ids.length} · ${esc(chefName())} fragt`;
  const B=$('rdB');B.onscroll=null;
  B.innerHTML=`<div class="acard"><div class="aqx">${q.qh}</div>${q.shown?`<div class="aax">${q.ah}</div><div class="aease">${[1,2,3,4].map(e=>`<button class="ab ${EASE[e][1]}" data-ease="${e}"><b>${EASE[e][0]}</b><kbd>${e}</kbd></button>`).join('')}</div>`
    :`<p class="ahint">Erst laut antworten, dann aufdecken.</p><button class="ab show" id="ankiShow"><b>Aufdecken</b><kbd>Leertaste</kbd></button>`}</div>`;
  r.hidden=false;void r.offsetWidth;r.classList.add('in');B.scrollTop=0;
  $('ankiShow')&&($('ankiShow').onclick=()=>{q.shown=true;renderAnkiReader()});
  B.querySelectorAll('[data-ease]').forEach(b=>b.onclick=()=>{B.querySelectorAll('[data-ease]').forEach(x=>x.disabled=true);rateAnki(+b.dataset.ease)})}
function bindAnkiQuiz(){$('ankiEnd')&&($('ankiEnd').onclick=()=>finishAnki(false))}
document.addEventListener('keydown',e=>{if(!ankiQ||$('reader').hidden||$('reader').dataset.mode!=='anki'||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  if(!ankiQ.shown&&(e.key===' '||e.key==='Enter')){e.preventDefault();e.stopImmediatePropagation();ankiQ.shown=true;renderAnkiReader()}
  else if(ankiQ.shown&&/^[1-4]$/.test(e.key)){e.preventDefault();e.stopImmediatePropagation();const b=document.querySelector(`#rdB [data-ease="${e.key}"]`);if(b&&!b.disabled)b.click()}},true);

/* ================= Belohnungen: Lernserie und Raum-Aufwertungen ================= */
function applyStreak(flash){const n=streak(),lit=Math.min(n,streakWins.length),dark=!locked&&floor===curSem;
  streakWins.forEach((m,i)=>{m.userData.off=!(dark&&i<lit);m.visible=!m.userData.off});
  const sek=FIGS.find(f=>f.id==='sek');if(sek&&sek.flowers)sek.flowers.visible=dark&&n>=7;dirtyShadow();poke()}
function zoneTier(zid){const ns=FIGS.filter(f=>f.zone===zid&&!f.hidden).flatMap(f=>figNotes(f.id));if(!ns.length)return 0;const p=pct(ns);return TIERS.filter(t=>p>=t).length}
function applyTiers(){const seen=store.get('kanzlei.tiers',{}),key=s=>s+':';let changed=false;
  LAW.forEach(z=>{const t=locked?0:zoneTier(z.id);z.tier=t;
    z.tierItems.forEach((list,i)=>list.forEach(g=>{g.userData.off=i>=t;g.visible=i<t}));
    const gold=t>=4;if(z.gold!==gold){z.gold=gold;const old=z.textMesh.material.map;z.textMesh.material.map=floorText(z.label,gold?'#b8860b':'#'+z.col.clone().multiplyScalar(.62).getHexString());z.textMesh.material.needsUpdate=true;old&&old.dispose()}
    const k=floor+':'+z.id;if(!locked&&floor===curSem&&t>(seen[k]||0)){if(seen[k]!==undefined)toast(`${z.name}: Raum aufgewertet – ${TIER_TXT[t-1]}`);seen[k]=t;changed=true}});
  if(changed)store.set('kanzlei.tiers',seen);dirtyShadow();poke()}

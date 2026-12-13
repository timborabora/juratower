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
if(T&&T.app)T.app.getVersion().then(v=>{appVersion=v}).catch(()=>{});
async function checkUpdate(manual){
  if(!T||!T.updater)return;
  try{upd=await T.updater.check();
    const b=$('updBtn');
    if(upd){b.hidden=false;b.textContent=`Update ${upd.version} installieren`;b.onclick=installUpdate;setupMsgs.upd=`Version ${upd.version} ist verfügbar.`}
    else{b.hidden=true;if(manual)setupMsgs.upd='Du hast die neueste Version.'}
  }catch(e){if(manual)setupMsgs.upd='Update-Prüfung fehlgeschlagen: '+e}
  if(view==='set')renderSetup()}
async function installUpdate(){if(!upd)return;const b=$('updBtn');b.disabled=true;b.textContent='Lade Update …';
  try{let got=0,total=0;await upd.downloadAndInstall(ev=>{if(ev.event==='Started')total=ev.data.contentLength||0;else if(ev.event==='Progress'){got+=ev.data.chunkLength;if(total)b.textContent=`Lade Update … ${Math.round(got/total*100)} %`}});
    b.textContent='Starte neu …';await T.process.relaunch()}
  catch(e){b.disabled=false;b.textContent='Update fehlgeschlagen, nochmal';console.error(e)}}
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
  setNotes(list);setupMsgs.vault=`${list.length} Notizen gelesen`;toast(quiet?'Notizen aktualisiert':`${list.length} Notizen eingelesen`);
  if(watching!==cfg.vault){try{await inv('watch_vault',{path:cfg.vault});watching=cfg.vault}catch(e){console.warn('Wächter',e)}}
}
if(T&&T.event){let t=null;T.event.listen('vault-changed',()=>{clearTimeout(t);t=setTimeout(()=>loadVaultPath(true).catch(e=>toast('Vault nicht lesbar: '+e)),400)})}
async function loadPdfPath(){
  const files=await inv('scan_pdfs',{path:cfg.pdf});
  pdfs=files.map(f=>{const parts=f.rel.split('/');return {name:f.name,dir:parts.length>1?parts.slice(0,-1).join(' / ')+' · ':'',mb:f.size/1048576,sem:semFromPath(f.rel)||curSem,full:f.full}});
  setupMsgs.pdf=`${pdfs.length} PDFs gefunden`;refreshAll();
}
function openPdfExternal(p){if(D&&D.shell&&p.full)D.shell.openPath(p.full).catch(e=>alertLine('PDF ließ sich nicht öffnen: '+e.message))}
function openPdf(p){if(T&&p.full)openReader(p);else openPdfExternal(p)}

/* ================= PDF-Leser (pdf.js, lokal) ================= */
let pdfLib=null,rd={doc:null,p:null,zoom:1,obs:null,token:0};
async function loadPdfLib(){if(!pdfLib){pdfLib=await import('../pdfjs/pdf.min.mjs');pdfLib.GlobalWorkerOptions.workerSrc=new URL('pdfjs/pdf.worker.min.mjs',location.href).href}return pdfLib}
function closeReader(){const r=$('reader');if(r.hidden)return;r.classList.remove('in');setTimeout(()=>{r.hidden=true;$('rdB').innerHTML=''},200);if(rd.obs)rd.obs.disconnect();if(rd.doc)rd.doc.destroy();rd.doc=null;rd.p=null;
  document.querySelectorAll('[data-pdf].on').forEach(b=>b.classList.remove('on'));poke()}
async function openReader(p){const r=$('reader'),tok=++rd.token;
  if(rd.obs)rd.obs.disconnect();if(rd.doc){rd.doc.destroy();rd.doc=null}
  rd.p=p;rd.zoom=1;$('rdT').textContent=p.name.replace(/\.pdf$/i,'');$('rdP').textContent='Wird geöffnet …';$('rdB').innerHTML='';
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
$('rdX').onclick=closeReader;$('rdOpen').onclick=()=>rd.p&&openPdfExternal(rd.p);$('rdIn').onclick=()=>zoomReader(1.2);$('rdOut').onclick=()=>zoomReader(1/1.2);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('reader').hidden){closeReader();e.stopPropagation();e.preventDefault()}},true);
function alertLine(t){toast(t)}
function toast(t){const el=document.createElement('div');el.className='toast';el.textContent=t;$('toasts').appendChild(el);setTimeout(()=>el.remove(),3800)}

/* ================= Anki ================= */
let ankiOk=false,ankiErr='',decks=[],deckStats={},reviewsByDay=[],dueFig={},dueZone={},ankiModel=null;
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
    decks=names.filter(n=>!names.some(o=>o.startsWith(n+'::'))&&n!=='Default'&&n!=='Standard');
    const st=await anki('getDeckStats',{decks:names});deckStats={};Object.values(st).forEach(s=>deckStats[s.name]=s);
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
function streak(){
  const days=new Set(reviewsByDay.filter(r=>r[1]>0).map(r=>r[0]));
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
function stopTimer(){if(!running)return;const s={...running,end:Date.now()};if(s.end-s.start>60000)sessions.push(s);store.set('kanzlei.sessions',sessions);running=null;store.set('kanzlei.running',null);renderTimerBtn();refreshAll()}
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


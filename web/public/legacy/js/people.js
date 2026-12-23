/* ================= Panel ================= */
const panel=$('panel'),pt=$('pt'),ps=$('ps'),pb=$('pb'),pf=$('pf');let panelMode=null;
$('pc').onclick=closePanel;
// Nach dem Öffnen per Tastatur: Fokus ins Seitenfenster, damit es mit Tab dort weitergeht
function fokusPanel(){if($('ctx').classList.contains('detail'))($('panel').classList.contains('pback')?$('pbk'):$('pc')).focus()}
function closePanel(){$('ctx').classList.remove('detail');delete panel.dataset.geb;panel.classList.remove('pback');panelMode=null;select(null)}
const HOME_T=new THREE.Vector3(0,-3,0);let camAnim=null,focused=null;
function flyTo(t,z){const t0=performance.now(),fromT=target.clone(),fromZ=cam.zoom,dur=reduce?0:650;
  cancelAnimationFrame(camAnim);const step=now=>{const k=dur?Math.min(1,(now-t0)/dur):1,e=k<.5?4*k*k*k:1-(-2*k+2)**3/2;
    target.lerpVectors(fromT,t,e);cam.zoom=fromZ+(z-fromZ)*e;cam.updateProjectionMatrix();placeCam();poke();if(k<1)camAnim=requestAnimationFrame(step)};camAnim=requestAnimationFrame(step)}
function select(id){FIGS.forEach(f=>{f.el.classList.toggle('sel',f.id===id);f.sel.material.opacity=f.id===id?.9:0});
  if(id&&id!==focused){const f=figOf(id);focused=id;winke(f.figur);flyTo(new THREE.Vector3(f.wpos.x,1.1,f.wpos.z),3.4*WS)}
  else if(!id&&focused){focused=null;flyTo(HOME_T,1)}}
const PI={notion:'<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M9 16V8l6 8V8"/>',pen:'<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',pdf:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M8.5 15.5h1.2a1.2 1.2 0 0 0 0-2.4H8.5V17M13 13.1V17h.8a1.9 1.9 0 0 0 0-3.9Z"/>'};
const pic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[k]}</svg>`;
function grp(icon,title,count,inner){return `<section class="grp"><div class="gh">${pic(icon)}<span>${esc(title)}</span>${count!=null?`<em>${count}</em>`:''}</div>${inner}</section>`}
function evItem(e){const z=LAW.find(x=>x.id===e.zone);return `<div class="item evi${z?' zf':''}"${z?` style="--zc:${z.c}"`:''}>${z?zIco(z.id):`<span class="ii" style="--ic:var(--mute)">${pic('cal')}</span>`}<span class="it"><strong>${esc(e.title)}</strong><small>${esc(fDate(e.start))} · ${e.allDay?'ganztägig':esc(fTime(e.start))+' Uhr'}</small></span></div>`}
// Akte als Fläche in der Farbe ihres Rechtsgebiets, mit dessen Symbol
function noteItem(n){const fz=n.fig&&n.fig!=='sek'&&figOf(n.fig),z=fz&&LAW.find(x=>x.id===fz.zone);return `<button class="item ni${z?' zf':''}" data-n="${esc(n.title)}"${z?` style="--zc:${z.c}"`:''}>${z?zIco(z.id):`<span class="ii">${pic('file')}</span>`}<span class="it"><strong>${esc(n.title)}</strong><small>${pillFor(n.status)}${esc(n.fig==='sek'?'Posteingang':figOf(n.fig).name)}${n.sem!==floor?' · '+n.sem+'. Sem.':''}${isDue(n)?' · Wiederholung fällig':''}</small></span></button>`}
const pdfItem=(p,i)=>`<button class="item ni" data-pdf="${i}"><span class="ii">${pic('pdf')}</span><span class="it"><strong>${esc(p.name.replace(/\.pdf$/i,''))}</strong><small>${esc(p.dir)}${fNum(p.mb)} MB</small></span></button>`;
function bind(){pb.querySelectorAll('[data-n]').forEach(b=>{b.onclick=()=>openNote(b.dataset.n);b.classList.toggle('on',!!(typeof rd!=='undefined'&&rd.note&&rd.note.title===b.dataset.n))})}
// zone: Symbol des Rechtsgebiets oben links neben dem Titel (Raum- und Personen-Seite)
function show(t,s,h,foot='',zone){
  delete panel.dataset.geb;panel.classList.remove('ruhig','pback');
  {const zi=$('pzi');if(zi){zi.innerHTML=zone?zIco(zone,'l'):'';zi.parentElement.classList.toggle('hasi',!!zone)}}
  const tmp=document.createElement('div');tmp.innerHTML=h;const nt=tmp.querySelector(':scope > .tabs'),old=pb.querySelector(':scope > .tabs'),wasOpen=$('ctx').classList.contains('detail');
  const lab=el=>[...el.querySelectorAll('button')].map(b=>b.textContent).join('|');
  if(nt){nt.remove();
    if(wasOpen&&old&&pt.textContent===t&&lab(old)===lab(nt)){
      const ob=old.querySelectorAll('button'),nb=nt.querySelectorAll('button');ob.forEach((b,i)=>{b.className=nb[i].className;b.dataset.t=nb[i].dataset.t||''});
      const c=pb.querySelector(':scope > .tabc');c.innerHTML=tmp.innerHTML;c.classList.remove('in');void c.offsetWidth;c.classList.add('in');
      ps.textContent=s;pf.innerHTML=foot;bind();pb.scrollTop=0;return}
    pb.innerHTML='';pb.appendChild(nt);const c=document.createElement('div');c.className='tabc in';c.innerHTML=tmp.innerHTML;pb.appendChild(c)}
  else pb.innerHTML=h;
  pt.textContent=t;ps.textContent=s;pf.innerHTML=foot;bind();$('ctx').classList.add('detail');pb.scrollTop=0}
/* Symbole für die Aktionen im Personen-Panel (Strichstil wie PI). Anki: Karteikarten mit Stern. */
const PA={
  anki:'<rect x="3.5" y="6" width="12" height="15" rx="2.2" transform="rotate(-8 9.5 13.5)"/><rect x="8.5" y="3" width="12" height="15" rx="2.2" fill="var(--card)"/><path d="m14.5 6.6 1.1 2.3 2.5.4-1.8 1.8.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.8 2.5-.4Z" fill="currentColor" stroke-width="1.2"/>',
  quiz:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z"/><path d="M10.2 9.6a2 2 0 0 1 3.8.8c0 1.4-2 1.8-2 3"/><path d="M12 16.2h.01"/>',
  play:'<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5Z" fill="currentColor"/>',
  stop:'<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor"/>',
  pen:'<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>'};
const pai=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PA[k]}</svg>`;
const paBtn=(id,icon,title,sub,cls='')=>`<button type="button" class="pa ${cls}" id="${id}"><span class="pai">${pai(icon)}</span><span class="pat"><b>${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span></button>`;
let figNoteOpen=false;
function openFig(id){
  if(locked)return;if(id==='sek')return openSek();if(id==='chef'){card=null;chatTopic=null;return openChef()}/* Klick auf den Anwalt beginnt immer mit dem Menü, nicht mit der letzten Karteikarte */
  const f=figOf(id),z=zoneMap[f.zone],same=focused===id&&panelMode&&panelMode.fig===id;select(id);
  panelMode=()=>{const a=document.activeElement;if(a&&pb.contains(a)&&a.tagName==='TEXTAREA')return;const y=pb.scrollTop;openFig(id);pb.scrollTop=y};panelMode.fig=id;
  if(!same)figNoteOpen=false;
  const list=figNotes(id),up=floor===curSem?EV.filter(e=>e.fig===id&&e.end>=new Date()).slice(0,3):[];
  const m0=monday(T0),wkS=sessions.filter(x=>x.fig===id&&x.start>=+m0&&x.start<+addD(m0,7)),wkH=wkS.reduce((a,x)=>a+(x.end-x.start)/36e5,0);
  const wkL=learnLog.filter(x=>x.fig===id&&x.at>=+m0&&x.at<+addD(m0,7)).sort((a,b)=>a.at-b.at);
  const mine=running&&running.fig===id,hasAnki=ankiOk&&decksFor(f.zone,id).length,due=dueFig[id]||0,ankiZu=!!T&&!ankiOk&&(cfg.ankiDa||Object.keys(cfg.deckMap||{}).length>0);
  let h='';
  // 1. Lernzeit läuft: stoppen und gleich notieren, woran gearbeitet wurde
  if(mine){const min=Math.max(1,Math.round(runMs()/60000)),pz=runPaused();
    h+=`<div class="prun" style="--zc:${z.c}"><div class="prh">${pz?'':'<span class="pdot"></span>'}<b>${pz?'Lernzeit pausiert':'Lernzeit läuft'}</b><span>seit ${esc(fTime(new Date(running.start)))} Uhr · ${min} min</span></div>
      <label for="stopNote">Woran hast du gearbeitet?</label>
      <textarea id="stopNote" rows="3" placeholder="z. B. Rücktritt vom Versuch: Freiwilligkeit, fehlgeschlagener Versuch"></textarea>
      <div class="prb"><button type="button" class="act" id="stopSave">${pai('stop')}Stoppen und notieren</button><button type="button" class="ghost" id="stopOnly">Ohne Notiz stoppen</button></div></div>`}
  // 2. Auf einen Blick: Stand, Woche, Karten, nächster Termin
  const p=list.length?pct(list):null,aF=ankiOk&&ankiFig[id],nx=up[0];
  const tile=(v,l,extra='')=>`<div><b>${v}</b><small>${esc(l)}</small>${extra}</div>`;
  h+=`<div class="pglance" style="--zc:${z.c}">`+
    tile(p==null?'–':p+' %','gelernt',`<i class="zbar"><i style="width:${p||0}%"></i></i>`)+
    tile(fNum(wkH)+' h','diese Woche')+
    (hasAnki?tile(String(due),due===1?'Karte fällig':'Karten fällig'):tile(String(list.length),list.length===1?'Vorlesung':'Vorlesungen'))+
    `</div>`;
  if(list.length){const parts=['sitzt','gelernt','gelesen','neu'].map(k=>{const c=list.filter(n=>n.status===k).length;return c?`${c} ${k}`:''}).filter(Boolean);
    if(aF&&aF.n)parts.push(`Anki: ${aF.seen} von ${aF.n} Karten gesehen`);
    h+=`<p class="pmix">${esc(parts.join(' · '))}</p>`}
  if(nx)h+=`<div class="pnx" style="--zc:${z.c}">${pic('cal')}<span><b>${esc(nx.title)}</b><small>${esc(fDate(nx.start))} · ${nx.allDay?'ganztägig':esc(fTime(nx.start))+' Uhr'}</small></span></div>`;
  // 3. Aktionen
  h+=`<div class="pacts">`+
    (hasAnki?paBtn('ankiHere','anki','In Anki lernen',due?`${due} ${due===1?'Karte':'Karten'} fällig`:'nichts fällig','anki'):ankiZu?paBtn('ankiNeu','anki','Anki ist zu','Öffnen, dann hier klicken','anki'):'')+
    (mine?'':paBtn('timeHere','play','Lernzeit starten',running?`stoppt ${figOf(running.fig).name}`:''))+
    `</div>`;
  // 4. Diese Woche zu diesem Thema
  h+=grp('pen','Diese Woche',wkS.length?`${fNum(wkH)} h · ${wkS.length} ${wkS.length===1?'Einheit':'Einheiten'}`:null,
    (wkL.length?`<ul class="plog">${wkL.map(x=>`<li style="--zc:${z.c}"><small>${esc(new Date(x.at).toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short'}))}</small><p>${esc(x.text)}</p></li>`).join('')}</ul>`
      :`<p class="gempty">${wkS.length?'Noch nichts notiert.':'Noch keine Lernzeit.'}</p>`)+
    (mine?'':figNoteOpen?`<textarea id="figNote" rows="3" placeholder="Was hast du zu ${esc(f.name)} gelernt?" style="width:100%;margin-top:4px"></textarea><div class="prb"><button type="button" class="act" id="figNoteSave">Speichern</button><button type="button" class="ghost" id="figNoteX">Abbrechen</button></div>`
      :`<button type="button" class="ghost" id="figNoteGo">${pai('pen')}Gelerntes notieren</button>`));
  if(up.length>1)h+=grp('clock','Danach geplant',null,up.slice(1).map(evItem).join(''));
  const sk=figPdfs(id);
  if(list.length)h+=grp('folder','Vorlesungen',list.length,list.map(noteItem).join(''));
  if(sk.length)h+=grp('pdf','Skripte',sk.length,sk.map(p=>pdfItem(p,pdfs.indexOf(p))).join(''));
  if(!list.length&&!sk.length)h+='<p class="note">Hier liegt in diesem Semester nichts.</p>';
  show(personName(id),`${f.name} · ${z.name}`,h,'',f.zone);
  panel.classList.add('pback');$('pbk').innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>${esc(z.name)}`;
  $('pbk').setAttribute('aria-label','Zurück zu '+z.name);$('pbk').onclick=()=>backToZone(f.zone);
  pb.querySelectorAll('[data-pdf]').forEach(b=>b.onclick=()=>openPdf(pdfs[+b.dataset.pdf]));
  $('ankiHere')&&($('ankiHere').onclick=async()=>{const b=$('ankiHere');b.disabled=true;try{await reviewIn(f.zone,id)}finally{b.disabled=false}});
  $('ankiNeu')&&($('ankiNeu').onclick=async()=>{$('ankiNeu').disabled=true;await refreshAnki();if(!ankiOk)toast('Anki antwortet noch nicht. Ist es geöffnet?')});
  $('timeHere')&&($('timeHere').onclick=()=>{if(running)stopTimer();startTimer(id);openFig(id)});
  const stop=withNote=>{const t=withNote?$('stopNote').value.trim():'';if(t)addLearnNote(t);stopTimer();if(t)toast('Gestoppt und notiert');openFig(id)};
  $('stopSave')&&($('stopSave').onclick=()=>stop(true));$('stopOnly')&&($('stopOnly').onclick=()=>stop(false));
  $('stopNote')&&($('stopNote').onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();stop(true)}});
  $('figNoteGo')&&($('figNoteGo').onclick=()=>{figNoteOpen=true;openFig(id);$('figNote')&&$('figNote').focus()});
  $('figNoteX')&&($('figNoteX').onclick=()=>{figNoteOpen=false;openFig(id)});
  const saveFig=()=>{const t=$('figNote').value.trim();if(!t)return;addLearnNote(t,id);figNoteOpen=false;openFig(id)};
  $('figNoteSave')&&($('figNoteSave').onclick=saveFig);
  $('figNote')&&($('figNote').onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();saveFig()}});
}
// Zurück zur Raumübersicht: Kamera auf den Raum, Raum-Panel öffnen (wie ein Klick auf den Raum)
function backToZone(zid){const z=zoneMap[zid];if(!z)return;select(null);focused='zone:'+zid;flyTo(new THREE.Vector3(z.x*WS,.6,z.z*WS),2.1);openZone(zid)}
// Übersicht eines Rechtsgebiets: alle Themen des Raums mit Stand, Akten, Skripten und Karten
const stundenText=(ist,plan)=>`${fNum(ist)} h gelernt`+(plan?`, ${fNum(plan)} h geplant`:'');
function openZone(zid){if(locked)return;const z=zoneMap[zid];if(!z)return;panelMode=()=>openZone(zid);
  const figs=FIGS.filter(f=>f.zone===zid&&!f.hidden),zn=zoneNotes(zid),pdfsZ=figs.reduce((a,f)=>a+figPdfs(f.id).length,0),ex=exams().find(e=>e.zone===zid),m0=monday(T0);
  const due=dueZone[zid]||0,up=floor===curSem?EV.filter(e=>e.zone===zid&&e.end>=new Date()&&e.kind!=='exam').slice(0,3):[];
  let h=`<div class="zstat"><div><b>${zn.length?pct(zn)+' %':'–'}</b><small>gelernt</small></div><div><b>${zn.length}</b><small>Vorlesungen</small></div><div><b>${pdfsZ}</b><small>Skripte</small></div><div><b>${ankiOk?due:'–'}</b><small>Karten fällig</small></div></div>`;
  if(ex)h+=`<div class="zex" style="--zc:${z.c}"><span>${pic('cal')}</span><div><b>${esc(ex.title)}</b><small>in ${daysTo(ex.start)} ${daysTo(ex.start)===1?'Tag':'Tagen'} · ${esc(fDate(ex.start))}</small></div></div>`;
  h+=grp('folder','Themen im Raum',figs.length,figs.map(f=>{const n=figNotes(f.id),sk=figPdfs(f.id).length,p=n.length?pct(n):0,d=dueFig[f.id]||0;
    return `<button class="item zt zf" data-zf="${f.id}" style="--zc:${z.c}">${zIco(zid)}<span class="it"><strong>${esc(f.name)}</strong><small>${esc(personName(f.id))} · ${n.length} Vorlesung${n.length===1?'':'en'}${sk?' · '+sk+' Skript'+(sk===1?'':'e'):''}${ankiOk&&d?' · '+d+' Karten':''}</small><i class="zbar"><i style="width:${p}%"></i></i></span><em>${n.length?p+' %':''}</em></button>`}).join('')||'<p class="note">In diesem Semester sitzt hier niemand.</p>');
  if(up.length)h+=grp('clock','Als Nächstes',null,up.map(evItem).join(''));
  if(floor===curSem)h+=`<p class="note" style="margin-top:4px">Diese Woche ${stundenText(actualHours(m0,addD(m0,7),zid),lernHours(zid,m0,addD(m0,7)))}.</p>`;
  h+=`<div style="margin-top:8px">${ankiOk&&decksFor(zid).length?`<button class="ghost" id="zAnki">Anki-Karten abfragen</button>`:''}</div>`;
  show(z.name,`${floor}. Semester · ${figs.length} ${figs.length===1?'Thema':'Themen'}`,h,'',zid);
  pb.querySelectorAll('[data-zf]').forEach(b=>b.onclick=()=>openFig(b.dataset.zf));
  $('zAnki')&&($('zAnki').onclick=()=>{openChef();const d=byDue(decksFor(zid))[0];startAnkiQuiz(d)})}
function openVault(){if(locked)return;select(null);panelMode=null;
  show(`Akten · ${floor}. Semester`,sampleNotes?'Beispielnotizen · lade deinen Vault oben':'Dein Obsidian-Vault',
    FIGS.filter(f=>figNotes(f.id).length).map(f=>grp('folder',f.id==='sek'?'Posteingang':f.name,figNotes(f.id).length,figNotes(f.id).map(noteItem).join(''))).join('')||'<p class="note">Keine Notizen in diesem Semester.</p>')}
/* ---------- Markdown wie in Obsidian: Callouts, Aufgaben, Tabellen, Code, Links ---------- */
const CO={note:['note','Notiz'],abstract:['abstract','Zusammenfassung'],summary:['abstract','Zusammenfassung'],tldr:['abstract','Kurz gesagt'],info:['note','Info'],todo:['note','Aufgabe'],
  tip:['tip','Tipp'],hint:['tip','Hinweis'],important:['tip','Wichtig'],success:['success','Erledigt'],check:['success','Erledigt'],done:['success','Erledigt'],
  question:['question','Frage'],help:['question','Frage'],faq:['question','Frage'],warning:['warning','Achtung'],caution:['warning','Vorsicht'],attention:['warning','Achtung'],
  failure:['danger','Fehlgeschlagen'],fail:['danger','Fehlgeschlagen'],missing:['danger','Fehlt'],danger:['danger','Gefahr'],error:['danger','Fehler'],bug:['danger','Fehler'],
  example:['example','Beispiel'],quote:['quote','Zitat'],cite:['quote','Zitat'],definition:['example','Definition'],def:['example','Definition'],merke:['tip','Merke'],schema:['abstract','Schema'],
  problem:['question','Problem'],fall:['example','Fall'],beispiel:['example','Beispiel'],achtung:['warning','Achtung'],wichtig:['tip','Wichtig']};
const COI={note:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',abstract:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',tip:'<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z"/>',
  success:'<path d="M20 6 9 17l-5-5"/>',question:'<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',warning:'<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3ZM12 9v4M12 17h.01"/>',
  danger:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',example:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5Z"/>',quote:'<path d="M3 21c3 0 7-1 7-8V5H3v7h4c0 4-2 6-4 6M14 21c3 0 7-1 7-8V5h-7v7h4c0 4-2 6-4 6"/>'};
const coIcon=k=>`<svg class="coi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${COI[k]||COI.note}</svg>`;
function mdInline(s){const keep=[],K=h=>{keep.push(h);return '\u0000'+(keep.length-1)+'\u0000'};
  s=s.replace(/`([^`]+)`/g,(m,c)=>K(`<code>${esc(c)}</code>`));
  s=s.replace(/\$([^$\n]+)\$/g,(m,c)=>K(`<span class="math">${esc(c)}</span>`));
  s=s.replace(/!\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g,(m,t)=>{t=t.trim();const ok=byTitle.has(t.toLowerCase());return K(ok?`<span class="wl emb" data-l="${esc(t)}">↳ ${esc(t)}</span>`:`<span class="emb">${/\.(png|jpe?g|gif|webp|svg)$/i.test(t)?'Bild':'Anhang'}: ${esc(t)}</span>`)});
  s=s.replace(/\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g,(m,t,h,al)=>{t=t.trim();const ok=byTitle.has(t.toLowerCase()),lab=al||(t+(h?' › '+h.slice(1):''));return K(`<span class="wl${ok?'':' miss'}"${ok?` data-l="${esc(t)}"`:''}>${esc(lab)}</span>`)});
  s=s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g,(m,al)=>K(`<span class="emb">Bild${al?': '+esc(al):''}</span>`));
  s=s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,(m,al,u)=>K(`<a class="xl" href="#" data-u="${esc(u)}">${esc(al)}</a>`));
  s=s.replace(/(^|\s)(https?:\/\/[^\s<]+)/g,(m,pre,u)=>pre+K(`<a class="xl" href="#" data-u="${esc(u)}">${esc(u.replace(/^https?:\/\//,''))}</a>`));
  s=esc(s)
    .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g,'$1<em>$2</em>').replace(/(^|[\s(])_([^_\s][^_]*)_(?=[\s.,;:!?)]|$)/g,'$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g,'<del>$1</del>').replace(/==([^=]+)==/g,'<mark>$1</mark>')
    .replace(/(^|\s)#([\p{L}\d_\/-]*\p{L}[\p{L}\d_\/-]*)/gu,'$1<span class="tg">#$2</span>');
  return s.replace(/\u0000(\d+)\u0000/g,(m,i)=>keep[+i])}
function md(src){
  src=String(src||'').replace(/%%[\s\S]*?%%/g,'').replace(/\r/g,'');
  const L=src.split('\n'),out=[];let i=0;
  const isList=l=>/^\s*([-*+•]|\d+[.)])\s+/.test(l),isBlock=l=>/^\s*(#{1,6}\s|>|```|~~~)/.test(l)||isList(l)||/^\s*\|.*\|\s*$/.test(l);
  while(i<L.length){const l=L[i];let m;
    if(/^\s*(```|~~~)/.test(l)){const f=l.trim().slice(0,3);const buf=[];i++;while(i<L.length&&!L[i].trim().startsWith(f)){buf.push(L[i]);i++}i++;out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);continue}
    if(!l.trim()){i++;continue}
    if(/^\s*>/.test(l)){const buf=[];while(i<L.length&&/^\s*>/.test(L[i])){buf.push(L[i].replace(/^\s*> ?/,''));i++}
      const c=buf[0].match(/^\[!([\w-]+)\]([+-])?\s*(.*)$/);
      if(c){const ty=c[1].toLowerCase(),[k,def]=CO[ty]||['note',ty.charAt(0).toUpperCase()+ty.slice(1)],title=c[3].trim()||def,body=md(buf.slice(1).join('\n'));
        const head=`${coIcon(k)}<b>${mdInline(title)}</b>`;
        out.push(c[2]?`<details class="co co-${k}"${c[2]==='+'?' open':''}><summary class="cot">${head}<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></summary>${body?`<div class="cob">${body}</div>`:''}</details>`
          :`<div class="co co-${k}"><div class="cot">${head}</div>${body?`<div class="cob">${body}</div>`:''}</div>`)}
      else out.push(`<blockquote>${md(buf.join('\n'))}</blockquote>`);continue}
    if(m=l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/)){const n=Math.min(4,m[1].length);out.push(`<h${n}>${mdInline(m[2])}</h${n}>`);i++;continue}
    if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){out.push('<hr>');i++;continue}
    if(/^\s*\|.*\|\s*$/.test(l)&&i+1<L.length&&/^\s*\|?\s*:?-{2,}/.test(L[i+1])){
      const cells=r=>r.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(x=>x.trim());const hd=cells(l);i+=2;const rows=[];
      while(i<L.length&&/^\s*\|.*\|\s*$/.test(L[i])){rows.push(cells(L[i]));i++}
      out.push(`<div class="tw"><table><thead><tr>${hd.map(x=>`<th>${mdInline(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${hd.map((_,j)=>`<td>${mdInline(r[j]||'')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);continue}
    if(isList(l)){const buf=[];while(i<L.length&&(isList(L[i])||(buf.length&&/^\s{2,}\S/.test(L[i])&&!/^\s*>/.test(L[i])))){buf.push(L[i]);i++}out.push(mdListTree(buf));continue}
    const buf=[];while(i<L.length&&L[i].trim()&&!(buf.length&&isBlock(L[i]))){buf.push(mdInline(L[i].trim()));i++}
    out.push('<p>'+buf.join('<br>')+'</p>')}
  return out.join('')}
// Verschachtelte Listen mit richtigem Typ je Ebene
function mdListTree(lines){let h='';const st=[];
  for(const raw of lines){const m=raw.match(/^(\s*)([-*+•]|\d+[.)])\s+(.*)$/);
    if(!m){h+=' '+mdInline(raw.trim());continue}
    const ind=m[1].replace(/\t/g,'    ').length,type=/\d/.test(m[2])?'ol':'ul';
    while(st.length&&ind<st[st.length-1].ind)h+=`</li></${st.pop().type}>`;
    if(!st.length||ind>st[st.length-1].ind){st.push({ind,type});h+=`<${type}>`}else h+='</li>';
    const t=m[3].match(/^\[([ xX\/-])\]\s*(.*)$/);
    h+=t?`<li class="task${t[1]!==' '?' done':''}"><span class="cb" aria-hidden="true"></span>${mdInline(t[2])}`:`<li>${mdInline(m[3])}`}
  while(st.length)h+=`</li></${st.pop().type}>`;return h}

function openNote(title,from){
  const n=byTitle.get(title.toLowerCase());if(!n)return;
  if(n.sem!==floor&&n.sem<=curSem){goFloor(n.sem);setTimeout(()=>openNote(title),800);return}
  if(from&&from!==n.fig)pulse(from,n.fig);
  if(!$('ctx').classList.contains('detail')){if(n.fig==='sek')openSek('post');else openFig(n.fig)}
  openNoteReader(n)}
$('q').addEventListener('input',e=>{
  const q=e.target.value.trim().toLowerCase();if(!q){FIGS.forEach(f=>f.el.classList.remove('dim'));return}
  // Treffer im Titel zuerst, am Anfang des Titels ganz oben; danach Treffer im Text. Skripte (PDFs) gehören dazu.
  const rang=t=>{const i=t.toLowerCase().indexOf(q);return i<0?2:i?1:0},nachTitel=(a,b)=>a.r-b.r||a.t.localeCompare(b.t,'de');
  const hits=notesAll.filter(n=>(n.title+' '+n.body+' '+n.tags.join(' ')).toLowerCase().includes(q)).map(n=>({n,t:n.title,r:rang(n.title)})).sort(nachTitel).map(x=>x.n);
  const sk=pdfs.map((p,i)=>({p,i,t:p.name,r:rang(p.name)})).filter(x=>x.r<2).sort(nachTitel),zahl=hits.length+sk.length;
  const figs=new Set(hits.filter(n=>n.sem===floor).map(n=>n.fig));FIGS.forEach(f=>f.el.classList.toggle('dim',!figs.has(f.id)));
  select(null);panelMode=null;show(`Suche: ${e.target.value.trim()}`,zahl?`${zahl} Treffer in allen Semestern`:'Kein Treffer',
    hits.map(noteItem).join('')+(sk.length?grp('pdf','Skripte',sk.length,sk.slice(0,40).map(x=>pdfItem(x.p,x.i)).join('')):'')
    ||`<p class="note">Zu „${esc(e.target.value.trim())}“ steht in deinen Akten und Skripten nichts. Gesucht wird in Titel, Text und Tags, bei Skripten im Dateinamen.</p>`);
  pb.querySelectorAll('[data-pdf]').forEach(b=>b.onclick=()=>openPdf(pdfs[+b.dataset.pdf]));
});

/* ================= Sekretariat ================= */
let sekTab='brief';
const inTagen=d=>daysTo(d)<=0?'heute':`in ${daysTo(d)} ${daysTo(d)===1?'Tag':'Tagen'}`;
function openSek(tab){
  if(locked)return;if(tab)sekTab=tab;select('sek');panelMode=()=>openSek();
  const name=personName('sek'),hr=new Date().getHours(),greet=hr<11?'Guten Morgen':hr<18?'Guten Tag':'Guten Abend';
  const tabs=[['brief','Briefing'],['timer','Lernzeit'],['termine','Termine'],['noten','Noten'],['ablage','Ablage'],['post','Eingang']];
  let h=`<div class="tabs">${tabs.map(([k,l])=>`<button data-t="${k}" class="${k===sekTab?'on':''}">${l}</button>`).join('')}</div>`;
  const a=semStart(floor),b=semStart(floor+1);
  if(sekTab==='brief'){
    const ex=exams()[0],due=notesAll.filter(isDue),post=figNotes('sek');
    if(floor===curSem){
      const tl=todayEv();
      h+=`<p style="margin:0 0 2px;font-size:20px;font-weight:600;letter-spacing:-.01em">${greet}, ${esc(nm())}.</p><p style="margin:0 0 6px;color:var(--mute)">${esc(T0.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'}))}</p>`;
      h+=`<div class="sec">Heute</div>`+(tl.length?tl.map(evRow).join(''):'<p style="margin:0;color:var(--mute)">Nichts eingetragen.</p>');
      if(ex)h+=`<div class="sec">Nächste Klausur</div><p style="margin:0;font-size:15px"><strong style="color:var(--exam)">${esc(ex.title)}</strong> ${inTagen(ex.start)}. ${ex.zone?examPlan(ex):''}</p>`;
      h+=`<div class="sec">Erledigen</div><div>${ankiOk?`<button class="ghost" id="sAnki">${ankiDueTotal()} Anki-Karten</button>`:''}<button class="ghost" id="sTimer">${running?'Lernzeit läuft':'Lernzeit starten'}</button></div>`;
    }else h+=`<p style="margin:0 0 10px">Archiv des ${floor}. Semesters (${esc(semLabel(floor))}). ${notes.length} ${notes.length===1?'Akte':'Akten'}, ${pct(notes)} % gelernt.</p>`;
    h+=`<div class="sec">Wiederholung fällig · ${due.length}</div>`+(due.length?due.slice(0,6).map(noteItem).join(''):'<p style="margin:0;color:var(--mute)">Alles frisch wiederholt.</p>');
    if(post.length)h+=`<p class="note" style="margin-top:14px">${post.length} ${post.length===1?'Akte':'Akten'} im Posteingang, ohne Rechtsgebiet.</p>`;
  }
  if(sekTab==='timer'){
    const m0=monday(T0);h+=`<p style="margin:0 0 10px">Woran arbeitest du, ${esc(nm())}?</p>`+(running?`<p class="note">Läuft seit ${esc(fTime(new Date(running.start)))} Uhr: ${esc(figOf(running.fig).name)}</p><button class="act" id="sStopp">Stoppen und speichern</button>`:`<div class="f2"><select class="w" id="tFig" aria-label="Thema">${FIGS.filter(f=>!f.special).map(f=>`<option value="${f.id}">${esc(zoneMap[f.zone].name)} · ${esc(f.name)}</option>`).join('')}</select><button class="w" id="tStart">Lernzeit starten</button></div>`)+`<div id="learnLogAdd"></div>`;
    h+=`<div class="sec">Diese Woche</div>`+LAW.map(z=>`<div class="zrow" style="--c:${z.c}"><div class="top"><span>${esc(z.name)}</span><span>${stundenText(actualHours(m0,addD(m0,7),z.id),lernHours(z.id,m0,addD(m0,7)))}</span></div><div class="stk"><i style="width:${Math.min(100,actualHours(m0,addD(m0,7),z.id)/Math.max(.01,lernHours(z.id,m0,addD(m0,7)))*100)}%;background:${z.c}"></i></div></div>`).join('')+`<div id="learnLogWeek"></div>`;
  }
  if(sekTab==='termine'){
    const xs=semExams(floor);
    const up=xs.filter(e=>e.start>new Date()&&e.zone);if(up.length)h+=`<div class="sec">Rückwärtsplan</div>`+up.map(e=>`<p style="margin:0 0 8px;font-size:14px"><strong>${esc(e.title)}:</strong> ${examPlan(e)}</p>`).join('');
    h+=`<div class="sec">Klausuren im ${floor}. Semester</div>`+(xs.length?xs.map(evRow).join(''):'<p style="margin:0;font-size:14px;color:var(--mute)">Keine Klausuren eingetragen.</p>');
    h+=examForm('exForm','red');
    const man=manualExams.filter(x=>semOfDate(new Date(x.d))===floor);
    if(man.length)h+=`<div class="sec">Selbst eingetragen</div>`+man.map(x=>`<div class="grow"><div class="x">${esc(x.t)}<small>${esc(fDate(new Date(x.d+'T00:00')))} · ${esc(x.h)} Uhr</small></div><button class="ghost" data-x="${esc(x.id)}">Löschen</button></div>`).join('');
    h+=`<div class="sec">Wochenplan</div><button class="ghost" id="openWeek">Wochenplan öffnen</button>`;
  }
  if(sekTab==='noten'){
    const xs=semExams(floor).filter(e=>e.start<=new Date()),avg=semAvg(floor),all=Object.values(grades).filter(v=>v!==''&&v!=null).map(Number);
    h+=`<div class="bigstat"><div><b>${avg!=null?fNum(avg):'–'}</b>Ø Punkte dieses Semester</div><div><b>${all.length?fNum(all.reduce((a,b)=>a+b,0)/all.length):'–'}</b>Ø Punkte gesamt</div><div><b>${all.filter(v=>v>=4).length}/${all.length}</b>bestanden</div></div>`;
    h+=xs.length?`<div class="sec">Ergebnisse eintragen (0 bis 18 Punkte, ab 4 bestanden)</div>`+xs.map(e=>{const v=grades[gKey(e)];return `<div class="grow"><div class="x">${esc(e.title)}<small>${esc(fDate(e.start))}${v!=null&&v!==''?(+v>=4?' · bestanden':' · nicht bestanden'):''}</small></div><input type="number" min="0" max="18" inputmode="numeric" data-g="${esc(gKey(e))}" value="${v??''}" aria-label="Punkte ${esc(e.title)}"></div>`}).join('')
      :'<p style="margin:0;font-size:14px;color:var(--mute)">In diesem Semester wurde noch keine Klausur geschrieben.</p>';
  }
  if(sekTab==='ablage'){
    const ps_=semPdfs(floor);
    h+=ps_.length?`<div class="sec">${ps_.length} PDFs in diesem Semester</div>`+ps_.map((p,i)=>`<button class="item" data-pdf="${pdfs.indexOf(p)}" style="${p.full?'':'cursor:default'}"><strong>${esc(p.name)}</strong><small>${esc(p.dir)}${esc(fNum(p.mb))} MB${p.full?' · öffnen':''}</small></button>`).join('')
      :'<p style="margin:0;color:var(--mute)">Keine PDFs für dieses Semester.</p>';
  }
  if(sekTab==='post'){
    const post=figNotes('sek');
    h+=post.length?`<p class="note">Ein Tag wie #strafrecht oder ein passender Ordner sortiert sie ein.</p>`+post.map(noteItem).join(''):'<p style="margin:0;color:var(--mute)">Leer.</p>';
  }
  show(name,`Sekretariat · ${floor}. Semester`,h);
  dispatchEvent(new CustomEvent('jt:panel'));
  pb.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>openSek(b.dataset.t));
  bindExamForm('exForm');
  pb.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>dropExam(b.dataset.x));
  pb.querySelectorAll('[data-g]').forEach(i=>i.onchange=()=>{let v=i.value===''?'':Math.max(0,Math.min(18,Math.round(+i.value)));grades[i.dataset.g]=v;store.set('kanzlei.grades',grades);renderTimeline();openSek()});
  $('openWeek')&&($('openWeek').onclick=openWeek);
  pb.querySelectorAll('[data-pdf]').forEach(b=>b.onclick=()=>openPdf(pdfs[+b.dataset.pdf]));
  $('sAnki')&&($('sAnki').onclick=async()=>{try{await anki('guiDeckBrowser')}catch(e){alertLine('Anki: '+e.message)}});
  $('sTimer')&&($('sTimer').onclick=()=>openSek('timer'));
  $('tStart')&&($('tStart').onclick=()=>{startTimer($('tFig').value);openSek('timer')});$('sStopp')&&($('sStopp').onclick=()=>{stopTimer();openSek('timer')});
}
function evRow(e){const z=zoneMap[e.zone];return `<div class="ev${e.kind==='exam'?' exam':''}" style="--c:${z?z.c:'#6b7280'}"><time>${e.kind==='exam'||e.sem!==curSem||sod(e.start).getTime()!==T0.getTime()?esc(e.start.toLocaleDateString('de-DE',{day:'numeric',month:'short'})):esc(fTime(e.start))+'–'+esc(fTime(e.end))}</time><span class="dot"></span><span><strong>${esc(e.title)}</strong>${e.kind==='exam'&&e.start>new Date()?` <span class="pill">in ${daysTo(e.start)} T.</span>`:''}</span></div>`}

/* ================= Anwalt (ohne KI) ================= */
let chat=[],chatTopic=null,card=null,cardCount={ok:0,part:0,bad:0};
function chefMode(){openChef()}
function cardPool(t){const src=notesAll.filter(n=>n.sem<=curSem&&n.fig!=='sek');
  if(t&&t.note)return [t.note];if(t&&t.fig)return src.filter(n=>n.fig===t.fig);
  if(t&&t.zone)return src.filter(n=>zoneOfFig(n.fig)===t.zone);
  if(t&&t.weak){const w=new Set(weakTopics().map(x=>x.title));return src.filter(n=>w.has(n.title))}
  return src}
function topicName(t){return t&&t.note?t.note.title:t&&t.fig?figOf(t.fig).name:t&&t.zone?zoneMap[t.zone].name:t&&t.weak?'Wackelige Themen':'Gemischt'}
function drawCard(){const p=cardPool(chatTopic);if(!p.length){card=null;return}
  // fällige und unsichere Akten zuerst, sonst zufällig
  const w=p.map(n=>({n,w:(isDue(n)?3:1)+(n.status==='neu'?2:n.status==='gelesen'?1.5:n.status==='gelernt'?1:.5)}));
  let r=Math.random()*w.reduce((a,x)=>a+x.w,0);let pick=w[0].n;for(const x of w){r-=x.w;if(r<=0){pick=x.n;break}}
  if(card&&p.length>1&&pick===card.n)pick=p.find(n=>n!==card.n);
  card={n:pick,shown:false}}
function todayAdvice(){
  const out=[],ex=exams()[0];
  if(ankiOk&&ankiDueTotal()){const z=LAW.slice().sort((a,b)=>(dueZone[b.id]||0)-(dueZone[a.id]||0))[0];out.push(`<strong>${ankiDueTotal()} Anki-Karten</strong> abarbeiten${dueZone[z.id]?`, die meisten in ${esc(z.name)}`:''}.`)}
  if(ex&&ex.zone&&daysTo(ex.start)<=28){const zn=examNotes(ex).filter(n=>n.status!=='sitzt');if(zn.length){const d=Math.max(1,daysTo(ex.start));
    out.push(`<strong>${esc(ex.title)}</strong> ${inTagen(ex.start)}: heute ${Math.max(1,Math.ceil(zn.length/d))} von ${zn.length} offenen Akten dafür abfragen.`)}}
  const due=notesAll.filter(isDue).sort((a,b)=>(a.rep||0)-(b.rep||0)).slice(0,3);
  if(due.length)out.push(`Wiederholen: ${due.map(n=>esc(n.title)).join(', ')}.`);
  const weak=LAW.map(z=>({z,p:pct(zoneNotes(z.id,notesAll.filter(n=>n.sem===curSem))),n:notesAll.filter(n=>n.sem===curSem&&zoneOfFig(n.fig)===z.id).length})).filter(x=>x.n).sort((a,b)=>a.p-b.p)[0];
  if(weak)out.push(`Am schwächsten ist ${esc(weak.z.name)} mit ${weak.p} %. Eine Runde Karteikarten dort lohnt sich.`);
  return out}
/* Karteikarten per Tastatur, wie in Anki: Leertaste deckt auf, 1 bis 3 bewerten. Läuft vor den Ansichts-Tasten 1, 2, 3 aus start.js. */
document.addEventListener('keydown',e=>{
  if(!card||panelMode!==chefMode||view!=='kanzlei'||ankiQ||sheetMode||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
  const t=e.target;if(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
  let b=null;
  if(!card.shown&&(e.key===' '||e.key==='Enter')&&!t.closest('button,a,summary'))b=$('reveal');
  else if(card.shown&&/^[1-3]$/.test(e.key))b=pb.querySelectorAll('[data-r]')[+e.key-1];
  if(b){e.preventDefault();e.stopImmediatePropagation();b.click()}},true);
function openChef(topic,startQuiz){
  if(locked)return;select('chef');panelMode=chefMode;
  if(topic!==undefined){chatTopic=typeof topic==='string'?{fig:topic}:topic;card=null}
  if(startQuiz&&!card)drawCard();
  const cur=notesAll.filter(n=>n.sem===curSem),ex=exams()[0];
  let h=`<div class="bigstat"><div><b>${pct(notesAll)} %</b>gelernt gesamt</div><div><b>${notesAll.filter(isDue).length}</b>fällig</div><div><b>${ex?daysTo(ex.start):'–'}</b>Tage bis Klausur</div></div>`;
  if(typeof ankiQ!=='undefined'&&ankiQ){h=ankiQuizHtml()}
  else if(card){const n=card.n,f=figOf(n.fig);
    h+=`<p style="margin:0 0 8px;font-size:13px;color:var(--mute)">Karteikarten · ${esc(topicName(chatTopic))} · heute ${cardCount.ok} saßen, ${cardCount.part} teilweise, ${cardCount.bad} nicht</p>`;
    h+=`<div class="msg a"><div class="who">${esc(f.name)} · ${esc(n.sem)}. Semester</div><p style="margin:0 0 8px;font-size:20px;font-weight:600;line-height:1.25;letter-spacing:-.01em">${esc(n.title)}</p>`;
    if(!card.shown)h+=`<p style="margin:0 0 12px;color:var(--mute)">Erst laut erklären, dann aufdecken.</p><button class="act" id="reveal">Aufdecken <kbd>Leertaste</kbd></button>`;
    else h+=`<div class="md" style="border-top:1px solid var(--line);padding-top:10px">${md(n.body)}</div><p style="margin:10px 0 8px;font-weight:700">Wie war's?</p><div class="aease drei">${[['bad','Saß nicht','e1'],['part','Teilweise','e2'],['ok','Saß','e3']].map(([r,l,c],i)=>`<button type="button" class="ab ${c}" data-r="${r}"><b>${l}</b><kbd>${i+1}</kbd></button>`).join('')}</div>`;
    h+=`</div><button type="button" class="ghost" id="endCards" style="margin-top:12px">Runde beenden</button>`;
  }else{
    h+=`<p style="margin:0 0 8px;font-size:20px;font-weight:600;letter-spacing:-.01em">Setz dich, ${esc(nm())}.</p><div class="sec" style="margin-top:4px">Heute dran</div>`;
    const adv=todayAdvice();h+=adv.length?`<ol style="padding-left:20px;margin:0 0 12px">${adv.map(a=>`<li style="font-size:15px;margin-bottom:4px">${a}</li>`).join('')}</ol>`:`<p style="color:var(--mute)">Nichts Dringendes, ${esc(nm())}.</p>`;
    const weakFig=FIGS.filter(f=>!f.special&&cardPool({fig:f.id}).length).map(f=>({f,p:pct(cardPool({fig:f.id}))})).sort((a,b)=>a.p-b.p)[0];
    h+=`<div class="sec">Abfragen</div><div>${weakFig?`<button class="ghost" data-q="fig:${weakFig.f.id}">Karteikarten ${esc(weakFig.f.name)}</button>`:''}${ex&&ex.zone?`<button class="ghost" data-q="exam">Für ${esc(ex.title)}</button>`:''}${weakTopics().length?`<button class="ghost" data-q="weak">Wackelige Themen</button>`:''}<button class="ghost" data-q="mix">Gemischt</button></div>`;
    h+=`<div class="f2"><select id="topicSel" class="w" aria-label="Thema">${FIGS.filter(f=>!f.special).map(f=>`<option value="${f.id}">${esc(zoneMap[f.zone].name)} · ${esc(f.name)} (${(n=>n+(n===1?' Akte':' Akten'))(cardPool({fig:f.id}).length)})</option>`).join('')}</select><button class="w" id="startQ">Karteikarten zu diesem Thema</button></div>`;
    if(ankiOk&&decks.length){const ds=[...decks].sort((x,y)=>((deckStats[y]||{}).review_count||0)+((deckStats[y]||{}).learn_count||0)-((deckStats[x]||{}).review_count||0)-((deckStats[x]||{}).learn_count||0));
      h+=`<div class="sec">Anki-Karten</div><div class="f2"><select id="ankiSel" class="w" aria-label="Anki-Stapel">${ds.map(d=>{const st=deckStats[d]||{},due=(st.review_count||0)+(st.learn_count||0);return `<option value="${esc(d)}">${esc(d.split('::').pop())} · ${due} fällig${st.new_count?' · '+st.new_count+' neu':''}</option>`}).join('')}</select><button class="act w" id="ankiGo">Anki-Karten abfragen</button></div>`}
    if(ankiOk)h+=`<div class="sec">Anki</div><div><button class="ghost" id="cAnki">Anki öffnen</button></div>`;
    if(weakFig&&!chatTopic)setTimeout(()=>{const s=$('topicSel');if(s)s.value=weakFig.f.id},0);
  }
  show(chefName(),'Kanzleichef · Abfrage',h);
  if(typeof ankiQ!=='undefined'&&ankiQ)bindAnkiQuiz();$('ankiGo')&&($('ankiGo').onclick=()=>startAnkiQuiz($('ankiSel').value));
  pb.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const q=b.dataset.q;
    chatTopic=q.startsWith('fig:')?{fig:q.slice(4)}:q==='exam'?(ex.fig&&cardPool({fig:ex.fig}).length?{fig:ex.fig}:{zone:ex.zone}):q==='weak'?{weak:true}:null;card=null;drawCard();openChef()});
  $('startQ')&&($('startQ').onclick=()=>{chatTopic={fig:$('topicSel').value};card=null;drawCard();openChef()});
  $('reveal')&&($('reveal').onclick=()=>{card.shown=true;openChef()});
  $('endCards')&&($('endCards').onclick=()=>{card=null;chatTopic=null;openChef()});
  pb.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{markLearned();const r=b.dataset.r,n=card.n;rateNote(n,r);
    cardCount[r]++;
    renderHud();drawCard();openChef()});
  $('cAnki')&&($('cAnki').onclick=async()=>{try{await anki('guiDeckBrowser')}catch(e){alertLine('Anki: '+e.message)}});
}

/* ================= Sheet: Wochenplan & Anleitung ================= */
let sheetMode=null,wk=monday(T0);const H0=7,H1=21,PX=64;
function openSheet(mode){if(mode==='week'){setView('cal');return}if(mode==='setup'){setView('set');return}sheetMode=mode;setNav({week:'dWeek',setup:'dHelp'}[mode]);$('sheet').classList.add('open');if(mode==='week')renderWeek();else renderSetup();const c=$('sheetH').querySelector('[data-close]');c&&c.focus()}
function closeSheet(){sheetMode=null;$('sheet').classList.remove('open');setNav($('ctx').classList.contains('detail')?(panelMode===chefMode?'dChef':'dSek'):'dHome')}
$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetMode)closeSheet()});
function openWeek(){setView('cal')}
let view='kanzlei';
function setView(v){view=v;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id==={kanzlei:'viewKanzlei',cal:'viewCal',set:'viewSet'}[v]));
  window.__jtView=v;dispatchEvent(new CustomEvent('jt:view',{detail:v}));
  if(v==='cal')renderWeek();if(v==='set')renderSetup();if(v==='kanzlei')requestAnimationFrame(resize)}
/* Farben der Kalenderkarten je Kategorie (in den Einstellungen änderbar) */
const CAL_KINDS=[['lern','Lernen','#c7d2fe'],['anki','Anki','#fbcfe8'],['vl','Vorlesung, AG','#bbf7d0'],['exam','Klausur',null],['other','Sonstiges','#e5e7eb']];
function kindColor(k){const c=(cfg.calCols||{})[k];if(c&&normHex(c))return normHex(c);const d=(CAL_KINDS.find(x=>x[0]===k)||CAL_KINDS[4])[2];return d||themeColors().a}
function renderWeek(){
  const days=[...Array(7)].map((_,i)=>addD(wk,i)),end=addD(wk,7),evs=EV.filter(e=>e.start<end&&e.end>wk),now=new Date();
  $('calH').innerHTML=`<h2>${esc(days[0].toLocaleDateString('de-DE',{day:'numeric',month:'short'}))} – ${esc(days[6].toLocaleDateString('de-DE',{day:'numeric',month:'short',year:'numeric'}))}</h2><button data-w="-7" aria-label="Vorige Woche">‹</button><button data-w="0">Heute</button><button data-w="7" aria-label="Nächste Woche">›</button>`;
  let h=`<div class="wd"></div>`+days.map(d=>`<div class="wd${d.getTime()===T0.getTime()?' is':''}">${esc(d.toLocaleDateString('de-DE',{weekday:'short'}))}<small>${esc(d.toLocaleDateString('de-DE',{day:'numeric',month:'numeric'}))}</small></div>`).join('');
  h+=`<div class="hcol" style="height:${(H1-H0)*PX}px">${[...Array(H1-H0)].map((_,i)=>i?`<span style="top:${i*PX}px">${H0+i}</span>`:'').join('')}</div>`;
  h+=days.map(d=>{const is=d.getTime()===T0.getTime(),de=evs.filter(e=>sod(e.start).getTime()===d.getTime());
    const bl=de.map(e=>{const z=zoneMap[e.zone];let s=e.allDay?H0:e.start.getHours()+e.start.getMinutes()/60,en=e.allDay?H0+.6:s+(e.end-e.start)/36e5;s=Math.max(H0,s);en=Math.min(H1,Math.max(en,s+.55));
      const bg=kindColor(e.kind),fg=lum(bg)>.45?'#1f2328':'#fafafa';return `<div class="blk ${e.kind}" data-ev="${EV.indexOf(e)}" tabindex="0" role="button" style="--bg:${bg};--fg:${fg};top:${(s-H0)*PX+3}px;height:${(en-s)*PX-6}px" title="${esc(e.title)}"><b>${esc(e.title)}</b><small>${z?`<i class="zd" style="background:${z.c}" title="${esc(z.name)}"></i>`:''}${e.allDay?'ganztägig':esc(fTime(e.start))+'<span class="bis">– '+esc(fTime(e.end))+'</span>'}</small></div>`}).join('');
    const nl=is&&now.getHours()>=H0&&now.getHours()<H1?`<div class="nowline" style="top:${(now.getHours()+now.getMinutes()/60-H0)*PX}px"></div>`:'';
    return `<div class="dcol${is?' is':''}" style="height:${(H1-H0)*PX}px">${bl}${nl}</div>`}).join('');
  $('calB').innerHTML=`<div class="scroll"><div id="week">${h}</div></div><div class="wlg">${CAL_KINDS.map(([k,l])=>`<span><i style="background:${kindColor(k)}"></i>${l}</span>`).join('')}<span class="sepl"></span>${LAW.map(z=>`<span><i class="zd" style="background:${z.c}"></i>${esc(z.name)}</span>`).join('')}<button type="button" class="tlink" id="calCols">Farben ändern</button></div>`;
  $('calH').querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const v=+b.dataset.w;wk=v?addD(wk,v):monday(T0);renderWeek()});
  $('calCols').onclick=()=>zeigeEinst('darst','calColSec');
  $('calB').querySelectorAll('[data-ev]').forEach(b=>{const o=()=>openEvPop(EV[+b.dataset.ev],b);b.onclick=o;b.onkeydown=k=>{if(k.key==='Enter')o()}});
  renderCalSide();
}
function examForm(id,btnCls){const opt=FIGS.filter(f=>!f.special);const long={staat:'Staatsorganisationsrecht'};
  return `<form class="f2 exf" id="${id}"><select class="w" name="k" required aria-label="Klausur"><option value="" disabled selected>Klausur wählen</option>${LAW.map(z=>`<optgroup label="${esc(z.name)}"><option value="z:${z.id}">${esc(z.name)} (gesamt)</option>${opt.filter(f=>f.zone===z.id).map(f=>`<option value="f:${f.id}">${esc(long[f.id]||f.name)}</option>`).join('')}</optgroup>`).join('')}<optgroup label="Sonstiges"><option value="x">Andere …</option></optgroup></select><input class="w" name="t" placeholder="Name der Klausur" aria-label="Name der Klausur" hidden><input name="d" type="date" required aria-label="Datum"><input name="h" type="time" value="09:00" step="900" aria-label="Uhrzeit"><button class="${btnCls} w" type="submit">Klausur eintragen</button></form>`}
function bindExamForm(id){const fm=$(id);if(!fm)return;const sel=fm.querySelector('[name=k]'),txt=fm.querySelector('[name=t]');
  sel.onchange=()=>{const x=sel.value==='x';txt.hidden=!x;txt.required=x;if(x)txt.focus()};
  fm.onsubmit=e=>{e.preventDefault();const f=new FormData(fm),k=f.get('k')||'',long={staat:'Staatsorganisationsrecht'};let t,fig=null,zone=null;
    if(k.startsWith('f:')){const g=figOf(k.slice(2));fig=g.id;zone=g.zone;t='Klausur '+(long[g.id]||g.name)}
    else if(k.startsWith('z:')){zone=k.slice(2);t='Klausur '+zoneMap[zone].name}else t=(f.get('t')||'').trim()||'Klausur';
    const d=f.get('d');if(!d){toast('Bitte ein Datum wählen');return}
    manualExams.push({id:String(Date.now()),t,d,h:f.get('h')||'09:00',fig,zone});store.set('kanzlei.exams',manualExams);EV=allEvents();refreshAll();
    const ex=EV.find(x=>x.manual===manualExams[manualExams.length-1].id);toast(`${t} am ${ex.start.toLocaleDateString('de-DE',{day:'numeric',month:'short'})} eingetragen`)}}
function renderCalSide(){
  const list=exams();
  $('calSide').innerHTML=`<h3 style="margin:0 0 8px;font-size:15px;font-weight:600">Klausuren</h3>`+(list.length?list.map(e=>evRow(e).replace('<div class="ev','<div data-ev="'+EV.indexOf(e)+'" class="ev click')).join(''):'<p style="color:var(--mute)">Noch keine eingetragen.</p>')+
    examForm('calEx','')+
    `<p style="margin:16px 0 0;font-size:12.5px;color:var(--mute)">${(n=>events.length&&n?`${events.length} ${events.length===1?'Termin':'Termine'} aus ${n===1?'einem Kalender':n+' Kalendern'}.`:'Kein Kalender verbunden.')(cals().length+(store.get('kanzlei.ics',[]).length?1:0))} <button type="button" class="tlink" id="calSet">Kalender verbinden</button></p>`;
  $('calSide').querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>openEvPop(EV[+b.dataset.ev],b));
  $('calSet').onclick=()=>zeigeEinst('kal');
  bindExamForm('calEx');
}


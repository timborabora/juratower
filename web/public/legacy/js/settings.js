// Zeitpunkt kurz: heute nur mit Uhrzeit (Sekunden), sonst mit Datum
const fWann=t=>{const d=new Date(t);return iso(d)===iso(new Date())?d.toLocaleTimeString('de-DE')+' Uhr':d.toLocaleString('de-DE',{day:'numeric',month:'numeric',year:'2-digit',hour:'2-digit',minute:'2-digit'})};
/* ================= Einrichtung ================= */
const ACCENTS=[['graphit','Graphit','#171717'],['marine','Marine','#1e3a8a'],['wald','Wald','#166534'],['petrol','Petrol','#115e59'],['aubergine','Aubergine','#5b21b6'],['bordeaux','Bordeaux','#9f1239'],['kupfer','Kupfer','#9a3412']];
const BGS=[['neutral','Neutral','#f1f1f0','linear-gradient(180deg,#eceae6 0%,#e2dfda 100%)'],['warm','Warm','#f4efe7','linear-gradient(180deg,#efe8dd 0%,#e3d9ca 100%)'],['kuehl','Kühl','#eef1f6','linear-gradient(180deg,#e7ebf1 0%,#d9e0ea 100%)'],['salbei','Salbei','#eef2ed','linear-gradient(180deg,#e6ece4 0%,#d8e1d5 100%)'],['rose','Rosé','#f6eff0','linear-gradient(180deg,#f0e6e7 0%,#e5d6d8 100%)']];
const HEX=/^#?([0-9a-f]{6})$/i;
const normHex=v=>{const m=String(v||'').trim().match(HEX);return m?'#'+m[1].toLowerCase():null};
function shade(hex,f){const n=parseInt(hex.slice(1),16),c=[n>>16,(n>>8)&255,n&255].map(x=>Math.max(0,Math.min(255,Math.round(f<0?x*(1+f):x+(255-x)*f))));return '#'+c.map(x=>x.toString(16).padStart(2,'0')).join('')}
function lum(hex){const n=parseInt(hex.slice(1),16);return [n>>16,(n>>8)&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
/* Karten mit Text sind immer hell: Eine zu dunkle eigene Farbe wird so weit aufgehellt, dass die dunkle Schrift lesbar bleibt. */
function helleKarte(hex){for(let i=0;i<40&&lum(hex)<.85;i++)hex=shade(hex,.1);return hex}
function themeColors(){const th=cfg.theme||{};
  const a=th.accent==='custom'&&normHex(th.accentHex)?normHex(th.accentHex):(ACCENTS.find(x=>x[0]===th.accent)||ACCENTS[0])[2];
  let canvas,stage;if(th.bg==='custom'&&normHex(th.bgHex)){canvas=normHex(th.bgHex);stage=`linear-gradient(180deg,${shade(canvas,-.04)} 0%,${shade(canvas,-.1)} 100%)`}
  else{const b=BGS.find(x=>x[0]===th.bg)||BGS[0];canvas=b[2];stage=b[3]}
  const card=th.card==='custom'&&normHex(th.cardHex)?helleKarte(normHex(th.cardHex)):(CARDS.find(x=>x[0]===th.card)||CARDS[0])[2];
  return {a,canvas,stage,card}}
function applyTheme(){const {a,canvas,stage,card}=themeColors(),r=document.documentElement.style;
  const set=(o)=>Object.entries(o).forEach(([k,v])=>r.setProperty(k,v));set({'--card':card,'--bg':card,'--muted':shade(card,-.045)});
  r.setProperty('--primary',a);r.setProperty('--primary-fg',lum(a)>.45?'#0a0a0a':'#fafafa');r.setProperty('--exam',a);r.setProperty('--acc',a);r.setProperty('--exam-fg',lum(a)>.45?'#0a0a0a':'#fafafa');
  if(typeof calHead!=='undefined')refreshExamDisplay&&refreshExamDisplay();r.setProperty('--canvas',canvas);r.setProperty('--stagebg',stage)}
const CARDS=[['weiss','Weiß','#ffffff'],['creme','Creme','#fbf7ef'],['nebel','Nebel','#f2f4f7']];
const customSw=(kind,on,hex)=>`<div class="swc${on?' on':''}"><label class="swb${on?' on':''}"><i style="background:${hex}"><input type="color" data-c${kind} value="${hex}" aria-label="Eigene Farbe wählen"></i>Eigene</label><input class="hexin" data-h${kind} value="${hex}" maxlength="7" spellcheck="false" aria-label="Hex-Code"></div>`;
let setTab='allg';
// Von anderen Stellen direkt zu einem Reiter der Einstellungen, auf Wunsch bis zu einem Abschnitt
function zeigeEinst(tab,abschnitt){setTab=tab;setView('set');const x=abschnitt&&$(abschnitt);if(x)x.scrollIntoView({block:'center'})}
/* Reiter der Einstellungen: senkrecht mit Symbol, alle im gleichen Abstand, links auf eigener Fläche.
   [Schlüssel, Name, Symbol] */
const SET_TABS=[
 ['allg','Allgemein','<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16"/><path d="M15 9h4a1 1 0 0 1 1 1v11"/><path d="M3 21h18"/><path d="M8 8h3M8 12h3M8 16h3"/>'],
 ['darst','Darstellung','<path d="M12 3a9 9 0 1 0 0 18c1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.6-9-7.6Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'],
 ['personen','Personen','<circle cx="9" cy="8" r="3.2"/><path d="M3 20v-.6A5.4 5.4 0 0 1 8.4 14h1.2a5.4 5.4 0 0 1 5.4 5.4v.6"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.3"/><path d="M18 14.3a5.4 5.4 0 0 1 3 4.9v.8"/>',1],
 ['vorl','Vorlesungen','<path d="M12 6.5C10.5 5 8.3 4.5 4 4.5v13c4.3 0 6.5.5 8 2 1.5-1.5 3.7-2 8-2v-13c-4.3 0-6.5.5-8 2Z"/><path d="M12 6.5v13"/>'],
 ['daten','Daten','<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',1],
 ['kal','Kalender','<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'],
 ['anki','Anki','<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M8 4h11a2 2 0 0 1 2 2v11"/>']];
/* Bearbeiten-Karten wachsen weich aus der Zeile heraus und schrumpfen beim Schließen zurück */
const CARD_EASE='cubic-bezier(.32,.72,0,1)';
function growIn(el,from){if(!el||reduce)return;const h=el.offsetHeight;el.style.overflow='hidden';
  el.animate([{height:from+'px'},{height:h+'px'}],{duration:400,easing:CARD_EASE}).onfinish=()=>{el.style.overflow=''};
  [...el.children].forEach((c,i)=>c.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:320,delay:70+i*35,easing:CARD_EASE,fill:'backwards'}))}
function shrinkOut(el,to,done){if(!el||reduce)return done();el.style.overflow='hidden';
  [...el.children].forEach(c=>c.animate([{opacity:1},{opacity:0}],{duration:140,fill:'forwards'}));
  el.animate([{height:el.offsetHeight+'px'},{height:to+'px'}],{duration:280,easing:CARD_EASE,fill:'forwards'}).onfinish=done}
let pEdit=null,pFold=null,setupPending=false;
// Alle Ordner, die die App kennt: Vorlesungs-Unterordner, Skriptordner, Notion-Oberseiten
function folderSources(){const m=new Map();const add=(k,src,n)=>{if(!k)return;const e=m.get(k)||{key:k,src:new Set(),n:0};e.src.add(src);e.n+=n;m.set(k,e)};
  notesAll.forEach(n=>add(n.lect,n.src==='notion'?'Notion':'Obsidian',1));(typeof vaultPdfs!=='undefined'?[...vaultPdfs,...usbPdfs]:[]).forEach(p=>add(p.key,'Skript',1));
  return [...m.values()].sort((a,b)=>a.key.localeCompare(b.key,'de'))}
function pfoldRow(f){const list=folderSources(),own=k=>folderOwner(k);
  return `<div class="prow pedit pfold" style="--zc:${zoneMap[f.zone].c}"><div class="pfh"><b>Ordner für ${esc(personName(f.id))}</b><small>Alles in diesen Ordnern landet sicher bei ${esc(f.name)}. Ohne Ordner entscheidet das Fach.</small></div>
  ${list.length?`<div class="pfl2">${list.map(e=>{const o=own(e.key),other=o&&o!==f.id?personName(o):'';return `<label class="pfi${pFold.sel.has(e.key)?' on':''}"><input type="checkbox" data-fk="${esc(e.key)}" ${pFold.sel.has(e.key)?'checked':''}><span class="fn">${esc(e.key)}</span><span class="fm">${[...e.src].map(x=>`<span class="src s-${x.toLowerCase()}">${x}</span>`).join('')}${other?`<span class="fo">bei ${esc(other)}</span>`:''}</span></label>`}).join('')}</div>`
    :`<p class="note">Noch keine Ordner gefunden. Lege im Vault Unterordner in „${esc(cfg.akDir||'Vorlesungen')}“ oder „${esc(skDir())}“ an oder verbinde Notion.</p>`}
  <div class="pact"><button type="button" class="pok" data-fok>Übernehmen</button><button type="button" class="pcan" data-fcancel>Abbrechen</button></div></div>`}
function commitFolders(){const F=pFold;if(!F)return;{const el=document.querySelector('.pfold');if(el&&!F.closing){F.closing=true;shrinkOut(el,F.from||52,commitFolders);return}}cfg.people=(cfg.people||DEF_PEOPLE).map(p=>({...p,folders:(p.folders||[]).filter(k=>!F.sel.has(k)||p.id===F.id)}));
  const me=cfg.people.find(p=>p.id===F.id);if(me)me.folders=[...F.sel];
  if(cfg.lect)F.sel.forEach(k=>{if(cfg.lect[k]&&cfg.lect[k].fig){delete cfg.lect[k].fig;if(!Object.keys(cfg.lect[k]).length)delete cfg.lect[k]}});
  pFold=null;saveCfg();rebuildNotes();assignPdfs();refreshAll();renderSetup();toast('Ordner zugeordnet')}
function peditRow(zid,d){return `<div class="prow pedit" style="--zc:${zoneMap[zid].c}"><label class="pfl"><span>Name</span><input name="pn" value="${esc(d.name)}" placeholder="${esc(d.ph||'Name')}" autocomplete="off"></label>
  <label class="pfl"><span>Fach oder Vorlesung</span><input name="pf" value="${esc(d.fach)}" placeholder="z. B. Besonderes VerwR" autocomplete="off"></label>
  <div class="pfl"><span>Semester <em class="psum">${d.sems.length?'':'alle Semester'}</em></span><span class="psem">${[...Array(FLOORS)].map((_,k)=>`<button type="button" class="${d.sems.includes(k+1)?'on':''}" data-dsem="${k+1}" title="${k+1}. Semester · ${esc(semLabel(k+1))}">${k+1}</button>`).join('')}</span></div>
  <div class="pfl"><span>Figur</span>${sexPick(d.sex)}</div>
  <div class="pact"><button type="button" class="pok" data-pok>Übernehmen</button><button type="button" class="pcan" data-pcancel>Abbrechen</button></div></div>`}
// Mann oder Frau als Figur im Raum
const sexPick=(sex,id)=>`<span class="psex" role="radiogroup" aria-label="Figur">${[['m','Mann'],['w','Frau']].map(([k,l])=>`<button type="button" role="radio" aria-checked="${sex===k}" class="${sex===k?'on':''}" data-dsex="${k}"${id?` data-sexid="${id}"`:''}>${l}</button>`).join('')}</span>`;
function commitPerson(){const E=pEdit;if(!E)return;const d=E.d,fach=d.fach.trim(),name=d.name.trim();
  if(!fach){toast('Bitte ein Fach eintragen');const x=document.querySelector('.pedit [name=pf]');x&&x.focus();return}
  const el=document.querySelector('.pedit:not(.pfold)');if(el&&!E.closing){E.closing=true;shrinkOut(el,E.from||52,commitPerson);return}
  for(const n of d.sems){if(FIGS.filter(o=>o.zone===E.zone&&o.id!==E.id&&figInSem(o,n)).length>=MAX_PER_ZONE){toast(`Im ${n}. Semester sind im Gebiet schon ${MAX_PER_ZONE} Plätze belegt`);return}}
  cfg.names={...(cfg.names||{})};if(name)cfg.names[E.id]=name;else if(E.isNew)cfg.names[E.id]='Neue Person';else delete cfg.names[E.id];
  cfg.people=(cfg.people||DEF_PEOPLE).map(p=>({...p}));
  cfg.figSex={...(cfg.figSex||{})};if(d.sex)cfg.figSex[E.id]=d.sex;
  if(E.isNew)cfg.people.push({id:E.id,zone:E.zone,name:fach,role:'',words:'',sems:d.sems});
  else{const p=cfg.people.find(x=>x.id===E.id);if(p)Object.assign(p,{name:fach,sems:d.sems})}
  pEdit=null;saveCfg();rebuildPeople();refreshAll();renderSetup();toast(E.isNew?'Person angelegt':'Gespeichert')}
function renderSetup(){
  // Während jemand eine Person bearbeitet, nicht von außen neu zeichnen
  if(pEdit&&document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.pedit')&&!renderSetup.force){if(!setupPending){setupPending=true;document.addEventListener('focusout',function f(){setTimeout(()=>{if(!document.activeElement||!document.activeElement.closest||!document.activeElement.closest('.pedit')){document.removeEventListener('focusout',f);setupPending=false;renderSetup()}},0)})}return}
  if(!SET_TABS.some(t=>t[0]===setTab))setTab='allg';
  $('setH').innerHTML=`<h2>Einstellungen</h2><div class="tabs" style="margin:0">${SET_TABS.map(([k,l,ic])=>`<button data-st="${k}" class="${k===setTab?'on':''}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${l}</button>`).join('')}</div>`;
  $('setH').querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{setTab=b.dataset.st;renderSetup()});
  const inApp=!!(D&&D.fs);let h='<div data-sec="allg">';
  h+=`<h3 style="margin:0 0 6px">Kanzlei</h3><div class="fields"><label class="fld"><span>Name der Kanzlei</span><input id="officeIn" value="${esc(officeName())}"></label><label class="fld"><span>Dein Name</span><input id="nameIn" value="${esc(nm())}"></label><label class="fld"><span>Studienbeginn</span><select id="startSel"></select></label></div>`;
  const th=cfg.theme||{};
  h+=`</div><div data-sec="darst"><h3>Farben der Oberfläche</h3><p style="margin:0 0 4px;font-size:12.5px;color:var(--mute)">Akzentfarbe</p><div class="sw">${ACCENTS.map(([k,l,c])=>`<button class="swb${(th.accent||'graphit')===k?' on':''}" data-acc="${k}"><i style="background:${c}"></i>${l}</button>`).join('')}${customSw('acc',th.accent==='custom',normHex(th.accentHex)||'#3b82f6')}</div>
  <p style="margin:10px 0 4px;font-size:12.5px;color:var(--mute)">Hintergrund</p><div class="sw">${BGS.map(([k,l,c])=>`<button class="swb${(th.bg||'neutral')===k?' on':''}" data-bg="${k}"><i style="background:${c}"></i>${l}</button>`).join('')}${customSw('bg',th.bg==='custom',normHex(th.bgHex)||'#f5f5f4')}</div>
  <p style="margin:10px 0 4px;font-size:12.5px;color:var(--mute)">Karten und Flächen mit Text</p><div class="sw">${CARDS.map(([k,l,c])=>`<button class="swb${(th.card||'weiss')===k?' on':''}" data-card="${k}"><i style="background:${c}"></i>${l}</button>`).join('')}${customSw('card',th.card==='custom',normHex(th.cardHex)?helleKarte(normHex(th.cardHex)):'#fafaf9')}</div>
  <div id="calColSec"><p style="margin:12px 0 6px;font-size:12.5px;color:var(--mute)">Farben im Kalender</p><div class="kcols">${CAL_KINDS.map(([k,l])=>{const c=kindColor(k),own=!!(cfg.calCols||{})[k];return `<label class="kcol"><i style="background:${c}"><input type="color" data-kc="${k}" value="${c}" aria-label="Farbe für ${l}"></i><span>${l}</span>${own?`<button type="button" class="kreset" data-kr="${k}" aria-label="Farbe für ${l} zurücksetzen">↺</button>`:''}</label>`}).join('')}</div></div>
  <h3>3D-Welt</h3><p style="margin:0 0 4px;font-size:12.5px;color:var(--mute)">Tageszeit</p><div class="tabs">${[['auto','Automatisch nach Uhrzeit'],['tag','Tag'],['abend','Abend'],['nacht','Nacht']].map(([k,l])=>`<button data-sky="${k}" class="${(cfg.sky||'auto')===k?'on':''}">${l}</button>`).join('')}</div>
  <p style="margin:2px 0 4px;font-size:12.5px;color:var(--mute)">Schnee im Winter</p><div class="tabs"><button data-snow="1" class="${cfg.snow!==false?'on':''}">An</button><button data-snow="0" class="${cfg.snow===false?'on':''}">Aus</button></div>
  <p style="margin:2px 0 4px;font-size:12.5px;color:var(--mute)">Effekte (Leuchten, Vignette)</p><div class="tabs">${[['an','An'],['aus','Aus']].map(([k,l])=>`<button data-fx="${k}" class="${(cfg.fx!==false)===(k==='an')?'on':''}">${l}</button>`).join('')}</div>`;
  h+=`</div><div data-sec="allg"><h3 class="h3sp">Juratower${appVersion?' '+esc(appVersion):''}</h3>`;
  if(!inApp)h+=`<p>Diese Ansicht läuft im Browser. Vault und PDFs unten laden, Anki gibt es nur in der App.</p>`;
  else h+=`<p style="margin:0 0 6px">Updates kommen automatisch über GitHub. <button class="ghost" id="updChk">Jetzt nach Updates suchen</button> <span style="font-size:14px;color:var(--mute)">${esc(setupMsgs.upd||'')}</span></p>`;
  h+=`<p style="margin:10px 0 6px"><button class="ghost" id="reOnb">Einrichtung noch einmal starten</button></p><p style="font-size:13px;color:var(--mute)">Noten, Lernzeiten und Einstellungen liegen in „daten.json“ unter ~/Library/Application Support/de.timborabora.juratower. Time Machine sichert sie mit.</p>`;
  h+='</div><div data-sec="daten">';
  if(inApp)h+=`<h3 style="margin:0 0 6px">Ordner</h3>`;
  if(inApp){
    h+=`<div class="f2" style="max-width:720px"><input class="w" id="vPath" placeholder="Vault-Ordner, z. B. ~/Documents/Obsidian/Jura" value="${esc(cfg.vault)}" aria-label="Vault-Ordner"><input class="w" id="pPath" placeholder="PDF-Ordner, z. B. /Volumes/USB-STICK/Jura" value="${esc(cfg.pdf)}" aria-label="PDF-Ordner"><button id="pickV" type="button">Vault wählen …</button><button id="pickP" type="button">PDF-Ordner wählen …</button><button class="w" id="savePaths">Speichern und einlesen</button></div>
    <p style="font-size:14px;color:var(--mute)">${esc(setupMsgs.vault||'')}${setupMsgs.pdf?' · '+esc(setupMsgs.pdf):''} <button class="ghost" id="vols">USB-Sticks anzeigen</button> <span id="volList"></span></p>`;
    h+='</div><div data-sec="anki">';h+=`<h3 style="margin:0 0 6px">Anki</h3>`;
    h+=`<div class="fields" style="margin-bottom:14px"><label class="fld"><span>Oberstapel in Anki</span><input id="ankiRootIn" value="${esc(cfg.ankiRoot||'Rechtswissenschaft')}"></label></div><p class="lead" style="margin-top:-6px">Die Kanzlei nutzt nur Stapel unter diesem Oberstapel. Alles in einem Stapel namens „ALT“ bleibt immer außen vor.${ankiOk&&!ankiRootFound?' <b>Diesen Oberstapel gibt es in Anki nicht, deshalb werden gerade alle Stapel außer „ALT“ genutzt.</b>':''}</p>`;
    if(ankiOk){h+=`<p style="color:#16a34a">Verbunden · ${decks.length} Stapel · ${ankiDueTotal()} Karten heute fällig · Serie ${tage(streak())} <button class="ghost" id="ankiR">Aktualisieren</button></p>
      `+
      `<div class="dkbar" id="dkBar"><label class="dkall"><input type="checkbox" id="dkAll" aria-label="Alle Stapel auswählen"> Alle</label><span id="dkN">Stapel antippen, um mehrere auf einmal zuzuordnen</span><select id="dkTo" aria-label="Zuordnen zu" disabled><option value="">nicht zugeordnet</option>${LAW.map(z=>`<optgroup label="${esc(z.name)}"><option value="zone:${z.id}">${esc(z.name)} (ganzer Raum)</option>${FIGS.filter(f=>f.zone===z.id).map(f=>`<option value="fig:${f.id}">${esc(personName(f.id))} · ${esc(f.name)}</option>`).join('')}</optgroup>`).join('')}</select><button class="btn" id="dkGo" disabled>Zuordnen</button></div>`+decks.map(d=>{const t=deckTarget(d),s=deckStats[d]||{};return `<div class="grow dkrow"><input type="checkbox" class="dkc" data-dc="${esc(d)}" aria-label="${esc(d)} auswählen"><div class="x">${esc(d.split('::').slice(1).join(' › ')||d)}<small>${(s.review_count||0)+(s.learn_count||0)} fällig · ${s.new_count||0} neu · ${s.total_in_deck||0} Karten</small></div><select data-dk="${esc(d)}" style="height:44px;border-radius:10px;border:1px solid var(--line);background:var(--bg);padding:0 8px;max-width:220px"><option value="">nicht zugeordnet</option>${LAW.map(z=>`<option value="zone:${z.id}" ${t==='zone:'+z.id?'selected':''}>${esc(z.name)} (ganzer Raum)</option>`).join('')}${FIGS.filter(f=>!f.special).map(f=>`<option value="fig:${f.id}" ${t==='fig:'+f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</select></div>`}).join('')+
      `<div class="f2" style="max-width:720px"><select class="w" id="defDeck" aria-label="Stapel für neue Karten"><option value="">Neue Karten: Stapel des Rechtsgebiets</option>${decks.map(d=>`<option ${cfg.defaultDeck===d?'selected':''}>${esc(d)}</option>`).join('')}</select></div>`}
    else h+=`<p>${esc(ankiErr||'Noch nicht verbunden.')}</p><ol style="font-size:15px"><li>Anki öffnen, Extras → Erweiterungen → Erweiterungen herunterladen, Code <code>2055492159</code> (AnkiConnect) eingeben.</li><li>Anki neu starten und geöffnet lassen.</li><li>Hier auf „Verbinden“ klicken.</li></ol><button class="act" id="ankiR">Verbinden</button>`;
  }
  if(!inApp)h+='</div><div data-sec="anki"><p style="margin:0;color:var(--mute)">Anki gibt es nur in der App.</p>';
  h+='</div><div data-sec="personen">';
  {const ini=s=>s.split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase();
   const row=f=>{const nmv=personName(f.id),pp=peopleList().find(p=>p.id===f.id)||{};
     if(f.special)return `<label class="prow"><span class="pav">${esc(ini(nmv)||'?')}</span><span class="pin"><small>${f.id==='chef'?'Kanzleichef, fragt dich ab':'Sekretariat'}</small><input data-pn="${f.id}" value="${esc(nmv)}" placeholder="${esc(DEFNAMES[f.id]||'')}" aria-label="Name"></span>${f.id==='chef'?sexPick(figFrau('chef')?'w':'m','chef'):''}</label>`;
     if(pFold&&pFold.id===f.id)return pfoldRow(f);
     return pEdit&&pEdit.id===f.id?peditRow(f.zone,pEdit.d):`<div class="prow pv"><span class="pav">${esc(ini(nmv)||'?')}</span><span class="pin"><b>${esc(nmv)}</b><small>${esc(f.name)}${(pp.sems||[]).length?' · '+(pp.sems.length===1?pp.sems[0]+'. Semester':'Semester '+pp.sems.join(', ')):' · alle Semester'}</small>${(pp.folders||[]).length?`<small class="pkw">Ordner: ${esc(pp.folders.join(' · '))}</small>`:''}</span><button type="button" class="pico${(pp.folders||[]).length?' has':''}" data-pfold="${f.id}" aria-label="Ordner für ${esc(nmv)} zuordnen" title="Ordner zuordnen${(pp.folders||[]).length?': '+esc(pp.folders.join(', ')):''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>${(pp.folders||[]).length?`<em>${pp.folders.length}</em>`:''}</button><button type="button" class="pico" data-pedit="${f.id}" aria-label="${esc(nmv)} bearbeiten" title="Bearbeiten"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button><button type="button" class="pdel" data-pdel="${f.id}" aria-label="${esc(nmv)} entfernen" title="Entfernen">×</button></div>`};
   const card=(title,color,sub,figs,zid)=>`<section class="pcard" style="--zc:${color}"><div class="ph">${zIco(zid,'l')}<div><b>${esc(title)}</b><small>${esc(sub)}</small></div></div>${figs.map(row).join('')}${zid&&pEdit&&pEdit.isNew&&pEdit.zone===zid?peditRow(zid,pEdit.d):''}${zid&&!(pEdit&&pEdit.isNew&&pEdit.zone===zid)?`<button type="button" class="padd" data-padd="${zid}" ${figs.length>=40?'disabled':''}>+ Person hinzufügen</button>`:''}</section>`;
   h+=`<h3>Personen</h3><p class="lead">Pro Semester haben bis zu ${MAX_PER_ZONE} Personen je Rechtsgebiet einen Platz. Unter den Semesterzahlen legst du fest, wann es die Vorlesung gab; ohne Auswahl sitzt die Person in jedem Semester. Das Fach bestimmt, welche Vorlesungen, Skripte und Termine bei ihr landen; mit dem Ordner-Symbol ordnest du Ordner fest zu. Ein leerer Name setzt ihn zurück.</p><div class="pcards">${LAW.map(z=>{const fs=FIGS.filter(f=>f.zone===z.id);return card(z.name,z.c,fs.length+' Person'+(fs.length===1?'':'en')+' · '+FIGS.filter(f=>f.zone===z.id&&figInSem(f,floor)).length+' von '+MAX_PER_ZONE+' im '+floor+'. Semester',fs,z.id)}).join('')}${card('Kanzlei','#ca8a04','Leitung und Empfang',FIGS.filter(f=>f.special))}</div>`}
  h+='</div><div data-sec="vorl">';{
    const semOpt=v=>`<option value="">Automatisch</option>${[...Array(FLOORS)].map((_,k)=>`<option value="${k+1}" ${+v===k+1?'selected':''}>${k+1}. Semester · ${esc(semLabel(k+1))}</option>`).join('')}`;
    const figOpt=v=>`<option value="">Automatisch</option>${LAW.map(z=>`<optgroup label="${esc(z.name)}">${FIGS.filter(f=>f.zone===z.id).map(f=>`<option value="${f.id}" ${v===f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</optgroup>`).join('')}`;
    const groups=new Map();notesAll.forEach(n=>{if(!n.lect)return;const g=groups.get(n.lect)||{key:n.lect,notes:0,pdfs:0,src:new Set(),sem:n.sem,fig:n.fig};g.notes++;g.src.add(n.src==='notion'?'Notion':'Obsidian');groups.set(n.lect,g)});
    [...vaultPdfs,...usbPdfs].forEach(p=>{const g=groups.get(p.key)||{key:p.key,notes:0,pdfs:0,src:new Set(),sem:p.sem,fig:p.fig};g.pdfs++;g.src.add('Skript');groups.set(p.key,g)});
    const rows=[...groups.values()].sort((a,b)=>a.key.localeCompare(b.key,'de'));
    h+=`<h3>Vorlesungen</h3><p class="lead">Hier legst du fest, in welches Semester und zu welcher Person eine Vorlesung gehört. „Automatisch“ nimmt Ordnernamen und Inhalt. Als Akten zählen Notizen im Ordner „${esc(cfg.akDir||'Vorlesungen')}“, Seiten aus Notion und PDFs in „${esc(skDir())}“.</p>`;
    h+=rows.length?`<div class="lrows">${rows.map(g=>{const L=(cfg.lect||{})[g.key]||{};return `<div class="lrow"><div class="ln"><b>${esc(g.key)}</b><small>${[...g.src].map(x=>`<span class="src s-${x.toLowerCase()}">${x}</span>`).join('')} ${g.notes?g.notes+' Notiz'+(g.notes===1?'':'en'):''}${g.notes&&g.pdfs?' · ':''}${g.pdfs?g.pdfs+' PDF'+(g.pdfs===1?'':'s'):''}</small></div><select data-ls="${esc(g.key)}" aria-label="Semester für ${esc(g.key)}">${semOpt(L.sem)}</select><select data-lf="${esc(g.key)}" aria-label="Person für ${esc(g.key)}">${figOpt(folderOwner(g.key)||L.fig)}</select></div>`}).join('')}</div>`
      :`<p class="note">Noch keine Vorlesungen gefunden. Lege im Vault einen Ordner „${esc(cfg.akDir||'Vorlesungen')}“ an oder verbinde Notion unter „Daten“.</p>`;
    h+=`<h3>Ordner im Vault</h3><div class="fields"><label class="fld"><span>Vorlesungen</span><input id="akIn" value="${esc(cfg.akDir||'Vorlesungen')}"></label><label class="fld"><span>PDF-Skripte</span><input id="skIn" value="${esc(skDir())}"></label></div>`;
    h+=`<h3>Etage und Lernstand in der Notiz</h3><p class="lead">Eine Notiz kommt auf die richtige Etage, wenn ihr Ordner wie „3. Semester“, „WiSe 26-27“ oder „SoSe 2026“ heißt oder sie die Eigenschaft <code>semester</code> hat. Den Lernstand liest die App aus <code>status</code> (neu, gelesen, gelernt, sitzt) und <code>wiederholt</code> (Datum).</p><pre id="fmEx">---
semester: 3
status: gelernt
wiederholt: ${iso(T0)}
tags: [strafrecht]
---</pre><button class="ghost" id="copyFm">Vorlage kopieren</button>`}
  h+='</div><div data-sec="daten2">';{const fileN=store.get('kanzlei.ics',[]).length;
  h+=`<h3>Notion</h3><p class="lead">Deine Vorlesungsmitschriften aus Notion erscheinen als Akten. Die Kanzlei liest sie nur und gleicht alle 30 Minuten ab.</p>`;
  if(inApp){h+=`<form class="calAdd" id="notionF"><input type="password" name="t" value="" placeholder="${hasNotion()?'Im Schlüsselbund gespeichert. Neuen Schlüssel einfügen, um ihn zu ersetzen':'Notion-Schlüssel (beginnt mit ntn_ oder secret_)'}" aria-label="Notion-Schlüssel" autocomplete="off"><button class="btn" type="submit">${hasNotion()?'Speichern':'Verbinden'}</button>${hasNotion()?'<button class="ghost" type="button" id="notionSync">Jetzt abgleichen</button><button class="ghost" type="button" id="notionOff">Trennen</button>':''}</form>
    <p style="font-size:13.5px;color:var(--mute);margin:8px 0 0">${esc(setupMsgs.notion||(hasNotion()?'Verbunden.':'Noch nicht verbunden.'))}</p>
    <details style="margin-top:8px"><summary>So bekommst du den Schlüssel</summary><ol><li>notion.so/my-integrations öffnen → „Neue Integration“, Typ „Intern“, Name „Juratower“, nur Leserechte.</li><li>Den „Internal Integration Secret“ kopieren und oben einfügen.</li><li>In Notion die Seite mit deinen Vorlesungen öffnen → ••• → „Verbindungen“ → „Juratower“ hinzufügen. Alle Unterseiten kommen mit.</li></ol><p>Unterseiten werden nach ihrer Oberseite gruppiert, zum Beispiel alle Sitzungen unter „Schuldrecht BT“.</p></details>`}
  else h+='<p class="note">Notion gibt es nur in der App.</p>';
  h+=`</div><div data-sec="kal"><h3>Kalender</h3><p class="lead">Du kannst mehrere Kalender gleichzeitig verbinden, zum Beispiel iCloud und Google. Die Kanzlei liest sie nur und fragt alle 30 Minuten nach Neuem. Google und iCloud geben neue Termine über diese Adressen manchmal erst nach einiger Zeit heraus: Liegt die „letzte Änderung beim Anbieter“ vor deinem neuen Termin, hat der Anbieter ihn noch nicht geliefert.</p><div class="cals">`;
  cals().forEach(c=>{h+=`<div class="calrow"><i style="background:${c.color}"></i><div><b>${esc(c.name)}</b><small>${c.sync?(c.n||0)+' Termine · abgerufen '+fWann(c.sync):'noch nicht geladen'}${c.neu?' · letzte Änderung beim Anbieter '+fWann(c.neu):''}</small>${c.err?'<small style="color:var(--exam)">'+esc(c.err)+'</small>':''}</div><button class="ghost" data-csync="${c.id}">Aktualisieren</button><button class="ghost" data-cdel="${c.id}">Entfernen</button></div>`});
  if(fileN)h+=`<div class="calrow"><i style="background:#6b7280"></i><div><b>Importierte Datei</b><small>${fileN} Termine</small></div><button class="ghost" id="fileDel">Entfernen</button></div>`;
  if(!cals().length&&!fileN)h+=`<p style="color:var(--mute);margin:0 0 6px">Noch kein Kalender verbunden.</p>`;
  h+=`</div>`;
  if(inApp)h+=`<form class="calAdd" id="calAdd"><input name="n" placeholder="Name, z. B. iCloud" aria-label="Name des Kalenders"><input name="u" placeholder="Adresse (https://… oder webcal://…)" required aria-label="Adresse des Kalenders"><button class="btn" type="submit">Verbinden</button></form>
  <details style="margin-top:8px"><summary>Wo finde ich die Adresse?</summary>
  <p><strong>Google:</strong> calendar.google.com → Einstellungen → links den Kalender wählen → „Privatadresse im iCal-Format“ kopieren.</p>
  <p><strong>iCloud:</strong> In der Kalender-App auf dem iPhone den Kalender antippen (ⓘ) → „Öffentlicher Kalender“ einschalten → „Link teilen“ → kopieren. Der Link beginnt mit webcal://.</p>
  <p>Beide Adressen sind geheim: Wer sie kennt, sieht die Termine. Die Kanzlei speichert sie nur auf diesem Mac.</p></details>`;
  h+=`<p style="margin-top:12px"><button class="ghost" id="icsBtn">Kalenderdatei (.ics) importieren</button>${hiddenEv.size?` <button class="ghost" id="unhide">${hiddenEv.size} ausgeblendete Termine wieder zeigen</button>`:''}${inApp?'':' <button class="ghost" id="vBtn">Vault laden</button><button class="ghost" id="pBtn">PDF-Ordner laden</button>'}</p>`}
  h+='</div>';
  $('setB').innerHTML=h;
  $('setB').querySelectorAll('[data-sec]').forEach(d=>d.hidden=!(d.dataset.sec===setTab||(setTab==='daten'&&d.dataset.sec==='daten2')));
  const setCustom=(kind,v,rerender)=>{let h=normHex(v);if(!h)return false;if(kind==='card')h=helleKarte(h);cfg.theme=cfg.theme||{};const kk={acc:'accent',bg:'bg',card:'card'}[kind];cfg.theme[kk]='custom';cfg.theme[kk+'Hex']=h;saveCfg();applyTheme();
    const w=$('setB').querySelector(`[data-c${kind}]`);if(w){w.value=h;w.parentElement.style.background=h;w.closest('.swc').classList.add('on');w.closest('.swb').classList.add('on');w.closest('.sw').querySelectorAll(':scope>.swb').forEach(b=>b.classList.remove('on'))}
    const t=$('setB').querySelector(`[data-h${kind}]`);if(t&&document.activeElement!==t)t.value=h;if(rerender)renderSetup();return true};
  ['acc','bg','card'].forEach(k=>{const c=$('setB').querySelector(`[data-c${k}]`),t=$('setB').querySelector(`[data-h${k}]`);
    if(c)c.oninput=()=>{setCustom(k,c.value);t.value=c.value};
    if(t){t.oninput=()=>{t.classList.toggle('bad',!normHex(t.value));setCustom(k,t.value)};t.onblur=()=>{t.value=c.value;t.classList.remove('bad')}}});
  $('setB').querySelectorAll('[data-kc]').forEach(i=>{i.oninput=()=>{i.parentElement.style.background=i.value};i.onchange=()=>{cfg.calCols={...(cfg.calCols||{}),[i.dataset.kc]:i.value};saveCfg();renderSetup()}});
  $('setB').querySelectorAll('[data-kr]').forEach(b=>b.onclick=e=>{e.preventDefault();const c={...(cfg.calCols||{})};delete c[b.dataset.kr];cfg.calCols=c;saveCfg();renderSetup()});
  $('setB').querySelectorAll('[data-snow]').forEach(b=>b.onclick=()=>{cfg.snow=b.dataset.snow==='1';saveCfg();applySeason();renderSetup()});
  $('setB').querySelectorAll('[data-sky]').forEach(b=>b.onclick=()=>{cfg.sky=b.dataset.sky;saveCfg();applySky();renderSetup()});
  $('setB').querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{cfg.fx=b.dataset.fx==='an';saveCfg();applySky();renderSetup()});
  $('setB').querySelectorAll('[data-acc],[data-bg],[data-card]').forEach(b=>b.onclick=()=>{cfg.theme=cfg.theme||{};if(b.dataset.acc)cfg.theme.accent=b.dataset.acc;if(b.dataset.bg)cfg.theme.bg=b.dataset.bg;if(b.dataset.card)cfg.theme.card=b.dataset.card;saveCfg();applyTheme();renderSetup()});
  $('officeIn').onchange=e=>{cfg.office=e.target.value.trim();saveCfg();renderSide();applyCrumb()};
  const setL=(k,f,v)=>{const L={...((cfg.lect||{})[k]||{})};if(v)L[f]=f==='sem'?+v:v;else delete L[f];cfg.lect={...(cfg.lect||{})};if(Object.keys(L).length)cfg.lect[k]=L;else delete cfg.lect[k];saveCfg();reassignAll()};
  $('setB').querySelectorAll('[data-ls]').forEach(x=>x.onchange=()=>setL(x.dataset.ls,'sem',x.value));
  $('setB').querySelectorAll('[data-lf]').forEach(x=>x.onchange=()=>{const k=x.dataset.lf,v=x.value;cfg.people=(cfg.people||DEF_PEOPLE).map(p=>({...p,folders:(p.folders||[]).filter(f=>f!==k)}));
    if(v){const me=cfg.people.find(p=>p.id===v);if(me)me.folders=[...(me.folders||[]),k]}setL(k,'fig','')});
  $('akIn')&&($('akIn').onchange=()=>{cfg.akDir=$('akIn').value.trim()||'Vorlesungen';saveCfg();reassignAll();renderSetup()});
  $('skIn')&&($('skIn').onchange=()=>{cfg.skDir=$('skIn').value.trim()||'PDF_Skripte';saveCfg();loadVaultPdfs().then(renderSetup)});
  $('notionF')&&($('notionF').onsubmit=async e=>{e.preventDefault();const t=String(new FormData(e.target).get('t')||'').trim();
    if(!t){if(hasNotion())syncNotion(true);return}
    // Neuer Schlüssel: gleich in den Schlüsselbund, nur wenn das scheitert vorerst in die Daten
    try{await inv('secret_set',{name:'notion',value:t});delete cfg.notionToken;cfg.notionKc=true}catch(err){console.warn(err);cfg.notionToken=t}
    saveCfg();setupMsgs.notion='';renderSetup();syncNotion(true)});
  $('notionSync')&&($('notionSync').onclick=()=>syncNotion(true));
  $('notionOff')&&($('notionOff').onclick=()=>{delete cfg.notionToken;delete cfg.notionKc;inv('secret_delete',{name:'notion'}).catch(e=>console.warn(e));saveCfg();store.set('kanzlei.notion',{});notionNotes=[];reassignAll();setupMsgs.notion='';renderSetup()});
  const editPeople=fn=>{cfg.people=(cfg.people||DEF_PEOPLE).map(p=>({...p}));fn(cfg.people);saveCfg();rebuildPeople();refreshAll()};
  // Personen: erst bearbeiten, dann mit ✓ übernehmen
  const pe=document.querySelector('.pedit:not(.pfold)');
  if(pe&&pEdit&&pEdit.anim){pEdit.anim=false;growIn(pe,pEdit.from||52)}
  if(pe){const rd_=()=>{pEdit.d.name=pe.querySelector('[name=pn]').value;pEdit.d.fach=pe.querySelector('[name=pf]').value};
    pe.querySelectorAll('input').forEach(x=>x.oninput=rd_);
    pe.querySelectorAll('[data-dsem]').forEach(b=>b.onclick=()=>{rd_();const n=+b.dataset.dsem,c=pEdit.d.sems;pEdit.d.sems=c.includes(n)?c.filter(x=>x!==n):[...c,n].sort((a,b)=>a-b);b.classList.toggle('on');pe.querySelector('.psum').textContent=pEdit.d.sems.length?'':'alle Semester'});
    pe.querySelectorAll('[data-dsex]').forEach(b=>b.onclick=()=>{rd_();pEdit.d.sex=b.dataset.dsex;pe.querySelectorAll('[data-dsex]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',on)})});
    pe.querySelector('[data-pok]').onclick=()=>{rd_();commitPerson()};const closeE=()=>shrinkOut(pe,pEdit.from||52,()=>{pEdit=null;renderSetup()});pe.querySelector('[data-pcancel]').onclick=closeE;
    pe.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rd_();commitPerson()}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeE()}};
    if(!pe.contains(document.activeElement)){const f0=pe.querySelector(pEdit.focus||'[name=pf]');if(f0){f0.focus();if(f0.select)f0.select()}pEdit.focus=null}}
  const pf=document.querySelector('.pfold');
  if(pf&&pFold&&pFold.anim){pFold.anim=false;growIn(pf,pFold.from||52)}
  if(pf){pf.querySelectorAll('[data-fk]').forEach(c=>c.onchange=()=>{c.checked?pFold.sel.add(c.dataset.fk):pFold.sel.delete(c.dataset.fk);c.closest('.pfi').classList.toggle('on',c.checked)});
    const closeF=()=>shrinkOut(pf,pFold.from||52,()=>{pFold=null;renderSetup()});pf.querySelector('[data-fok]').onclick=commitFolders;pf.querySelector('[data-fcancel]').onclick=closeF;
    pf.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeF()}else if(e.key==='Enter'){e.preventDefault();commitFolders()}}}
  $('setB').querySelectorAll('[data-pfold]').forEach(b=>b.onclick=()=>{const id=b.dataset.pfold,pp=peopleList().find(p=>p.id===id)||{},h=b.closest('.prow').offsetHeight;pEdit=null;pFold={id,sel:new Set(pp.folders||[]),from:h,anim:true};renderSetup()});
  $('setB').querySelectorAll('[data-pedit]').forEach(b=>b.onclick=()=>{pFold=null;const id=b.dataset.pedit,f=figOf(id),pp=peopleList().find(p=>p.id===id)||{},h=b.closest('.prow').offsetHeight;
    pEdit={id,zone:f.zone,from:h,anim:true,d:{name:(cfg.names||{})[id]||'',ph:personName(id),fach:f.name,words:pp.words||'',sems:[...(pp.sems||[])],sex:figFrau(id)?'w':'m'}};renderSetup()});
  $('setB').querySelectorAll('[data-padd]').forEach(b=>b.onclick=()=>{const zid=b.dataset.padd;if(FIGS.filter(f=>f.zone===zid).length>=40)return;
    pEdit={id:'p'+Date.now().toString(36),zone:zid,isNew:true,focus:'[name=pn]',from:b.offsetHeight,anim:true,d:{name:'',ph:'Name der Person',fach:'',words:'',sems:floor<=curSem?[floor]:[],sex:''}};renderSetup()});
  $('setB').querySelectorAll('[data-pdel]').forEach(b=>b.onclick=()=>{const id=b.dataset.pdel,f=figOf(id);if(FIGS.filter(x=>x.zone===f.zone).length<=1){toast('Ein Gebiet braucht mindestens eine Person');return}
    if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Sicher?';b.classList.add('sure');setTimeout(()=>{if(b.isConnected){b.dataset.sure='';b.textContent='×';b.classList.remove('sure')}},2500);return}
    editPeople(ps=>{const k=ps.findIndex(x=>x.id===id);if(k>=0)ps.splice(k,1)});renderSetup()});
  $('ankiRootIn')&&($('ankiRootIn').onchange=()=>{cfg.ankiRoot=$('ankiRootIn').value.trim()||'Rechtswissenschaft';saveCfg();refreshAnki()});
  $('setB').querySelectorAll('[data-sexid]').forEach(b=>b.onclick=e=>{e.preventDefault();setFigSex(b.dataset.sexid,b.dataset.dsex);renderSetup();toast('Figur geändert')});
  $('setB').querySelectorAll('[data-pn]').forEach(i=>i.onchange=()=>{cfg.names=cfg.names||{};const v=i.value.trim();if(v)cfg.names[i.dataset.pn]=v;else delete cfg.names[i.dataset.pn];saveCfg();refreshLabels();renderSide();toast('Name gespeichert')});
  $('icsBtn').onclick=()=>$('icsIn').click();
  $('unhide')&&($('unhide').onclick=()=>{restoreHidden();renderSetup();toast('Alle Termine wieder sichtbar')});
  $('fileDel')&&($('fileDel').onclick=()=>{removeFileCal();renderSetup()});
  $('setB').querySelectorAll('[data-cdel]').forEach(b=>b.onclick=()=>{removeCal(b.dataset.cdel);renderSetup();toast('Kalender entfernt')});
  $('setB').querySelectorAll('[data-csync]').forEach(b=>b.onclick=async()=>{const c=cals().find(x=>x.id===b.dataset.csync);b.disabled=true;b.textContent='Lädt …';try{const n=await syncCal(c);toast(n+' Termine geladen')}catch(e){c.err=String(e&&e.message||e)}saveCfg();rebuildEvents();refreshAll();renderSetup()});
  $('calAdd')&&($('calAdd').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),btn=e.target.querySelector('button');btn.disabled=true;btn.textContent='Verbinde …';
    try{const n=await addCal(f.get('n').trim(),f.get('u'));toast(`Verbunden · ${n} Termine`);renderSetup()}catch(err){btn.disabled=false;btn.textContent='Verbinden';toast(String(err))}});$('vBtn')&&($('vBtn').onclick=()=>$('vaultIn').click());$('pBtn')&&($('pBtn').onclick=()=>$('pdfIn').click());
  $('nameIn').onchange=e=>{cfg.name=e.target.value.trim()||'Nina';saveCfg();renderSide();refreshLabels();applyCrumb()};
  const sel=$('startSel');let o='';for(let y=2019;y<=2027;y++)o+=`<option value="S${y}">SoSe ${y}</option><option value="W${y}">WiSe ${String(y).slice(2)}/${String(y+1).slice(2)}</option>`;
  sel.innerHTML=o;sel.value=start;sel.onchange=()=>{start=sel.value;store.set('kanzlei.start',start);calcSem();assignSem();floor=curSem;applyFloor()};
  $('reOnb')&&($('reOnb').onclick=()=>{onbStep=0;renderOnb();$('onb').classList.add('open')});
  $('copyFm')&&($('copyFm').onclick=async e=>{try{await navigator.clipboard.writeText($('fmEx').textContent);e.target.textContent='Kopiert'}catch(x){e.target.textContent='Kopieren nicht möglich'}});
  $('updChk')&&($('updChk').onclick=()=>{setupMsgs.upd='Suche …';renderSetup();checkUpdate(true)});
  const pick=async(id,title)=>{try{const p=await T.dialog.open({directory:true,multiple:false,title});if(p)$(id).value=p}catch(e){alertLine('Ordnerauswahl: '+e)}};
  $('pickV')&&($('pickV').onclick=()=>pick('vPath','Obsidian-Vault wählen'));$('pickP')&&($('pickP').onclick=()=>pick('pPath','PDF-Ordner wählen'));
  $('savePaths')&&($('savePaths').onclick=()=>{cfg.vault=$('vPath').value.trim();cfg.pdf=$('pPath').value.trim();saveCfg();setupMsgs={};connectAll(fullAccess!=='granted')});
  $('vols')&&($('vols').onclick=async()=>{try{const v=await inv('list_volumes');$('volList').textContent=v.join(', ')||'Kein Stick gefunden'}catch(e){$('volList').textContent=String(e)}});
  $('ankiR')&&($('ankiR').onclick=async()=>{if(fullAccess!=='granted')await connectAll(true);else await refreshAnki()});
  $('setB').querySelectorAll('[data-dk]').forEach(s=>s.onchange=()=>{cfg.deckMap[s.dataset.dk]=s.value;saveCfg();refreshAnki()});
  // Mehrere Stapel auf einmal zuordnen
  if($('dkBar')){const boxes=[...$('setB').querySelectorAll('[data-dc]')],upd=()=>{const n=boxes.filter(b=>b.checked).length;$('dkN').textContent=n?`${n} Stapel ausgewählt`:'Stapel antippen, um mehrere auf einmal zuzuordnen';$('dkTo').disabled=$('dkGo').disabled=!n;$('dkAll').checked=n&&n===boxes.length;$('dkAll').indeterminate=n>0&&n<boxes.length;boxes.forEach(b=>b.closest('.dkrow').classList.toggle('sel',b.checked))};
    boxes.forEach(b=>b.onchange=upd);$('dkAll').onchange=()=>{boxes.forEach(b=>b.checked=$('dkAll').checked);upd()};
    $('setB').querySelectorAll('.dkrow .x').forEach(x=>x.onclick=()=>{const b=x.parentElement.querySelector('[data-dc]');b.checked=!b.checked;upd()});
    $('dkGo').onclick=()=>{const v=$('dkTo').value,sel=boxes.filter(b=>b.checked).map(b=>b.dataset.dc);sel.forEach(d=>{cfg.deckMap[d]=v});saveCfg();toast(`${sel.length} Stapel zugeordnet`);refreshAnki()}}
  $('defDeck')&&($('defDeck').onchange=e=>{cfg.defaultDeck=e.target.value;saveCfg()});
}


window.__dbg=()=>{let m=0;scene.traverse(o=>{if(o.isMesh&&o.visible)m++});return{calls:renderer.info.render.calls,tris:renderer.info.render.triangles,meshes:m,merged:mergedCount,q:quality}};
/* ================= Kleine Szenen: Dampf ================= */
const STEAM=[.5/WS,1.2,-17.3/WS],steam=[];{ // über der Tasse an der Kaffeemaschine
 const sm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.0,depthWrite:false});
  for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),sm.clone());m.position.set(STEAM[0],STEAM[1],STEAM[2]);topF.add(m);steam.push(m)}}
/* ================= Anwälte im Flur, Aufzug ================= */
const npcs=[];
const NG={E:[-13.4,0],I:[-16,0],W:[-7,.6],R0:[-2.6,-2.6],R1:[-2.6,2.6],R2:[2.6,2.6],R3:[2.6,-2.6],N:[-.8,-9.5],S:[.2,9.6],O:[9.8,-.9],C:[-1.4,-12.6]};
const NE={E:['W','I'],I:['E'],W:['E','R0','R1'],R0:['W','R1','R3','N'],R1:['W','R0','R2','S'],R2:['R1','R3','S','O'],R3:['R0','R2','O','N'],N:['R0','R3','C'],S:['R1','R2'],O:['R2','R3'],C:['N']};
function npath(a,b){const prev={[a]:null},q=[a];while(q.length){const x=q.shift();if(x===b)break;for(const y of NE[x])if(!(y in prev)){prev[y]=x;q.push(y)}}const out=[];for(let x=b;x;x=prev[x])out.unshift(x);return out}
const SUITS=[0x252b36,0x1f2a44,0x3b4150,0x2f2a26,0x44474f];
function spawnNpc(){const g=new THREE.Group();g.scale.set(1/WS,1,1/WS);topF.add(g);const k=npcs.length+Math.floor(Math.random()*10);
  const P=person(g,{frau:k%4===2,clip:'Walk',schatten:false,farben:{Jacket:SUITS[k%5],Trousers:SUITS[k%5],Skin:SKIN[k%5],Hair:HAIR[(k*3)%6]}});
  blob(0,0,1.1,1.1,g);
  const goal=['N','S','O','C','R2'][Math.floor(Math.random()*5)],n={g,...P,state:'out',route:['I','E',...npath('E',goal).slice(1)],seg:0,u:0,wait:0,goal,stops:1+Math.floor(Math.random()*2)};
  g.position.set(NG.I[0],0,NG.I[1]);npcs.push(n);return n}
function npcStep(n,dt,t){
  if(n.state==='idle'){n.wait-=dt;bewege(n.figur,'Idle');
    if(n.wait<=0){n.stops--;const from=n.route[n.route.length-1];const to=n.stops>0?['N','S','O','C','R1','R3'].filter(x=>x!==from)[Math.floor(Math.random()*5)]:'E';n.route=npath(from,to);if(to==='E')n.route.push('I');n.seg=0;n.u=0;n.state=to==='E'?'home':'walk'}return}
  if(n.state==='wait'){bewege(n.figur,'Idle');if(elev.open>.95){n.state='in'}return}
  const a=NG[n.route[n.seg]],b=NG[n.route[n.seg+1]];if(!b){if(n.state==='in'||n.route[n.seg]==='I'){n.done=true}else{n.state='idle';n.wait=3+Math.random()*6}return}
  // in den Aufzug nur bei offener Tür
  if(n.route[n.seg+1]==='I'&&elev.open<.95){n.state='wait';n.g.rotation.y=-Math.PI/2;return}
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;n.u+=dt*1.25/WS/L;
  const k=Math.min(1,n.u);n.g.position.set(a[0]+dx*k,0,a[1]+dz*k);n.g.rotation.y=Math.atan2(dx,dz);
  bewege(n.figur,'Walk',.9);
  if(n.u>=1){n.seg++;n.u=0;if(n.state==='in'&&n.route[n.seg]==='I')n.done=true}}
function elevStep(dt){elev.t+=dt;
  if(elev.state==='closed'&&elev.doors.length&&elev.t>elev.next){elev.state='opening';elev.t=0;if(npcs.length<4&&Math.random()<.85)elev.spawn=true}
  else if(elev.state==='opening'){elev.open=Math.min(1,elev.t/1.1);if(elev.open>=1){elev.state='open';elev.t=0;if(elev.spawn){spawnNpc();elev.spawn=false}}}
  else if(elev.state==='open'&&elev.t>3.6&&!npcs.some(n=>!n.done&&(n.state==='in'||(n.route[n.seg]==='I'&&n.state==='out')))){elev.state='closing';elev.t=0}
  else if(elev.state==='closing'){elev.open=Math.max(0,1-elev.t/1.1);if(elev.open<=0){elev.state='closed';elev.t=0;elev.next=7+Math.random()*9;
    for(let i=npcs.length-1;i>=0;i--)if(npcs[i].done){personWeg(npcs[i].figur);topF.remove(npcs[i].g);npcs.splice(i,1)}}}
  elev.doors.forEach(d=>{d.position.z=d.userData.sd*elev.open*1.5/WS});elev.lamp.material.color.setHex(elev.state==='closed'?0xf2c94c:0x86efac)}

/* ================= Impulse & Schleife ================= */
const pulses=[],pg=new THREE.SphereGeometry(.18,10,10);
function pulse(a,b){const pa=a?figOf(a).pos:new THREE.Vector3(0,0,0),pb_=figOf(b).pos;
  const m=new THREE.Mesh(pg,B(new THREE.Color(figOf(b).c).lerp(new THREE.Color(0xffffff),.5)));furn.add(m);
  pulses.push({m,a:new THREE.Vector3(pa.x,a?2.2:3.8,pa.z),b:new THREE.Vector3(pb_.x,2.2,pb_.z),t:0})}
const readerEl=document.getElementById('reader');let lastAmb=0,lastMin=-1,lastDraw=0,lastT=performance.now();const clock=new THREE.Clock(),V=new THREE.Vector3();
function frame(){
  requestAnimationFrame(frame);
  const nowMs=performance.now(),mi=new Date().getMinutes();
  if(mi!==lastMin){if(lastMin>=0){refreshLabels();renderHud();applySky();applySeason()}renderTimerBtn();lastMin=mi}
  if(view!=='kanzlei'||document.hidden||readerEl.classList.contains('in'))return;
  // Bildrate: 60 bei Interaktion und Animation, 30 bei Bewegung im Bild, sonst 15
  const active=nowMs-lastAct<1400||switching,fps=active?60:((typeof saal!=="undefined"&&saal.an)||pulses.length||npcs.length||elev.state!=='closed'||figurenAktiv()||(typeof verkehrAn==='function'&&verkehrAn())?30:15);
  if(nowMs-lastDraw<1000/fps-2)return;
  const dt=Math.min(.1,(nowMs-lastT)/1000);lastT=nowMs;lastDraw=nowMs;
  const t=clock.getElapsedTime();
  if(!reduce&&!locked){
    // Wer Akten hat, tippt, vor einer Klausur schneller; sonst wird gewartet
    // Die angeklickte Person hört auf zu tippen und schaut zur Kamera (figuren.js)
    FIGS.forEach(f=>{if(f.figur)f.figur.schaut=f.id===focused;if(f.id==='chef')return;const busyF=f.special||figNotes(f.id).length;bewege(f.figur,f.id===focused?'Warten':busyF?f.arbeit||'Typing':'Warten',f.zone&&zoneMap[f.zone].examSoon&&f.id!==focused?1.6:1)});
    if(t-lastAmb>2.4&&notes.length&&!switching){lastAmb=t;const b=FIGS.filter(f=>figNotes(f.id).length);if(b.length)pulse(null,b[Math.floor(Math.random()*b.length)].id)}
    if(!locked&&!switching){elevStep(dt);npcs.forEach(n=>npcStep(n,dt,t))}
    npcs.forEach(n=>n.g.visible=!locked&&!switching);
    figurenStep(dt);
    steam.forEach((m,i)=>{const ph=(t*.45+i/steam.length)%1;m.position.set(STEAM[0]+Math.sin(ph*6+i)*.05,STEAM[1]+ph*.9,STEAM[2]);m.scale.setScalar(.6+ph*1.6);m.material.opacity=.45*Math.sin(ph*Math.PI)});
    if(snowPts.visible)snowStep(dt);
  }
  wasserStep(dt);
  if(typeof verkehrStep==='function'){verkehrStep(dt);gebaeudeStep(dt)} // district.js lädt zuletzt
  for(let i=pulses.length-1;i>=0;i--){const p=pulses[i];p.t+=dt;if(p.t>=1){furn.remove(p.m);p.m.material.dispose();pulses.splice(i,1);continue}
    p.m.position.lerpVectors(p.a,p.b,p.t);p.m.position.y+=Math.sin(Math.PI*p.t)*3}
  if(!reduce)clouds.forEach((c,i)=>{c.position.x+=dt*(.25+.06*i);if(c.position.x>60)c.position.x=-60});
  if(typeof saalStep==='function')saalStep(dt); // Gerichtssaal von innen (gerichtssaal.js)
  if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false}
  const r0=performance.now();composer.render();if(active)adaptQuality(performance.now()-r0+(dt*1000>40?20:0));
  const w=stage.clientWidth,h=stage.clientHeight,oy=topF.position.y,ty=tower.position.y;
  const put=(el,x,y,z)=>{V.set(x,y,z).project(cam);const l=Math.round((V.x+1)/2*w),tp=Math.round((1-V.y)/2*h);if(el._l!==l){el._l=l;el.style.left=l+'px'}if(el._t!==tp){el._t=tp;el.style.top=tp+'px'}};
  FIGS.forEach(f=>put(f.el,f.wpos.x,2.4+oy,f.wpos.z-.55));
  // Detailstufen: weit weg nur Anwalt und Sekretariat, näher die Personen eines Raums, ganz nah alles
  const zm=cam.zoom,near=zm>1.75,full=zm>2.8;
  FIGS.forEach(f=>{if(f.hidden)return;const want=near||f.special||f.id===focused||(f.zone&&(f.zone===hoverZone||focused==='zone:'+f.zone));
    // Ein- und Ausblenden sofort
    const show=want;
    if(f._show!==show){f._show=show;f.el.classList.toggle('hid',!show)}f.el.classList.toggle('full',full||f.id===focused);f.el.classList.toggle('mini',!!f.special&&!near&&f.id!==focused&&!(f.zone&&f.zone===hoverZone))});
  ZONES.forEach(z=>{const on=z.id===hoverZone;z.floorMat.emissive.copy(z.col).multiplyScalar(on?.14:0);
    if(z.rim){const an=!z.off&&on;z.rim.userData.off=!an;if(!switching)z.rim.visible=an;z.rimMat.color.copy(z.col);if(on)z.rimMat.color.lerp(WEISS,.45)}
    if(z.glass)z.glass.opacity=hoverZone&&!on?.18:on?.42:.3});
  floorEls.forEach(f=>put(f.el,-15.3*WS,f.y+ty,15.3*WS));
}


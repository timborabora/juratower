/* ================= Panels der vier Gebäude =================
   Ein Klick auf Gericht, Bibliothek, Statistik Tower oder Park ersetzt die Karten links durch das Panel des
   Gebäudes, die Kamera fährt hin. Zurück geht es mit dem Pfeil, mit Escape oder einem Klick ins Leere.
   Rahmen und Schrift sind überall gleich, nur die Oberfläche wechselt (style.css, #panel[data-geb]). */
const GEB={court:{zeig:gerichtZeigen,hoch:7},lib:{zeig:bibZeigen,hoch:6},park:{zeig:parkZeigen,hoch:3}};
let gebOffen=null;
function openGeb(act){if(locked||!GEB[act])return;
  const neu=panelMode!==gebNeu||gebOffen!==act;gebOffen=act;
  if(neu){select(null);const f=district.children.find(m=>m.userData.act===act);
    if(f){const p=f.getWorldPosition(new THREE.Vector3());p.y+=GEB[act].hoch;focused='geb:'+act;flyTo(p,.92)}
    if(act==='court')ger=null;if(act==='lib')bib.buch=null}
  const oben=neu?0:pb.scrollTop;panelMode=gebNeu;GEB[act].zeig();panel.dataset.geb=act;panel.classList.toggle('ruhig',!neu);pb.scrollTop=oben}
function gebNeu(){openGeb(gebOffen)}
const klick=(id,f)=>{const b=$(id);if(b)b.onclick=f};
const stdText=h=>fNum(h)+' h';

/* ---------- Gericht: Fallplan (fallplan.js) und die Fehlerakte als Gerichtsakte ---------- */
let gerTab='plan'; // Fallplan oder Fehlerakte
let ger=null; // laufende Verhandlung: {liste,i,auf,txt,frei,vertagt,stempel}
const ART={abfrage:'Abfrage'};
const HAMMER='<svg viewBox="0 0 72 64" aria-hidden="true"><rect x="4" y="54" width="34" height="7" rx="2.5" fill="#6e4526"/><g class="hm"><rect x="26" y="35.5" width="42" height="5" rx="2.5" fill="#a87446"/><rect x="13" y="24" width="16" height="28" rx="3" fill="#8a5a33"/><rect x="11" y="22" width="20" height="6" rx="2" fill="#6e4526"/><rect x="11" y="48" width="20" height="6" rx="2" fill="#6e4526"/></g></svg>';
const SIEGEL='<div class="siegel" aria-hidden="true">§</div>';
function gerichtZeigen(){
  const datum='Sitzung vom '+T0.toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});
  if(ger)return verhandlung(datum);
  const n=fehler.length,tabs=`<div class="tabs">${[['plan','Fallplan'],['akte','Fehlerakte'+(n?' ('+n+')':'')]].map(([k,l])=>`<button data-gt="${k}" class="${k===gerTab?'on':''}">${l}</button>`).join('')}</div>`;
  const tabsBinden=()=>pb.querySelectorAll('[data-gt]').forEach(b=>b.onclick=()=>{gerTab=b.dataset.gt;gebNeu()});
  if(gerTab==='plan'){show('Gericht',datum,tabs+SIEGEL+fpPlanHtml(),fpFuss());fpBinden();tabsBinden();return}
  let h=tabs+SIEGEL+`<p class="gzahl"><b>${n||'Keine'}</b> ${n===1?'offener Fall':n?'offene Fälle':'offenen Fälle'}</p>`;
  h+=n?`<button class="act" id="gAuf">Verhandlung eröffnen</button><div class="faelle">`+fehler.map((f,i)=>{const z=zoneMap[zoneOfNote(f.note)];
      return `<div class="fall" style="--c:${z?z.c:'#a8977a'}"><button class="fk" data-fall="${i}"><small>${esc(ART[f.type]||'')}${z?' · '+esc(z.name):''}</small><strong>${esc(f.key||f.note)}</strong><span>${f.key&&f.key!==f.note?esc(f.note)+' · ':''}${(f.n||1)>1?f.n+'× daneben · ':''}${esc(new Date(f.date).toLocaleDateString('de-DE'))}</span>${f.detail?`<em>${esc(f.detail)}</em>`:''}</button><button class="fx" data-weg="${i}" title="Fall schließen" aria-label="Fall schließen: ${esc(f.key||f.note)}">✕</button></div>`}).join('')+'</div>'
    :`<p class="note">Heute wird nicht verhandelt. Was beim Abfragen danebengeht, landet hier.</p><button class="ghost" id="gChef">Zur Abfrage</button>`;
  show('Gericht',datum,h);tabsBinden();
  klick('gAuf',()=>eroeffnen(0));klick('gChef',()=>openChef());
  pb.querySelectorAll('[data-fall]').forEach(b=>b.onclick=()=>eroeffnen(+b.dataset.fall));
  pb.querySelectorAll('[data-weg]').forEach(b=>b.onclick=()=>{fehler.splice(+b.dataset.weg,1);saveF();refreshAll()})}
function eroeffnen(i){ger={liste:[...fehler.slice(i),...fehler.slice(0,i)],i:0,auf:false,txt:'',frei:0,vertagt:0,stempel:null};gebNeu();pb.scrollTop=0}
function verhandlung(datum){
  const g=ger,f=g.liste[g.i];
  if(!f){show('Gericht',datum,SIEGEL+`<p class="gzahl">Die Sitzung ist geschlossen.</p><p>${g.frei} ${g.frei===1?'Freispruch':'Freisprüche'}, ${g.vertagt} vertagt.</p><button class="act" id="gEnde">Zurück zur Akte</button>`);
    klick('gEnde',()=>{ger=null;gebNeu()});return}
  const n=byTitle.get(String(f.note).toLowerCase()),da=n,z=zoneMap[zoneOfNote(f.note)],U=g.txt.trim();
  let h=`<div class="verh"><p class="gnr">Fall ${g.i+1} von ${g.liste.length}</p><small class="fz" style="--c:${z?z.c:'#a8977a'}">${esc(ART[f.type]||'')} · ${esc(f.note)}</small><h3>${esc(f.key||f.note)}</h3>`;
  if(!da&&!g.stempel)h+=`<p class="note">Die Notiz dazu gibt es nicht mehr.</p><button class="act" id="gWeg">Fall schließen</button>`;
  else if(!g.auf)h+=`<p class="note">Was weißt du darüber? Im Kopf geht auch.</p><textarea id="gTxt" rows="5" aria-label="Deine Aussage" placeholder="Deine Aussage">${esc(g.txt)}</textarea><button class="act" id="gZeig">Beweis aufdecken</button>`;
  else if(da){
    if(U)h+=`<p class="gnr">Deine Aussage</p><p class="aus">${esc(U)}</p>`;
    h+=`<p class="gnr">Aus deiner Notiz</p>`;
    h+=`<div class="bew md">${md(n.body)}</div>`;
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

/* ---------- Bibliothek: alle Dateien als Liste, filterbar nach Dateityp und Rechtsgebiet, mit Suche ---------- */
const bib={quelle:'alle',zone:'',such:'',buch:null,max:120};
const BIB_Q={notiz:['Notiz','file'],notion:['Notion','notion'],pdf:['PDF','pdf']};
function buecher(){
  const a=notesAll.map(n=>({id:'n:'+n.title,t:n.title,q:n.src==='notion'?'notion':'notiz',zone:zoneOfFig(n.fig)||'',fig:n.fig,sem:n.sem,n}));
  pdfs.forEach((p,i)=>a.push({id:'p:'+i,t:p.name.replace(/\.pdf$/i,''),q:'pdf',zone:zoneOfFig(p.fig)||'',fig:p.fig,sem:p.sem||curSem,p}));
  const r=Object.fromEntries(LAW.map((z,i)=>[z.id,i]));a.forEach(b=>{if(!(b.zone in r))b.zone=''});
  return a.sort((x,y)=>(r[x.zone]??99)-(r[y.zone]??99)||x.sem-y.sem||x.t.localeCompare(y.t,'de'))}
function bibZeigen(){
  const fok=document.activeElement&&document.activeElement.id==='bQ'?document.activeElement.selectionStart:null; // Suche behält beim Neuzeichnen den Fokus
  const alle=buecher(),qs=[['alle','Alle'],['pdf','PDFs'],['notiz','Notizen'],['notion','Notion']].filter(([k])=>k==='alle'||alle.some(b=>b.q===k));
  const zahl=k=>alle.filter(b=>(k==='alle'||b.q===k)&&(!bib.zone||b.zone===bib.zone)).length;
  const zs=LAW.filter(z=>alle.some(b=>b.zone===z.id));
  let h=`<div class="bsuch"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="bQ" type="search" placeholder="Dateien durchsuchen" aria-label="Dateien durchsuchen" value="${esc(bib.such)}"></div>`;
  h+=`<div class="bfg"><span>Dateityp</span><div class="filt">${qs.map(([k,t])=>`<button data-q="${k}" class="${k===bib.quelle?'on':''}" aria-pressed="${k===bib.quelle}">${t} <small>${zahl(k)}</small></button>`).join('')}</div></div>`;
  if(zs.length)h+=`<div class="bfg"><span>Rechtsgebiet</span><div class="filt"><button data-z="" class="${!bib.zone?'on':''}" aria-pressed="${!bib.zone}">Alle</button>${zs.map(z=>`<button data-z="${esc(z.id)}" class="${z.id===bib.zone?'on':''}" aria-pressed="${z.id===bib.zone}" style="--c:${z.c}"><s></s>${esc(z.name)}</button>`).join('')}</div></div>`;
  h+='<div id="bL"></div>';
  show('Bibliothek',`${alle.length.toLocaleString('de-DE')} ${alle.length===1?'Datei':'Dateien'}`,h);
  const liste=()=>{const q=bib.such.trim().toLowerCase(),w=q.split(/\s+/).filter(Boolean);
    const l=alle.filter(b=>(bib.quelle==='alle'||b.q===bib.quelle)&&(!bib.zone||b.zone===bib.zone)&&w.every(x=>b.t.toLowerCase().includes(x)||(b.p&&b.p.name.toLowerCase().includes(x))));
    const el=$('bL');if(!el)return;
    el.innerHTML=(l.length?`<p class="bzahl">${l.length.toLocaleString('de-DE')} ${l.length===1?'Datei':'Dateien'}${q?` für „${esc(bib.such.trim())}“`:''}</p><div class="blist">`+l.slice(0,bib.max).map(b=>{const z=zoneMap[b.zone],f=figOf(b.fig),[typ,ic]=BIB_Q[b.q];
        return `<button class="bz${b.id===bib.buch?' on':''}" data-b="${esc(b.id)}" style="--c:${z?z.c:'#8b8378'}"><span class="bi">${pic(ic)}</span><span class="bt"><b>${esc(b.t)}</b><small>${[typ,z&&z.name,f&&!f.special&&f.name,b.sem+'. Sem.',b.p&&b.p.mb?fNum(b.p.mb)+' MB':''].filter(Boolean).map(esc).join(' · ')}</small></span>${b.n&&b.n.fig!=='sek'?`<span class="bfr" data-frag="${esc(b.id)}" role="button" tabindex="0" title="Abfragen lassen" aria-label="Abfragen lassen: ${esc(b.t)}">?</span>`:''}</button>`}).join('')+'</div>'
      :`<p class="note">${q?'Keine Datei passt zur Suche.':'Hier liegt noch nichts.'}</p>`)
      +(l.length>bib.max?`<button class="ghost" id="bMehr">Weitere ${l.length-bib.max} zeigen</button>`:'');
    // Klick auf eine Datei: sofort rechts im Leser öffnen
    el.querySelectorAll('[data-b]').forEach(b=>b.onclick=e=>{const x=alle.find(y=>y.id===b.dataset.b);if(!x)return;
      if(e.target.closest('[data-frag]')){openChef({note:x.n},true);return}
      bib.buch=x.id;el.querySelectorAll('.bz.on').forEach(o=>o.classList.remove('on'));b.classList.add('on');
      if(x.p)openPdf(x.p);else if(x.n)openNoteReader(x.n)});
    klick('bMehr',()=>{bib.max+=120;liste()})};
  liste();
  const qi=$('bQ');if(fok!=null){qi.focus();qi.setSelectionRange(fok,fok)}qi.oninput=()=>{bib.such=qi.value;bib.max=120;liste()};
  pb.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{bib.quelle=b.dataset.q;bib.max=120;gebNeu()});
  pb.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{bib.zone=b.dataset.z;bib.max=120;gebNeu()})}

/* ---------- Park: Ring bis zur nächsten Stufe und Countdown, bis er ohne Lernen eine Stufe fällt ---------- */
const PARK_H=[1,4,8,14],PARK_T=[1,3,5]; // Schwellen wie in parkZiel()
let parkUhr=0;
function parkZeigen(){
  const p=parkStufe(),s=p.stufe,dauer=h=>h>=1?fNum(Math.ceil(h*10)/10)+' Std.':Math.max(1,Math.ceil(h*60))+' Min.';
  const zh=PARK_H[Math.min(s,5)-1]||PARK_H[3],zt=s<5?PARK_T[s-1]:0;
  const anteil=s<5?Math.min(1,Math.max(p.h/zh,zt?p.tage/zt:0)):Math.min(1,p.h/PARK_H[3]);
  const R=62,U=2*Math.PI*R,pz=Math.round(anteil*100);
  // Fünf Marken am Ring zeigen die Stufen; der Bogen zeigt den Weg zur nächsten
  let h=`<div class="pring" role="img" aria-label="Stufe ${s} von 5, ${pz} % bis ${s<5?'Stufe '+(s+1):'zum Halten der Stufe'}"><svg viewBox="0 0 160 160" aria-hidden="true"><circle class="pr0" cx="80" cy="80" r="${R}"/><circle class="pr1" cx="80" cy="80" r="${R}" stroke-dasharray="${(U*anteil).toFixed(1)} ${U.toFixed(1)}" transform="rotate(-90 80 80)"/></svg><div class="prt"><small>Stufe</small><b>${s}</b><small>von 5</small></div></div>`;
  h+=`<div class="pdots" aria-hidden="true">${[1,2,3,4,5].map(n=>`<i class="${n<=s?'an':''}${n===s?' jetzt':''}"></i>`).join('')}</div>`;
  if(s<5){const fh=Math.max(0,zh-p.h),ft=zt?Math.max(0,zt-p.tage):0;
    h+=`<p class="pnext">Noch <b>${dauer(fh)}</b> Lernzeit${zt?` oder <b>${ft===1?'1 Lerntag':ft+' Lerntage'}</b>`:''} bis Stufe ${s+1}</p>`}
  else h+='<p class="pnext"><b>Höchste Stufe.</b> Halten mit 14 Std. in 7 Tagen.</p>';
  h+=`<div class="pwerte"><div><b>${stdText(p.h)}</b><small>Lernzeit, letzte 7 Tage${s<5?' · Ziel '+stdText(zh):''}</small></div><div><b>${p.tage} von 7</b><small>Lerntage${zt?' · Ziel '+zt:''}</small></div></div>`;
  const ab=s>1?parkAbstieg(s):null;
  h+=ab?`<div class="pcd"><small>Ohne Lernen fällt der Park auf Stufe ${s-1} in</small><b id="parkCd" data-bis="${+ab}"></b><small>Mehr Lernzeit oder ein neuer Lerntag kann das nach hinten schieben.</small></div>`
    :`<div class="pcd ruhig"><small>${s===1?'Stufe 1 ist die unterste, hier fällt nichts mehr.':'In den nächsten Tagen fällt der Park nicht.'}</small></div>`;
  show('Park',`Stufe ${s} von 5`,h);
  const tick=()=>{const el=$('parkCd');if(!el){clearInterval(parkUhr);parkUhr=0;return}
    const ms=Math.max(0,+el.dataset.bis-Date.now()),t=Math.floor(ms/864e5),r=ms%864e5,z=n=>String(n).padStart(2,'0');
    el.textContent=(t?t+(t===1?' Tag ':' Tage '):'')+`${z(Math.floor(r/36e5))}:${z(Math.floor(r%36e5/6e4))}:${z(Math.floor(r%6e4/1e3))}`};
  tick();if(!parkUhr&&$('parkCd'))parkUhr=setInterval(tick,1000)}


/* ================= Panels der vier Gebäude =================
   Ein Klick auf Gericht, Bibliothek, Statistik Tower oder Park ersetzt die Karten links durch das Panel des
   Gebäudes, die Kamera fährt hin. Zurück geht es mit dem Pfeil, mit Escape oder einem Klick ins Leere.
   Rahmen und Schrift sind überall gleich, nur die Oberfläche wechselt (style.css, #panel[data-geb]). */
const GEB={court:{zeig:gerichtZeigen,hoch:7},lib:{zeig:bibZeigen,hoch:6},led:{zeig:ledZeigen,hoch:11},park:{zeig:parkZeigen,hoch:3}};
let gebOffen=null;
function openGeb(act){if(locked||!GEB[act])return;
  const neu=panelMode!==gebNeu||gebOffen!==act;gebOffen=act;
  if(neu){select(null);const f=district.children.find(m=>m.userData.act===act);
    if(f){const p=f.getWorldPosition(new THREE.Vector3());p.y+=GEB[act].hoch;focused='geb:'+act;flyTo(p,.92)}
    if(act==='lib')bib.buch=null}
  const oben=neu?0:pb.scrollTop;panelMode=gebNeu;GEB[act].zeig();panel.dataset.geb=act;panel.classList.toggle('ruhig',!neu);pb.scrollTop=oben}
function gebNeu(){openGeb(gebOffen)}
const klick=(id,f)=>{const b=$(id);if(b)b.onclick=f};
const stdText=h=>fNum(h)+' h';

/* ---------- Gericht: der Fallplan (fallplan.js) ---------- */
const SIEGEL='<div class="siegel" aria-hidden="true">§</div>';
function gerichtZeigen(){
  const datum='Sitzung vom '+T0.toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});
  show('Gericht',datum,SIEGEL+fpPlanHtml(),fpFuss());fpBinden()}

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
  // Klick auf ein Buch: sofort rechts im Leser öffnen (statt der Karte), Angaben bleiben unten im Panel
  pb.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const x=alle.find(y=>y.id===b.dataset.b);if(!x)return;bib.buch=x.id;gebNeu();
    if(x.p)openPdf(x.p);else if(x.n)openNoteReader(x.n)});
  klick('bMehr',()=>{bib.max+=240;gebNeu()});
  klick('bLies',()=>buch.p?openPdf(buch.p):openNoteReader(buch.n));klick('bFrag',()=>openChef({note:buch.n},true))}

/* ---------- Statistik Tower: Anzeigetafel ---------- */
function ledZeigen(){
  const ex=exams()[0],m0=monday(T0),act=actualHours(m0,addD(m0,7)),goal=lernHours(null,m0,addD(m0,7)),st=streak(),d=ex?daysTo(ex.start):null;
  const tage=[...Array(7)].map((_,i)=>{const a=addD(m0,i);return {a,h:actualHours(a,addD(a,1))}}),mx=Math.max(1,...tage.map(t=>t.h));
  const tafel=(b,s,k='')=>`<div class="tf ${k}"><b>${b}</b><span>${s}</span></div>`;
  let h='<div class="tafeln">'+(ex?tafel(d<=0?'Heute':d,`${d<=0?'':d===1?'Tag bis: ':'Tage bis: '}${esc(ex.title)}`,'breit'):tafel('–','keine Klausur eingetragen','breit'))
    +tafel(stdText(act),goal?`diese Woche von ${stdText(goal)}`:'diese Woche gelernt')+tafel(st,st===1?'Tag in Folge':'Tage in Folge')+'</div>';
  h+=`<div class="woche" role="img" aria-label="Lernzeit diese Woche: ${tage.map(t=>t.a.toLocaleDateString('de-DE',{weekday:'long'})+' '+stdText(t.h)).join(', ')}">${tage.map(t=>`<div class="${+t.a===+T0?'heute':''}"><em>${t.h?fNum(t.h):''}</em><i style="height:${Math.round(t.h/mx*80)}px"></i><small>${t.a.toLocaleDateString('de-DE',{weekday:'short'})}</small></div>`).join('')}</div>`;
  show('Statistik Tower',`Woche ab ${m0.toLocaleDateString('de-DE',{day:'numeric',month:'long'})}`,h)}

/* ---------- Park: Stufe und was bis zur nächsten fehlt ---------- */
const PARK_H=[1,4,8,14],PARK_T=[1,3,5]; // Schwellen wie in parkStufe()
function parkZeigen(){
  const p=parkStufe(),s=p.stufe,tg=n=>n===1?'1 Tag':n+' Tagen',dauer=h=>h>=1?fNum(h)+' Std.':Math.max(1,Math.ceil(h*60))+' Min.';
  const balken=(titel,ist,ziel,text)=>{const w=Math.max(0,Math.min(100,Math.round(ist/ziel*100)));
    return `<div class="pfort"><div class="pf1"><b>${titel}</b><span>${text}</span></div><i class="pbar" role="progressbar" aria-label="${esc(titel)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${w}"><i style="width:${w}%"></i></i></div>`};
  let h=`<div class="pstufen" aria-label="Stufe ${s} von 5">${[1,2,3,4,5].map(n=>`<i class="${n<=s?'an':''}${n===s?' jetzt':''}"><span>${n}</span></i>`).join('')}</div>`;
  if(s<5){const zh=PARK_H[s-1],zt=PARK_T[s-1],fh=Math.max(0,zh-p.h);
    h+=`<p class="gzahl">Noch ${dauer(fh)} bis Stufe ${s+1}</p>`;
    h+=balken('Lernzeit, letzte 7 Tage',p.h,zh,`${stdText(p.h)} von ${stdText(zh)}`);
    if(zt){const ft=Math.max(0,zt-p.tage);h+=`<p class="note">Oder: An ${tg(zt)} lernen reicht auch für Stufe ${s+1}${ft?`, noch ${ft===1?'ein Tag':ft+' Tage'}`:''}.</p>`+balken('Lerntage, letzte 7 Tage',p.tage,zt,`${p.tage} von ${zt}`)}}
  else h+='<p class="gzahl">Höchste Stufe erreicht</p>'+balken('Lernzeit, letzte 7 Tage',p.h,PARK_H[3],`${stdText(p.h)}, Ziel ${stdText(PARK_H[3])}`)+'<p class="note">Damit es so bleibt: mindestens 14 Std. in 7 Tagen.</p>';
  show('Park',`Stufe ${s} von 5`,h)}


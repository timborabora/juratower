/* ================= Fallplan: Übungsfälle aus dem Fallheft (PDF) =================
   Nina lädt im Gericht ihr monatliches Fallheft als PDF. Die App liest es mit pdf.js selbst aus,
   ohne Internet: Tagesüberschriften („17. Dezember“), darunter je Fall eine Kopfzeile aus Kürzel,
   Rechtsgebiet und Titel („S1 STRAFRECHT Ein zauderndes Trio“), dann Quelle, „Worum es geht:“,
   „Schwerpunkte:“, „Hinweis:“, „Aus deinen Büchern:“ und der Link. Vor dem Speichern zeigt das
   Gericht eine Vorschau, in der sich Datum, Titel und Links korrigieren und Fälle abwählen lassen.
   Gespeichert wird in kanzlei.fallplan (landet mit den übrigen Daten in daten.json). */
const FP_MON=['januar','februar','märz','april','mai','juni','juli','august','september','oktober','november','dezember'];
const FP_FELD=[['worum',/^Worum es geht:\s*/],['schwer',/^Schwerpunkte:\s*/],['hinweis',/^Hinweis:\s*/],['buch',/^Aus deinen Büchern:\s*/],['ablauf',/^Ablauf:\s*/],['loesung',/^Lösung:\s*/i],['link',/^(?:Fall|Sachverhalt|Link):\s*/i]];
const FP_GEBIET={STRAFRECHT:'Strafrecht',SACHENRECHT:'Sachenrecht',ZPO:'ZPO','ALLG.VERWALTUNGSRECHT':'Allg. Verwaltungsrecht',VERWALTUNGSRECHT:'Verwaltungsrecht',
  STAATSORGANISATIONSRECHT:'Staatsorganisationsrecht',KREDITSICHERUNGSRECHT:'Kreditsicherungsrecht',RECHTSPHILOSOPHIE:'Rechtsphilosophie',GRUNDRECHTE:'Grundrechte',
  SCHULDRECHT:'Schuldrecht',BGBAT:'BGB AT',STRAFPROZESSRECHT:'Strafprozessrecht',ZIVILRECHT:'Zivilrecht'};

/* Gesperrte Kapitälchen („S T R A F R E C H T“, „S AC H E N“) wieder zusammenziehen. */
const fpSperr=s=>/^[A-ZÄÖÜ0-9.\/·]{1,2}( [A-ZÄÖÜ0-9.\/·]{1,2})+$/.test(s)?s.replace(/ /g,''):s;

/* pdf.js-Textstücke einer Seite zu Zeilen. items: [{str,transform,height}], links: [{url,rect}] */
function fpZeilen(seiten){
  const out=[];
  seiten.forEach((sei,p)=>{
    const st=sei.items.filter(i=>i.str!=='').map(i=>({s:fpSperr(i.str),x:i.transform[4],y:i.transform[5],h:i.height}));
    const zs=[];
    st.sort((a,b)=>b.y-a.y||a.x-b.x).forEach(i=>{const z=zs.find(z=>Math.abs(z.y-i.y)<2.5);if(z)z.t.push(i);else zs.push({y:i.y,t:[i]})});
    zs.forEach(z=>{z.t.sort((a,b)=>a.x-b.x);
      const text=z.t.map(i=>i.s).join('').replace(/\s+/g,' ').trim();if(!text)return;
      const h=Math.max(...z.t.map(i=>i.h)),url=(sei.links||[]).find(l=>z.y>=l.rect[1]-2&&z.y<=l.rect[3]+1);
      out.push({text,h,x:z.t[0].x,url:url&&url.url,seite:p})})});
  return out}

/* Zeilen → Fälle. Gibt {monat,jahr,faelle:[…],warn:[…]} zurück. */
function fpParse(zeilen,heute=new Date()){
  let jahr=null,monat=null;
  for(const z of zeilen){const m=z.text.match(/Fallheft\s+([A-Za-zäÄ]+)\s+(\d{4})/);if(m&&FP_MON.includes(m[1].toLowerCase())){monat=FP_MON.indexOf(m[1].toLowerCase());jahr=+m[2];break}}
  if(jahr==null)for(const z of zeilen){const m=z.text.match(/\b(20\d\d)\b/);if(m){jahr=+m[1];break}}
  if(jahr==null)jahr=heute.getFullYear();
  const faelle=[],warn=[];let tag=null,fall=null,feld=null,ende=false;
  const fertig=()=>{if(fall){for(const k in fall)if(typeof fall[k]==='string')fall[k]=fall[k].replace(/\s+/g,' ').trim();faelle.push(fall)}fall=null;feld=null};
  for(const z of zeilen){
    const t=z.text;
    if(/^Fallheft\s+\S+\s+\d{4}\s*·\s*\d+$/.test(t)||/^\d+$/.test(t))continue; // Fußzeile
    if(/^Für\s+\S+\s+aufgehoben/i.test(t)){fertig();ende=true;continue}
    const d=t.match(/^(\d{1,2})\.\s*([A-Za-zäÄ]+)\b/);
    if(d&&FP_MON.includes(d[2].toLowerCase())&&z.h>=12){fertig();ende=false;const mo=FP_MON.indexOf(d[2].toLowerCase());
      let j=jahr;if(monat!=null&&monat===11&&mo===0)j=jahr+1;
      tag=`${j}-${String(mo+1).padStart(2,'0')}-${String(+d[1]).padStart(2,'0')}`;continue}
    if(ende||!tag)continue;
    const k=t.match(/^([A-Z][A-Za-z]{0,2}\d{0,2})\s+((?:[A-ZÄÖÜ][A-ZÄÖÜ.\-]*\s+)+)(.+)$/);
    if(k&&z.h<14&&/[a-zäöüß]/.test(k[3])){
      const roh=k[2].replace(/\s+/g,''),titelVorn=k[3];fertig();
      fall={datum:tag,nr:k[1],gebiet:FP_GEBIET[roh]||roh.charAt(0)+roh.slice(1).toLowerCase(),titel:titelVorn,quelle:'',worum:'',schwer:'',hinweis:'',buch:'',ablauf:'',link:'',loesung:''};feld='quelle0';continue}
    if(!fall)continue;
    if(/^https?:\/\//.test(t)){ // Link, ggf. aus der Link-Annotation (dann ungebrochen)
      const u=z.url||t;const ziel=fall.link&&feld!=='link_weiter'?'loesung':'link';if(!fall.link||ziel==='loesung'&&!fall.loesung)fall[ziel]=u;feld=z.url?'link_fertig':'link_weiter';continue}
    if(feld==='link_weiter'&&!/\s/.test(t)){fall.link+=t;continue}
    if(feld==='link_fertig'&&!/\s/.test(t))continue;
    const f=FP_FELD.find(([,re])=>re.test(t));
    if(f){feld=f[0];const rest=t.replace(f[1],'');
      if(feld==='link'||feld==='loesung'){const u=rest.match(/https?:\/\/\S+/);if(u)fall[feld]=z.url||u[0];feld=null}else fall[feld]+=rest+' ';continue}
    if(feld==='quelle0'){if(z.h<8.5||/·/.test(t)){fall.quelle=t;feld='quelle'}else{fall.worum=t+' ';feld='worum'}continue}
    if(feld==='quelle'){fall.worum+=t+' ';continue}
    if(feld&&feld in fall)fall[feld]=fall[feld].replace(/\/ $/,'/')+t+' '}
  fertig();
  faelle.forEach(f=>{f.id=f.datum+'|'+f.nr+'|'+f.titel;if(!f.link&&!f.ablauf&&!/ohne Musterlösung/i.test(f.titel))warn.push(`${f.nr} „${f.titel}“ hat keinen Link`)});
  if(monat==null&&faelle.length)monat=+faelle[0].datum.slice(5,7)-1;
  return {monat,jahr,faelle,warn}}

async function fpAusPdf(data){
  const lib=await loadPdfLib(),doc=await lib.getDocument({data,isEvalSupported:false,enableXfa:false}).promise,seiten=[];
  try{for(let p=1;p<=doc.numPages;p++){const pg=await doc.getPage(p);const tc=await pg.getTextContent();const an=await pg.getAnnotations();
    seiten.push({items:tc.items,links:an.filter(a=>a.url).map(a=>({url:a.url,rect:a.rect}))})}}finally{doc.destroy()}
  return fpParse(fpZeilen(seiten))}


/* ---------- Gespeicherter Plan ---------- */
let fallplan=typeof store!=='undefined'?store.get('kanzlei.fallplan',[]):[];
const fpSave=()=>store.set('kanzlei.fallplan',fallplan);
const fpZone=f=>{const g=(f.gebiet||'')+' '+(f.titel||'');return ['straf','zivil','oeff'].find(id=>zoneMap[id].kw.test(g))||(/kreditsicherung|bürgschaft/i.test(g)?'zivil':'')};
const fpTag=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fpTagText=s=>{const d=fpTag(s),n=Math.round((d-T0)/DAY);return n===0?'Heute':n===1?'Morgen':n===-1?'Gestern':d.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric'})};
/* Ein neues Heft ersetzt die Fälle derselben Monate; „Erledigt“ bleibt bei gleichen Fällen erhalten. */
function fpUebernehmen(neu){
  const monate=new Set(neu.map(f=>f.datum.slice(0,7))),alt=new Map(fallplan.map(f=>[f.id,f]));
  fallplan=[...fallplan.filter(f=>!monate.has(f.datum.slice(0,7))),...neu.map(f=>({...f,id:f.datum+'|'+f.nr+'|'+f.titel,erledigt:alt.get(f.datum+'|'+f.nr+'|'+f.titel)?.erledigt||null}))]
    .sort((a,b)=>a.datum.localeCompare(b.datum));
  fpSave()}
/* Für Banner und Info-Karte: offene Fälle heute, offene von früher, Fälle im Plan */
function fpZahlen(){const h=iso(T0);return {heute:fallplan.filter(f=>f.datum===h&&!f.erledigt).length,offen:fallplan.filter(f=>f.datum<h&&!f.erledigt).length,plan:fallplan.length}}
function fpOeffnen(u){
  if(!/^https:\/\//i.test(u||''))return toast('Nur https-Links lassen sich öffnen');
  if(T&&T.opener&&T.opener.openUrl)T.opener.openUrl(u).catch(()=>toast('Link ließ sich nicht öffnen'));else window.open(u,'_blank','noopener')}

/* ---------- Anzeige im Gericht ---------- */
let fpAuf=new Set(),fpVorschau=null,fpLaeuft=false;
// Links und Lösung erscheinen erst im aufgeklappten Fall; Adressen im Text werden zu Knöpfen
const FP_URL=/https?:\/\/[^\s<>"')\]]+/g;
const fpHost=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return 'Link'}};
function fpKarte(f,offen){
  const z=zoneMap[fpZone(f)],c=z?z.c:'#a8977a',i=fallplan.indexOf(f),auf=fpAuf.has(f.id);
  const extra=[];const ohne=v=>(v||'').replace(FP_URL,u=>{u=u.replace(/[.,;:]+$/,'');if(u!==f.link&&u!==f.loesung&&!extra.includes(u))extra.push(u);return '(Link unten)'}).replace(/\s{2,}/g,' ').trim();
  const t={worum:ohne(f.worum),schwer:ohne(f.schwer),hinweis:ohne(f.hinweis),ablauf:ohne(f.ablauf),buch:ohne(f.buch)};
  const zeile=(k,v)=>v?`<p><b>${k}</b> ${esc(v)}</p>`:'';
  const knoepfe=`<div class="pknoepfe">${f.link?`<button class="ghost" data-plink="${i}">Fall öffnen</button>`:''}${f.loesung||f.link?`<button class="ghost" data-ploes="${i}">Lösung zeigen</button>`:''}${extra.map(u=>`<button class="ghost" data-purl="${esc(u)}" title="${esc(u)}">${esc(fpHost(u))} öffnen</button>`).join('')}${auf?`<button class="${f.erledigt?'ghost':'act'}" data-perl="${i}">${f.erledigt?'Doch nicht erledigt':'Erledigt'}</button>`:''}</div>`;
  let h=`<div class="pfall${f.erledigt?' fertig':''}" style="--c:${c}"><button class="pk" data-pklick="${i}" aria-expanded="${auf}" title="Details zeigen"><span class="paz">${zIco(z?fpZone(f):"")}</span><span class="pkt"><small>${esc([f.gebiet,f.nr].filter(Boolean).join(" · "))}</small><strong>${esc(f.titel)}</strong>${f.quelle?`<span>${esc(f.quelle)}</span>`:''}</span><span class="pend">${f.erledigt?'<em class="pstempel">Erledigt</em>':''}<span class="pauf" data-pauf="${i}" title="Details" aria-hidden="true"><svg class="i pchev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></span></span></button>`;
  if(auf)h+=`<div class="pd">${t.worum?`<p>${esc(t.worum)}</p>`:''}${zeile('Schwerpunkte:',t.schwer)}${zeile('Hinweis:',t.hinweis)}${zeile('Ablauf:',t.ablauf)}${zeile('Aus deinen Büchern:',t.buch)}${knoepfe}</div>`;
  return h+'</div>'}
function fpPlanHtml(){
  if(fpVorschau)return fpVorschauHtml();
  const heute=iso(T0),bis=iso(addD(T0,4));
  const tH=fallplan.filter(f=>f.datum===heute),alt=fallplan.filter(f=>f.datum<heute&&!f.erledigt),bald=fallplan.filter(f=>f.datum>heute&&f.datum<=bis);
  // Überschrift wie bei den anderen Tagen (0.13.29), statt großer Zahl „1 Fall heute“
  let h=`<h4 class="ptag">Heute</h4>`;
  if(!fallplan.length)return `<p class="note">Noch kein Fallplan. Lies das Fallheft des Monats als PDF ein. Die App sortiert alle Fälle nach Tagen, du siehst vor dem Speichern eine Vorschau.</p>`;
  h+=tH.length?`<div class="pliste">${tH.map(f=>fpKarte(f,!f.erledigt)).join('')}</div>`:`<p class="note">Heute steht kein Fall an.</p>`;
  if(alt.length)h+=`<h4 class="ptag">Noch offen</h4><div class="pliste">${alt.map(f=>fpKarte(f)).join('')}</div>`;
  const tage=[...new Set(bald.map(f=>f.datum))];
  tage.forEach(d=>{h+=`<h4 class="ptag">${esc(fpTagText(d))}</h4><div class="pliste">${bald.filter(f=>f.datum===d).map(f=>fpKarte(f)).join('')}</div>`});
  if(!tage.length&&!alt.length&&!tH.length){const n=fallplan.find(f=>f.datum>heute);h+=n?`<p class="note">Der nächste Fall kommt ${esc(fpTagText(n.datum))}.</p>`:`<p class="note">Alle Fälle im Plan liegen hinter dir. Zeit fürs nächste Fallheft.</p>`}
  const erl=fallplan.filter(f=>f.erledigt).length;
  h+=`<p class="note pbilanz">${erl} von ${fallplan.length} Fällen erledigt · Plan bis ${fpTag(fallplan[fallplan.length-1].datum).toLocaleDateString('de-DE',{day:'numeric',month:'long'})}</p>`;
  return h}
function fpVorschauHtml(){
  const v=fpVorschau,an=v.faelle.filter(f=>f.an).length;
  let h=`<p class="gzahl"><b>${v.faelle.length}</b> Fälle gefunden</p><p class="note">Prüf kurz Datum und Titel. Was nicht passt, änderst du direkt hier oder wählst es ab.${fallplan.some(f=>v.faelle.some(n=>n.datum.slice(0,7)===f.datum.slice(0,7)))?' Der bisherige Plan für diesen Monat wird ersetzt, „Erledigt“ bleibt erhalten.':''}</p>`;
  if(v.warn.length)h+=`<p class="note pwarn">${v.warn.map(esc).join('<br>')}</p>`;
  h+='<div class="pvor">'+v.faelle.map((f,i)=>{const z=zoneMap[fpZone(f)];
    return `<div class="pv${f.an?'':' aus'}" style="--c:${z?z.c:'#a8977a'}"><label class="pvk"><input type="checkbox" data-van="${i}"${f.an?' checked':''} aria-label="${esc(f.titel)} übernehmen"></label><div class="pvf"><div class="pvz"><input type="date" data-vd="${i}" value="${esc(f.datum)}" aria-label="Datum"><small>${esc(f.nr)} · ${esc(f.gebiet)}</small></div><input data-vt="${i}" value="${esc(f.titel)}" aria-label="Titel"><details><summary>Links${f.link?'':' (fehlt)'}</summary><input data-vl="${i}" value="${esc(f.link)}" placeholder="Fall: https://…" aria-label="Link zum Fall"><input data-vs="${i}" value="${esc(f.loesung)}" placeholder="Lösung, falls eigener Link" aria-label="Link zur Lösung"></details></div></div>`}).join('')+'</div>';
  h+=`<div class="urteil pvknopf"><button class="act" id="pSpeich"${an?'':' disabled'}>${an} ${an===1?'Fall':'Fälle'} übernehmen</button><button class="ghost" id="pAbbr">Abbrechen</button></div>`;
  return h}
function fpBinden(){
  // Klick auf den Fall öffnet ihn, der Pfeil rechts klappt Hinweise, Lösung und „Erledigt“ auf (ohne Link klappt der ganze Fall auf)
  pb.querySelectorAll("[data-pklick]").forEach(b=>b.onclick=()=>{const f=fallplan[+b.dataset.pklick];// Klick klappt nur auf, öffnen geht über die Knöpfe unten
    fpAuf.has(f.id)?fpAuf.delete(f.id):fpAuf.add(f.id);gebNeu()});
  pb.querySelectorAll('[data-plink]').forEach(b=>b.onclick=()=>fpOeffnen(fallplan[+b.dataset.plink].link));
  pb.querySelectorAll('[data-purl]').forEach(b=>b.onclick=()=>fpOeffnen(b.dataset.purl));
  pb.querySelectorAll('[data-ploes]').forEach(b=>b.onclick=()=>{const f=fallplan[+b.dataset.ploes];fpOeffnen(f.loesung||f.link)});
  pb.querySelectorAll('[data-perl]').forEach(b=>b.onclick=()=>{const f=fallplan[+b.dataset.perl];f.erledigt=f.erledigt?null:iso(new Date());if(f.erledigt){markLearned();fpAuf.delete(f.id);toast('Fall erledigt')}fpSave();refreshAll()});
  const v=fpVorschau;if(v){
    const feld=(sel,k)=>pb.querySelectorAll(`[${sel}]`).forEach(e=>e.oninput=()=>{v.faelle[+e.getAttribute(sel)][k]=e.value.trim()});
    feld('data-vt','titel');feld('data-vl','link');feld('data-vs','loesung');
    pb.querySelectorAll('[data-vd]').forEach(e=>e.onchange=()=>{if(/^\d{4}-\d\d-\d\d$/.test(e.value))v.faelle[+e.dataset.vd].datum=e.value});
    pb.querySelectorAll('[data-van]').forEach(e=>e.onchange=()=>{v.faelle[+e.dataset.van].an=e.checked;gebNeu()});
    klick('pSpeich',()=>{const neu=v.faelle.filter(f=>f.an&&f.titel).map(({an,...f})=>f);fpUebernehmen(neu);fpVorschau=null;toast(`${neu.length} Fälle im Plan`);refreshAll();pb.scrollTop=0});
    klick('pAbbr',()=>{fpVorschau=null;gebNeu()})}
  klick('pLaden',()=>$('pDatei').click());
  const d=$('pDatei');if(d)d.onchange=async()=>{const file=d.files&&d.files[0];d.value='';if(!file)return;
    if(file.size>40*1048576)return toast('Das PDF ist zu groß');
    fpLaeuft=true;gebNeu();
    try{const r=await fpAusPdf(new Uint8Array(await file.arrayBuffer()));
      if(!r.faelle.length)toast('In diesem PDF habe ich keine Fälle gefunden');else fpVorschau={...r,faelle:r.faelle.map(f=>({...f,an:true}))}}
    catch(e){console.warn('Fallheft',e);toast('Das PDF ließ sich nicht lesen')}
    finally{fpLaeuft=false;if(gebOffen==='court'&&panelMode===gebNeu){gebNeu();pb.scrollTop=0}}}}
const fpFuss=()=>fpVorschau?'':`<button class="ghost" id="pLaden"${fpLaeuft?' disabled':''}>${fpLaeuft?'Lese Fallheft …':fallplan.length?"+ Neues Fallheft (PDF) hinzufügen":"+ Fallheft (PDF) hinzufügen"}</button><input type="file" id="pDatei" accept="application/pdf,.pdf" hidden>`;

if(typeof module!=='undefined')module.exports={fpZeilen,fpParse,fpSperr};

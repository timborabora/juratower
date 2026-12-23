/* ================= Auswertung ================= */
const figNotes=id=>notes.filter(n=>n.fig===id&&isAkte(n));
const figPdfs=id=>pdfs.filter(p=>p.fig===id&&(p.sem||curSem)===floor);
const zoneNotes=(zid,list=notes)=>list.filter(n=>zoneOfFig(n.fig)===zid);
// Lernstand in Prozent: Akten nach Status; hat ein Thema Anki-Karten, zählen die genauso viel wie seine Akten.
const pct=list=>{if(!list.length)return 0;let v=list.reduce((a,n)=>a+stInfo(n.status).v,0),w=list.length;
  if(typeof ankiOk!=='undefined'&&ankiOk){const per={};list.forEach(n=>{if(n.sem===curSem&&n.fig&&n.fig!=='sek')per[n.fig]=(per[n.fig]||0)+1});
    for(const f in per){const a=ankiFig[f];if(a&&a.n){v+=a.v/a.n*per[f];w+=per[f]}}}
  return Math.round(v/w*100)};
const isDue=n=>n.status!=='neu'&&(!n.rep||daysTo(n.rep)<=-14);
const todayEv=()=>EV.filter(e=>sod(e.start).getTime()===T0.getTime());
const lernHours=(zid,a,b)=>EV.filter(e=>(e.kind==='lern'||e.kind==='anki')&&(!zid||e.zone===zid)&&e.start>=a&&e.start<b).reduce((s,e)=>s+(e.end-e.start)/36e5,0);
const semPdfs=i=>pdfs.filter(p=>(p.sem||curSem)===i);

function refreshLabels(){
  const now=new Date(),tev=floor===curSem?todayEv():[];
  FIGS.forEach(f=>{
    const n=figNotes(f.id).length;let st,today=false,title=f.name;
    const te=tev.find(e=>e.fig===f.id&&e.end>=now&&e.kind!=='exam');
    title=personName(f.id);
    if(f.id==='sek'){st=n?`Sekretariat · ${n} offen`:'Sekretariat'}
    else if(f.id==='chef'){st='Kanzleichef · Abfrage'}
    else if(te){st=`${f.name} · heute ${fTime(te.start)}`;today=true}
    else{const sk=figPdfs(f.id).length;st=n?`${f.name} · ${pct(figNotes(f.id))} %`:sk?`${f.name} · ${sk} Skript${sk===1?'':'e'}`:`${f.name} · leer`}
    if(!f.special&&floor===curSem&&dueFig[f.id])st+=` · ${dueFig[f.id]} Karten`;
    const ico=f.id==='sek'?'<svg class="i" viewBox="0 0 24 24"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>':f.id==='chef'?'<svg class="i" viewBox="0 0 24 24"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg>':'';
    const short=f.special?title:nachname(title);
    const hov=f.special?title:n?`${short} ${pct(figNotes(f.id))} %`:short;
    f.el.innerHTML=`${ico}<b>${esc(short)}</b><span>${esc(hov)}</span>`;f.el.title=`${title} · ${st}`;f.el.setAttribute('aria-label',f.el.title);
    f.el.classList.toggle('today',today);f.el.classList.toggle('idle',!f.special&&!n&&!today);
    const load=n+(floor===curSem?Math.ceil((dueFig[f.id]||0)/8):0);(f.pile||[]).forEach((s,k)=>s.visible=k<Math.min(6,Math.ceil(load/2)));
  });
  coreEl.style.display='none';
  LAW.forEach((z,i)=>{const ex=floor===curSem?exams().find(e=>e.zone===z.id):null;z.examSoon=!!ex&&daysTo(ex.start)<=14;
    const pc=pct(zoneNotes(z.id));z.pc=pc;if(typeof bodenProzent==='function')bodenProzent(z);
    const fr=Math.max(pc/100,.001);z.bar.scale.x=fr;z.bar.position.x=z.barX0+z.barL*fr/2;z.bar.visible=pc>0});
  refreshExamDisplay();
}

function refreshExamDisplay(){calHead.material.color.set(exams().length&&daysTo(exams()[0].start)<=14?themeColors().a:0x8592ff)}

/* ================= Zeitstrahl ================= */
/* Die Zeitleiste zeichnet jetzt React (web/src/features/topbar). Hier werden nur ihre Daten
   bereitgestellt; Klicks kommen über window.legacy.goFloor zurück. */
function renderTimeline(){
  const items=[];for(let i=1;i<=FLOORS;i++){const lk=i>curSem,ns=notesAll.filter(n=>n.sem===i),ex=EV.some(e=>e.kind==='exam'&&e.sem===i&&e.start>=T0);
    const sub=lk?`ab ${semStart(i).toLocaleDateString('de-DE',{month:'short',year:'numeric'})}`:(ns.length?pct(ns)+' % gelernt':'noch leer');
    items.push({n:i,label:semLabel(i),title:`${i}. Semester · ${semLabel(i)} · ${sub}`,past:i<curSem,cur:i===curSem,lock:lk,pct:!lk&&ns.length?pct(ns):null,exam:ex})}
  window.__jtTL={floor,items};dispatchEvent(new CustomEvent('jt:timeline',{detail:window.__jtTL}));
}

/* ================= HUD ================= */
let lastTick=null;
function renderHud(){
  const el=$('next'),ex=exams()[0];
  if(!ex)el.innerHTML='<h3>Nächste Klausur</h3><p style="margin:0;font-size:14px">Keine Klausur eingetragen.</p>';
  else{const d=daysTo(ex.start);
    el.innerHTML=`<h3>Nächste Klausur</h3><div class="big"><span id="tick">${d<=0?'Heute':d}</span>${d>0?` <small>${d===1?'Tag':'Tage'}</small>`:''}</div><div class="what">${esc(ex.title)}</div><div class="when">${esc(fDate(ex.start))}, ${esc(fTime(ex.start))} Uhr</div>`;
    if(d>0&&!reduce&&lastTick!==d){lastTick=d;const t0=performance.now(),el2=$('tick');const st=now=>{const k=Math.min(1,(now-t0)/700),v=Math.round(d*(1-(1-k)**3));if(el2)el2.textContent=v;if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st)}}
  {const a=semStart(curSem),b=semStart(curSem+1),now=new Date(),tot=b-a,done=Math.max(0,Math.min(1,(now-a)/tot)),left=Math.max(0,Math.ceil((b-now)/864e5));
   el.insertAdjacentHTML('beforeend',`<div class="semp"><div class="sp1"><span>${curSem}. Semester · ${esc(semLabel(curSem))}</span><b>${Math.round(done*100)} %</b></div><div class="spbar"><i style="width:${(done*100).toFixed(1)}%"></i></div><div class="sp2">noch ${left} ${left===1?'Tag':'Tage'} bis ${esc(b.toLocaleDateString('de-DE',{day:'numeric',month:'long'}))}</div></div>`)}
  // Die Karte „Lernstand“ zeichnet React (web/src/features/today/LearnCard). Hier nur die Daten.
  const m0=monday(T0);
  window.__jtLearn={locked:!!locked,isCur:floor===curSem,floor,
    zones:LAW.filter(z=>zoneOn(z.id)).map(z=>{const zn=zoneNotes(z.id),c=s=>zn.filter(n=>n.status===s).length;
      return {id:z.id,name:z.name,c:z.c,pct:pct(zn),n:zn.length,sitzt:c('sitzt'),gelernt:c('gelernt'),gelesen:c('gelesen'),due:ankiOk&&floor===curSem?(dueZone[z.id]||0):0}}),
    hours:floor===curSem?{act:actualHours(m0,addD(m0,7)),goal:lernHours(null,m0,addD(m0,7))}:null};
  dispatchEvent(new CustomEvent('jt:learn',{detail:window.__jtLearn}));
  renderSide();
}
$('next').onclick=()=>{const ex=exams()[0];if(ex){goFloor(ex.sem);openSek('termine')}};

const nm=()=>(typeof cfg!=='undefined'&&cfg.name)||'Nina';
const officeName=()=>(cfg&&cfg.office)||nm()+(/s$/i.test(nm())?'’':'s')+' Kanzlei';
// Oben links nur der Name der Kanzlei; das Semester steht in der Zeitleiste und auf der LED-Wand
// Links oben (0.13.33): Begrüßung nach Tageszeit mit dem Namen aus den Einstellungen, daneben das Datum
function applyCrumb(){const now=new Date(),h=now.getHours(),gruss=h>=5&&h<11?'Guten Morgen':h>=11&&h<17?'Guten Mittag':'Guten Abend';
  const d=now.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});
  $('crumb').innerHTML=`<b>${esc(gruss)}, ${esc(nm())}</b><span>${esc(d)}</span>`}
setInterval(()=>{if(document.visibilityState==='visible')applyCrumb()},60000);
function renderSide(){
  applyCrumb();
  const post=notesAll.filter(n=>n.sem===curSem&&n.fig==='sek').length,dueN=notesAll.filter(isDue).length;
  // Die Karten „Heute“ und „Wackelig“ zeichnet React (web/src/features/today). Hier nur die Daten.
  const sN=typeof streak==='function'?streak():0,did=d=>(typeof learnDays!=='undefined'&&learnDays.has(d))||(typeof reviewsByDay!=='undefined'&&reviewsByDay.some(r=>r[0]===d&&r[1]>0))||(typeof sessions!=='undefined'&&sessions.some(s=>iso(new Date(s.start))===d));
  const ex=exams()[0],zc={};LAW.forEach(z=>zc[z.id]={name:z.name,c:z.c});
  window.__jtHud={name:nm(),sample:!!sampleNotes,demo:!!sampleNotes&&!cfg.vault&&!hasNotion(),locked:!!locked,
    streak:{n:sN,today:did(iso(new Date())),week:[...Array(7)].map((_,i)=>{const dt=addD(T0,i-6);return {on:did(iso(dt)),today:i===6,label:dt.toLocaleDateString('de-DE',{weekday:'short'})}})},
    ankiOk:!!ankiOk,ankiDue:ankiOk?ankiDueTotal():0,
    due:notesAll.filter(isDue).sort((a,b)=>(a.rep||0)-(b.rep||0)).slice(0,6).map(n=>({title:n.title,zone:zoneOfFig(n.fig),days:n.rep?-daysTo(n.rep):null})),
    fplan:typeof fpZahlen==='function'?fpZahlen():null,weak:weakTopics(),pdfs:pdfs.length,office:officeName(),overall:pct(notesAll.filter(n=>n.sem<=curSem)),dueN:notesAll.filter(isDue).length,
    sem:(()=>{const sa=semStart(curSem),sb=semStart(curSem+1),now=new Date();return {n:curSem,view:floor,label:semLabel(floor),curLabel:semLabel(curSem),pct:Math.round(Math.max(0,Math.min(1,(now-sa)/(sb-sa)))*100),left:Math.max(0,Math.ceil((sb-now)/864e5))}})(),
    examOpen:ex&&ex.zone?examNotes(ex).filter(n=>n.status!=='sitzt').length:null,
    examDate:ex?fDate(ex.start):null,exam:ex?{title:ex.title,days:daysTo(ex.start),zone:ex.zone||null}:null,
    // Für „Heute“: heutige Termine aus dem Kalender, bei denen es ums Lernen, ein Rechtsgebiet oder eine Vorlesung geht
    today:EV.filter(e=>iso(e.start)===iso(new Date())&&e.kind!=='exam'&&(e.kind==='lern'||e.kind==='anki'||e.kind==='vl'||e.zone)).map(e=>({title:e.title,kind:e.kind,start:+e.start,end:+e.end,zone:e.zone||null,fig:e.fig||null})),
    chef:chefName(),sek:personName('sek'),post,zones:zc,...(typeof gebaeudeWerte==='function'?gebaeudeWerte():{})};
  dispatchEvent(new CustomEvent('jt:hud',{detail:window.__jtHud}));
}
/* Wackelige Themen: Akten, bei denen sich Abfragen am meisten lohnt. Punkte für: lange nicht wiederholt, unsicherer Lernstand, aktuelles Semester und eine nahe
   Klausur im selben Rechtsgebiet. Liefert die fünf mit den meisten Punkten und die Gründe. */
function weakTopics(){const ex=exams()[0],exZ=ex&&ex.zone&&daysTo(ex.start)<=30?ex.zone:null,SW={neu:2,gelesen:1.5,gelernt:1,sitzt:0};
  return notesAll.filter(n=>n.sem<=curSem&&n.fig!=='sek').map(n=>{
    const z=zoneOfFig(n.fig),od=n.rep?-daysTo(n.rep):null,why=[];
    let sc=SW[n.status]??1;
    if(isDue(n)){sc+=Math.min(3,(od||28)/14);why.push(od?`seit ${od} ${od===1?'Tag':'Tagen'} nicht wiederholt`:'noch nie wiederholt')}
    if(n.status==='neu')why.push('noch neu');
    if(n.sem===curSem)sc+=.5;
    if(exZ&&z===exZ){sc+=1.5;why.push(daysTo(ex.start)<=0?'Klausur heute':`Klausur in ${daysTo(ex.start)} ${daysTo(ex.start)===1?'Tag':'Tagen'}`)}
    return {title:n.title,zone:z,score:Math.round(sc*10)/10,why}}).filter(x=>x.score>=2.5&&x.why.length).sort((a,b)=>b.score-a.score).slice(0,5)}
function setNav(){}
function updateStats(){$('stats').textContent=`${notesAll.length} Notizen · ${pdfs.length} PDFs · ${exams().length} Klausuren offen`+(sampleNotes?' · Beispieldaten':'')}
function refreshAll(){EV=allEvents();updateStats();refreshLabels();renderHud();renderTimeline();if(view==='cal')renderWeek();if(panelMode)panelMode()}

/* ================= Etagen wechseln ================= */
function applyFloor(){
  locked=floor>curSem;notes=locked?[]:notesAll.filter(n=>n.sem===floor);
  furn.visible=!locked;site.visible=locked;
  FIGS.forEach(f=>f.el.style.display=locked?'none':'');coreEl.style.display='none';
  $('veil').classList.toggle('show',locked);
  if(locked){const d=semStart(floor);$('vt').textContent=`Etage ${floor} ist im Bau`;$('vp').textContent=`Ab ${fLong(d)}`}
  $('ftitle').innerHTML='';applyCrumb();
  applyZonesOn();buildTower(floor);refreshAll();applyStreak();
}
function applyZonesOn(){
  LAW.forEach((z,i)=>{const on=zoneOn(z.id);z.off=!on;zonePaint(z,on);
    z.bar.userData.off=!on;if(!on)z.bar.visible=false;z.barTrack.userData.off=!on;z.barTrack.visible=on;
    let k=0;
    FIGS.filter(f=>f.zone===z.id).forEach(f=>{const vis=on&&figInSem(f,floor)&&k<MAX_PER_ZONE;f.g.visible=vis;f.g.userData.off=!vis;f.el.style.display=(locked||!vis)?'none':'';f.hidden=!vis;
      if(vis){seatFig(f,k++);if(f.g.userData.b)f.g.userData.b.d=(3*.17+Math.hypot(f.pos.x,f.pos.z)/21*.2)*.78}})});
  if(hoverZone&&!zoneOn(hoverZone))hoverZone=null;dirtyShadow();poke()}
let switching=false;
const clamp01=x=>Math.max(0,Math.min(1,x)),easeBack=x=>{const c=1.5;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)},easeIO=x=>x<.5?4*x*x*x:1-(-2*x+2)**3/2;
const tween=(dur,fn)=>new Promise(r=>{const t0=performance.now(),st=now=>{const k=Math.min(1,(now-t0)/dur);fn(k);k<1?requestAnimationFrame(st):r()};requestAnimationFrame(st)});
// Baut die Einrichtung gestaffelt auf (p von 0 nach 1) oder ab: erst Böden, dann Wände, Möbel, zuletzt die Personen
function setBuild(p,out){dirtyShadow();poke();(furn.visible?furn:site).children.forEach(c=>{if(c.isLight)return;if(c.userData.nob){c.visible=p>.55&&!c.userData.off;return}let b=c.userData.b;
  if(!b){const layer=c.userData.layer!==undefined?c.userData.layer:c.isGroup?(c.userData.fig?3:2):(c.position.y<.13?0:1);b=c.userData.b={y:c.position.y,s:c.scale.clone(),d:(layer*.17+Math.hypot(c.position.x,c.position.z)/21*.2)*.78,layer}}
  const l=clamp01((p-b.d)/.4),e=out?l*l:(b.layer?easeBack(l):easeIO(l)),k=Math.max(e,.0001);c.visible=l>0&&!c.userData.off;
  if(b.layer===0)c.scale.set(b.s.x*k,b.s.y,b.s.z*k);
  else if(b.layer===1){c.scale.set(b.s.x,b.s.y*k,b.s.z);c.position.y=b.y*k}
  else{c.scale.copy(b.s).multiplyScalar(k);c.position.y=b.y+(1-Math.min(e,1))*2.2}})}
// Schiebt c neue Etagen unter der obersten heraus (g von 0 bis 4c) oder fährt sie wieder ein
function towerPose(c,g){dirtyShadow();poke();towerFloors.forEach((fl,i)=>{const k=i+1;
  if(k<=c){fl.scale.y=Math.max(clamp01((g-4*(k-1))/4),.0001);fl.position.y=-.5-Math.min(g,4*(k-1))}else{fl.scale.y=1;fl.position.y=baseY(k)+4*c-g}});
  baseG.position.y=baseY(towerFloors.length+1)+4*c-g;
  // Boden (und alles darauf) bleibt am Sockel: der Eingang steht immer gleich auf dem Boden
  ground.position.y=bodenY(baseG.position.y);if(typeof placeDistrict==='function')placeDistrict()}
/* Klicks während eines Etagenwechsels werden vorgemerkt: danach geht es zur zuletzt
   gewählten Etage weiter, statt den Klick zu verwerfen. */
let floorQueue=null;
async function goFloor(n){
  if(switching){floorQueue=n;return}
  if(n===floor)return;
  closePanel();
  if(reduce){floor=n;applyFloor();return}
  switching=true;labelsEl.style.opacity=0;$('veil').classList.remove('show');
  const diff=n-floor,c=Math.min(Math.abs(diff),3),dur=360+150*c;
  await tween(520,k=>setBuild(1-k,true));
  if(diff<0){await tween(dur,k=>towerPose(c,4*c*(1-easeIO(k))));floor=n;applyFloor()}
  else{floor=n;applyFloor();setBuild(0);towerPose(c,0);$('veil').classList.remove('show');await tween(dur,k=>towerPose(c,4*c*easeIO(k)))}
  $('veil').classList.remove('show');setBuild(0);towerPose(0,0);
  await tween(950,k=>setBuild(k));
  setBuild(1);$('veil').classList.toggle('show',locked);labelsEl.style.opacity=1;switching=false;
  if(floorQueue!=null){const q=floorQueue;floorQueue=null;if(q!==floor)return goFloor(q)}
}

/* ================= Kamera & Eingabe ================= */
function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;const a=w/h,s=w<700?FR*1.3:FR,sh=0;
  cam.left=-s*a/2-sh;cam.right=s*a/2-sh;cam.top=s/2;cam.bottom=-s/2;cam.zoom=Math.max(cam.zoom,zoomMin());applyShift(w,h);renderer.setSize(w,h);const pr=renderer.getPixelRatio();composer.setPixelRatio(pr);composer.setSize(w,h);fxaa.material.uniforms.resolution.value.set(1/(w*pr),1/(h*pr))}
/* Verschiebung der Bildmitte (Pixel). Seit 0.13.26 nicht mehr an das Panel gekoppelt:
   die angeklickte Person steht mittig im Bild. */
let viewShift=0,shiftAnim=0;
function applyShift(w=stage.clientWidth,h=stage.clientHeight){if(viewShift>.5)cam.setViewOffset(w,h,-viewShift,0,w,h);else cam.clearViewOffset();cam.updateProjectionMatrix()}
function panelShiftTo(px){const from=viewShift,t0=performance.now(),dur=reduce?0:380;cancelAnimationFrame(shiftAnim);
  const step=now=>{const k=dur?Math.min(1,(now-t0)/dur):1,e=1-(1-k)**3;viewShift=from+(px-from)*e;applyShift();poke();if(k<1)shiftAnim=requestAnimationFrame(step)};shiftAnim=requestAnimationFrame(step)}
let quality=Math.min(devicePixelRatio,2),slowFrames=0;
function adaptQuality(ms){if(ms>30)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
  if(slowFrames>45&&quality>1){quality=Math.max(1,quality-.5);slowFrames=0;renderer.setPixelRatio(quality);resize()}}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();placeCam();
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();let down=null,moved=0,hoverZone=null;
const groundPl=new THREE.Plane(new THREE.Vector3(0,1,0),0),hitP=new THREE.Vector3();
function zoneAt(cx,cy){const rc=renderer.domElement.getBoundingClientRect();mv.set((cx-rc.left)/rc.width*2-1,-(cy-rc.top)/rc.height*2+1);ray.setFromCamera(mv,cam);
  groundPl.constant=-topF.position.y;if(!ray.ray.intersectPlane(groundPl,hitP))return null;const z=ZONES.find(z=>Math.abs(hitP.x-z.x*WS)<6*WS&&Math.abs(hitP.z-z.z*WS)<6*WS);return z&&!z.off?z.id:null}
// Hover: verlässt der Zeiger den Raum, verschwinden die Schilder sofort (ohne Verzögerung)
function setHover(h){if(h!==hoverZone){hoverZone=h;poke()}}
/* Person unter dem Zeiger (0.13.33): Person und Schreibtisch werden leicht heller, das Schild bekommt
   die Farbe der Person und zeigt den ganzen Namen. Gilt auch für Sekretariat und Anwalt. */
let hovFig=null;const hovMats=new Map();
function hovMat(m){if(Array.isArray(m))return m.map(hovMat);if(!m.emissive)return m;let c=hovMats.get(m);
  if(!c){c=m.clone();c.emissive=m.emissive.clone().add(new THREE.Color(.11,.11,.11));hovMats.set(m,c)}return c}
function setFigHover(id){if(id===hovFig)return;const alt=FIGS.find(f=>f.id===hovFig);
  if(alt){alt.g.traverse(o=>{if(o.userData.matHov){o.material=o.userData.matHov;delete o.userData.matHov}});alt.el.classList.remove('hov')}
  hovFig=id;const f=FIGS.find(f=>f.id===id);
  if(f){f.g.traverse(o=>{if(o.isMesh&&o!==f.sel&&!o.userData.matHov){const m=hovMat(o.material);if(m!==o.material){o.userData.matHov=o.material;o.material=m}}});f.el.classList.add('hov')}
  shadowDirty=true;poke()}
const zeigbar=o=>{while(o){if(!o.visible)return false;o=o.parent}return true};
function figAt(x,y){const rc=renderer.domElement.getBoundingClientRect();mv.set((x-rc.left)/rc.width*2-1,-(y-rc.top)/rc.height*2+1);
  ray.setFromCamera(mv,cam);const hit=ray.intersectObjects([furn],true).find(h=>(h.object.userData.fig||h.object.userData.core)&&zeigbar(h.object));
  return hit&&hit.object.userData.fig||null}
stage.addEventListener('pointermove',e=>{if(down||locked||switching)return;
  // Über einem Schild: dessen Person gilt als überfahren, der Raum bleibt hervorgehoben
  if(e.target!==renderer.domElement){const lb=e.target.closest&&e.target.closest('.lb');if(lb){const f=FIGS.find(f=>f.el===lb);setFigHover(f?f.id:null);return}setHover(null);setFigHover(null);return}
  const fig=figAt(e.clientX,e.clientY);setFigHover(fig);
  const h=zoneAt(e.clientX,e.clientY);setHover(h);
  const dA=!h&&!fig&&typeof districtAt==='function'?districtAt(e.clientX,e.clientY):null;
  // Über der Kanzlei selbst keine Info-Karte mehr (0.13.24), nur über den Gebäuden drumherum
  stage.style.cursor=fig||h||dA?'pointer':'';hoverInfo(dA,e.clientX,e.clientY)});
/* Info-Karte beim Überfahren von Gebäuden (React, web/src/features/world/HoverCard) */
let hoverAct=null;function hoverInfo(act,x,y){if(act!==hoverAct||act){hoverAct=act;dispatchEvent(new CustomEvent('jt:hover',{detail:act?{act,x,y}:null}))}}
stage.addEventListener('pointerleave',()=>{setHover(null);setFigHover(null);hoverInfo(null)});
['pointermove','pointerdown','wheel'].forEach(ev=>stage.addEventListener(ev,poke,{passive:true}));
stage.addEventListener('pointerdown',e=>{if(e.target!==renderer.domElement)return;hoverInfo(null);down={x:e.clientX,y:e.clientY};moved=0;stage.setPointerCapture(e.pointerId)});
stage.addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;moved+=Math.abs(dx)+Math.abs(dy);down={x:e.clientX,y:e.clientY};
  if(moved>4){stage.classList.add('drag');const u=(cam.top-cam.bottom)/cam.zoom/stage.clientHeight;
    const r=new THREE.Vector3().setFromMatrixColumn(cam.matrix,0),up=new THREE.Vector3().setFromMatrixColumn(cam.matrix,1);
    target.addScaledVector(r,-dx*u).addScaledVector(up,dy*u);clampTarget();placeCam()}});
stage.addEventListener('pointerup',e=>{if(!down)return;stage.classList.remove('drag');
  if(moved<=4&&!locked){const rc=renderer.domElement.getBoundingClientRect();mv.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
    ray.setFromCamera(mv,cam);const hit=ray.intersectObjects([furn],true).find(h=>(h.object.userData.fig||h.object.userData.core)&&zeigbar(h.object));
    const dAct=!hit&&typeof districtAt==='function'?districtAt(e.clientX,e.clientY):null;
    if(hit)hit.object.userData.fig?openFig(hit.object.userData.fig):openVault();
    else if(dAct)districtClick(dAct);
    else{const zid=zoneAt(e.clientX,e.clientY),z=zid&&zoneMap[zid];if(z&&zid!=='chef'){select(null);focused='zone:'+zid;flyTo(new THREE.Vector3(z.x*WS,.6,z.z*WS),2.1);openZone(zid)}else{if($('ctx').classList.contains('detail'))closePanel();if(focused){focused=null;flyTo(HOME_T,1)}}}}
  down=null});
stage.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomBy(e.deltaY<0?1.08:1/1.08)},{passive:false});
function zoomBy(k){poke();cam.zoom=Math.min(3.5,Math.max(zoomMin(),cam.zoom*k));cam.updateProjectionMatrix();clampTarget();placeCam()}
/* Verschieben begrenzen: Der Punkt in der Bildmitte bleibt auf der Insel, weit herausgezoomt weiter innen.
   Die Brücken enden 865 m vor der Mitte. Seitlich ist davon höchstens 440 m plus die Verschiebung zu sehen,
   deshalb liegt das Ende in jeder Fenstergröße außerhalb des Bildes. */
const camF=new THREE.Vector3();
function zoomMin(){return Math.max(.18,(cam.right-cam.left)/880)}
function clampTarget(){camF.copy(camOff).normalize();
  const hh=(cam.top-cam.bottom)/2/cam.zoom,t=(target.y-ground.position.y)/camF.y,x=target.x-camF.x*t,z=target.z-camF.z*t,L=Math.min(108,Math.max(50,120-.4*hh)),c=v=>Math.min(L,Math.max(-L,v));
  target.x+=c(x)-x;target.z+=c(z)-z}


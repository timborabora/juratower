/* ================= Auswertung ================= */
const figNotes=id=>notes.filter(n=>n.fig===id&&isAkte(n));
const figPdfs=id=>pdfs.filter(p=>p.fig===id&&(p.sem||curSem)===floor);
const zoneNotes=(zid,list=notes)=>list.filter(n=>zoneOfFig(n.fig)===zid);
const pct=list=>list.length?Math.round(list.reduce((a,n)=>a+stInfo(n.status).v,0)/list.length*100):0;
const isDue=n=>n.status!=='neu'&&(!n.rep||daysTo(n.rep)<=-14);
const todayEv=()=>EV.filter(e=>sod(e.start).getTime()===T0.getTime());
const lernHours=(zid,a,b)=>EV.filter(e=>(e.kind==='lern'||e.kind==='anki')&&(!zid||e.zone===zid)&&e.start>=a&&e.start<b).reduce((s,e)=>s+(e.end-e.start)/36e5,0);
const semPdfs=i=>pdfs.filter(p=>(p.sem||curSem)===i);

function refreshLabels(){if(typeof applyTiers==='function'&&typeof TIERS!=='undefined')setTimeout(applyTiers,0);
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
    const short=f.special?title:title.split(' ')[0];
    f.el.innerHTML=`${ico}<b>${esc(short)}</b><span>${esc(st)}</span>`;f.el.title=`${title} · ${st}`;
    f.el.classList.toggle('today',today);f.el.classList.toggle('idle',!f.special&&!n&&!today);
    const load=n+(floor===curSem?Math.ceil((dueFig[f.id]||0)/8):0);(f.pile||[]).forEach((s,k)=>s.visible=k<Math.min(6,Math.ceil(load/2)));
  });
  coreEl.style.display='none';
  LAW.forEach((z,i)=>{const ex=floor===curSem?exams().find(e=>e.zone===z.id):null;z.examSoon=!!ex&&daysTo(ex.start)<=14;
    const pc=pct(zoneNotes(z.id));zEls[i].innerHTML=`<b>${esc(z.name)}</b><span>${pc} %</span>${ex?`<em>Klausur in ${daysTo(ex.start)} T.</em>`:''}`;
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
  $('lsTitle').textContent='Lernstand';
  const m0=monday(T0);
  $('progress').innerHTML=locked?'<p style="margin:0;font-size:13px;color:var(--mute)">Noch im Bau.</p>':LAW.filter(z=>zoneOn(z.id)).map(z=>{const zn=zoneNotes(z.id),c=s=>zn.filter(n=>n.status===s).length;
    return `<div class="zrow" style="--c:${z.c}"><div class="top"><span>${esc(z.name)}${ankiOk&&floor===curSem&&dueZone[z.id]?` <small style="color:var(--mute)">· ${dueZone[z.id]} Karten</small>`:''}</span><span>${pct(zn)} %</span></div><div class="stk">${STATUS.slice(0,3).map(s=>`<i style="width:${zn.length?c(s.k)/zn.length*100:0}%;background:${s.c}"></i>`).join('')}</div></div>`}).join('')+

    (floor===curSem?`<p style="margin:10px 0 0;font-size:12.5px;color:var(--mute)">${fNum(actualHours(m0,addD(m0,7)))} von ${fNum(lernHours(null,m0,addD(m0,7)))} h diese Woche</p>`:'');
  renderSide();
}
document.addEventListener('click',e=>{if(e.target.id==='hudF'){e.preventDefault();openTrain('fehler')}});
$('next').onclick=()=>{const ex=exams()[0];if(ex){goFloor(ex.sem);openSek('termine')}};

const nm=()=>(typeof cfg!=='undefined'&&cfg.name)||'Nina';
const officeName=()=>(cfg&&cfg.office)||nm()+(/s$/i.test(nm())?'’':'s')+' Kanzlei';
// Oben links nur der Name der Kanzlei; das Semester steht in der Zeitleiste und auf der LED-Wand
function applyCrumb(){$('crumb').innerHTML=`<b>${esc(officeName())}</b>`}
function renderSide(){
  applyCrumb();
  const post=notesAll.filter(n=>n.sem===curSem&&n.fig==='sek').length,dueN=notesAll.filter(isDue).length;
  // Die Karten „Heute“ und „Wackelig“ zeichnet React (web/src/features/today). Hier nur die Daten.
  const sN=typeof streak==='function'?streak():0,did=d=>(typeof learnDays!=='undefined'&&learnDays.has(d))||(typeof reviewsByDay!=='undefined'&&reviewsByDay.some(r=>r[0]===d&&r[1]>0))||(typeof sessions!=='undefined'&&sessions.some(s=>iso(new Date(s.start))===d));
  const ex=exams()[0],zc={};LAW.forEach(z=>zc[z.id]={name:z.name,c:z.c});
  window.__jtHud={name:nm(),sample:!!sampleNotes,locked:!!locked,
    streak:{n:sN,today:did(iso(new Date())),week:[...Array(7)].map((_,i)=>{const dt=addD(T0,i-6);return {on:did(iso(dt)),today:i===6,label:dt.toLocaleDateString('de-DE',{weekday:'short'})}})},
    ankiOk:!!ankiOk,ankiDue:ankiOk?ankiDueTotal():0,
    due:notesAll.filter(isDue).sort((a,b)=>(a.rep||0)-(b.rep||0)).slice(0,6).map(n=>({title:n.title,zone:zoneOfFig(n.fig),days:n.rep?-daysTo(n.rep):null})),
    fehler:fehler.length,weak:weakTopics(),pdfs:pdfs.length,office:officeName(),overall:pct(notesAll.filter(n=>n.sem<=curSem)),dueN:notesAll.filter(isDue).length,
    sem:(()=>{const sa=semStart(curSem),sb=semStart(curSem+1),now=new Date();return {n:curSem,view:floor,label:semLabel(floor),curLabel:semLabel(curSem),pct:Math.round(Math.max(0,Math.min(1,(now-sa)/(sb-sa)))*100),left:Math.max(0,Math.ceil((sb-now)/864e5))}})(),
    examOpen:ex&&ex.zone?notesAll.filter(n=>n.sem===ex.sem&&zoneOfFig(n.fig)===ex.zone&&n.status!=='sitzt').length:null,
    examDate:ex?fDate(ex.start):null,exam:ex?{title:ex.title,days:daysTo(ex.start),zone:ex.zone||null}:null,
    chef:chefName(),sek:personName('sek'),post,zones:zc};
  dispatchEvent(new CustomEvent('jt:hud',{detail:window.__jtHud}));
}
/* Wackelige Themen: Akten, bei denen sich Abfragen am meisten lohnt. Punkte für Fehler in der
   Fehlerakte, lange nicht wiederholt, unsicherer Lernstand, aktuelles Semester und eine nahe
   Klausur im selben Rechtsgebiet. Liefert die fünf mit den meisten Punkten und die Gründe. */
function weakTopics(){const ex=exams()[0],exZ=ex&&ex.zone&&daysTo(ex.start)<=30?ex.zone:null,SW={neu:2,gelesen:1.5,gelernt:1,sitzt:0};
  return notesAll.filter(n=>n.sem<=curSem&&n.fig!=='sek').map(n=>{
    const fe=fehler.filter(f=>f.note===n.title).reduce((a,f)=>a+(f.n||1),0),z=zoneOfFig(n.fig),od=n.rep?-daysTo(n.rep):null,why=[];
    let sc=SW[n.status]??1;
    if(fe){sc+=3*fe;why.push(fe===1?'einmal danebengelegen':fe+'-mal danebengelegen')}
    if(isDue(n)){sc+=Math.min(3,(od||28)/14);why.push(od?`seit ${od} Tagen nicht wiederholt`:'noch nie wiederholt')}
    if(n.status==='neu')why.push('noch neu');
    if(n.sem===curSem)sc+=.5;
    if(exZ&&z===exZ){sc+=1.5;why.push(`Klausur in ${daysTo(ex.start)} Tagen`)}
    return {title:n.title,zone:z,score:Math.round(sc*10)/10,why}}).filter(x=>x.score>=2.5&&x.why.length).sort((a,b)=>b.score-a.score).slice(0,5)}
function setNav(){}
function updateStats(){$('stats').textContent=`${notesAll.length} Notizen · ${pdfs.length} PDFs · ${exams().length} Klausuren offen`+(sampleNotes?' · Beispieldaten':'')}
function refreshAll(){EV=allEvents();updateStats();refreshLabels();renderHud();renderTimeline();if(view==='cal')renderWeek();if(panelMode)panelMode()}

/* ================= Etagen wechseln ================= */
function applyFloor(){
  locked=floor>curSem;notes=locked?[]:notesAll.filter(n=>n.sem===floor);
  furn.visible=!locked;site.visible=locked;
  FIGS.forEach(f=>f.el.style.display=locked?'none':'');zEls.forEach(e=>e.style.display=locked?'none':'');coreEl.style.display='none';
  $('veil').classList.toggle('show',locked);
  if(locked){const d=semStart(floor);$('vt').textContent=`Etage ${floor} ist im Bau`;$('vp').textContent=`Ab ${fLong(d)}`}
  $('ftitle').innerHTML='';applyCrumb();
  applyZonesOn();buildTower(floor);refreshAll();applyStreak();
}
function applyZonesOn(){const grey=new THREE.Color(0xdedbd6);
  LAW.forEach((z,i)=>{const on=zoneOn(z.id);z.off=!on;z.floorBase=z.floorBase||z.floorMat.color.clone();z.floorMat.color.copy(on?z.floorBase:grey);if(z.carpetMat){z.carpetBase=z.carpetBase||z.carpetMat.color.clone();z.carpetMat.color.copy(on?z.carpetBase:new THREE.Color(0xe8e5e0))}if(z.glass){z.glassBase=z.glassBase||z.glass.color.clone();z.glass.color.copy(on?z.glassBase:new THREE.Color(0xffffff))}
    z.textMesh.visible=on;z.bar.userData.off=!on;if(!on)z.bar.visible=false;zEls[i].style.display=(locked||!on)?'none':'';
    const sx=Math.sign(z.x),sz=Math.sign(z.z);let k=0;
    FIGS.filter(f=>f.zone===z.id).forEach(f=>{const vis=on&&figInSem(f,floor)&&k<MAX_PER_ZONE;f.g.visible=vis;f.el.style.display=(locked||!vis)?'none':'';f.hidden=!vis;
      if(vis){const sl=SLOTS[k++],x=z.x+sx*sl[0]*SLOT_W/WS,zz=z.z+sz*sl[1]*SLOT_W/WS;f.pos.set(x,0,zz);f.wpos.set(x*WS,0,zz*WS);f.g.position.x=x;f.g.position.z=zz;if(f.g.userData.b)f.g.userData.b.d=(3*.17+Math.hypot(x,zz)/21*.2)*.78}})});
  if(hoverZone&&!zoneOn(hoverZone))hoverZone=null;dirtyShadow();poke()}
let switching=false;
const clamp01=x=>Math.max(0,Math.min(1,x)),easeBack=x=>{const c=1.5;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)},easeIO=x=>x<.5?4*x*x*x:1-(-2*x+2)**3/2;
const tween=(dur,fn)=>new Promise(r=>{const t0=performance.now(),st=now=>{const k=Math.min(1,(now-t0)/dur);fn(k);k<1?requestAnimationFrame(st):r()};requestAnimationFrame(st)});
// Baut die Einrichtung gestaffelt auf (p von 0 nach 1) oder ab: erst Böden, dann Wände, Möbel, zuletzt die Personen
function setBuild(p,out){dirtyShadow();poke();(furn.visible?furn:site).children.forEach(c=>{if(c.isLight)return;if(c.userData.nob){c.visible=p>.55&&!c.userData.off;return}let b=c.userData.b;
  if(!b){const layer=c.userData.layer!==undefined?c.userData.layer:c.isGroup?(c.userData.fig?3:2):(c.position.y<.13?0:1);b=c.userData.b={y:c.position.y,s:c.scale.clone(),d:(layer*.17+Math.hypot(c.position.x,c.position.z)/21*.2)*.78,layer}}
  const l=clamp01((p-b.d)/.4),e=out?l*l:(b.layer?easeBack(l):easeIO(l)),k=Math.max(e,.0001);c.visible=l>0;
  if(b.layer===0)c.scale.set(b.s.x*k,b.s.y,b.s.z*k);
  else if(b.layer===1){c.scale.set(b.s.x,b.s.y*k,b.s.z);c.position.y=b.y*k}
  else{c.scale.copy(b.s).multiplyScalar(k);c.position.y=b.y+(1-Math.min(e,1))*2.2}})}
// Schiebt c neue Etagen unter der obersten heraus (g von 0 bis 4c) oder fährt sie wieder ein
function towerPose(c,g){dirtyShadow();poke();towerFloors.forEach((fl,i)=>{const k=i+1;
  if(k<=c){fl.scale.y=Math.max(clamp01((g-4*(k-1))/4),.0001);fl.position.y=-.5-Math.min(g,4*(k-1))}else{fl.scale.y=1;fl.position.y=baseY(k)+4*c-g}});
  baseG.position.y=baseY(towerFloors.length+1)+4*c-g;
  // Boden (und alles darauf) bleibt am Sockel: der Eingang steht immer gleich auf dem Boden
  ground.position.y=baseG.position.y-5.02;if(typeof placeDistrict==='function')placeDistrict()}
/* Klicks während eines Etagenwechsels werden vorgemerkt: danach geht es zur zuletzt
   gewählten Etage weiter, statt den Klick zu verwerfen. */
let floorQueue=null;
async function goFloor(n){
  if(switching){floorQueue=n;return}
  if(n===floor)return;stopWalk();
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
  cam.left=-s*a/2-sh;cam.right=s*a/2-sh;cam.top=s/2;cam.bottom=-s/2;cam.updateProjectionMatrix();renderer.setSize(w,h);const pr=renderer.getPixelRatio();composer.setPixelRatio(pr);composer.setSize(w,h);fxaa.material.uniforms.resolution.value.set(1/(w*pr),1/(h*pr))}
let quality=Math.min(devicePixelRatio,2),slowFrames=0;
function adaptQuality(ms){if(ms>30)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
  if(slowFrames>45&&quality>1){quality=Math.max(1,quality-.5);slowFrames=0;renderer.setPixelRatio(quality);resize()}}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();placeCam();
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();let down=null,moved=0,hoverZone=null;
const groundPl=new THREE.Plane(new THREE.Vector3(0,1,0),0),hitP=new THREE.Vector3();
function zoneAt(cx,cy){const rc=renderer.domElement.getBoundingClientRect();mv.set((cx-rc.left)/rc.width*2-1,-(cy-rc.top)/rc.height*2+1);ray.setFromCamera(mv,cam);
  groundPl.constant=-topF.position.y;if(!ray.ray.intersectPlane(groundPl,hitP))return null;const z=ZONES.find(z=>Math.abs(hitP.x-z.x*WS)<6*WS&&Math.abs(hitP.z-z.z*WS)<6*WS);return z&&!z.off?z.id:null}
// Hover mit kurzer Verzögerung beim Verlassen, damit Schilder nicht an- und ausspringen
let hoverOff=0;function setHover(h){if(h){clearTimeout(hoverOff);hoverOff=0;if(h!==hoverZone){hoverZone=h;poke()}}
  else if(hoverZone&&!hoverOff)hoverOff=setTimeout(()=>{hoverOff=0;hoverZone=null;poke()},220)}
stage.addEventListener('pointermove',e=>{if(down||locked||switching)return;
  // Über Schildern bleibt der Raum hervorgehoben, sonst entscheidet die Position auf dem Boden
  if(e.target!==renderer.domElement){if(e.target.closest&&e.target.closest('.lb,.zs')){clearTimeout(hoverOff);hoverOff=0;return}setHover(null);return}
  const h=zoneAt(e.clientX,e.clientY);setHover(h);
  const dA=!h&&typeof districtAt==='function'?districtAt(e.clientX,e.clientY):null,tA=!h&&!dA&&towerAt(e.clientX,e.clientY);
  stage.style.cursor=h||dA?'pointer':'';hoverInfo(dA||(tA?'tower':null),e.clientX,e.clientY)});
/* Info-Karte beim Überfahren von Gebäuden (React, web/src/features/world/HoverCard) */
let hoverAct=null;function hoverInfo(act,x,y){if(act!==hoverAct||act){hoverAct=act;dispatchEvent(new CustomEvent('jt:hover',{detail:act?{act,x,y}:null}))}}
function towerAt(cx,cy){const rc=renderer.domElement.getBoundingClientRect();mv.set((cx-rc.left)/rc.width*2-1,-(cy-rc.top)/rc.height*2+1);ray.setFromCamera(mv,cam);
  return ray.intersectObjects([topF,tower,baseG],true).length>0}
stage.addEventListener('pointerleave',()=>{setHover(null);hoverInfo(null)});
['pointermove','pointerdown','wheel'].forEach(ev=>stage.addEventListener(ev,poke,{passive:true}));
stage.addEventListener('pointerdown',e=>{if(e.target!==renderer.domElement)return;hoverInfo(null);down={x:e.clientX,y:e.clientY};moved=0;stage.setPointerCapture(e.pointerId)});
stage.addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;moved+=Math.abs(dx)+Math.abs(dy);down={x:e.clientX,y:e.clientY};
  if(moved>4){stage.classList.add('drag');const u=(cam.top-cam.bottom)/cam.zoom/stage.clientHeight;
    const r=new THREE.Vector3().setFromMatrixColumn(cam.matrix,0),up=new THREE.Vector3().setFromMatrixColumn(cam.matrix,1);
    target.addScaledVector(r,-dx*u).addScaledVector(up,dy*u);clampTarget();placeCam()}});
stage.addEventListener('pointerup',e=>{if(!down)return;stage.classList.remove('drag');
  if(moved<=4&&!locked){const rc=renderer.domElement.getBoundingClientRect();mv.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
    ray.setFromCamera(mv,cam);const shown=o=>{while(o){if(!o.visible)return false;o=o.parent}return true};const hit=ray.intersectObjects([furn],true).find(h=>(h.object.userData.fig||h.object.userData.core)&&shown(h.object));
    const dAct=!hit&&typeof districtAt==='function'?districtAt(e.clientX,e.clientY):null;
    if(hit)hit.object.userData.fig?openFig(hit.object.userData.fig):openVault();
    else if(dAct)districtClick(dAct);
    else{const zid=zoneAt(e.clientX,e.clientY),z=zid&&zoneMap[zid];if(z&&zid!=='chef'){select(null);focused='zone:'+zid;flyTo(new THREE.Vector3(z.x*WS,.6,z.z*WS),2.1);openZone(zid)}else{if($('ctx').classList.contains('detail'))closePanel();if(focused){focused=null;flyTo(HOME_T,1)}}}}
  down=null});
stage.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomBy(e.deltaY<0?1.08:1/1.08)},{passive:false});
function zoomBy(k){poke();cam.zoom=Math.min(3.5,Math.max(.6,cam.zoom*k));cam.updateProjectionMatrix();clampTarget();placeCam()}
/* Verschieben begrenzen: Die Mitte des Turms bleibt im inneren Teil des Bildes (bis 50 % zum
   Rand). Nah herangezoomt darf man weiter, damit jede Ecke und jede Person erreichbar bleibt.
   Gerechnet in Bildschirmachsen, bezogen auf die Mitte der obersten Etage. */
const camR=new THREE.Vector3(),camU=new THREE.Vector3();
function clampTarget(){cam.updateMatrixWorld();camR.setFromMatrixColumn(cam.matrixWorld,0);camU.setFromMatrixColumn(cam.matrixWorld,1);
  const hw=(cam.right-cam.left)/2/cam.zoom,hh=(cam.top-cam.bottom)/2/cam.zoom,e=17.5*WS,yb=baseY(floor)-5;
  let eR=0,uUp=0,uDn=0;
  for(const x of[-e,e])for(const z of[-e,e])for(const y of[yb,3]){const r=camR.x*x+camR.y*y+camR.z*z,u=camU.x*x+camU.y*y+camU.z*z;eR=Math.max(eR,Math.abs(r));uUp=Math.max(uUp,u);uDn=Math.min(uDn,u)}
  const lim=(ext,half)=>Math.max(.5*half,ext-.3*half),lR=lim(eR,hw),lUp=lim(uUp,hh),lDn=lim(-uDn,hh);
  const tr=target.dot(camR),tu=target.dot(camU),cr=Math.min(lR,Math.max(-lR,tr)),cu=Math.min(lUp,Math.max(-lDn,tu));
  target.addScaledVector(camR,cr-tr).addScaledVector(camU,cu-tu)}
$('zin').onclick=()=>zoomBy(1.2);$('zout').onclick=()=>zoomBy(1/1.2);
$('zreset').onclick=()=>{focused=null;flyTo(HOME_T,1)};


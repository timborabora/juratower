/* ================= Verkehr im Viertel =================
   Jedes Fahrzeug fährt eine feste Runde um einen oder mehrere Blöcke, rechts und in seiner Spur.
   Auf einer Kreuzung ist immer nur ein Fahrzeug; wer ankommt und nicht weiterkann, hält davor an.
   Reine Rechnung ohne 3D: x nach rechts, y nach hinten, Meter. district.js zeichnet die Fahrzeuge. */
function neuerVerkehr(autos){
  const LIN=[-90,-30,30,90],SPUR=1.5,BREMS=3,GAS=2.2,schloss={};
  // Runde um das Rechteck der Straßenmitten; links=true gegen den Uhrzeigersinn (Linkskurven, weiter Bogen)
  function runde(x0,x1,y0,y1,links){
    const o=links?SPUR:-SPUR,r=links?6.5:3.5,X0=x0-o,X1=x1+o,Y0=y0-o,Y1=y1+o,w=X1-X0-2*r,h=Y1-Y0-2*r,b=r*Math.PI/2,L=2*(w+h)+4*b;
    const S=[[X0+r,Y0,0,w],[X1,Y0+r,1,h],[X1-r,Y1,2,w],[X0,Y1-r,3,h]],D=[[1,0],[0,1],[-1,0],[0,-1]];
    const ort=s=>{s=((s%L)+L)%L;if(!links)s=L-s;
      for(let i=0;i<4;i++){const [x,y,d,l]=S[i],[dx,dy]=D[d];if(s<=l)return [x+dx*s,y+dy*s];s-=l;
        if(s<=b||i===3){const a=s/r,ex=x+dx*l-dy*r,ey=y+dy*l+dx*r;return [ex+r*(dy*Math.cos(a)+dx*Math.sin(a)),ey+r*(-dx*Math.cos(a)+dy*Math.sin(a))]}s-=b}};
    // Kreuzungen auf dem Weg: Einfahrt a, Ausfahrt e
    const K=[];let s=0;const E=[[x1,y0],[x1,y1],[x0,y1],[x0,y0]],A=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
    for(let i=0;i<4;i++){const quer=i%2===0,l=S[i][3],von=A[i][quer?0:1],bis=E[i][quer?0:1];
      LIN.filter(v=>v>Math.min(von,bis)&&v<Math.max(von,bis)).forEach(v=>{const m=s+Math.abs(v-S[i][quer?0:1]);K.push({id:quer?v+'|'+A[i][1]:A[i][0]+'|'+v,a:m-5,e:m+5})});
      s+=l;K.push({id:E[i].join('|'),a:s,e:s+b,kurve:true});s+=b}
    if(!links)K.forEach(k=>{const a=L-k.e;k.e=L-k.a;k.a=a});
    K.sort((p,q)=>p.a-q.a);return {L,ort,K}}
  const pose=c=>{const v=c.weg.ort(c.s+c.achse/2),h=c.weg.ort(c.s-c.achse/2);c.x=(v[0]+h[0])/2;c.y=(v[1]+h[1])/2;c.w=Math.atan2(v[1]-h[1],v[0]-h[0])};
  // Startpunkt und Richtung kommen aus Blender; dazu passende Runden suchen und gemischt verteilen
  autos.forEach((c,i)=>{const alle=[],dx=Math.cos(c.w),dy=Math.sin(c.w);
    for(let a=0;a<3;a++)for(let b=a+1;b<4;b++)for(let d=0;d<3;d++)for(let e=d+1;e<4;e++)for(const links of c.gross?[true]:[true,false]){
      const weg=runde(LIN[a],LIN[b],LIN[d],LIN[e],links);let best=1,bs=0;
      for(let s=0;s<weg.L;s+=.25){const p=weg.ort(s),q=weg.ort(s+.1),n=Math.hypot(p[0]-c.x,p[1]-c.y);if(n<best&&(q[0]-p[0])*dx+(q[1]-p[1])*dy>.09){best=n;bs=s}}
      if(best<.3)alle.push({weg,s:bs})}
    Object.assign(c,alle[(i*7+3)%alle.length],{v:0,hat:null,km:0});pose(c)});
  const vorn=(L,von,nach)=>{let d=nach-von;while(d<-L/2)d+=L;while(d>L/2)d-=L;return d};
  function schritt(dt){autos.forEach(c=>{
    const L=c.weg.L;let soll=c.tempo;const halt=d=>{soll=Math.min(soll,Math.sqrt(2*BREMS*Math.max(0,d)))};
    if(c.hat&&vorn(L,c.hat.e+c.lang/2,c.s)>0){delete schloss[c.hat.id];c.hat=null}
    // nächste Kreuzung, deren Ausfahrt das Heck noch nicht passiert hat
    let k=c.hat;if(!k){let nah=1e9;c.weg.K.forEach(q=>{let d=q.e+c.lang/2-c.s;d=((d%L)+L)%L;if(d<nah){nah=d;k=q}})}
    const d=vorn(L,c.s+c.lang/2,k.a);
    if(!c.hat&&d<4){const [ax,ay]=c.weg.ort(k.e+c.lang/2+1),frei=!autos.some(o=>o!==c&&Math.hypot(o.x-ax,o.y-ay)<(o.lang+c.lang)/2+1&&Math.abs((o.x-ax)*Math.sin(Math.atan2(c.weg.ort(k.e+3)[1]-c.weg.ort(k.e+2)[1],c.weg.ort(k.e+3)[0]-c.weg.ort(k.e+2)[0]))-(o.y-ay)*Math.cos(Math.atan2(c.weg.ort(k.e+3)[1]-c.weg.ort(k.e+2)[1],c.weg.ort(k.e+3)[0]-c.weg.ort(k.e+2)[0])))<1.5);
      if(!schloss[k.id]&&(frei||d<0)){schloss[k.id]=c;c.hat=k}}
    if(!c.hat)halt(d-.8);
    if(k.kurve&&vorn(L,c.s,k.e)>0)soll=Math.min(soll,Math.sqrt(c.kurve*c.kurve+2*BREMS*Math.max(0,d)));
    // Abstand zum Vordermann in derselben Spur
    const hx=Math.cos(c.w),hy=Math.sin(c.w);
    autos.forEach(o=>{if(o===c)return;const ex=o.x-c.x,ey=o.y-c.y,al=ex*hx+ey*hy;if(al<=0||al>30||Math.abs(ex*hy-ey*hx)>1.6||Math.cos(o.w-c.w)<-.3)return;halt(al-(c.lang+o.lang)/2-2)});
    c.v=soll<c.v?Math.max(soll,c.v-6*dt):Math.min(soll,c.v+GAS*dt);const w=c.v*dt;c.s=(c.s+w)%L;c.km+=w;pose(c)})}
  return {autos,schritt}}
if(typeof module!=='undefined')module.exports={neuerVerkehr};

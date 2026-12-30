'use strict';{
const $=i=>document.getElementById(i),c=$('c'),g=c.getContext('2d'),TS=2014,PX=24,RM=1609.344,NR=2*RM,ZR=RM/4,PH=404,LIM=48280,KEY='cathedral-sightings-v1',F='system-ui,sans-serif';
let M,G,raw=[],lay=[],rel,near=null,parts=null,nearFailed=false,W=0,H=0,k=.01,cx=0,cy=0,col={},queued=0,show=true,follow=true,fix=null,watch=null,cur=null,fitted=false,busy=false;
const TAGS=['Haze or poor light','Not at ground level','Trees in the way','Buildings in the way','Only just visible'];

// ---- reports, kept on the phone
let reps=[];try{reps=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){console.error(e)}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(reps));return true}catch(e){console.error(e);say('This browser would not save the report. Turn off private browsing and try again.');return false}};
const say=t=>{$('msg').textContent=t};

// ---- positions: GPS latitude/longitude to metres from the tower (fitted to the OSTN15 national grid transform)
const toMap=(la,lo)=>{const a=lo-G.lon0,b=la-G.lat0;let e=0,n=0,q=0;for(let i=0;i<5;i++)for(let j=0;j<5-i;j++){const t=a**i*b**j;e+=G.e[q]*t;n+=G.n[q++]*t}return[e,n]};
const wide=(e,n)=>{const q=Math.floor((e-M.x0)/PX),r=Math.floor((M.y1-n)/PX);return q<0||r<0||q>=2*TS||r>=2*TS?255:raw[(r>=TS?2:0)+(q>=TS?1:0)][(r%TS)*TS+q%TS]};
// 1 m squares within NR of the tower; undefined while that tile is still loading
const fine=(e,n)=>{if(!near||Math.hypot(e,n)>NR)return 255;const t=near.m.t,x=Math.floor(e-near.m.x0),y=Math.floor(near.m.y1-n);return near.tiles[Math.floor(y/t)*4+Math.floor(x/t)].raw?.[(y%t)*t+x%t]};
// Within ZR (a quarter mile) the map also covers the west towers and the east end. parts.png holds, for each 1 m square,
// the height level at which each comes into view (red: central tower, green: west towers, blue: east end; 255: roof, tree or outside).
const inZone=(e,n)=>Math.hypot(e,n)<=ZR,PARTS=[['tower','Top of central tower','Central tower'],['west','Top of a west tower','West towers'],['east','Top of the east end','East end'],['other','Another part','Another part']];
const part=(e,n,ch)=>{const x=Math.floor(e+PH+.5),y=Math.floor(PH-.5-n);return!parts?undefined:x<0||y<0||x>=2*PH||y>=2*PH?255:parts.px[(y*2*PH+x)*4+ch]};
// What the map says inside the GPS accuracy circle, for someone standing on the ground.
// any/most: % of the circle's squares with a view from somewhere / from most of the square.
const predict=(e,n,acc,ch)=>{const none={says:'unknown',any:null,most:null,detail:''};if(!M||!(acc<=500)||Math.hypot(e,n)>LIM)return none;
 const isNear=Math.hypot(e,n)<=NR,wait={...none,says:'loading'};if(isNear&&!near)return nearFailed?none:wait;let miss=0;
 const r=Math.max(acc,isNear?2:1),st=isNear?Math.max(1,r/40):Math.min(8,Math.max(1,r/3));let a=0,b=0,t=0;
 const add=(x,y)=>{const u=ch?part(x,y,ch):isNear?fine(x,y):wide(x,y);if(u===undefined){miss++;return}if(u==255||isNear&&u&16)return;t++;if(isNear){if(!(u&15)){a++;b++}}else{if(!(u>>4))a++;if(!(u&15))b++}};
 for(let x=-Math.floor(r/st)*st;x<=r;x+=st)for(let y=-Math.floor(r/st)*st;y<=r;y+=st)if(x*x+y*y<=r*r)add(e+x,n+y);
 if(miss)return nearFailed?none:wait;if(!t)return none;const any=100*a/t,most=100*b/t;return{says:most>=95?'yes':any<=5?'no':'mixed',any:Math.round(any),most:Math.round(most),detail:isNear?'1 m':'24 m'}};
const judge=r=>{const out=r.tags.includes(TAGS[1])||!r.seen&&!r.parts?.length&&r.tags.includes(TAGS[0]),one=(seen,ch)=>{const p=predict(r.e,r.n,r.acc,ch),v=out?'excluded':p.says=='mixed'?'edge':p.says=='unknown'||p.says=='loading'?p.says:(p.says=='yes')==seen?'right':'wrong';return{...p,v}};
 const t=one(r.seen,0);if(!r.parts)return t;const west=one(r.parts.includes('west'),1),east=one(r.parts.includes('east'),2),vs=[t.v,west.v,east.v];return{...t,tower:t.v,west,east,v:['wrong','loading','right','edge'].find(x=>vs.includes(x))||t.v}};
const verdict=r=>{const j=judge(r);if(!r.parts||j.v=='excluded'||j.v=='loading')return WORD[j.v];return'Map check: '+[['central tower',j.tower],['west towers',j.west.v],['east end',j.east.v]].map(([a,v])=>`${a} ${{right:'right',wrong:'wrong',edge:'too close to call',unknown:'not covered'}[v]}`).join(', ')};
const WORD={right:'Map was right',wrong:'Map was wrong',edge:'Map says parts of this area have a view, so this can’t settle it',unknown:'No map prediction here',loading:'The map here is still loading, so check it later under Reports',excluded:'Not counted, because of the conditions'};

// ---- drawing
const css=n=>{const e=document.createElement('i');e.style.color=`var(--${n})`;document.body.append(e);const v=getComputedStyle(e).color;e.remove();return v};
const colours=()=>{for(const n of['part','land','near','ink','soft','water','road','view','halo','yes','no','me'])col[n]=css(n);const t=document.createElement('canvas').getContext('2d',{willReadFrequently:true});t.fillStyle=col.view;t.fillRect(0,0,1,1);col.rgb=t.getImageData(0,0,1,1).data};
const mips=(r,n,f)=>{const L=[0,1,2,3].map(s=>{const e=document.createElement('canvas');e.width=e.height=Math.ceil(n/2**s);return e}),x=L[0].getContext('2d'),d=x.createImageData(n,n),o=new Uint32Array(d.data.buffer);for(let j=0;j<r.length;j++)o[j]=f[r[j]];x.putImageData(d,0,0);for(let s=1;s<4;s++)L[s].getContext('2d').drawImage(L[s-1],0,0,L[s].width,L[s].height);return L};
const lut=f=>{const p=col.rgb,o=new Uint32Array(256);for(let i=0;i<256;i++)o[i]=(f(i)<<24|p[2]<<16|p[1]<<8|p[0])>>>0;return o};
const free=L=>L.forEach(e=>{e.width=e.height=0});
const paint=()=>{lay.forEach(free);const f=lut(i=>!(i&15)?225:!(i>>4)?95:0);lay=raw.map(r=>mips(r,TS,f))};
// Close-up tiles: a quarter-size copy of each stays in memory; sharper copies are made when in view and dropped when not.
const shrink=(src,s)=>{const e=document.createElement('canvas');e.width=e.height=near.m.t/s;const x=e.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,0,0,e.width,e.height);return e};
const nearView=(q,s)=>{const t=near.m.t,e=near.scratch??=document.createElement('canvas');if(!e.width||e.width!=t)e.width=e.height=t;const x=e.getContext('2d'),d=x.createImageData(t,t),o=new Uint32Array(d.data.buffer),f=near.lut;for(let j=0;j<o.length;j++)o[j]=f[q.raw[j]];x.putImageData(d,0,0);return shrink(e,s)};
const nearRelief=async(q,s)=>{const i=await img(q.blob),e=shrink(i,s);i.close();return e};
let making=false,nearDone=false;const sharpen=async()=>{if(making)return;making=true;try{for(;;){const w=near.want.find(([q,s])=>q.raw&&!q.lv[s]);if(!w)break;const[q,s]=w,ver=near.ver,rl=await nearRelief(q,s);if(ver!=near.ver){free([rl]);continue}q.lv[s]={v:nearView(q,s),r:rl};
  let sum=0;for(const u of near.tiles)for(const z of[1,2])if(u.lv[z]){sum+=1/z/z;if(sum>6&&!near.want.some(([a,b])=>a==u&&b==z)){free([u.lv[z].v,u.lv[z].r]);delete u.lv[z];sum-=1/z/z}}
  go();await new Promise(requestAnimationFrame)}}catch(e){console.error(e)}making=false};
const paintNear=()=>{if(!near)return;near.ver++;near.lut=lut(i=>!(i&15)?215:0);for(const q of near.tiles){for(const z of[1,2])if(q.lv[z]){free([q.lv[z].v,q.lv[z].r]);delete q.lv[z]}if(q.lv[4]){free([q.lv[4].v]);q.lv[4].v=nearView(q,4)}}};
const paintParts=()=>{if(!parts)return;parts.lay?.forEach(e=>e.width=e.height=0);const n=2*PH,e=document.createElement('canvas');e.width=e.height=n;const x=e.getContext('2d'),d=x.createImageData(n,n),o=new Uint32Array(d.data.buffer),q=parts.px,t=document.createElement('canvas').getContext('2d');t.fillStyle=col.part;t.fillRect(0,0,1,1);const p=t.getImageData(0,0,1,1).data,on=(235<<24|p[2]<<16|p[1]<<8|p[0])>>>0;for(let i=0;i<o.length;i++)if(q[i*4]>0&&(q[i*4+1]==0||q[i*4+2]==0))o[i]=on;x.putImageData(d,0,0);const s=document.createElement('canvas');s.width=s.height=n/4;const y=s.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(e,0,0,n/4,n/4);parts.lay=[e,s]};
const X=e=>W/2+(e-cx)*k,Y=n=>H/2-(n-cy)*k;
const path=(ls,u)=>{g.beginPath();for(const l of ls)for(let i=0;i<l.length;i+=2)g[i?'lineTo':'moveTo'](X(l[i]*u),Y(l[i+1]*u))},lines=(ls,u)=>{path(ls,u);g.stroke()};
const circ=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,7)};
const text=(s,x,y,f,q)=>{g.font=f;g.lineWidth=4;g.lineJoin='round';g.strokeStyle=col.halo;g.strokeText(s,x,y);g.fillStyle=q;g.fillText(s,x,y)};
const mark=r=>{const x=X(r.e),y=Y(r.n);if(x<-20||y<-20||x>W+20||y>H+20)return;circ(x,y,10);const s=r.seen||r.parts?.length;g.fillStyle=s?col.yes:col.halo;g.fill();g.strokeStyle=s?col.halo:col.no;g.lineWidth=2.5;g.stroke();g.beginPath();if(s){g.moveTo(x-4.5,y);g.lineTo(x-1,y+4);g.lineTo(x+5,y-4)}else{g.moveTo(x-4,y-4);g.lineTo(x+4,y+4);g.moveTo(x+4,y-4);g.lineTo(x-4,y+4)}g.stroke()};
const draw=()=>{queued=0;if(!M||!W)return;const d=devicePixelRatio||1,on=near&&k>.06&&Math.hypot(Math.max(0,Math.abs(X(0)-W/2)-W/2),Math.max(0,Math.abs(Y(0)-H/2)-H/2))<NR*k;
 g.setTransform(d,0,0,d,0,0);g.globalAlpha=1;g.fillStyle=col.land;g.fillRect(0,0,W,H);g.imageSmoothingEnabled=true;
 g.save();circ(X(0),Y(0),LIM*k);g.clip();g.globalCompositeOperation='multiply';g.drawImage(rel,X(M.x0),Y(M.y1),2013*48*k,2013*48*k);g.restore();
 if(show){const s=Math.max(0,Math.min(3,Math.floor(Math.log2(1/(k*PX*d))))),z=TS*PX*k;g.imageSmoothingEnabled=k*PX*d<1.5;lay.forEach((L,i)=>{const x=X(M.x0+(i%2)*TS*PX),y=Y(M.y1-(i>>1)*TS*PX);if(x<W&&y<H&&x+z>0&&y+z>0)g.drawImage(L[s],x,y,z,z)})}
 if(on){const m=near.m,lev=k*d>.9?1:k*d>.35?2:4,px=v=>Math.round(v*d)/d,vis=[];for(const q of near.tiles){const x=px(X(m.x0+q.j*m.t)),y=px(Y(m.y1-q.i*m.t)),x2=px(X(m.x0+(q.j+1)*m.t)),y2=px(Y(m.y1-(q.i+1)*m.t));if(x<W&&y<H&&x2>0&&y2>0){const L=q.lv[lev]||q.lv[2]||q.lv[1]||q.lv[4];vis.push([q,L,x,y,x2-x,y2-y])}}
  near.want=lev<4?vis.map(v=>[v[0],lev]):[];if(near.want.some(([q,s])=>q.raw&&!q.lv[s]))sharpen();
  g.save();circ(X(0),Y(0),NR*k);g.clip();g.fillStyle=col.near;g.fillRect(0,0,W,H);g.fillStyle=g.strokeStyle=col.water;g.globalAlpha=.55;path(m.wpoly,1);g.fill();g.globalAlpha=1;g.lineWidth=1.5;lines(m.wline,1);
  if(show){g.imageSmoothingEnabled=k*d<2;for(const[,L,...b]of vis)if(L)g.drawImage(L.v,...b);if(parts){g.imageSmoothingEnabled=k*d<2;g.drawImage(parts.lay[k*d>.4?0:1],X(-PH-.5),Y(PH-.5),2*PH*k,2*PH*k)}}g.globalCompositeOperation='multiply';g.imageSmoothingEnabled=true;for(const[,L,...b]of vis)if(L)g.drawImage(L.r,...b);g.restore();
  g.save();g.beginPath();g.rect(0,0,W,H);g.arc(X(0),Y(0),NR*k,0,7);g.clip('evenodd')}
 g.lineCap=g.lineJoin='round';g.strokeStyle=col.water;g.lineWidth=k>.02?2:1.1;lines(M.water,10);
 g.strokeStyle=col.road;for(const[t,,l]of M.roads){if(t=='p'&&k<.009)continue;g.lineWidth=t=='p'?1:k>.02?2.6:1.5;g.globalAlpha=.75;lines(l,10)}g.globalAlpha=1;
 if(on){g.restore();g.strokeStyle=col.road;g.globalAlpha=.75;for(const[t,,l]of near.m.roads){if(t==2||t==1&&k<.25)continue;g.lineWidth=t?1:1.8;lines(l,1)}g.globalAlpha=1}
 g.strokeStyle=col.ink;g.lineWidth=1;circ(X(0),Y(0),LIM*k);g.stroke();
 if(show&&parts&&k>.15){g.setLineDash([3,5]);circ(X(0),Y(0),ZR*k);g.stroke();g.setLineDash([])}
 const box=[],room=(x,y,w,q)=>{if(x<2||y<2||x+w>W-2||y+q>H-2||box.some(b=>x<b[0]+b[2]&&b[0]<x+w&&y<b[1]+b[3]&&b[1]<y+q))return false;box.push([x,y,w,q]);return true};
 const tx=X(0),ty=Y(0);
 if(fix?.e!=null){const x=X(fix.e),y=Y(fix.n);g.strokeStyle=col.ink;g.lineWidth=1.5;g.setLineDash([6,5]);g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty);g.stroke();g.setLineDash([])}
 g.textBaseline='middle';g.textAlign='left';
 if(k<.25){g.fillStyle=col.ink;g.fillRect(tx-7,ty-3,14,9);g.fillRect(tx-3,ty-13,6,10);box.push([tx-9,ty-15,18,22])}else{g.strokeStyle=col.halo;g.lineWidth=5;circ(X(-8),Y(-6),14*k);g.stroke();g.strokeStyle=col.ink;g.lineWidth=2.5;g.stroke()}
 if(room(tx+10,ty-9,76,18))text(k<.25?'Lincoln':'Cathedral',tx+12,ty,'600 16px '+F,col.ink);
 const spots=on&&k>.18?[...near.m.places,...M.places]:M.places;for(const[n,r,e,m]of spots){if(!r||r==1&&k<.0045||r==2&&k<.016||r==3&&k<.04||r<4&&on&&k>.18&&Math.hypot(e,m)*10<NR)continue;const x=X(e*10),y=Y(m*10);if(x<0||y<0||x>W||y>H)continue;const f=`${r<2?600:400} 14px ${F}`;g.font=f;if(!room(x+4,y-9,g.measureText(n).width+4,18))continue;g.fillStyle=col.ink;circ(x,y,2);g.fill();text(n,x+6,y,f,col.ink)}
 if(on&&k>.5){g.textAlign='center';const f='600 13px '+F;g.font=f;for(const[,n,l]of near.m.roads){if(!n)continue;const w=g.measureText(n).width;for(const p of l){let len=0,b=0;for(let i=2;i<p.length;i+=2){const q=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]);if(q>len){len=q;b=i}}if(len*k<w*.6)continue;const x=X((p[b]+p[b-2])/2),y=Y((p[b+1]+p[b-1])/2);let a=Math.atan2(p[b-1]-p[b+1],p[b]-p[b-2]);if(a>Math.PI/2)a-=Math.PI;if(a<-Math.PI/2)a+=Math.PI;const bw=Math.abs(Math.cos(a))*w+14,bh=Math.abs(Math.sin(a))*w+14;if(!room(x-bw/2,y-bh/2,bw,bh))continue;g.save();g.translate(x,y);g.rotate(a);text(n,0,0,f,col.road);g.restore();break}}g.textAlign='left'}
 reps.forEach(mark);
 if(fix?.e!=null){const x=X(fix.e),y=Y(fix.n);g.globalAlpha=.16;g.fillStyle=col.me;circ(x,y,fix.acc*k);g.fill();g.globalAlpha=1;g.strokeStyle=col.me;g.lineWidth=1.5;g.stroke();circ(x,y,8);g.fill();g.strokeStyle=col.halo;g.lineWidth=3;g.stroke()}
 const imp=k<=.4,u=imp?RM:1,v=(imp?[.1,.25,.5,1,2,5,10,20]:[5,10,20,50,100,200]).filter(v=>v*u*k<120).pop()||.1;$('scale').style.width=v*u*k+'px';$('scale').textContent=v+(imp?' mi':' m')};
const go=()=>{queued||=requestAnimationFrame(draw)};
const kmin=()=>Math.min(W,H)/2/52000,lim=()=>{cx=Math.max(-49e3,Math.min(49e3,cx));cy=Math.max(-49e3,Math.min(49e3,cy))};
const zoom=(f,x=W/2,y=H/2)=>{const e=cx+(x-W/2)/k,n=cy-(y-H/2)/k;k=Math.max(kmin(),Math.min(8,k*f));cx=e-(x-W/2)/k;cy=n+(y-H/2)/k;lim();go()};
const size=()=>{const r=$('map').getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);if(!r.width||!r.height)return;W=r.width;H=r.height;c.width=W*devicePixelRatio;c.height=H*devicePixelRatio;if(!fitted){k=Math.min(W,H)/2/49500;fitted=true}k=Math.max(k,kmin());go()};
const ps=new Map;
c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);ps.set(e.pointerId,[e.offsetX,e.offsetY])});
c.addEventListener('pointermove',e=>{const p=ps.get(e.pointerId);if(!p)return;const x=e.offsetX,y=e.offsetY;
 if(ps.size==1){follow=false;cx-=(x-p[0])/k;cy+=(y-p[1])/k;lim();go()}
 else{const o=[...ps].find(([i])=>i!=e.pointerId)[1],a=Math.hypot(p[0]-o[0],p[1]-o[1]),b=Math.hypot(x-o[0],y-o[1]);follow=false;if(a>0)zoom(b/a,(x+o[0])/2,(y+o[1])/2);cx-=(x-p[0])/2/k;cy+=(y-p[1])/2/k;lim()}
 ps.set(e.pointerId,[x,y])});
for(const t of['pointerup','pointercancel'])c.addEventListener(t,e=>ps.delete(e.pointerId));
c.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0016),e.offsetX,e.offsetY)},{passive:false});

// ---- GPS
const miles=(e,n)=>{const m=Math.hypot(e,n);return m<480?Math.round(m)+' m':(m/RM).toFixed(1)+' miles'};
const facing=(e,n)=>['north','north-east','east','south-east','south','south-west','west','north-west'][Math.round(((Math.atan2(-e,-n)*180/Math.PI+360)%360)/45)%8];
const zoneNote=document.createElement('p');zoneNote.className='s';zoneNote.hidden=true;zoneNote.innerHTML='<i class="sw"></i>Gold on the map: only the top of a west tower or the east end is in view, not the central tower.';$('pos').after(zoneNote);
const partBox=document.createElement('div'),partHead=document.createElement('p');partHead.textContent='Pick every part you can see.';partBox.className='chips';partBox.id='parts';$('ad').after(partHead,partBox);
const place=()=>{if(!fix||!G)return;[fix.e,fix.n]=toMap(fix.la,fix.lo);if(follow){if(k<.05)k=Math.hypot(fix.e,fix.n)<NR?1:.25;cx=fix.e;cy=fix.n;lim()}
 const out=Math.hypot(fix.e,fix.n)>LIM;$('btns').hidden=false;$('start').hidden=true;
 $('pos').textContent=(fix.acc>500?`Your position is only known to about ${miles(fix.acc,0)}. Allow precise location for this site, or wait outdoors for GPS.`:`GPS is good to about ${Math.max(1,Math.round(fix.acc))} m. The cathedral is ${miles(fix.e,fix.n)} away, to the ${facing(fix.e,fix.n)}.`)+(out?' You are outside the 30-mile map.':'');
 const z=inZone(fix.e,fix.n);document.querySelector('h1').textContent=z?'Can you see any of the cathedral?':'Can you see the top of the central tower?';zoneNote.hidden=!z;
 $('yes').disabled=$('no').disabled=busy||fix.acc>500;go()};
const got=p=>{const q=p.coords;fix={la:q.latitude,lo:q.longitude,acc:q.accuracy,alt:q.altitude,t:p.timestamp};place()};
const fail=e=>{console.error(e.message);if(e.code==1){stop();fix=null;$('btns').hidden=true;$('start').hidden=false;$('pos').textContent='Location is blocked. Allow location for this site in your phone’s browser settings, then try again.';go()}else if(!fix)$('pos').textContent='No GPS position yet. Move into the open and wait a moment.'};
const stop=()=>{if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null};
const gps=()=>{if(!navigator.geolocation){$('pos').textContent='This browser cannot give your position.';return}stop();if(!fix)$('pos').textContent='Finding your position.';watch=navigator.geolocation.watchPosition(got,fail,{enableHighAccuracy:true,maximumAge:0,timeout:30000})};
$('start').onclick=()=>{follow=true;gps()};$('me').onclick=()=>{follow=true;watch==null?gps():place()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(fix)gps()});

// ---- making a report
const panel=n=>{for(const i of['ask','after','all'])$(i).hidden=i!=n;$('sheet').scrollTop=0;say('')};
const count=()=>{$('open').textContent=reps.length?`Reports (${reps.length})`:'Reports'};
const report=async seen=>{if(busy||!fix)return;busy=true;place();say('');
 try{if(Date.now()-fix.t>10000){say('Checking your position.');await new Promise((y,n)=>navigator.geolocation.getCurrentPosition(p=>{got(p);y()},n,{enableHighAccuracy:true,maximumAge:3000,timeout:20000}))}
  if(fix.acc>500)throw Error('rough');
  cur={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t:new Date().toISOString(),seen,la:fix.la,lo:fix.lo,acc:fix.acc,alt:fix.alt,e:fix.e,n:fix.n,tags:[],note:''};if(inZone(fix.e,fix.n))cur.parts=[];
  panel('after');const pick=seen&&cur.parts;partHead.hidden=partBox.hidden=!pick;$('done').disabled=!!pick;if(pick)partBox.replaceChildren(...PARTS.map(([id,t])=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed','false');b.onclick=()=>{const on=!cur.parts.includes(id);cur.parts=on?[...cur.parts,id]:cur.parts.filter(x=>x!=id);b.setAttribute('aria-pressed',on);cur.seen=cur.parts.includes('tower');$('done').disabled=!cur.parts.length};return b}));if(pick)cur.seen=false;
  $('at').textContent=seen?'You can see it':cur.parts?'You can’t see any of it':'You can’t see it';$('ad').textContent=`Not saved yet. Position good to about ${Math.max(1,Math.round(cur.acc))} m.`;$('note').value='';$('tags').replaceChildren(...TAGS.filter((t,i)=>seen?i!=2&&i!=3:i!=4).map(t=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed','false');b.onclick=()=>{const on=!cur.tags.includes(t);cur.tags=on?[...cur.tags,t]:cur.tags.filter(x=>x!=t);b.setAttribute('aria-pressed',on)};return b}))}
 catch(e){console.error(e);say('Your position is out of date and GPS did not answer, so nothing was saved. Try again in the open.')}
 finally{busy=false;place()}};
$('yes').onclick=()=>report(true);$('no').onclick=()=>report(false);
$('note').oninput=()=>{cur.note=$('note').value.trim()};
$('done').onclick=()=>{if(!cur)return;reps.push(cur);if(!keep()){reps.pop();return}navigator.storage?.persist?.();const v=verdict(cur);cur=null;count();go();panel('ask');say(`Report saved. ${v}.`)};
$('undo').onclick=()=>{cur=null;panel('ask');say('Cancelled. Nothing was saved.')};
const remove=r=>{const i=reps.indexOf(r);reps.splice(i,1);keep();count();go();const b=document.createElement('button');b.textContent='Put it back';b.onclick=()=>{reps.splice(i,0,r);keep();count();go();say('');if(!$('all').hidden)listAll()};return b};

// ---- list and sending
const when=t=>new Date(t).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const listAll=()=>{const n={right:0,wrong:0,edge:0,unknown:0,loading:0,excluded:0},js=new Map(reps.map(r=>[r,judge(r)]));for(const j of js.values())n[j.v]++;const ok=n.right+n.wrong,rest=reps.length-ok;
 $('sum').textContent=!reps.length?'None yet. Stand somewhere, turn on GPS and press a button.':`${ok?`The map was right in ${n.right} of ${ok} clear ${ok==1?'case':'cases'}.`:'No clear cases yet.'}${rest?` ${rest} ${rest==1?'report doesn’t':'reports don’t'} settle it either way.`:''}`;$('send').disabled=!reps.length;
 $('list').replaceChildren(...[...reps].reverse().map(r=>{const l=document.createElement('li'),d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span'),x=document.createElement('button');b.textContent=r.parts?.length?'✓ '+PARTS.filter(p=>r.parts.includes(p[0])).map(p=>p[2]).join(', '):r.seen?'✓ Could see it':r.parts?'✕ Couldn’t see any of it':'✕ Couldn’t see it';s.className='s';s.textContent=[when(r.t),`within ${Math.max(1,Math.round(r.acc))} m`,verdict(r),...r.tags,r.note].filter(Boolean).join(' · ');x.textContent='Remove';x.setAttribute('aria-label','Remove report from '+when(r.t));x.onclick=()=>{const u=remove(r);listAll();say('Report removed. ');$('msg').append(u)};d.append(b,s);l.append(d,x);return l}))};
$('open').onclick=()=>{panel('all');listAll()};$('back').onclick=()=>panel('ask');
const csv=()=>{const q=v=>v==null?'':/[",\n\r]/.test(v=String(v))?`"${v.replace(/"/g,'""')}"`:v,H=['id','time_utc','seen','latitude','longitude','accuracy_m','altitude_m','east_of_tower_m','north_of_tower_m','map_says','map_any_view_pct','map_most_view_pct','map_detail','result','conditions','note','parts_seen','tower_result','west_view_pct','west_result','east_view_pct','east_result'];
 return[H,...reps.map(r=>{const j=judge(r);return[r.id,r.t,r.seen?'yes':'no',r.la.toFixed(7),r.lo.toFixed(7),r.acc.toFixed(1),r.alt==null?'':r.alt.toFixed(1),r.e.toFixed(1),r.n.toFixed(1),j.says,j.any,j.most,j.detail,j.v,r.tags.join('; '),r.note,...(r.parts?[r.parts.join('; ')||'none',j.tower,j.west.any,j.west.v,j.east.any,j.east.v]:['','','','','',''])]})].map(l=>l.map(q).join(',')).join('\r\n')+'\r\n'};
$('send').onclick=async()=>{if(!nearDone){say('The map is still loading. Try again in a moment.');return}const f=new File([csv()],`cathedral-sightings-${new Date().toISOString().slice(0,10)}.csv`,{type:'text/csv'});
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name=='AbortError')return;console.error(e)}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);say('Saved to your downloads.')};

// ---- start
$('zi').onclick=()=>zoom(1.7);$('zo').onclick=()=>zoom(1/1.7);
$('layer').onclick=()=>{show=!show;$('layer').textContent=show?'Hide prediction':'Show prediction';$('layer').setAttribute('aria-pressed',show);go()};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{colours();if(M){paint();paintNear();paintParts();go()}});new ResizeObserver(size).observe($('map'));count();
const get=async(u,t)=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r[t]()},img=b=>createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
const bytes=async(u,n)=>{const i=await img(await get(u,'blob')),e=document.createElement('canvas');e.width=e.height=n;const x=e.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const q=x.getImageData(0,0,n,n).data,o=new Uint8Array(n*n);for(let j=0;j<o.length;j++)o[j]=q[j*4];e.width=0;i.close();return o};
(async()=>{try{const[m,r,geo]=await Promise.all([get('map.json','json'),get('relief.jpg','blob'),get('geo.json','json')]);G=geo;place();rel=await img(r);const t=[];for(const i of['00','01','10','11'])t.push(await bytes(`view-${i}.png`,TS));raw=t;colours();paint();M=m;size();place();go();$('load').textContent='Loading close-up';
  try{const m=await get('near/map.json','json');near={m,want:[],ver:0,lut:null,tiles:[...Array(16).keys()].map(i=>({i:i>>2,j:i%4,lv:{}}))};paintNear();
   {const i=await img(await get('near/parts.png','blob')),e=document.createElement('canvas');e.width=e.height=2*PH;const x=e.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);i.close();parts={px:x.getImageData(0,0,2*PH,2*PH).data};paintParts()}
   // the tiles nearest to you load first
   const far=q=>Math.hypot(m.x0+(q.j+.5)*m.t-(fix?.e??0),m.y1-(q.i+.5)*m.t-(fix?.n??0));for(const q of[...near.tiles].sort((a,b)=>far(a)-far(b))){const id=`${q.i}${q.j}`,[o,b]=await Promise.all([bytes(`near/view-${id}.png`,m.t),get(`near/relief-${id}.jpg`,'blob')]);q.blob=b;const rl=await nearRelief(q,4);q.raw=o;q.lv[4]={v:nearView(q,4),r:rl};go()}
   $('load').remove()}catch(e){console.error(e);nearFailed=true;$('load').textContent='Part of the close-up near the cathedral did not load.'}nearDone=true;
  if(!$('all').hidden)listAll()}
 catch(e){console.error(e);$('load').textContent='The map did not load. Reload the page to try again.'}
 navigator.serviceWorker?.register('sw.js').catch(e=>console.error(e))})();
navigator.permissions?.query({name:'geolocation'}).then(p=>{if(p.state=='granted'&&watch==null)gps()}).catch(()=>{});
}

// Keeps the page and map on the phone so reports still work without signal.
const C='sightings-4',F=['./','app.js','geo.json','map.json','near/map.json','near/parts.png','relief.jpg','view-00.png','view-01.png','view-10.png','view-11.png','icon.png','manifest.webmanifest',...[0,1,2,3].flatMap(i=>[0,1,2,3].flatMap(j=>[`near/view-${i}${j}.png`,`near/relief-${i}${j}.jpg`]))];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('sightings-')&&x!=C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request;if(r.method!='GET'||new URL(r.url).origin!=location.origin)return;
  const code=r.mode=='navigate'||/\.js$/.test(r.url),hit=()=>caches.open(C).then(c=>c.match(r,{ignoreSearch:true}));
  e.respondWith(code?fetch(r,{cache:'no-cache'}).then(x=>{if(x.ok){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(r,y)))}return x}).catch(hit):hit().then(h=>h||fetch(r)))});

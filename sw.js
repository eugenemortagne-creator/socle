const CACHE='socle-v77';
const FILES=['./','./index.html','./manifest.webmanifest','./icon.png','./widget.js','./fonts/roboto-slab-latin-500-normal.woff2','./fonts/roboto-slab-latin-600-normal.woff2','./fonts/roboto-slab-latin-700-normal.woff2','./fonts/ibm-plex-sans-latin-400-normal.woff2','./fonts/ibm-plex-sans-latin-500-normal.woff2','./fonts/ibm-plex-sans-latin-600-normal.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
/* ouverture instantanée : on sert la copie du téléphone tout de suite, puis on la rafraîchit en arrière-plan */
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).hostname==='api.github.com')return;
  const same=new URL(e.request.url).origin===location.origin;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(hit=>{
    const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(same&&r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));}return r;}).catch(()=>null);
    e.waitUntil(net);
    return hit||net.then(r=>r||caches.match('./index.html'));
  }));
});

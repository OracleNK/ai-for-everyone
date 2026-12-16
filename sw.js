const CACHE="aife-v6";
const BASE="/ai-for-everyone/";
self.addEventListener("install",e=>{self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys()
  .then(ks=>Promise.all(ks.filter(k=>k.indexOf("aife-")===0&&k!==CACHE).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET") return;
  if(u.origin!==self.location.origin) return;
  if(u.pathname.startsWith(BASE+"api/")||u.pathname.startsWith(BASE+"t/")||u.pathname.startsWith(BASE+"private/")) return;
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{
    if(res.ok&&u.origin===location.origin&&!(res.headers.get("cache-control")||"").includes("no-store")){const c=res.clone();caches.open(CACHE).then(k=>k.put(e.request,c));}
    return res;
  })));
});
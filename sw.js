const C="ss-v13";
const ASSETS=["./","./index.html","./supabase.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(ASSETS)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const put=(req,res)=>{if(res&&res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(req,cp))}return res};
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  if(u.origin===location.origin){
    if(r.mode==="navigate"||u.pathname.endsWith("/")||u.pathname.endsWith("index.html")){
      const net=fetch(r).then(res=>put("./index.html",res));
      const slow=new Promise(ok=>setTimeout(ok,3500)).then(()=>caches.match("./index.html"));
      e.respondWith(Promise.race([net.catch(()=>caches.match("./index.html")),slow.then(x=>x||net)]).then(x=>x||caches.match("./index.html")));
      return;
    }
    e.respondWith(caches.match(r).then(x=>x||fetch(r).then(res=>put(r,res))));return;
  }
  if(u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com"){
    e.respondWith(caches.match(r).then(x=>x||fetch(r).then(res=>put(r,res))));
  }
});

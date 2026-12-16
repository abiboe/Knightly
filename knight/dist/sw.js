const key='knightly19-v14'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(['./','./index.html','./app.js?v=32','./library.js','./library.css','./practice.js','./reviews.js','./chess.js','./standard.svg','./stockfish-19-single.js','./stockfish-19-single.wasm','./icon192.png','./icon512.png','./manifest.webmanifest'])))
self.onfetch=e=>{if(new URL(e.request.url).origin===location.origin&&e.request.method==='GET')e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(e.request,{ignoreSearch:true}))))}




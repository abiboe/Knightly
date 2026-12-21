const key='knightly20-v16'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(['./','./index.html','./app.js?v=42','./library.js','./library-view.js','./history.js','./session.js','./rules.js','./settings-view.js','./comparison.js','./sharing.js','./review-view.js','./practice-view.js','./position.js','./position-editor.js','./library.css','./practice.js','./repository.js','./store.js','./sync.js','./engine.js','./chess-worker.js','./chess-client.js','./board-renderer.js','./reviews.js','./chess.js','./standard.svg','./stockfish-19-single.js','./stockfish-19-single.wasm','./icon192.png','./icon512.png','./manifest.webmanifest'])))
self.onfetch=e=>{if(new URL(e.request.url).origin===location.origin&&e.request.method==='GET')e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(e.request,{ignoreSearch:true}))))}




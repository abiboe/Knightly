// The v1 months store and WebView origin stay intact. Preference reads use a
// synchronous local mirror so board taps never wait for IndexedDB.
export function createRepository(){
 const allowed=/^(player|profiles|sounds|boards|bestArrow|glide|knightly-practice-v1|(?:variation|favorites|accuracy-v1):.+)$/
 function snapshot(){
  const prefs=Object.create(null)
  for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i)
   if(allowed.test(k))prefs[k]=localStorage.getItem(k)
  }
  return prefs
 }
 const db=new Promise(resolve=>{
  try{
   const request=indexedDB.open('knightly-games',2)
   request.onupgradeneeded=event=>{
    const database=request.result
    if(event.oldVersion<1)database.createObjectStore('months')
    if(event.oldVersion<2){
     const preferences=database.createObjectStore('preferences')
     database.createObjectStore('sync')
     try{for(const [k,v] of Object.entries(snapshot()))preferences.put(v,k)}catch{}
    }
   }
   request.onsuccess=()=>{
    request.result.onversionchange=()=>request.result.close()
    resolve(request.result)
   }
   request.onerror=request.onblocked=()=>resolve(null)
  }catch{resolve(null)}
 })
 async function cache(key,data,table='months'){
  const database=await db
  if(!database)return
  return new Promise(resolve=>{
   try{
    const write=data!==undefined
    const store=database.transaction(table,write?'readwrite':'readonly').objectStore(table)
    const request=write?store.put(data,key):store.get(key)
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>resolve()
   }catch{resolve()}
  })
 }
 function remember(key,value){
  try{localStorage.setItem(key,value)}catch{return false}
  if(allowed.test(key))cache(key,value,'preferences')
  return true
 }
 function recall(key){try{return localStorage.getItem(key)}catch{return null}}
 function backup(){return JSON.stringify({format:'knightly',version:2,preferences:snapshot()},null,2)}
 function readBackup(text){
  if(text.length>4000000)throw Error('File too large')
  const data=JSON.parse(text)
  if(data.format!=='knightly'||data.version!==2||!data.preferences||Array.isArray(data.preferences))throw Error('Invalid backup')
  const entries=Object.entries(data.preferences)
  if(!entries.length)throw Error('Empty backup')
  const username=s=>typeof s==='string'&&/^[a-z0-9_-]{1,64}$/i.test(s)
  for(const [k,v] of entries){
   if(!allowed.test(k)||typeof v!=='string')throw Error('Invalid preference')
   if(k==='player'&&v&&!username(v))throw Error('Invalid profile')
   if(k==='profiles'&&!JSON.parse(v).every(username))throw Error('Invalid profiles')
   if(k.startsWith('favorites:')&&!JSON.parse(v).every(x=>typeof x==='string'))throw Error('Invalid favorites')
   if(k.startsWith('accuracy-v1:')&&!JSON.parse(v).scores.every(x=>x===null||Number.isFinite(x)))throw Error('Invalid scores')
   if((k==='knightly-practice-v1'||k.startsWith('variation:'))&&v){
    const game=JSON.parse(v)
    if(game!==null&&(!['w','b'].includes(game.side)||!Array.isArray(game.moves)||
       ![...game.moves,...(game.future||[])].every(x=>typeof x==='string'&&/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(x))))throw Error('Invalid moves')
   }
  }
  return ()=>{
   const old=entries.map(([k])=>[k,recall(k)])
   try{for(const [k,v] of entries)localStorage.setItem(k,v)}
   catch(e){for(const [k,v] of old)if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);throw e}
   for(const [k,v] of entries)cache(k,v,'preferences')
  }
 }
 return {cache,remember,recall,backup,readBackup}
}

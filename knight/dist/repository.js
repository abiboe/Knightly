import {Chess} from './chess.js'
// The v1 months store and WebView origin stay intact. Preference reads use a
// synchronous local mirror so board taps never wait for IndexedDB.
export function createRepository(){
 const allowed=/^(player|profiles|sounds|boards|bestArrow|glide|knightly-practice-v1|(?:variation|favorites|grade-totals|accuracy-v1):.+)$/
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
  if(text.length>4000000||new Blob([text]).size>4000000)throw Error('File too large')
  const data=JSON.parse(text)
  if(data?.format!=='knightly'||data.version!==2||!data.preferences||typeof data.preferences!=='object'||Array.isArray(data.preferences))throw Error('Invalid backup')
  const entries=Object.entries(data.preferences)
  if(!entries.length)throw Error('Empty backup')
  const username=s=>typeof s==='string'&&/^[a-z0-9_-]{1,64}$/i.test(s)
  for(const [k,v] of entries){
   if(!allowed.test(k)||typeof v!=='string')throw Error('Invalid preference')
   if(k==='glide'&&!['0','150','280','420'].includes(v))throw Error('Invalid motion')
   if(k==='boards'&&!['yes','no'].includes(v))throw Error('Invalid boards')
   if((k==='sounds'||k==='bestArrow')&&!['on','off'].includes(v))throw Error('Invalid switch')
   if(k==='player'&&v&&!username(v))throw Error('Invalid profile')
   if(k==='profiles'&&!JSON.parse(v).every(username))throw Error('Invalid profiles')
   if(k.startsWith('favorites:')&&!JSON.parse(v).every(x=>typeof x==='string'))throw Error('Invalid favorites')
   if(k.startsWith('grade-totals:')){
    const counts=JSON.parse(v)
    if(!Array.isArray(counts)||counts.length!==3||!counts.every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('Invalid move totals')
   }
   if(k.startsWith('accuracy-v1:')){
    const {scores}=JSON.parse(v)
    if(!Array.isArray(scores)||scores.length!==2||!scores.every(x=>x===null||(Number.isFinite(x)&&x>=0&&x<=100)))throw Error('Invalid scores')
   }
   if((k==='knightly-practice-v1'||k.startsWith('variation:'))&&v){
    const game=JSON.parse(v)
    if(game===null)continue
    if(!['w','b'].includes(game.side)||!Array.isArray(game.moves)||!Array.isArray(game.future??[]))throw Error('Invalid moves')
    const board=k.startsWith('variation:')?new Chess(game.fen):new Chess()
    for(const move of [...game.moves,...(game.future??[])]){
     if(typeof move!=='string'||!/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(move)||board.move(move).lan!==move)throw Error('Invalid moves')
    }
   }
  }
  return async()=>{
   const database=await db
   const old=entries.map(([k])=>[k,recall(k)])
   try{
    for(const [k,v] of entries)localStorage.setItem(k,v)
    if(database)await new Promise((resolve,reject)=>{
     const tx=database.transaction('preferences','readwrite')
     tx.oncomplete=()=>resolve()
     tx.onabort=()=>reject(tx.error||Error('Restore aborted'))
     try{
      const store=tx.objectStore('preferences')
      for(const [k,v] of entries)store.put(v,k)
     }catch(e){tx.abort();reject(e)}
    })
   }catch(e){
    // Release enlarged values before restoring the previous quota footprint.
    for(const [k] of old)localStorage.removeItem(k)
    for(const [k,v] of old)if(v!==null)localStorage.setItem(k,v)
    throw e
   }
  }
 }
 return {cache,remember,recall,backup,readBackup}
}

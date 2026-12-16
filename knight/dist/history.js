import {createSync} from './sync.js'

export function createHistory({store,repository,library,restore,warm}){
 const {cache,recall,remember}=repository
 const coordinator=createSync(repository)
 const formats=['rapid','blitz','bullet','daily']
 let generation=0,lastSync=0
 const state=()=>store.getState()
 const current=()=>state().archive
 const status=patch=>store.dispatch('syncStatus',prior=>({...prior,...patch}))
 const message=text=>status({message:text})
 const publish=(owner,games)=>store.dispatch('archive',{owner,games})
 publish('',[])
function record(g,username){
 let white=g.white.username.toLowerCase()===username,me=white?g.white:g.black,opp=white?g.black:g.white
 let name=opp.username+' ('+opp.rating+')',info=(white?'White':'Black')+' · '+g.time_class+' · '+new Date(g.end_time*1000).toISOString().slice(0,10)
 let result=me.result==='win'?'Win':opp.result==='win'?'Loss':'Draw'
 const opening=(g.eco||'').split('/').pop().replaceAll('-',' ')
 const finish=g.pgn?.match(/\[Termination "([^"]+)"/)?.[1].replace(/^.+ won by /,'')
 const control=g.time_control||''
 const [seconds,bonus]=control.split('+').map(Number)
 const clock=/^\d+(\+\d+)?$/.test(control)?(seconds%60?seconds+'s':seconds/60+(bonus?'':' min'))+(bonus?'+'+bonus:''):
  /^1\/\d+$/.test(control)?Number(control.slice(2))/86400+'d':g.time_class
 return {name,format:g.time_class,title:[name,info,result,g.rules,opening,finish].join(' '),result,rules:g.rules,supported:g.rules==='chess'&&!!g.pgn,pgn:g.pgn,
  id:g.uuid||g.url||[g.end_time,g.white.username,g.black.username].join('-'),white:g.white,black:g.black,
  end:g.end_time,rated:g.rated,rating:me.rating,accuracies:g.accuracies,fen:g.fen,clock,opening,finish,url:g.url}
}
function savedProfiles(){
 try{return JSON.parse(recall('profiles')||'[]').filter(u=>typeof u==='string'&&/^[a-z0-9_-]+$/.test(u))}
 catch{return []}
}

 function displayProfile(owner){
  let profile={}
  try{profile=JSON.parse(recall('summary:'+owner))||{}}catch{}
  store.dispatch('profile',{owner,profile,games:current().games,formats,filter:state().filters.format})
 }
 function showProfile(u){
  remember('profiles',JSON.stringify([u,...savedProfiles().filter(name=>name!==u)]))
  remember('player',u);status({connected:true});displayProfile(u)
 }
 function addMonth(user,month,replace,preview=false){
  const list=month.slice().sort((a,b)=>b.end_time-a.end_time)
  const rows=(preview?list.slice(0,30):list).map(g=>record(g,user))
  publish(user,replace?rows:[...current().games,...rows])
  for(const g of rows)restore(g)
 }
 async function sync(u){
  const id=++generation,valid=()=>id===generation
  const keeping=current().owner===u&&current().games.length>0
  library.reset(u)
  if(!keeping){publish(u,[]);library.render()}
  status({busy:true,message:'Looking up '+u+'…'})
  let replaced=false
  if(!keeping&&savedProfiles().includes(u)){
   let latest
   try{latest=JSON.parse(recall('archives:'+u))?.[0]}catch{}
   if(latest)coordinator.cursor(u).then(last=>cache(u+':'+(last||latest))).then(stored=>{
    if(replaced||!valid()||!stored?.games?.length)return
    addMonth(u,stored.games,true,true)
    showProfile(u);library.render();warm(valid)
    message('Recent games · Checking for updates…')
   })
  }
  const get=path=>coordinator.get(u,path,valid)
  try{
   let months,offline=false,missed=0
   try{
    const a=await get('/games/archives')
    if(!valid())return
    months=a.archives.map(x=>x.slice(-7)).reverse()
    remember('archives:'+u,JSON.stringify(months))
   }catch(e){
    months=JSON.parse(recall('archives:'+u))
    if(!months)throw e
    offline=true
   }
   if(!valid())return
   showProfile(u);lastSync=Date.now()
   const now=new Date().toISOString().slice(0,7).replace('-','/')
   for(const [i,m] of months.entries()){
    const key=u+':'+m,stored=await cache(key)
    if(!valid())return
    let data=stored
    if(!offline&&(!stored||m===now||i===0||Date.now()-stored.time>7*86400000)){
     try{
      const response=await get('/games/'+m)
      if(!valid())return
      data={games:response.games,time:Date.now()};await cache(key,data)
     }catch(e){if(e.message==='429'||e.message==='Failed to fetch')offline=true;if(stored)missed++}
    }
    if(!valid())return
    const previous=replaced?current().games.length:0
    if(data){
     if(i===0)coordinator.cursor(u,m)
     addMonth(u,data.games,!replaced);replaced=true
    }else missed++
    const {limit,query}=state().filters
    if(previous<=limit||(query&&i%5===0))library.render()
    if(previous===0&&current().games.length)warm(valid)
    message(current().games.length+' games · Syncing month '+(i+1)+' of '+months.length)
   }
   if(!valid())return
   if(!months.length){replaced=true;publish(u,[])}
   library.render();displayProfile(u)
   message(current().games.length+' games'+(offline?' · Cached history':'')+(missed?' · '+missed+(missed===1?' month':' months')+' could not refresh. Try Refresh later.':months.length?' · '+months.length+(months.length===1?' month':' months'):' · No completed games yet'))
 if(!offline)try{
 const stats=await get('/stats')
 if(id!==generation)return
 let profile={}
 try{profile=JSON.parse(recall('summary:'+u))||{}}catch{}
 profile.ratings=formats.map(k=>stats['chess_'+k]?.last?.rating)
 remember('summary:'+u,JSON.stringify(profile));displayProfile(u)
 const {username,joined,followers,league,avatar,country}=await get('')
 if(id!==generation)return
 remember('summary:'+u,JSON.stringify({username,joined,followers,league,avatar,country:country?.split('/').pop(),ratings:profile.ratings}))
 displayProfile(u)
 }catch{}
 }catch(e){if(id===generation)message(e.message==='404'?'Username not found. Check the spelling.':'Chess.com did not respond. Check your connection and try again.')}
 finally{if(valid())status({busy:false})}
}

 store.on('connect',input=>{
  const u=input.trim().toLowerCase()
  return /^[a-z0-9_-]+$/.test(u)?sync(u):message('Enter your username without a profile URL.')
 })
 store.on('sync',sync)
 store.on('refresh',()=>sync(current().owner))
 store.on('switch',()=>{
  generation++;remember('player','');publish('',[]);library.reset('');library.render()
  status({connected:false,busy:false,message:''})
  store.dispatch('profiles',savedProfiles())
 })
 function refreshOnReturn(){
  if(state().syncStatus.connected&&!state().syncStatus.busy&&Date.now()-lastSync>60000)sync(current().owner)
 }
 function start(){
  const user=recall('player')
  status({connected:!!user,busy:false,message:''})
  if(user){library.reset(user);showProfile(user);return sync(user)}
  store.dispatch('profiles',savedProfiles())
 }
 return {start,sync,message,refreshOnReturn}
}

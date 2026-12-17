import {openingMove} from './rules.js'

// The controller owns cancellable work. The view only sees immutable results.
export function createSession({store,repository,rules,reviews,library,recentScores}){
 const {on,dispatch,getState}=store
 const {cache,remember,recall}=repository
 const parsed=new Map(),inflight=new Map()
 let token=0,focused
 const speed=()=>getState().preferences.speed
 const keyFor=(data,ms)=>'analysis:19-full:'+ms+':'+data.key
 function retain(map,key,value){
  map.delete(key);map.set(key,value)
  if(map.size>12)map.delete(map.keys().next().value)
  return value
 }
 function prepare(pgn){
  if(parsed.has(pgn))return Promise.resolve(parsed.get(pgn))
  if(!inflight.has(pgn)){
   const promise=rules.parse(pgn).then(data=>retain(parsed,pgn,{...data,pgn})).finally(()=>inflight.delete(pgn))
   inflight.set(pgn,promise)
  }
  return inflight.get(pgn)
 }
 function warm(valid){
  const targets=getState().library.rows.filter(row=>row.game.supported).slice(0,4)
  async function next(){
   if(!targets.length||!valid()||getState().screen!=='library')return
   const {game}=targets.shift()
   try{
    const data=await prepare(game.pgn)
    const ms=speed(),key=keyFor(data,ms)
    if(valid()&&!recentScores.has(key)){
     const saved=await cache(key)
     if(valid()&&Array.isArray(saved)&&saved.length===data.positions.length&&!recentScores.has(key)){
      retain(recentScores,key,saved)
      library.store(game,data.h,saved,ms)
     }
    }
   }catch{} // Report malformed games only on an explicit open.
   if(targets.length)idle(next)
  }
  next()
 }
 function idle(fn){
  if(typeof requestIdleCallback==='function')requestIdleCallback(fn,{timeout:600})
  else setTimeout(fn,40)
 }
 function changed(task){
  dispatch('backgroundCount',reviews.backgroundCount())
  if(task.state==='done')retain(recentScores,task.key,task.values)
  for(const game of task.records.values()){
   if(task.state==='done')library.store(game,task.h,task.values,task.speed)
   library.refresh(game)
  }
  if(task===focused&&getState().screen==='review')publish(task)
 }
 function publish(task,reset=false){
  const complete=task.values.length===task.positions.length
  const {record}=getState().review
  const official=record?.accuracies&&['white','black'].some(c=>Number.isFinite(record.accuracies[c]))
  if(complete&&record)library.store(record,task.h,task.values,task.speed)
  dispatch('analysis',{reset,state:task.state,values:task.values.slice(),evaluated:task.ticket?task.evaluated:null,
   official:complete&&official?[record.accuracies.white,record.accuracies.black]:null})
 }
 function analyze(){
  const {data,record}=getState().review
  focused=reviews.request(data,record,speed())
  reviews.focus(focused)
  publish(focused,true)
 }
 function close(){
  ++token;focused=null
  dispatch('screen','library')
  reviews.focus(null)
 }
 function totalsKey(owner,record){return 'grade-totals:'+owner+':'+record.id}
 on('saveGradeTotals',counts=>{
  const {owner,record,data}=getState().review
  if(!owner||!record||!Array.isArray(counts)||counts.length!==3||!counts.every(n=>Number.isInteger(n)&&n>=0))return false
  const side=record.white.username.toLowerCase()===owner.toLowerCase()?'w':'b'
  if(counts.reduce((n,v)=>n+v,0)>data.h.filter(move=>move.color===side).length)return false
  if(!remember(totalsKey(owner,record),JSON.stringify(counts)))return false
  dispatch('recordedGrades',counts)
  return true
 })
 function open(data,owner,record){
  let counts=null
  if(record&&owner){try{counts=JSON.parse(recall(totalsKey(owner,record)))}catch{}}
  dispatch('recordedGrades',counts)
  const lineKey='variation:'+owner+':'+(record?.id||data.key)
  let saved=null
  try{saved=JSON.parse(recall(lineKey))}catch{}
  const reuse=getState().screen==='library'&&getState().review?.data===data&&
   getState().review.lineKey===lineKey&&getState().analysis?.state==='done'&&
   getState().reviewSpeed===speed()&&recentScores.has(keyFor(data,speed()))
  dispatch('screen','review')
  dispatch('review',{data,owner,record,lineKey,saved,reuse})
  if(!reuse){dispatch('reviewSpeed',speed());analyze()}
 }
 async function playPgn(text,owner=''){
  const request=++token
  let data
  try{data=await prepare(text)}catch{
   // Android keyboards can capitalize a pawn file after a move number.
   const corrected=text.replace(/(\b\d+\.{1,3}\s*)([AC-H])(?=[1-8](?:[+#?!]*)(?:\s|$))/g,(_,n,file)=>n+file.toLowerCase())
   if(corrected===text)throw Error('Invalid game')
   data=await prepare(corrected)
  }
  if(request===token)open(data,owner,null)
 }
 function measure(start,kind,request){
  const ready=performance.now()-start
  requestAnimationFrame(()=>{
   const frame=performance.now()-start
   setTimeout(()=>{
    if(request===token)console.debug('KnightlyTiming '+[kind,ready.toFixed(1),frame.toFixed(1),(performance.now()-start).toFixed(1)].join(' '))
   },0)
  })
 }
 async function openGame(game){
  const start=performance.now(),request=++token,owner=getState().archive.owner
  let data=parsed.get(game.pgn)
  const cached=data&&recentScores.has(keyFor(data,speed()))
  let preview=false
  if(!data){
   const pending=prepare(game.pgn)
   const first=openingMove(game.pgn)
   if(first){
    dispatch('screen','opening')
    dispatch('opening',{first,game,owner})
    measure(start,0,request)
    preview=true
   }
   try{data=await pending}catch{
    if(request===token){
     close()
     dispatch('syncStatus',s=>({...s,message:'This game cannot be replayed. Check its notation.'}))
    }
    return
   }
   if(request!==token||owner!==getState().archive.owner)return
  }
  open(data,owner,game)
  // The cold row logs both the real first position and the interactive move list.
  measure(start,preview?2:cached?1:0,request)
 }
 on('openGame',openGame)
 on('reviewGame',async game=>{
  const task=reviews.status(game.id)
  if(library.score(game)||(task&&task.state!=='failed'))return openGame(game)
  const owner=getState().archive.owner
  try{
   const data=await prepare(game.pgn)
   if(owner!==getState().archive.owner)return
   changed(reviews.request(data,game,speed(),true))
  }catch{dispatch('syncStatus',s=>({...s,message:'This game cannot be reviewed. Check its notation.'}))}
 })
 on('stopReviews',reviews.stop)
 on('closeReview',close)
 on('playPgn',playPgn)
 on('reanalyze',()=>{dispatch('reviewSpeed',speed());analyze()})
 on('saveLine',line=>{
  remember(getState().review.lineKey,JSON.stringify(line))
  dispatch('savedLine',line)
 })
 on('legal',rules.legal)
 store.subscribe('archive',(next,prev)=>{if(prev&&next.owner!==prev.owner)++token})
 store.subscribe('practiceScreen',state=>{
  if(state.active){++token;dispatch('reviewSpeed',null);dispatch('screen','practice')}
  else dispatch('screen',getState().practiceBoard?.branch?'review':'library')
 })
 return {prepare,warm,changed,playPgn}
}

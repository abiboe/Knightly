// A single full Stockfish worker serves the visible board and the history queue.
// Save only game IDs and analysis speed in localStorage. The PGNs already live
// in cached archives. Partial evaluations resume when their game is loaded.
export function setupReviews({Chess,cache,recall,remember,lookup,changed}){
 const jobs=new Map(),byId=new Map()
 const storage='pending-reviews-19'
 let pending=new Map(),active=null,focused=null,paused=false
 try{pending=new Map(JSON.parse(recall(storage)))}catch{}
 function persist(){remember(storage,JSON.stringify([...pending]))}
 function checkpoint(task){
  if(task.values.length)cache(task.key,task.values.slice())
 }
 function trace(state){
  if(location.hash==='#measure')console.debug('KnightlyReview '+document.visibilityState+' '+state)
 }
 function release(task,reuse=false){
  if(active!==task)return
  active=null
  clearTimeout(task.timer)
  const engine=task.worker
  task.worker=null
  if(reuse)return engine
  engine?.terminate()
 }
 function finish(task,state){
  const idle=release(task,state==='done')
  jobs.delete(task.key)
  task.state=state
  trace(state)
  if(state==='done')checkpoint(task)
  for(const id of task.records.keys()){
   if(byId.get(id)!==task)continue
   pending.delete(id)
   if(state==='failed')byId.set(id,{state:'failed'})
   else byId.delete(id)
  }
  if(task.records.size)persist()
  changed(task)
  pump(idle)
 }
 function suspend(){
  if(!active)return
  const job=active
  release(job);checkpoint(job)
  job.state='queued'
  changed(job)
 }
 function pump(idle){
  if(active||paused){idle?.terminate();return}
  const task=focused?.state==='queued'?focused:[...jobs.values()].find(j=>j.state==='queued')
  if(!task){idle?.terminate();return}
  active=task;task.state='running'
  trace('running')
  changed(task)
  const {positions,values,speed}=task
  let engine,position,value
  const valid=()=>active===task&&task.worker===engine
  const fail=()=>{if(valid())finish(task,'failed')}
  function watchdog(){
   clearTimeout(task.timer)
   task.timer=setTimeout(fail,30000)
  }
  function next(){
   while(values.length<positions.length){
    position=new Chess(positions[values.length])
    if(!position.isGameOver()){
     value=null
     engine.postMessage('position fen '+positions[values.length])
     engine.postMessage('go movetime '+speed)
     watchdog()
     return
    }
    const mate=position.isCheckmate()
    values.push({cp:mate?(position.turn()==='w'?-10000:10000):0,mate:mate?'Mate':'Draw'})
   }
   finish(task,'done')
  }
  try{
   engine=task.worker=idle||new Worker('stockfish-19-single.js')
   engine.onerror=fail
   engine.onmessage=({data})=>{
    if(!valid())return
    try{
     if(data==='uciok'){engine.postMessage('isready');return}
     if(data==='readyok'){next();return}
     const r=data.match(/score (cp|mate) (-?\d+)/)
     if(r){
      const n=Number(r[2])*(position.turn()==='w'?1:-1)
      value=r[1]==='cp'?{cp:n}:{cp:Math.sign(n)*10000,mate:(n<0?'−':'')+'M'+Math.abs(n)}
     }
     if(!data.startsWith('bestmove'))return
     if(!value){fail();return}
     const move=data.split(' ')[1]
     values.push({...value,move,san:position.move(move).san})
     if(values.length%8===0)checkpoint(task)
     if(values.length<positions.length)changed(task)
     next()
    }catch{fail()}
   }
   watchdog()
   // Reuse the loaded 99 MB engine only across consecutive completed jobs.
   if(idle){
    engine.postMessage('ucinewgame')
    engine.postMessage('isready')
   }else engine.postMessage('uci')
  }catch{finish(task,'failed')}
 }
 async function read(task){
  const saved=await cache(task.key)
  if(jobs.get(task.key)!==task)return
  if(Array.isArray(saved)&&saved.length<=task.positions.length)task.values=saved
  if(task.values.length===task.positions.length){finish(task,'done');return}
  task.state='queued'
  if(focused===task&&active)suspend()
  changed(task);pump()
 }
 function request({key,h,positions},record,speed){
  key='analysis:19-full:'+speed+':'+key
  let task=jobs.get(key)
  if(!task){
   const hot=lookup(key)
   task={key,h,positions,speed,records:new Map(),values:hot||[],state:hot?'done':'loading'}
   if(!hot){jobs.set(key,task);read(task)}
  }
  if(record){
   task.records.set(record.id,record)
   if(task.state==='done'){
    if(pending.delete(record.id))persist()
    byId.delete(record.id)
   }else{
    pending.set(record.id,speed);byId.set(record.id,task);persist()
   }
  }
  return task
 }
 function focus(task){
  const prior=focused
  focused=task
  // A private pasted PGN has no history row to update after the user leaves.
  if(prior&&prior!==task&&!prior.records.size&&jobs.get(prior.key)===prior&&!paused){
   release(prior);jobs.delete(prior.key)
  }
  if(task?.state==='queued'&&active)suspend()
  pump()
 }
 function pause(value){
  paused=value
  if(paused)suspend()
  else pump()
 }
 function restore(game,parse){
  const speed=pending.get(game.id)
  if(!speed||byId.has(game.id)||!game.supported)return
  try{
   const task=request(parse(game.pgn),game,speed)
   if(task.state==='done')changed(task)
  }catch{pending.delete(game.id);persist()}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)checkpoint(active)})
 return {request,focus,pause,restore,status:id=>byId.get(id)}
}

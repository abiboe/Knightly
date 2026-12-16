// Engine interface shared by practice and review. The transport is selected
// here so presentation modules never create workers or call JNI directly.
export function createEngine(transport){
 const endpoint=transport||(window.KnightlyNative?nativeSearch(window.KnightlyNative):new Worker('stockfish-19-single.js'))
 const listeners=new Set()
 const api={
  postMessage(command){endpoint.postMessage(command)},
  analyze(position,limits){api.postMessage('position '+position);api.postMessage('go '+limits)},
  stop(){endpoint.postMessage('stop')},
  quit(){listeners.clear();endpoint.onmessage=endpoint.onerror=null;endpoint.terminate()},
  terminate(){api.quit()},
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
 }
 endpoint.onmessage=event=>{
  const type=event.data.split(' ')[0]
  for(const fn of listeners)fn({type,data:event.data})
  if(type==='info'){
   const depth=event.data.match(/\bdepth (\d+)/)?.[1]
   if(depth)for(const fn of listeners)fn({type:'progress',depth:Number(depth)})
  }
  api.onmessage?.(event)
 }
 endpoint.onerror=error=>api.onerror?.(error)
 return api
}
export function nativeSearch(bridge){
 const callbacks=window.knightlyCallbacks??=new Map()
 window.knightlyResult=(id,result)=>{
  const fn=callbacks.get(id);callbacks.delete(id);fn?.(result)
 }
 let id=null,fen='',moves='',closed=false,reset=true
 const options={}
 function cancel(){
  if(!id)return
  callbacks.delete(id);bridge.cancel(id);id=null
 }
 function send(data){if(!closed)api.onmessage?.({data})}
 const api={
  terminate(){closed=true;cancel()},
  postMessage(cmd){
   if(closed)return
   if(cmd==='uci'){queueMicrotask(()=>{send('id name Stockfish 19 ARM64');send('uciok')});return}
   if(cmd==='isready'){queueMicrotask(()=>send('readyok'));return}
   if(cmd==='ucinewgame'){reset=true;return}
   if(cmd==='stop'){cancel();return}
   const option=cmd.match(/^setoption name (.+) value (.+)$/)
   if(option){options[option[1]]=option[2];return}
   if(cmd.startsWith('position ')){
    const [root,history='']=cmd.slice(9).split(' moves ')
    fen=root==='startpos'?'':root.slice(4);moves=history
    return
   }
   if(!cmd.startsWith('go '))return
   cancel()
   id=crypto.randomUUID()
   const token=id
   callbacks.set(token,result=>{
    if(closed||id!==token)return
    id=null
    if(!result){api.onerror?.(new Error('Native search failed'));return}
    for(const line of result.split('\n'))if(line)send(line)
   })
   const ms=Number(cmd.match(/movetime (\d+)/)?.[1]||2000)
   const depth=Number(cmd.match(/depth (\d+)/)?.[1]||0)
   const elo=options.UCI_LimitStrength==='true'?Number(options.UCI_Elo):0
   if(!bridge.analyze(id,fen,moves,ms,depth,elo,Number(options.MultiPV||1),reset)){
    cancel();queueMicrotask(()=>api.onerror?.(new Error('Native search rejected')))
   }
   reset=false
  }
 }
 return api
}

// Only an explicit game-history Review action calls submit. Restoring a
// ticket polls the original job and never starts another foreground service.
export function nativeReviews({validate,remember,recall,changed,finish}){
 const bridge=window.KnightlyNative
 const tickets=new Map()
 const key=id=>'android-review:'+id
 let timer
 function complete(task,state){
  tickets.delete(task.ticket)
  for(const id of task.records.keys())remember(key(id),'')
  finish(task,state)
  bridge.forget(task.ticket)
  if(!tickets.size){clearInterval(timer);timer=null}
 }
 function poll(){
  for(const [ticket,task] of tickets){
   const data=bridge.result(ticket)
   if(data==='failed'){complete(task,'failed');continue}
   if(!data.startsWith('[')){
    const [state,count]=data.split(':')
    const evaluated=task.values.length+Number(count)
    if(task.state!==state||task.evaluated!==evaluated){
     task.state=state;task.evaluated=evaluated;changed(task)
    }
    continue
   }
   if(task.validating)continue
   task.validating=true
   validate(task.positions.slice(task.values.length),JSON.parse(data)).then(values=>{
    task.values.push(...values)
    complete(task,'done')
   },()=>complete(task,'failed'))
  }
 }
 function attach(task,existing){
  const ticket=existing||crypto.randomUUID()
  if(!existing&&!bridge.review(ticket,task.positions.slice(task.values.length).join('\n'),task.speed)){
   finish(task,'failed');return
  }
  task.ticket=ticket
  for(const id of task.records.keys())remember(key(id),ticket)
  tickets.set(ticket,task)
  if(!timer)timer=setInterval(poll,350)
  poll()
 }
 if(bridge)document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
 return {attach,available:!!bridge,existing:id=>recall(key(id)),stop:()=>bridge?.stopReviews(),size:()=>tickets.size}
}

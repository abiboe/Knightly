import {chessRequest} from './rules.js'
export function createChessClient(){
 const local=typeof Worker!=='function'||!Worker.prototype.addEventListener
 let worker,serial=0
 const pending=new Map()
 function send(message){
  if(local)return Promise.resolve().then(()=>chessRequest(message))
  return new Promise((resolve,reject)=>{
   if(!worker){
    worker=new Worker('chess-worker.js',{type:'module'})
    worker.onmessage=({data:{id,result,error}})=>{
     const job=pending.get(id)
     if(!job)return
     pending.delete(id)
     if(error)job.reject(Error(error));else job.resolve(result)
    }
    worker.onerror=()=>{
     for(const request of pending.values())request.reject(Error('Chess worker unavailable'))
     pending.clear();worker.terminate();worker=null
    }
   }
   const id=++serial
   pending.set(id,{resolve,reject})
   worker.postMessage({id,...message})
  })
 }
 const methods={
  isKingsideCastle(){return this.flags.includes('k')},
  isQueensideCastle(){return this.flags.includes('q')},
  isEnPassant(){return this.flags.includes('e')}
 }
 async function parse(pgn){
  const parsed=await send({type:'parse',pgn})
  for(const move of parsed.h)Object.setPrototypeOf(move,methods)
  return parsed
 }
 return {parse,legal:(fen,from)=>send({type:'legal',fen,from}),validate:(positions,results)=>send({type:'validate',positions,results})}
}

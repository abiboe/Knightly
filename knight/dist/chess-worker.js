import {Chess} from './chess.js'

// Transfer plain move records. chess.js methods live only in this worker.
self.onmessage=({data:{id,type,pgn,positions,results}})=>{
 try{
  if(type==='parse'){
   const game=new Chess()
   game.loadPgn(pgn.trim())
   const h=game.history({verbose:true})
   if(!h.length||h[0].color!=='w')throw Error('Unsupported notation')
   self.postMessage({id,result:{h,g:game.getHeaders(),positions:[h[0].before,...h.map(m=>m.after)],key:h[0].before+':'+h.map(m=>m.lan).join(' ')}})
  }else if(type==='validate'){
   if(positions.length!==results.length)throw Error('Incomplete analysis')
   const result=positions.map((fen,i)=>{
    const [move,type,n]=results[i],board=new Chess(fen),white=board.turn()==='w'
    if(board.isGameOver()){
     const mate=board.isCheckmate()
     return {cp:mate?(white?-10000:10000):0,mate:mate?'Mate':'Draw'}
    }
    const score=white?n:-n
    const value=type==='cp'?{cp:score}:{cp:Math.sign(score)*10000,mate:(score<0?'−':'')+'M'+Math.abs(score)}
    return {...value,move,san:board.move(move).san}
   })
   self.postMessage({id,result})
  }else throw Error('Unknown request')
 }catch(error){self.postMessage({id,error:error.message})}
}

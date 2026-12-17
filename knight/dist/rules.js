import {Chess} from './chess.js'

// The same rules handle a worker request and a synchronous test transport.
export function chessRequest({type,pgn,positions,results,fen,from}){
 if(type==='legal')return new Chess(fen).moves({square:from,verbose:true})
  if(type==='parse'){
   const game=new Chess()
   const annotations=[]
   const glyphs={'!!':'Brilliant','!':'Great move','3':'Brilliant','1':'Great move'}
   game.loadPgn(pgn.trim(),{onMoveAnnotation(suffix,nags){
    annotations.push(glyphs[suffix]||nags.map(n=>glyphs[n]).find(Boolean))
   }})
   const h=game.history({verbose:true})
   h.forEach((move,index)=>{if(annotations[index])move.annotation=annotations[index]})
   if(!h.length||h[0].color!=='w')throw Error('Unsupported notation')
   return {h,g:game.getHeaders(),positions:[h[0].before,...h.map(m=>m.after)],key:h[0].before+':'+h.map(m=>m.lan).join(' ')}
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
   return result
  }else throw Error('Unknown request')

}

// Fast path only for unambiguous first moves from the standard position.
// The full PGN is always validated independently before navigation is enabled.
export function openingMove(pgn){
 const headers=pgn.match(/^(?:\s*\[[^\n\r]+\]\s*)*/)?.[0]||''
 if(/\[(?:FEN|SetUp|Variant)\s/i.test(headers))return null
 const san=pgn.slice(headers.length).trimStart().match(/^1\.\s*([a-h][34]|N[acfh]3)(?=\s|$)/)?.[1]
 if(!san)return null
 try{return new Chess().move(san)}catch{return null}
}

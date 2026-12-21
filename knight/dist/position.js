import {Chess} from './chess.js'

function checkMaterial(game,color){
 const counts={p:0,k:0,q:0,r:0,n:0,light:0,dark:0}
 const pieces=game.board().flat().filter(piece=>piece?.color===color)
 for(const {type,square} of pieces)counts[type==='b'?game.squareColor(square):type]++
 const name=color==='w'?'White':'Black'
 if(pieces.length>16||counts.p>8)throw Error(name+' can have at most 16 pieces and 8 pawns.')
 const promotions=Math.max(0,counts.q-1)+Math.max(0,counts.r-2)+Math.max(0,counts.n-2)+
  Math.max(0,counts.light-1)+Math.max(0,counts.dark-1)
 if(counts.p+promotions>8)throw Error(name+' has too many pieces for the number of remaining pawns.')
}

function checkCastling(game,rights){
 if(rights==='-')return
 if(!/^[KQkq]+$/.test(rights)||new Set(rights).size!==rights.length){
  throw Error('Use each castling right once, or use a dash for none.')
 }
 for(const right of rights){
  const white=right===right.toUpperCase(),color=white?'w':'b',rank=white?'1':'8'
  const king=game.get('e'+rank),rook=game.get((right.toUpperCase()==='K'?'h':'a')+rank)
  if(king?.type!=='k'||king.color!==color||rook?.type!=='r'||rook.color!==color){
   throw Error('Castling right '+right+' needs the king and rook on their starting squares.')
  }
 }
}

function checkEnPassant(game,target,halfmove){
 if(target==='-')return
 const blackMoved=game.turn()==='w',file=target[0]
 const pawn=game.get(file+(blackMoved?'5':'4'))
 if(game.get(target)||game.get(file+(blackMoved?'7':'2'))||
    pawn?.type!=='p'||pawn.color!==(blackMoved?'b':'w')||Number(halfmove)!==0){
  throw Error('An en passant target requires a pawn that just advanced two squares and a zero halfmove clock.')
 }
}

export function validatePosition(fen){
 const fields=typeof fen==='string'?fen.trim().split(/\s+/):[]
 if(fields.length!==6)throw Error('Enter a complete FEN with all six fields.')
 const [placement,turn,rights,target,halfmove,fullmove]=fields
 // Match the native engine's counter limits and reject values chess.js would truncate with parseInt.
 if(!/^\d{1,4}$/.test(halfmove)||!/^\d{1,6}$/.test(fullmove)||Number(fullmove)===0){
  throw Error('Use a halfmove clock from 0 to 9999 and a move number from 1 to 999999.')
 }
 if(/[09]/.test(placement))throw Error('Use digits 1 through 8 for empty squares.')
 const normalized=fields.join(' ')
 if(normalized.length>=130)throw Error('The FEN is too long. Check the board and its six fields.')
 const game=new Chess(normalized)
 const previous=turn==='w'?'b':'w'
 if(game.isAttacked(game.findPiece({type:'k',color:previous})[0],turn)){
  throw Error('The side that just moved cannot be in check. Check the kings or change whose turn it is.')
 }
 checkMaterial(game,'w')
 checkMaterial(game,'b')
 checkCastling(game,rights)
 checkEnPassant(game,target,halfmove)
 return game.fen({forceEnpassantSquare:true})
}

import {Chess} from './chess.js'

// Original PGNs retain tags, clocks and comments. A branch is a new game
// with its actual moves up to the cursor and no link to the recorded finish.
export function shareNotation({screen,review,practiceBoard}){
 if(screen==='review'){
  const {data,record}=review
  const link=record?.url
  if(!/^https:\/\/(?:www\.)?chess\.com\/game\/(?:live|daily)\/\d+\/?$/i.test(link)||/^\[Link\s/im.test(data.pgn))return data.pgn
  const separator=data.pgn.trimStart().startsWith('[')?'\n':'\n\n'
  return '[Link "'+link+'"]'+separator+data.pgn
 }
 if(screen!=='practice'||!practiceBoard?.history.length)return null
 const {history,players,branch}=practiceBoard
 const game=new Chess(history[0].before)
 for(const move of history)game.move(move.lan)
 game.setHeader('Event',branch?'Knightly variation':'Knightly practice')
 game.setHeader('White',players[0])
 game.setHeader('Black',players[1])
 game.setHeader('Result',game.isCheckmate()?(game.turn()==='w'?'0-1':'1-0'):game.isDraw()?'1/2-1/2':'*')
 return game.pgn()
}
export function setupSharing(store){
 store.on('shareGame',async()=>{
  const text=shareNotation(store.getState())
  if(!text)return
  if(window.KnightlyNative?.shareGame){
   window.KnightlyNative.shareGame(text)
   return
  }
  if(navigator.share){
   try{await navigator.share({title:'Knightly game',text});return}
   catch(error){if(error.name==='AbortError')return}
  }
  store.dispatch('downloadGame',{text})
 })
}

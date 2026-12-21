import {Chess} from './chess.js'

const isGameURL=value=>typeof value==='string'&&/^https:\/\/(?:www\.)?chess\.com\/game\/(?:live|daily)\/\d+\/?$/i.test(value)
// Original games carry one canonical Link. A variation uses a separate
// Source tag so a recipient can distinguish its moves from the recorded game.
export function shareNotation({screen,review,practiceBoard}){
 if(screen==='review'){
  const {data,record}=review
  const link=record?.url
  if(!isGameURL(link))return data.pgn
  const body=data.pgn.trimStart()
  const end=body.startsWith('[')?body.search(/\r?\n[ \t]*\r?\n/):0
  const tags=body.slice(0,end<0?body.length:end).replace(/^\[Link\s+[^\r\n]*\][ \t]*\r?\n?/gim,'')
  const pgn=(tags+body.slice(end<0?body.length:end)).trimStart()
  return '[Link "'+link+'"]'+(pgn.startsWith('[')?'\n':'\n\n')+pgn
 }
 if(screen!=='practice'||!practiceBoard?.history.length)return null
 const {history,players,branch,standalone}=practiceBoard
 const game=new Chess(standalone&&practiceBoard.rootFen?practiceBoard.rootFen:history[0].before)
 for(const move of history)game.move(move.lan)
 game.setHeader('Event',standalone?'Knightly analysis':branch?'Knightly variation':'Knightly practice')
 if(branch&&isGameURL(review?.record?.url))game.setHeader('Source',review.record.url)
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

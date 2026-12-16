import {Chess} from './chess.js'
import {createEngine} from './engine.js'

// A comparison never edits the recorded moves or the player's practice save.
export function setupComparison(store,reviews){
 const {on,dispatch,getState,subscribe}=store
 let engine,timeout
 function stop(){
  clearTimeout(timeout)
  if(!engine)return
  engine.quit();engine=null
  reviews.pause(false)
 }
 function close(){stop();dispatch('comparison',null)}
 subscribe('screen',close)
 subscribe('cursor',close)
 on('closeComparison',close)
 on('compare',(ply,previous=null,step=0)=>{
  const {review,analysis}=getState()
  const root=Math.max(0,ply-1),best=analysis.values[root]
  if(!best?.move)return
  const game=new Chess(review.data.positions[root])
  const first=game.move(best.move)
  stop()
  if(previous?.line[0].before===first.before&&previous.line[0].lan===first.lan&&previous.line[step]){
   dispatch('comparison',{...previous,at:step,pending:false,expanded:previous.line.length>1})
   return
  }
  dispatch('comparison',{ply,root,line:[first],at:0,expanded:false})
 })
 on('lineStep',at=>dispatch('comparison',state=>state?.line[at]?{...state,at}:state))
 on('explainLine',()=>{
  const state=getState().comparison
  if(!state||state.expanded)return
  const first=state.line[0],game=new Chess(first.after)
  if(game.isGameOver()){dispatch('comparison',{...state,expanded:true});return}
  dispatch('comparison',{...state,expanded:true,pending:true})
  reviews.pause(true)
  const finish=(pv,failed=false)=>{
   stop()
   const line=[first]
   for(const lan of pv.slice(0,5)){
    try{line.push(game.move(lan))}catch{break}
   }
   dispatch('comparison',{...state,line,expanded:true,failed})
  }
  try{
   const search=engine=createEngine()
   let pv=[]
   timeout=setTimeout(()=>{if(engine===search)finish([],true)},15000)
   search.onerror=()=>{if(engine===search)finish([],true)}
   search.subscribe(({type,data})=>{
    if(engine!==search)return
    if(type==='uciok')search.postMessage('isready')
    if(type==='readyok')search.analyze('fen '+first.after,'movetime 350')
    if(type==='info'&&data.includes(' pv '))pv=data.split(' pv ')[1].trim().split(/\s+/)
    if(type==='bestmove'){
     const choice=data.split(' ')[1]
     finish(pv[0]===choice?pv:[choice])
    }
   })
   search.postMessage('uci')
  }catch{if(!engine)reviews.pause(false);finish([],true)}
 })
}

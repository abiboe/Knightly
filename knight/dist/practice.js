import {createEngine} from './engine.js'
import {DEFAULT_POSITION} from './chess.js'
import {validatePosition} from './position.js'
// Practice owns a local board and engine. It never sends moves to an online service.
export function setupPractice(ui){
 const {Chess,playSound,remember,recall,explain,pieces,store,rules}=ui
 const storageKey='knightly-practice-v1'
 const legacyLevels=new Map([['0',800],['6',1600],['13',2300],['20',3200]])
 function strength(value){
  const rating=legacyLevels.get(String(value))??Number(value)
  return Number.isInteger(rating)&&rating>=250&&rating<=3200&&rating%10===0?rating:800
 }
 const {dispatch,on}=store
 const clearDrag=()=>dispatch('practiceReset',{})
 let game,side,level,flipped,moves=[],selected='',hint=null
 let engine,ready=false,job=null,timeout,failed=false
 let branch=null,feedback=null,analysis=null,future=[]
 const exploring=()=>branch?.both===true
 const active=()=>store.getState().practiceScreen?.active
 const myTurn=()=>active()&&(exploring()||game.turn()===side)&&!game.isGameOver()
 const playerNames=()=>exploring()?['White','Black']:side==='w'?['You','Stockfish 19']:['Stockfish 19','You']
 const lastMove=()=>moves[moves.length-1]

 function persist(){
  if(branch?.standalone)return
  const state={side,level,moves:moves.map(m=>m.lan)}
  if(feedback)state.feedback={lan:feedback.played.lan,grade:feedback.grade,detail:feedback.detail}
  if(branch){branch.save({...state,both:branch.both,future:future.map(m=>m.lan),flipped});return}
  remember(storageKey,JSON.stringify(state))
  dispatch('practiceTitle',{resume:true})
 }

 function clearGrade(){feedback=null;dispatch('practiceGrade',null)}
 function showGrade(){
  if(!feedback)return
  const {played,grade,detail}=feedback
  dispatch('practiceGrade',{text:played.san+' · '+grade+(detail?' · '+detail:''),label:grade,
   played:lastMove()===played||game.get(played.to)?.color===played.color?played:null})
 }
 function gradeSearch(fen){
  job.score=null
  engine.postMessage('setoption name MultiPV value 1')
  engine.postMessage('setoption name UCI_LimitStrength value false')
  engine.analyze('fen '+fen,'depth 7 movetime 160')
 }
 function gradeResponse(data){
  const played=job.grading
  const result=data.match(/score (cp|mate) (-?\d+)/)
  if(result)job.score=result[1]==='cp'?Number(result[2]):Math.sign(Number(result[2]))*10000
  if(!data.startsWith('bestmove '))return
  if(job.score!==null){
   if(job.before===undefined){
    job.before=job.score
    job.best=data.split(' ')[1]
    if(job.best!==played.lan){gradeSearch(played.after);return}
   }
   // Engine scores use the side to move, which changes after the move.
   feedback={played,grade:ui.gradeMove(job.best,played.lan,job.before,-job.score),
    detail:job.best===played.lan?'':'Best was '+new Chess(played.before).move(job.best).san}
   showGrade();persist()
  }
  job.grading=null
  sendSearch()
 }
 function stopEngine(){
  clearTimeout(timeout)
  engine?.terminate()
  engine=null;ready=false;job=null;failed=false
 }
 function engineFailure(){
  stopEngine();failed=true;status()
 }
 // Below Stockfish's UCI floor, mix best play with progressively lower-ranked
 // lines at shallow depth. Only use candidates from the same completed search.
 function beginnerMove(search,best){
  const lines=search.lines
  if(!lines.length||lines[0]?.move!==best||lines[0].mate)return best
  const turn=Math.floor(moves.length/2)
  const allowance=(1320-search.rating)/1070
  const rank=Math.round([.45,0,.75,.25,0,1,.6,0][turn%8]*allowance*(lines.length-1))
  for(let i=rank;i>0;i--){
   const line=lines[i]
   if(line&&!line.mate&&lines[0].score-line.score<=35+400*allowance)return line.move
  }
  return best
 }
 function sendSearch(){
  if(job.grading){gradeSearch(job.grading.before);return}
  const {rating,hint}=job
  const limited=rating>=1320&&rating<3200
  engine.postMessage('setoption name Skill Level value 20')
  engine.postMessage('setoption name MultiPV value '+(rating<1320?8:1))
  engine.postMessage('setoption name UCI_LimitStrength value '+limited)
  if(limited)engine.postMessage('setoption name UCI_Elo value '+rating)
  const position=(branch?'fen '+branch.fen:'startpos')+(moves.length?' moves '+moves.map(m=>m.lan).join(' '):'')
  const limits=rating<1320?'depth '+job.depth:'movetime '+(hint?550:rating===3200?2000:Math.round(250+500*(rating-1320)/1880))
  engine.analyze(position,limits)
 }
 function think(isHint,grading=null,background=false){
  if(job||!active()||game.isGameOver()||myTurn()!==isHint)return
  failed=false
  const rating=isHint?3200:level
  job={hint:isHint,grading,background,position:game.fen(),rating,depth:2+Math.floor((rating-250)/180),lines:[],
   earliest:performance.now()+ui.motion()}
  status()
  timeout=setTimeout(engineFailure,30000)
  if(ready){sendSearch();return}
  try{
   const w=engine=createEngine()
   w.onerror=()=>{if(engine===w)engineFailure()}
   w.onmessage=({data})=>{
    if(engine!==w||!job||!active())return
    if(data==='uciok'){w.postMessage('isready');return}
    if(data==='readyok'){ready=true;sendSearch();return}
    if(job.grading){gradeResponse(data);return}
    if(job.hint&&exploring()&&data.startsWith('info depth ')){
     const pv=data.match(/ score (cp|mate) (-?\d+) .* pv (.+)/)
     if(pv)job.pv=pv
    }
    if(job.rating<1320&&data.startsWith('info depth '+job.depth+' ')){
     const line=data.match(/ multipv (\d+) score (cp|mate) (-?\d+) .* pv (\S+)/)
     if(line)job.lines[Number(line[1])-1]={move:line[4],score:Number(line[3]),mate:line[2]==='mate'}
    }
    if(!data.startsWith('bestmove '))return
    if(job.position!==game.fen()){stopEngine();return}
    const best=data.split(' ')[1]
    const choice=job.rating<1320?beginnerMove(job,best):best
    const legal=game.moves({verbose:true})
    const move=legal.find(m=>m.lan===choice)||legal.find(m=>m.lan===best)
    if(!move){engineFailure();return}
    clearTimeout(timeout)
    if(job.hint){
     const {background,play,pv}=job
     job=null
     if(exploring())showAnalysis(move,pv)
     if(play){commit(move,true);return}
     if(!background){hint=move;selected=''}
     markers();status()
    }else{
     // Give the player's slide time to finish even on very short searches.
     timeout=setTimeout(()=>{job=null;commit(move)},Math.max(0,job.earliest-performance.now()))
    }
   }
   w.postMessage('uci')
  }catch{engineFailure()}
 }
 function showAnalysis(move,pv){
  const line=[],copy=new Chess(game.fen())
  const score=pv?Number(pv[2])*(game.turn()==='w'?1:-1):null
  if(pv&&pv[3].startsWith(move.lan)){
   for(const lan of pv[3].trim().split(/\s+/).slice(0,5)){
    try{line.push(copy.move(lan).san)}catch{break}
   }
  }
  analysis={move}

  const mate=pv?.[1]==='mate'
  dispatch('lineEval',{
   score:score===null?'…':mate?(score<0?'−':'')+'M'+Math.abs(score):(score>0?'+':'')+(score/100).toFixed(2),
   height:score===null?null:(50+48*Math.tanh((mate?Math.sign(score)*10000:score)/500))+'%',
   continuation:'Stockfish 19  ·  '+(line.length?line.join('   '):move.san)
  })
 }
 function evaluateLine(grading=null){
  if(!exploring())return
  analysis=null
  const mate=game.isCheckmate(),over=game.isGameOver()
  dispatch('lineEval',{score:mate?'Mate':over?'Draw':'…',height:mate?(game.turn()==='b'?'100%':'0%'):'50%',
   continuation:over?'End of line':'Stockfish 19  ·  Analyzing…'})
  if(!over)think(true,grading,true)
 }
 function resultSummary(){
  if(game.isCheckmate()){
   const whiteWon=game.turn()==='b'
   return {title:game.turn()===side?'You lost':'You won',reason:'Checkmate',score:whiteWon?'1–0':'0–1'}
  }
  const reason=game.isStalemate()?'Stalemate':game.isInsufficientMaterial()?'Insufficient material':
   game.isThreefoldRepetition()?'Threefold repetition':'Fifty-move rule'
  return {title:'Draw',reason,score:'½–½'}
 }
 function status(){
  const over=game.isGameOver(),ours=exploring()||game.turn()===side
  const color=game.turn()==='w'?'White':'Black'
  let title=ours?(game.inCheck()?'You’re in check':'Your move'):'Stockfish is thinking…'
  let detail=ours?'Tap a piece, then its destination, or drag it.':'Playing as '+(side==='w'?'White':'Black')+'.'
  if(over){
   title=game.isCheckmate()?(exploring()?'Checkmate · '+(color==='White'?'Black':'White')+' wins':ours?'Checkmate · You lost':'Checkmate · You won'):'Draw'
   detail=game.isDraw()?resultSummary().reason+'.':
    branch?.standalone?'Select an earlier move to try another line.':'Review the game to see the turning points.'
  }else if(failed){
   title='Engine paused';detail='Retry to restart Stockfish from this position.'
  }else if(job?.hint&&!job.background){
   title=job.play?'Playing best move…':'Finding best move…'
   detail=job.play?'Stockfish will play when ready.':'Tap again to play the suggestion.'
  }else if(hint){
   title=hint.san+' · '+hint.from+' → '+hint.to
   detail='Tap Play '+hint.san+' or move the '+pieces[hint.piece]+'. '+explain(hint)
  }else if(exploring()){
   title=color+' to move'+(game.inCheck()?' · Check':'')
   detail=branch.standalone?'Play either side or tap Best move twice.':'Play either side or tap Best move twice. Your original game stays unchanged.'
  }else if(ours&&lastMove()){
   detail='Stockfish played '+lastMove().san+'. '+(game.inCheck()?'Get your king out of check.':'Select a piece to see legal moves.')
  }
  ui.store.dispatch('practice',{title,detail,canMove:ours&&!over,failed,hint:!!hint,
   disabled:over||!ours||!!job?.play||failed,
   action:hint?'Play '+hint.san:job?.play?'Playing…':job?.hint&&!job.background?'Tap to play':'Best move',
   hideHint:!hint&&!(job?.hint&&!job.background),undo:moves.length>(branch?0:side==='b'?1:0),
   review:!!moves.length,forward:!!future.length})
 }

 let markerId=0,targets
 function markers(){
  const id=++markerId,fen=game.fen()
  const king=game.inCheck()?game.board().flat().find(p=>p?.type==='k'&&p.color===game.turn())?.square:null
  const publish=list=>dispatch('practiceMarkers',{selected,targets:[...new Map(list.map(m=>[m.to,m])).values()],king,hint:hint?.lan})
  publish([])
  targets=selected?rules.legal(fen,selected):null
  targets?.then(list=>{if(active()&&markerId===id)publish(list)},()=>{if(markerId===id)engineFailure()})
 }
 function display(delta){
  const fen=branch?.standalone&&!moves.length?branch.fen:game.fen()
  dispatch('practiceBoard',{fen,played:lastMove(),delta,players:playerNames(),flipped,
   history:[...(branch?.history||[]),...moves],standalone:!!branch?.standalone,
   rootFen:branch?.standalone?branch.fen:null,
   branch:branch&&!branch.standalone?{original:branch.original}:null,
   moves:moves.slice(),future:future.slice(),side,level})
  markers();status();showGrade()
 }
 function commit(move,knownBest=false){
  if(job)stopEngine()
  if(exploring()||game.turn()===side)clearGrade()
  const assisted=knownBest||hint?.lan===move.lan||analysis?.move.lan===move.lan
  const played=game.move(move.lan)
  future=[];analysis=null
  moves.push(played);hint=null;selected='';failed=false
  if((exploring()||played.color===side)&&(assisted||played.san.endsWith('#')))feedback={played,grade:'Best move'}
  persist();playSound(played);display(1)
  if(exploring()){evaluateLine(feedback?null:played);return}
  if(game.isGameOver()){
   stopEngine()
   if(!branch)dispatch('practiceResult',resultSummary())
  }
  else if(!myTurn())think(false,feedback?null:played)
 }
 function start(saved,opening=false){
  const next=branch?new Chess(branch.fen):new Chess()
  const history=saved.moves.map(lan=>next.move(lan))
  if(!['w','b'].includes(saved.side))throw Error('Invalid practice settings')
  stopEngine();clearGrade()
  game=next;side=saved.side;level=strength(saved.level);flipped=branch?(saved.flipped??branch.flipped):side==='b'
  analysis=null;future=[]
  if(branch){
   branch.both=saved.both??opening
   const copy=new Chess(game.fen())
   future=(saved.future||[]).map(lan=>copy.move(lan))
  }

  dispatch('practiceScreen',{active:true,branch:!!branch&&!branch.standalone,standalone:!!branch?.standalone,both:exploring()})
  modeControls()
  moves=history;hint=null;selected='';clearDrag()
  const played=moves.at(exploring()||lastMove()?.color===side?-1:-2)
  const prior=saved.feedback
  if(played&&(exploring()||played.color===side)&&played.lan===prior?.lan&&
     ['Best move','Excellent move','Good move','Inaccuracy','Mistake','Blunder'].includes(prior.grade)){
   feedback={played,grade:prior.grade,detail:prior.detail}
  }

  ui.pauseReviews(true)
  display(0)
  if(opening)return
  persist()
  if(exploring())evaluateLine()
  else if(!myTurn()&&!game.isGameOver())think(false)
 }
 function leave(){

  stopEngine();clearGrade();clearDrag();markerId++
  branch=null
  dispatch('practiceScreen',{active:false,branch:false,both:false})
  ui.pauseReviews(false)
 }
 function setup(){dispatch('practiceSetup',{side,level,replace:!!recall(storageKey)})}
 if(recall(storageKey))dispatch('practiceTitle',{resume:true})
 on('practice',()=>{
  if(recall(storageKey)){
   try{start(JSON.parse(recall(storageKey)));return}catch{remember(storageKey,'')}
  }
  setup()
 })
 function startAnalysis(fen,orientation){
  branch={standalone:true,fen,flipped:orientation}
  start({side:fen.split(' ')[1],level:level||800,both:true,moves:[]})
 }
 on('newAnalysis',()=>startAnalysis(DEFAULT_POSITION,false))
 on('setAnalysisPosition',fen=>{
  if(active()&&branch?.standalone)startAnalysis(validatePosition(fen),flipped)
 })
 on('startGame',(color,level)=>start({side:color==='random'?(Math.random()<.5?'w':'b'):color,level,moves:[]}))
 on('restart',setup)
 on('rematch',()=>{if(active()&&!branch&&game.isGameOver())start({side,level,moves:[]})})
 on('leavePractice',()=>{
  if(!active())return false
  const resume=branch?.resume
  leave()
  if(resume){resume();return true}
  return false
 })
 function modeControls(){dispatch('practiceMode',{both:exploring()})}
 function changeMode(both){
  if(!branch||branch.both===both)return
  stopEngine();clearGrade();clearDrag()
  branch.both=both;hint=null;selected='';analysis=null
  if(!both)side=lastMove()?.color||game.turn()
  modeControls();persist();display(0)
  if(both)evaluateLine()
  else if(!myTurn())think(false)
 }
 on('both',()=>{changeMode(true)})
 on('opponent',()=>{changeMode(false)})
 function seek(index){
  if(!branch||index<0||index>moves.length+future.length||index===moves.length)return
  if(!exploring()){branch.both=true;modeControls()}
  const delta=index-moves.length
  stopEngine();clearGrade();clearDrag();hint=null;selected=''
  while(moves.length>index){game.undo();future.unshift(moves.pop())}
  while(moves.length<index)moves.push(game.move(future.shift().lan))
  if(Math.abs(delta)===1)playSound(delta>0?lastMove():future[0])
  persist();display(delta);evaluateLine(lastMove())
 }

 on('seek',seek)
 on('forward',()=>seek(moves.length+1))
 on('practiceFlip',()=>{flipped=!flipped;display(0);if(branch)persist()})
 on('retryEngine',()=>exploring()?evaluateLine():think(myTurn()))
 on('ask',()=>{
  if(!myTurn())return
  if(hint){commit(hint,true);return}
  if(job?.hint){
   if(job.background)job.background=false
   else job.play=true
   status();return
  }
  if(analysis){hint=analysis.move;selected='';markers();status();return}
  think(true)
 })
 on('hideHint',()=>{
  if(job?.hint){
   if(exploring()){job.background=true;job.play=false}
   else stopEngine()
  }
  hint=null;markers();status()
 })
 on('undo',()=>{
  if(!store.getState().practice.undo)return
  if(exploring()){seek(moves.length-1);return}
  stopEngine();clearGrade();hint=null;selected=''
  let delta=0
  do{game.undo();moves.pop();delta--}while(moves.length&&game.turn()!==side)
  persist();display(delta)
 })
 on('gameReview',()=>{
  if(!moves.length)return
  const [white,black]=playerNames()
  game.setHeader('White',white);game.setHeader('Black',black)
  game.setHeader('Result',game.isCheckmate()?(game.turn()==='w'?'0-1':'1-0'):game.isDraw()?'1/2-1/2':'*')
  const pgn=game.pgn()
  dispatch('practiceExit',{})
  ui.review(pgn,'You')
 })

 on('selectSquare',from=>{
  const previous=selected,own=myTurn()&&game.get(from)?.color===game.turn()
  if(own){
   if(job?.hint&&!job.background){
    if(exploring()){job.background=true;job.play=false}
    else stopEngine()
    status()
   }
   selected=from;markers()
  }
  return {previous,own}
 })
 on('drop',async(from,to,previous,piece,dragging,dropped)=>{
  if(!myTurn())return
  if(piece&&to===from){
   if(previous===from&&!dragging)selected=''
   markers()
  }else if(selected&&to&&targets){
   const id=markerId
   const legal=await targets.catch(()=>[])
   if(!active()||id!==markerId)return
   ui.chooseMove(legal.filter(m=>m.to===to),move=>{
    if(active()&&id===markerId){commit(move);dropped()}
   })
  }
 })
 return (fen,history,move,variation,save,resume,options)=>{
  branch={fen,history,resume,save,...options}
  if(variation){
   try{start(variation);return}catch{branch=null;resume();return}
  }
  const saved=recall(storageKey)
  let rating=level||800
  try{if(saved)rating=strength(JSON.parse(saved).level)}catch{}
  start({side:fen.split(' ')[1],level:rating,moves:[]},true)
  // Lay out the starting squares before moving from review into the variation.
  dispatch('practiceLayout',{})
  commit(game.moves({verbose:true}).find(candidate=>candidate.lan===move),options.knownBest)
 }
}

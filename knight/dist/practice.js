import {createEngine} from './engine.js'
// Practice owns a local board and engine. It never sends moves to an online service.
export function setupPractice(ui){
 const {Chess,$,board,say,arrow,highlight,playSound,remember,recall,paint,explain,pieces}=ui
 const storageKey='knightly-practice-v1'
 const legacyLevels=new Map([['0',800],['6',1600],['13',2300],['20',3200]])
 function strength(value){
  const rating=legacyLevels.get(String(value))??Number(value)
  return Number.isInteger(rating)&&rating>=250&&rating<=3200&&rating%10===0?rating:800
 }
 function showStrength(input,output,value){
  input.value=value
  const text=value===3200?'3200+ · Max':value<1320?'≈ '+value:String(value)
  say(output,text)
  input.setAttribute('aria-valuetext',value===3200?'3200, full strength':'About '+value)
 }
 let game,side,level,flipped,moves=[],selected='',hint=null,pointer=null
 let engine,ready=false,job=null,timeout,failed=false
 let branch=null,feedback=null,analysis=null,future=[]
 const exploring=()=>branch?.both===true
 const active=()=>document.body.classList.contains('practice')
 const myTurn=()=>active()&&(exploring()||game.turn()===side)&&!game.isGameOver()
 const playerNames=()=>exploring()?['White','Black']:side==='w'?['You','Stockfish 19']:['Stockfish 19','You']
 const lastMove=()=>moves[moves.length-1]

 function persist(){
  const state={side,level,moves:moves.map(m=>m.lan)}
  if(feedback)state.feedback={lan:feedback.played.lan,grade:feedback.grade,detail:feedback.detail}
  if(branch){branch.save({...state,both:branch.both,future:future.map(m=>m.lan),flipped});return}
  remember(storageKey,JSON.stringify(state))
  say('practiceTitle','Resume Stockfish game')
 }
 function clearGrade(){
  feedback=null
  $('feedback').hidden=true
 }
 function showGrade(){
  if(!feedback)return
  const {played,grade,detail}=feedback
  say('feedback',played.san+' · '+grade+(detail?' · '+detail:''))
  $('feedback').hidden=false
  $('feedback').dataset.grade=grade
  if(lastMove()===played||game.get(played.to)?.color===played.color)ui.gradeBadge(played,grade)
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
   feedback={played,grade:ui.gradeMove(job.best,played.lan,job.before+job.score),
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
  engine.postMessage((branch?'position fen '+branch.fen:'position startpos')+(moves.length?' moves '+moves.map(m=>m.lan).join(' '):''))
  if(rating<1320)engine.postMessage('go depth '+job.depth)
  else engine.postMessage('go movetime '+(hint?550:rating===3200?2000:Math.round(250+500*(rating-1320)/1880)))
 }
 function think(isHint,grading=null,background=false){
  if(job||!active()||game.isGameOver()||myTurn()!==isHint)return
  failed=false
  const rating=isHint?3200:level
  job={hint:isHint,grading,background,position:game.fen(),rating,depth:2+Math.floor((rating-250)/180),lines:[],
   earliest:performance.now()+Number($('motion').value)}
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
  if(score!==null){
   const mate=pv[1]==='mate'
   say('lineScore',mate?(score<0?'−':'')+'M'+Math.abs(score):(score>0?'+':'')+(score/100).toFixed(2))
   $('fill').style.height=(50+48*Math.tanh((mate?Math.sign(score)*10000:score)/500))+'%'
  }
  say('continuation','Stockfish 19  ·  '+(line.length?line.join('   '):move.san))
 }
 function evaluateLine(grading=null){
  if(!exploring())return
  analysis=null
  const mate=game.isCheckmate(),over=game.isGameOver()
  say('lineScore',mate?'Mate':over?'Draw':'…')
  $('fill').style.height=mate?(game.turn()==='b'?'100%':'0%'):'50%'
  say('continuation',over?'End of variation':'Stockfish 19  ·  Analyzing…')
  if(!over)think(true,grading,true)
 }
 function status(){
  const over=game.isGameOver(),ours=exploring()||game.turn()===side
  const color=game.turn()==='w'?'White':'Black'
  let title=ours?(game.inCheck()?'You’re in check':'Your move'):'Stockfish is thinking…'
  let detail=ours?'Tap a piece, then its destination, or drag it.':'Playing as '+(side==='w'?'White':'Black')+'.'
  if(over){
   title=game.isCheckmate()?(exploring()?'Checkmate · '+(color==='White'?'Black':'White')+' wins':ours?'Checkmate · You lost':'Checkmate · You won'):'Draw'
   detail=game.isStalemate()?'Stalemate.':game.isInsufficientMaterial()?'Insufficient material.':
    game.isThreefoldRepetition()?'Threefold repetition.':game.isDrawByFiftyMoves()?'Fifty-move rule.':'Review the game to see the turning points.'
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
   detail='Play either side or tap Best move twice. Your original game stays unchanged.'
  }else if(ours&&lastMove()){
   detail='Stockfish played '+lastMove().san+'. '+(game.inCheck()?'Get your king out of check.':'Select a piece to see legal moves.')
  }
  ui.store.dispatch('practice',{title,detail,failed,hint:!!hint,
   disabled:over||!ours||!!job?.play||failed,
   action:hint?'Play '+hint.san:job?.play?'Playing…':job?.hint&&!job.background?'Tap to play':'Best move',
   hideHint:!hint&&!(job?.hint&&!job.background),undo:moves.length>(branch?0:side==='b'?1:0),
   review:!!moves.length,forward:!!future.length})
 }
 ui.store.subscribe('practice',state=>{
  say('turn',state.title);say('advice',state.detail)
  $('ask').disabled=state.disabled
  $('ask').setAttribute('aria-pressed',String(state.hint))
  say('ask',state.action)
  $('hideHint').hidden=state.hideHint
  $('retryEngine').hidden=!state.failed
  $('undo').disabled=!state.undo
  $('gameReview').disabled=!state.review
  $('forward').disabled=!state.forward
 })
 function markers(){
  board.querySelectorAll('.selected,.destination,.suggestion,.checkline').forEach(el=>el.remove())
  if(game.inCheck()){
   const king=game.board().flat().find(p=>p?.type==='k'&&p.color===game.turn())
   if(king)highlight(king.square,'checkline')
  }
  if(selected)ui.legalTargets(game,selected)
  if(hint)arrow(hint.lan)
 }
 function display(delta){
  paint(game,lastMove(),delta,playerNames(),flipped,branch?[...branch.history,...moves]:moves)
  markers();status();showGrade()
  if(branch){
   $('bar').style.transform=flipped?'rotate(180deg)':''
   say('lineRoot',branch.original?'Game · '+branch.original:'From game end')
   $('timeline').replaceChildren(...[null,...moves,...future].map((m,index)=>{
    const button=document.createElement('button')
    button.textContent=m?m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san:'Start'
    button.setAttribute('aria-current',String(index===moves.length))
    button.onclick=()=>seek(index)
    return button
   }))
   const current=$('timeline').children[moves.length]
   $('timeline').scrollLeft=current.offsetLeft-$('timeline').clientWidth/2
   return
  }
  say('notation',(branch?'Variation · ':'')+moves.map((m,i)=>(m.color==='w'?m.before.split(' ')[5]+'. ':i===0?m.before.split(' ')[5]+'… ':'')+m.san).join('  '))
  $('notation').scrollTop=$('notation').scrollHeight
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
  if(game.isGameOver())stopEngine()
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
  $('mode').hidden=$('linePanel').hidden=!branch
  $('notation').hidden=!!branch
  modeControls()
  $('restart').hidden=$('gameReview').hidden=!!branch
  $('returnLine').hidden=!branch
  say('open',branch?'‹ Review':'‹ My games')
  moves=history;hint=null;selected='';pointer=null
  const played=moves.at(exploring()||lastMove()?.color===side?-1:-2)
  const prior=saved.feedback
  if(played&&(exploring()||played.color===side)&&played.lan===prior?.lan&&
     ['Best move','Good move','Inaccuracy','Mistake','Blunder'].includes(prior.grade)){
   feedback={played,grade:prior.grade,detail:prior.detail}
  }
  board.replaceChildren()
  document.body.classList.add('review','practice')
  ui.pauseReviews(true)
  window.scrollTo(0,0);display(0)
  if(opening)return
  persist()
  if(exploring())evaluateLine()
  else if(!myTurn()&&!game.isGameOver())think(false)
 }
 function leave(){
  stopEngine();clearGrade();pointer=null
  branch=null;say('open','‹ My games')
  document.body.classList.remove('practice','exploring')
  board.replaceChildren()
  ui.pauseReviews(false)
 }
 function setup(){
  $('side').querySelector('[value="'+(side||'w')+'"]').checked=true
  showStrength($('level'),'setupLevel',level??800)
  $('replaceNote').hidden=!recall(storageKey)
  $('setup').showModal()
 }
 $('level').oninput=e=>showStrength(e.target,'setupLevel',e.target.valueAsNumber)
 if(recall(storageKey))say('practiceTitle','Resume Stockfish game')
 $('practice').onclick=()=>{
  if(recall(storageKey)){
   try{start(JSON.parse(recall(storageKey)));return}catch{remember(storageKey,'')}
  }
  setup()
 }
 $('startGame').onclick=()=>{
  const color=$('side').querySelector('input:checked').value
  $('setup').close()
  start({side:color==='random'?(Math.random()<.5?'w':'b'):color,level:$('level').value,moves:[]})
 }
 $('cancelGame').onclick=()=>$('setup').close()
 $('restart').onclick=setup
 $('open').addEventListener('click',event=>{
  if(!active())return
  if(!branch){leave();return}
  event.stopImmediatePropagation()
  const resume=branch.resume
  leave();resume()
 },{capture:true})
 $('returnLine').onclick=()=>$('open').click()
 function modeControls(){
  document.body.classList.toggle('exploring',exploring())
  $('forward').hidden=!exploring()
  $('lineScore').hidden=$('continuation').hidden=!exploring()
  $('both').setAttribute('aria-pressed',String(exploring()))
  $('opponent').setAttribute('aria-pressed',String(!exploring()))
  say('undo',exploring()?'‹ Back':'↶ Undo')
 }
 function changeMode(both){
  if(!branch||branch.both===both)return
  stopEngine();clearGrade();clearDrag()
  branch.both=both;hint=null;selected='';analysis=null
  if(!both)side=lastMove()?.color||game.turn()
  modeControls();persist();display(0)
  if(both)evaluateLine()
  else if(!myTurn())think(false)
 }
 $('both').onclick=()=>changeMode(true)
 $('opponent').onclick=()=>changeMode(false)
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
 $('forward').onclick=()=>seek(moves.length+1)
 $('practiceFlip').onclick=()=>{flipped=!flipped;display(0);if(branch)persist()}
 $('retryEngine').onclick=()=>exploring()?evaluateLine():think(myTurn())
 $('ask').onclick=()=>{
  if(!myTurn())return
  if(hint){commit(hint,true);return}
  if(job?.hint){
   if(job.background)job.background=false
   else job.play=true
   status();return
  }
  if(analysis){hint=analysis.move;selected='';markers();status();return}
  think(true)
 }
 $('hideHint').onclick=()=>{
  if(job?.hint){
   if(exploring()){job.background=true;job.play=false}
   else stopEngine()
  }
  hint=null;markers();status()
 }
 $('undo').onclick=()=>{
  if($('undo').disabled)return
  if(exploring()){seek(moves.length-1);return}
  stopEngine();clearGrade();hint=null;selected=''
  let delta=0
  do{game.undo();moves.pop();delta--}while(moves.length&&game.turn()!==side)
  persist();display(delta)
 }
 $('gameReview').onclick=()=>{
  if(!moves.length)return
  const [white,black]=playerNames()
  game.setHeader('White',white);game.setHeader('Black',black)
  game.setHeader('Result',game.isCheckmate()?(game.turn()==='w'?'0-1':'1-0'):game.isDraw()?'1/2-1/2':'*')
  const pgn=game.pgn()
  $('open').click()
  ui.review(pgn,'You')
 }
 function square(event){
  const bounds=board.getBoundingClientRect()
  const x=Math.floor(8*(event.clientX-bounds.left)/bounds.width)
  const y=Math.floor(8*(event.clientY-bounds.top)/bounds.height)
  if(x<0||y<0||x>7||y>7)return ''
  return 'abcdefgh'[flipped?7-x:x]+(flipped?y+1:8-y)
 }
 function attempt(to){
  const legal=game.moves({square:selected,verbose:true}).filter(m=>m.to===to)
  ui.chooseMove(legal,move=>commit(move))
 }
 function clearDrag(){
  if(pointer?.piece){
   pointer.piece.classList.remove('dragged')
   pointer.piece.style.translate=''
  }
  pointer=null
 }
 board.addEventListener('pointerdown',e=>{
  if(!myTurn()||!e.isPrimary||e.button!==0)return
  const from=square(e)
  if(!from)return
  const own=game.get(from)?.color===game.turn()
  if(!own&&!selected)return
  const piece=own?board.querySelector('.piece:not(.captured)[data-s="'+from+'"]'):null
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,from,piece,previous:selected}
  board.setPointerCapture(e.pointerId)
  if(own){
   if(job?.hint&&!job.background){
    if(exploring()){job.background=true;job.play=false}
    else stopEngine()
    status()
   }
   selected=from;markers()
  }
 })
 board.addEventListener('pointermove',e=>{
  if(!pointer?.piece||pointer.id!==e.pointerId)return
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
  if(Math.hypot(dx,dy)<5&&!pointer.dragging)return
  pointer.dragging=true
  pointer.piece.classList.add('dragged')
  pointer.piece.style.translate=dx+'px '+dy+'px'
 })
 board.addEventListener('pointercancel',clearDrag)
 board.addEventListener('pointerup',e=>{
  if(pointer?.id!==e.pointerId)return
  const {previous,from,piece,dragging}=pointer,to=square(e)
  clearDrag()
  if(!myTurn())return
  if(piece&&to===from){
   if(previous===from&&!dragging)selected=''
   markers()
  }else if(selected&&to){
   attempt(to)
   // A dropped piece already travelled with the finger. Don't replay its slide.
   if(dragging&&piece?.dataset.s===to){
    for(const animation of piece.getAnimations())if(animation.transitionProperty==='transform')animation.cancel()
   }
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
  void board.offsetWidth
  commit(game.moves({verbose:true}).find(candidate=>candidate.lan===move),options.knownBest)
 }
}

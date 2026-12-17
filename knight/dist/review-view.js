import {Chess} from './chess.js'
import {createBoardRenderer} from './board-renderer.js'
import {estimateAccuracy,expectedResult} from './library.js'

export function mountReview({store,$,board,say,icon,playSound,motion}){
const {send,subscribe,dispatch,getState}=store
let hist,pos,idx,rev,vals,timer,names,buttons,done
let playerColor,preview=false,tipKey=''
let armed=false,inspection=''
function draw(i,showHint=false){
 dispatch('cursor',{ply:i,preview:showHint,flipped:rev})
}
subscribe('cursor',({ply:i,preview:showHint,flipped})=>{
 resetGuide()
 rev=flipped
 armed=false;inspection='';selectionId++
 const prior=preview?idx-1:idx
 if(!showHint&&!preview&&Math.abs(i-idx)===1&&board.querySelector('svg')&&!initializing)playSound(hist[Math.max(i,idx)-1])
 preview=showHint
 const position=preview?i-1:i
 if(initializing)placeOpening(new Chess(pos[position]),hist[i-1],names)
 else{
  board.classList.remove('firstPosition')
  paintBoard(new Chess(pos[position]),preview?null:hist[i-1],position-prior,names,hist.slice(0,position))
 }
 if(preview)arrow(vals[position].move)
 $('bar').style.transform=rev?'rotate(180deg)':''
 buttons[idx]?.classList.remove('active');idx=i;buttons[i]?.classList.add('active')
 if(i>1)$('moves').scrollTop=buttons[i].offsetTop-$('moves').offsetTop-$('moves').clientHeight/2
 else $('moves').scrollTop=0
 tipKey=''
 update()
})
const marks={Inaccuracy:'?!',Mistake:'?',Blunder:'??',Miss:'×'}
const symbols={...marks,Brilliant:'!!','Great move':'!','Best move':'★','Excellent move':'◆','Good move':'✓','Book move':'▤'}
function showError(played,reply){
 gradeBadge(played,label(idx))
 if(!reply)return
 arrow(reply.lan,'reply')
 highlight(reply.to,'target')
 if(reply.isEnPassant())highlight(reply.to[0]+reply.from[1],'target')
 if(/[+#]$/.test(reply.san)){
  const after=new Chess(reply.after)
  const king=after.board().flat().find(p=>p?.type==='k'&&p.color===played.color)
  if(king){
   highlight(king.square,'checkline')
   for(const from of after.attackers(king.square,reply.color))arrow(from+king.square,'attack')
  }
 }
 $('danger').hidden=false
 say('danger','Red arrow · '+(reply.color==='w'?'White':'Black')+' can play '+reply.san)
}
const pieces={p:'pawn',b:'bishop',n:'knight',r:'rook',q:'queen',k:'king'}
const {paintBoard,arrow,highlight,gradeBadge}=createBoardRenderer({
 $,say,board,motion,pieces,symbols,orientation:()=>rev,
 feedback:capture=>{if(!timer)send('moveFeedback',capture)}
})
function explain(move){
 if(move.san.endsWith('#'))return 'Checkmate. The king has no escape.'
 if(move.isKingsideCastle()||move.isQueensideCastle())return 'Castling moves the king out of the center and brings the rook into play.'
 if(move.promotion)return 'Promote the pawn to a '+pieces[move.promotion]+'.'
 if(move.captured)return 'The '+pieces[move.piece]+' takes the '+pieces[move.captured]+' on '+(move.isEnPassant()?move.to[0]+move.from[1]:move.to)+'. Check for a recapture.'
 if(move.san.endsWith('+'))return 'The check forces a reply. Look for escapes, blocks and captures.'
 if(['b','n'].includes(move.piece)&&/[18]$/.test(move.from))return 'Bring the '+pieces[move.piece]+' off the back rank so it can join the fight.'
 if(move.piece==='p'&&/^[ed][45]$/.test(move.to))return 'The pawn occupies the center. Look at which squares it now attacks.'
 return 'Look for checks and captures after moving the '+pieces[move.piece]+' to '+move.to+'.'
}
function alternativeTip(move,reply){
 const after=new Chess(move.after)
 if(reply?.san?.endsWith('#')){
  const sameReply=after.moves({verbose:true}).find(m=>m.lan===reply.move)
  if(!sameReply)return 'This stops the immediate checkmate. The reply '+reply.san.slice(0,-1)+' is no longer legal.'
  after.move(sameReply.lan)
  if(!after.isCheckmate()){
   const escape=after.moves({verbose:true}).find(m=>m.piece==='k')
   if(escape)return 'After '+sameReply.san+', the king can escape to '+escape.to+' instead of being checkmated.'
   if(after.inCheck())return 'After '+sameReply.san+', play '+after.moves()[0]+' to get out of check.'
  }
 }
 return explain(move)
}
let showBest=getState().preferences.bestArrow!=='off'
const currentPly=()=>preview?idx-1:idx
function bestNow(v,bad){
 const button=$('bestNow')
 $('arrows').hidden=preview||!v?.move
 $('arrows').setAttribute('aria-pressed',String(showBest||armed))
 $('arrows').replaceChildren(icon(showBest||armed?'eye':'hidden'))
 button.disabled=!v?.move
 button.dataset.reply=String(bad&&!preview)
 button.setAttribute('aria-pressed',String(armed))
 if(!v?.move){
  say('bestNow',v?.mate==='Mate'?'Checkmate':v?.mate==='Draw'?'Draw':'Finding best move…')
  return
 }
 const side=pos[currentPly()].split(' ')[1]==='w'?'White':'Black'
 say('bestNow',armed?'Play '+v.san+' ↗':'Best move · '+side+' '+v.san)
 button.title=armed?'Play in a new variation':'Preview best move'
 if((showBest||armed)&&!bad&&!preview)arrow(v.move,'currentBest')
}
$('bestNow').onclick=()=>{
 stop()
 if(comparing()){launchVariation(false,null,comparing());return}
 if(armed){launchVariation(false);return}
 clearSelection();armed=true
 tipKey='';update()
}
$('arrows').onclick=()=>{
 showBest=!(showBest||armed);armed=false;send('preference','bestArrow',showBest?'on':'off')
 tipKey='';update()
}
function coach(a,v){
 const key=[idx,preview,a?.move,v?.move,v?.mate,vals[idx]?.move].join('/')
 if(key===tipKey)return
 tipKey=key
 board.querySelectorAll('.mark,.target,.reply,.attack,.checkline,.currentBest').forEach(el=>el.remove())
 $('danger').hidden=true
 const played=hist[idx-1],bad=Boolean(marks[label(idx)])
 if(!preview&&played&&!bad&&symbols[label(idx)])gradeBadge(played,label(idx))
 bestNow(v,bad)
 $('grade').dataset.alert=String(!preview&&bad)
 $('hint').hidden=!played||!a?.move||a.move===played.lan
 say('hint',preview?'Back to the game':'Try '+(a?.san||'')+' instead')
 if(!played){say('tip','');return}
 const side=played.color==='w'?'White':'Black'
 if(preview){
  const move=new Chess(pos[idx-1]).move(a.move)
  say('grade','Try '+move.san)
  say('best',side+' · '+pieces[move.piece]+' from '+move.from+' to '+move.to)
  say('tip',alternativeTip(move,vals[idx]))
  return
 }
 if(!a||!v){say('tip','');return}
 let text=explain(played)
 if(bad&&v.move){
  const reply=new Chess(pos[idx]).move(v.move)
  showError(played,showBest||armed?reply:null)
  const other=played.color==='w'?'Black':'White'
  if(reply.san.endsWith('#'))text=other+' can checkmate with '+reply.san+'. Check the king’s escape squares first.'
  else if(reply.captured)text=other+' can take the '+pieces[reply.captured]+' with '+reply.san+'. Look for a way to protect it or create a stronger threat.'
  else if(reply.san.endsWith('+'))text=other+' can give check with '+reply.san+'. Check the king’s safety before moving.'
  else text='Watch for '+reply.san+' from '+other+'. Compare the position after '+a.san+' before deciding.'
 }else if(bad)showError(played)
 if(label(idx)==='Miss')text='The previous move gave you a winning chance. Try '+a.san+' instead of '+played.san+' to see how to keep it.'
 if(label(idx)==='Excellent move')text='Your move kept almost the same expected result as '+a.san+'. '+explain(played)
 if(label(idx)==='Brilliant'){
  const offer=offeredPiece(played)
  text='The '+pieces[offer.type]+' on '+offer.square+' can be taken for a material gain, and Stockfish still evaluates the played line as playable.'
 }
 if(label(idx)==='Great move')text='You found Stockfish’s top move after the opponent gave up a significant advantage or allowed one.'
 say('tip',text)
}
function gradeMove(best,played,before,after){
 if(best===played)return 'Best move'
 const loss=expectedResult(before)-expectedResult(after)
 if(loss>=0.20)return 'Blunder'
 if(loss>=0.10)return 'Mistake'
 if(loss>=0.05)return 'Inaccuracy'
 return loss<=0.02?'Excellent move':'Good move'
}
// Measure material the opponent can actually win in a capture sequence.
const pieceValue={p:1,n:3,b:3,r:5,q:9,k:0}
const sacrificeCache=new WeakMap()
function exchangeGain(board,square,depth=0){
 const victim=board.get(square)
 if(!victim||victim.type==='k'||victim.color===board.turn()||depth===6)return 0
 let best=0
 for(const from of board.attackers(square,board.turn())){
  for(const capture of board.moves({square:from,verbose:true})){
   if(capture.to!==square)continue
   const gain=pieceValue[victim.type]+(capture.promotion?pieceValue[capture.promotion]-1:0)
   best=Math.max(best,gain-exchangeGain(new Chess(capture.after),square,depth+1))
   if(best>=pieceValue[victim.type]+8)return best
  }
 }
 return best
}
function offeredPiece(move){
 if(sacrificeCache.has(move))return sacrificeCache.get(move)
 const after=new Chess(move.after),before=new Chess(move.before)
 const cost=pieceValue[move.captured]||0
 let offer=null
 for(const piece of after.board().flat()){
  if(!piece||piece.color!==move.color||pieceValue[piece.type]-cost<2)continue
  const square=piece.square
  if(!after.isAttacked(square,after.turn()))continue
  const gain=exchangeGain(after,square)-cost
  if(gain<2)continue
  // A different piece can be offered by removing a defender or opening a line.
  // Exclude material that was already equally available before the move.
  const oldSquare=square===move.to?move.from:square
  if(before.isAttacked(oldSquare,after.turn())){
   const fields=move.before.split(' ')
   fields[1]=after.turn();fields[3]='-'
   if(exchangeGain(new Chess(fields.join(' ')),oldSquare)>=gain){
    // The player may deliberately leave another piece hanging to gain a tempo.
    // Require a new major-piece threat or check and a legal way to save it.
    const threat=after.inCheck()||after.board().flat().some(target=>target&&
     target.color===after.turn()&&'qr'.includes(target.type)&&
     after.attackers(target.square,move.color).includes(move.to)&&
     !before.attackers(target.square,move.color).includes(move.from))
    if(!threat||square===move.to)continue
    const canSave=before.moves({square:oldSquare,verbose:true}).some(escape=>
     exchangeGain(new Chess(escape.after),escape.to)===0)
    if(!canSave)continue
   }
  }
  offer={square,type:piece.type};break
 }
 sacrificeCache.set(move,offer)
 return offer
}
const openings=['e4 e5 Nf3 Nc6 Bc4','e4 e5 Nf3 Nc6 Bb5','e4 c5 Nf3 d6','e4 e6 d4 d5','e4 c6 d4 d5','d4 d5 c4','d4 Nf6 c4 g6','c4 e5','Nf3 d5']
function label(i){
 if(!i)return 'Starting position'
 let a=vals[i-1],b=vals[i]
 const move=hist[i-1]
 if(!a||!b)return 'Analyzing…'
 const sign=move.color==='w'?1:-1
 const before=sign*a.cp,after=sign*b.cp
 const loss=before-after
 const grade=gradeMove(a.move,move.lan,before,after)
 const sound=grade==='Best move'||(Math.abs(before)<500&&loss<=35)
 if(sound&&after>=-50&&offeredPiece(move))return 'Brilliant'
 if(['Best move','Excellent move','Good move'].includes(grade)&&i<=5&&pos[0].startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w')){
  const prefix=hist.slice(0,i).map(m=>m.san).join(' ')
  if(openings.some(line=>(line+' ').startsWith(prefix+' ')))return 'Book move'
 }
 const earlier=vals[i-2]
 if(grade==='Best move'){
  if(earlier&&before-sign*earlier.cp>=150&&before>=-50&&sign*earlier.cp<150&&loss<=45)return 'Great move'
 }else if(earlier&&marks[grade]){
  const opportunity=expectedResult(before),prior=expectedResult(sign*earlier.cp)
  if(prior<0.70&&opportunity>=0.70&&opportunity-prior>=0.10&&expectedResult(after)<=0.60)return 'Miss'
 }
 return grade
}
let chartDone=0,chartPath=''
function graph(){
 const x=i=>320*i/Math.max(1,hist.length)
 $('cursor').setAttribute('d','M'+x(idx)+' 0v60')
 if(chartDone===done)return
 if(chartDone>done||chartDone<0){
  chartDone=0;chartPath='M0 60';$('dots').replaceChildren()
 }
 const dots=document.createDocumentFragment()
 for(let i=chartDone;i<done;i++){
  const y=30-26*Math.tanh(vals[i].cp/450)
  chartPath+=' L'+x(i)+' '+y
  const grade=label(i)
  if(!marks[grade]&&!['Best move','Brilliant','Great move'].includes(grade))continue
  const dot=document.createElementNS('http://www.w3.org/2000/svg','circle')
  dot.setAttribute('cx',x(i));dot.setAttribute('cy',y);dot.setAttribute('r',3)
  dot.setAttribute('class',grade);dots.append(dot)
 }
 chartDone=done
 $('dots').append(dots)
 $('area').setAttribute('d',done?chartPath+' L'+x(done-1)+' 60Z':'')
}
$('evalChart').onclick=e=>{
 const box=$('evalChart').getBoundingClientRect()
 if(e.detail)go(Math.round(hist.length*(e.clientX-box.left)/box.width))
 else $('errors').click()
}
$('advance').onclick=()=>selectedGrade===null?go(idx+1):stepHighlight(1)
function update(){
 guideButtons(comparing())
 let a=vals[idx-1],v=vals[idx]
 if(preview)v=a
 say('gradeSource',preview||armed||!idx?'':a&&v?'Knightly estimate'+(hist[idx-1]?.annotation?' · PGN: '+hist[idx-1].annotation:''):'')
 if(!preview)say('grade',label(idx))
 say('score',v?v.mate||((v.cp>0?'+':'')+(v.cp/100).toFixed(2)):'…')
 $('fill').style.height=(50+48*Math.tanh((v?.cp||0)/500))+'%'
 if(!preview)say('best',idx?(playerColor===hist[idx-1].color?'You played ':idx%2?'White played ':'Black played ')+hist[idx-1].san+'  ·  Engine choice  '+(a?.san||'…'):'First choice  '+(v?.san||'…'))
 coach(a,v)
 if(armed&&v?.move){
  const move=new Chess(pos[currentPly()]).move(v.move)
  say('grade','Best move · '+move.san)
  $('grade').dataset.alert='false'
  say('best',pieces[move.piece]+' · '+move.from+' → '+move.to)
  say('tip','Tap Play '+move.san+' to explore a variation. '+explain(move))
 }
 $('advance').disabled=selectedGrade===null&&idx===hist.length
 $('branch').disabled=!v?.move
 const ply=preview?idx-1:idx
 $('resumeLine').hidden=!(savedLine?.ply===ply&&savedLine.fen===pos[ply])
 say('branch',v?.move?'Explore '+v.san+' ↗':'Explore line')
 graph()
 // Each score resolves one more move. Avoid rebuilding the whole move list per position.
 for(let i=graded+1;i<done;i++){
  const l=label(i)
  if(marks[l]&&(!playerColor||playerColor===hist[i-1].color))faults++
  const slot=highlightGrades.indexOf(l)
  if(slot>=0&&(!playerColor||hist[i-1].color===playerColor))highlightPlies[slot].push(i)
  buttons[i].dataset.grade=l
  buttons[i].dataset.mark=symbols[l]||''
  buttons[i].title=l+' · Knightly estimate'
  graded=i
 }
 renderGradeSummary()
 $('errors').disabled=!faults;say('errors',(playerColor?'My errors':faults?'Next error':'Errors')+' ('+faults+')')
 $('progress').style.width=100*done/pos.length+'%'
 say('status',done===pos.length?'Review complete · White perspective':'Stockfish 19 · '+done+' / '+pos.length+' positions')
}
// Keep the main-line cursor fixed while examining an alternative.
const comparing=()=>getState().comparison
let detail=false,variationRow=null
function guideButtons(line){
 $('bestLine').hidden=$('advance').hidden=!!line
 $('resumeGame').hidden=!line
 $('explainMove').hidden=!!line?.expanded
 $('explainMove').setAttribute('aria-pressed',String(detail))
 $('reviewOptions').hidden=!!line
 $('reviewDetail').hidden=!detail&&!line?.expanded
 if(!line){
  $('bestLine').disabled=!vals?.[Math.max(0,idx-1)]?.move
  $('explainMove').disabled=!vals?.[idx]||!idx
 }
}
function resetGuide(){
 detail=false
 if(comparing())send('closeComparison')
 variationRow?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current','false'))
 guideButtons(null)
}
function moveLabel(m){
 return m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san
}
function lineButtons({line,at,ply},container){
 container.replaceChildren(...line.map((move,i)=>{
  const b=document.createElement('button')
  b.textContent=moveLabel(move)
  b.setAttribute('aria-current',String(at===i))
  b.onclick=()=>{
   if(!comparing()){
    go(ply);send('compare',ply,{line,ply,root:Math.max(0,ply-1)},i)
   }else send('lineStep',i)
  }
  return b
 }))
}
function renderComparison(state){
 const {root,ply,line,at,expanded,pending,failed}=state
 const move=line[at],first=line[0],played=hist[root]
 guideButtons(state)
 $('danger').hidden=$('hint').hidden=$('resumeLine').hidden=$('arrows').hidden=true
 $('grade').dataset.alert='false'
 say('gradeSource','')
 say('grade',at===0?'Best · '+move.san:'Continuation · '+move.san)
 say('best',!ply?'Starting position':first.lan===played.lan?'The game followed Stockfish’s choice.':'Played '+played.san+'  ·  Best '+first.san)
 say('tip',at?explain(move):alternativeTip(first,vals[root+1]))
 const score=vals[root]
 say('score',at?'':score.mate||((score.cp>0?'+':'')+(score.cp/100).toFixed(2)))
 $('fill').style.height=(50+48*Math.tanh(score.cp/500))+'%'
 $('bestNow').disabled=false
 $('bestNow').title='Continue this line in a variation'
 say('bestNow','Play this line ↗')
 $('bestNow').setAttribute('aria-pressed','true')
 if(!variationRow){
  variationRow=document.createElement('div')
  variationRow.className='comparisonLine'
 }
 const parent=buttons[ply||1].parentElement
 if(parent.nextElementSibling!==variationRow)parent.after(variationRow)
 lineButtons(state,variationRow)
 if(expanded){
  const detailBox=$('reviewDetail')
  const text=pending?'Checking the next moves…':failed?'The continuation is unavailable. Resume to return to your game.':
   line.length>1?'Tap a move to follow Stockfish’s line.':'The game ends here.'
  detailBox.textContent=text
  if(line.length>1){
   const choices=document.createElement('div')
   choices.className='lineChoices';lineButtons(state,choices)
   detailBox.append(choices)
  }
 }
}
subscribe('comparison',(state,prior)=>{
 if(!state)return
 const {root,line,at}=state,move=line[at]
 if(!prior||prior.at!==at){
  clearSelection()
  const history=[...hist.slice(0,root),...line.slice(0,at+1)]
  board.classList.remove('firstPosition')
  if(!prior){
   placeOpening(new Chess(pos[root]),null,names)
   void board.offsetWidth
   board.classList.remove('firstPosition')
  }
  paintBoard(new Chess(move.after),move,prior?at-prior.at:1,names,history)
  arrow(move.lan,'alternate')
  if(at===0)gradeBadge(move,'Best move')
  if(prior&&Math.abs(at-prior.at)===1)playSound(move)
 }
 renderComparison(state)
 if(!prior||state.line.length!==prior.line.length){
  const box=$('moves').getBoundingClientRect()
  $('moves').scrollTop+=variationRow.getBoundingClientRect().top-box.top-46
 }
})
$('bestLine').onclick=()=>{
 stop();armed=false;detail=false
 send('compare',idx)
 window.scrollTo(0,0)
}
$('resumeGame').onclick=()=>{stop();draw(idx);window.scrollTo(0,0)}
$('explainMove').onclick=()=>{
 stop()
 if(comparing()){send('explainLine');return}
 const a=vals[idx-1],v=vals[idx],played=hist[idx-1]
 if(!played||!a||!v)return
 detail=!detail
 guideButtons(null)
 if(!detail)return
 const choice=new Chess(pos[idx-1]).move(a.move)
 const lost=Math.max(0,(a.cp-v.cp)*(played.color==='w'?1:-1))
 const why=played.lan===choice.lan?'That was Stockfish’s first choice. '+explain(played):
  (v.mate||a.mate?'Compare the mating threats. ':lost>=10?'The evaluation dropped by '+(lost/100).toFixed(2)+' pawns for '+(played.color==='w'?'White':'Black')+'. ':'The two moves are close. ')+
  choice.san+' instead of '+played.san+'. '+alternativeTip(choice,v)
 say('reviewDetail',why)
}

const gradeCards=[...$('gradeCounts').querySelectorAll('button')]
const highlightGrades=gradeCards.map(button=>button.dataset.grade)
let highlightPlies=highlightGrades.map(()=>[]),selectedGrade=null
const countInputs=[...document.querySelectorAll('#countFields input')]
function stepHighlight(direction){
 const plies=highlightPlies[selectedGrade]
 if(!plies?.length)return
 const n=plies.indexOf(idx)
 const target=n<0?(direction>0?0:plies.length-1):(n+direction+plies.length)%plies.length
 stop();draw(plies[target]);window.scrollTo(0,0)
}
gradeCards.forEach((button,slot)=>button.onclick=()=>{
 if(!highlightPlies[slot].length)return
 if(selectedGrade===slot){stepHighlight(1);return}
 selectedGrade=slot;stop();draw(highlightPlies[slot][0]);window.scrollTo(0,0)
})
$('leaveHighlights').onclick=()=>{selectedGrade=null;update()}
function renderGradeSummary(){
 const complete=pos&&done===pos.length
 say('gradeScope',(playerColor?'Your moves':'Both sides')+' · Knightly analysis')
 gradeCards.forEach((button,slot)=>{
  const count=highlightPlies[slot].length
  button.querySelector('b').textContent=complete?count:'…'
  button.disabled=!count||!complete
  button.setAttribute('aria-pressed',String(selectedGrade===slot))
 })
 const strip=$('gradeCounts')
 const ordered=complete?[...gradeCards].sort((a,b)=>Number(a.disabled)-Number(b.disabled)):gradeCards
 if(ordered.some((button,i)=>strip.children[i]!==button)){
  strip.append(...ordered)
  strip.scrollLeft=0
 }
 const saved=getState().recordedGrades
 say('sourceTotals',saved?'Saved Chess.com comparison · '+saved[0]+' Brilliant · '+saved[1]+' Great · '+saved[2]+' Best':'')
 $('leaveHighlights').hidden=selectedGrade===null
 if(selectedGrade!==null){
  const plies=highlightPlies[selectedGrade]
  say('highlightPosition',highlightGrades[selectedGrade]+' · '+(plies.indexOf(idx)+1)+' of '+plies.length)
 }else say('highlightPosition','')
}
subscribe('recordedGrades',renderGradeSummary)
$('recordGrades').onclick=()=>{
 const counts=getState().recordedGrades
 countInputs.forEach((field,index)=>{field.value=counts?.[index]??'';field.setCustomValidity('')})
 $('gradeEntry').showModal()
}
$('gradeForm').onsubmit=event=>{
 event.preventDefault()
 const counts=countInputs.map(field=>field.valueAsNumber)
 if(send('saveGradeTotals',counts))$('gradeEntry').close()
 else{countInputs[0].setCustomValidity('Check the total against your number of moves and available storage.');countInputs[0].reportValidity()}
}
$('gradeForm').oninput=()=>countInputs[0].setCustomValidity('')
let graded=0,faults=0

let savedLine,reviewOwner,reviewRecord
let selectionId=0,initializing=false,openingGame=false
const main=document.querySelector('main')
// Decode the local SVG sprite and lay out the starting pieces while history
// is visible. There is no engine request or game selection in this path.
let seeded=false
subscribe('library',({rows})=>{
 if(seeded||!rows.length||getState().screen!=='library')return
 seeded=true
 if(board.childElementCount)return
 rev=false
 document.body.classList.add('warm')
 placeOpening(new Chess(),null,['White','Black'])
})
function placeOpening(game,first,players){
 board.classList.add('firstPosition')
 paintBoard(game,first,null,players,first?[first]:[])
}
function loading(value){
 main.inert=value
 main.classList.toggle('opening',value)
 main.setAttribute('aria-busy',String(value))
}
subscribe('backgroundCount',count=>$('stopReviews').hidden=!count)
subscribe('savedLine',line=>savedLine=line)
subscribe('screen',screen=>{
 if(screen!=='library')return
 if(comparing()&&getState().screen==='library')draw(idx)
 stop();selectionId++
 document.body.classList.toggle('warm',!!reviewRecord&&done===pos?.length)
 document.body.classList.remove('review')
 loading(false)
 if(idx===1)$('moves').scrollTop=0
 if(window.scrollY)window.scrollTo(0,0)
})
subscribe('opening',({first,game,owner})=>{
 stop();selectionId++
 reviewOwner=null;reviewRecord=null
 rev=game.black.username.toLowerCase()===owner
 const players=[game.white.username,game.black.username]
 document.body.classList.add('review')
 loading(true)
 placeOpening(new Chess(first.after),first,players)
 $('bar').style.transform=rev?'rotate(180deg)':''
 $('fill').style.height='50%'
 say('bestNow','Finding best move…')
 say('gradeSource','');say('grade',first.san);say('score','…')
 say('best','White played '+first.san);say('tip','')
 say('meta','');say('accuracy','');say('status','Reading moves…')
 $('progress').style.width='0%'
 $('grade').dataset.alert='false'
 $('arrows').hidden=$('danger').hidden=$('hint').hidden=$('resumeLine').hidden=true
 $('moves').replaceChildren()
 window.scrollTo(0,0)
})
subscribe('analysis',({reset,state,values,evaluated,official})=>{
 if(reset){
  armed=false;clearSelection();tipKey=''
  highlightPlies=highlightGrades.map(()=>[]);selectedGrade=null;graded=0;faults=0;chartDone=-1
  buttons.forEach((button,i)=>{
   button.textContent=hist[i-1].san.replace(/^[KQRBN]/,p=>'♔♕♖♗♘'['KQRBN'.indexOf(p)])
   button.title='Analyzing…';button.dataset.grade='';button.dataset.mark=''
  })
 }
 vals=values;done=vals.length
 if(openingGame&&reset){openingGame=false;initializing=true;go(1);initializing=false}
 else if(preview&&reset&&!vals[idx-1])draw(idx)
 else update()
 if(comparing())renderComparison(comparing())
 if(state==='failed')say('status','Engine unavailable. Reopen the game to retry.')
 if(state!=='done'&&evaluated!=null){
  say('status','Stockfish 19 · '+evaluated+' / '+pos.length+' positions')
  $('progress').style.width=evaluated*100/pos.length+'%'
 }
 if(done===pos.length){
  const scores=estimateAccuracy(hist,vals)
  say('accuracy','Knightly accuracy'+'   ♔ '+(scores[0]??'—')+'   ♚ '+(scores[1]??'—')+(official?' · Chess.com '+official.map(n=>n??'—').join(' / '):''))
 }else say('accuracy','')
})
function stop(){clearInterval(timer);timer=null;say('play','▶')}
function go(i){selectedGrade=null;stop();draw(Math.min(hist.length,Math.max(0,i)))}

subscribe('review',({data,owner:who,record,saved,reuse})=>{
 const {h,g,positions}=data
 loading(false)
 const canReuse=reuse&&hist===h&&reviewOwner===who
 variationRow?.remove();variationRow=null;detail=false
 savedLine=saved
 reviewRecord=record
 reviewOwner=who
 hist=h;pos=positions;names=[g.White,g.Black].map((x,i)=>!x||x==='?'?(i?'Black':'White'):x)
 const priorOrientation=rev
 rev=names[1].toLowerCase()===who.toLowerCase()
 playerColor=rev?'b':names[0].toLowerCase()===who.toLowerCase()?'w':null
 $('recordGrades').hidden=!record||!playerColor
 $('gradeCounts').scrollLeft=0
 selectedGrade=null
 renderGradeSummary()
 const date=/^[0-9]{4}/.test(g.Date)?g.Date:''
 say('meta',[date,Math.ceil(h.length/2)+' moves',g.Result||'*'].filter(Boolean).join('  ·  '))
 if(canReuse){
  guideButtons(null)
  const scrolled=window.scrollY>0
  document.body.classList.add('review')
  if(idx!==1||preview||armed||inspection||priorOrientation!==rev){preview=true;go(1)}
  if(scrolled)window.scrollTo(0,0)
  return
 }
 const fragment=document.createDocumentFragment();buttons=[];let row
 h.forEach((m,j)=>{if(!(j%2)){row=document.createElement('div');row.textContent=(1+j/2)+'.';fragment.append(row)}
 let b=document.createElement('button');b.onclick=()=>go(j+1);row.append(b);buttons[j+1]=b})
 $('moves').replaceChildren(fragment)
 idx=0;preview=false;openingGame=true
 document.body.classList.add('review')
 if(window.scrollY)window.scrollTo(0,0)
})

$('speed').onchange=()=>{
 send('preference','speed',Number($('speed').value))
 if(preview||comparing())draw(idx)
 send('reanalyze')
}
$('flip').onclick=()=>dispatch('cursor',cursor=>({...cursor,flipped:!cursor.flipped}))
$('hint').onclick=()=>{stop();draw(idx,!preview);window.scrollTo(0,0)}
$('play').onclick=()=>{selectedGrade=null;if(timer)return stop();if(preview)draw(idx);if(idx===hist.length)go(0);say('play','Ⅱ');timer=setInterval(()=>{draw(idx+1);if(idx===hist.length)stop()},1050)}
$('errors').onclick=()=>{for(let j=1;j<=hist.length;j++){let i=(idx+j-1)%hist.length+1;if((!playerColor||hist[i-1].color===playerColor)&&marks[label(i)])return go(i)}}
for(let [id,f] of Object.entries({start:()=>0,end:()=>hist.length,next:()=>idx+1,prev:()=>idx-1}))$(id).onclick=()=>selectedGrade!==null&&(id==='prev'||id==='next')?stepHighlight(id==='prev'?-1:1):go(f())
document.onkeydown=e=>{if(!main.inert&&!document.querySelector('dialog[open]')&&document.body.classList.contains('review')&&!document.body.classList.contains('practice')&&['ArrowLeft','ArrowRight'].includes(e.key))go(idx+(e.key==='ArrowLeft'?-1:1))}

$('open').onclick=()=>send('closeReview')
$('stopReviews').onclick=()=>send('stopReviews')
function clearSelection(){
 inspection='';selectionId++
 board.querySelectorAll('.selected,.destination').forEach(el=>el.remove())
}
function chooseMove(legal,play){
 if(!legal.length)return
 if(legal.length===1){play(legal[0]);return}
 const dialog=$('promotion')
 say('promoDetail','Choose a piece for '+legal[0].to+'.')
 for(const button of dialog.querySelectorAll('button[value]')){
  const move=legal.find(m=>m.promotion===button.value)
  button.querySelector('svg')?.remove()
  button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="-2 -2 44 44"><use href="standard.svg#'+move.color+move.promotion+'"/></svg>')
  button.onclick=()=>{dialog.close();play(move)}
 }
 dialog.showModal()
}
board.addEventListener('click',async event=>{
 if(document.body.classList.contains('practice')||comparing())return
 stop()
 const box=board.getBoundingClientRect()
 const x=Math.floor((event.clientX-box.left)*8/box.width),y=Math.floor((event.clientY-box.top)*8/box.height)
 const square='abcdefgh'[rev?7-x:x]+(rev?y+1:8-y)
 const game=new Chess(pos[currentPly()]),from=inspection
 clearSelection()
 if(armed){armed=false;tipKey='';update()}
 if(from===square)return
 if(game.get(square)?.color===game.turn()){
  inspection=square;highlight(square,'selected')
  const request=selectionId
  const legal=await send('legal',game.fen(),square).catch(()=>[])
  if(request!==selectionId||inspection!==square||getState().screen!=='review')return
  for(const m of new Map(legal.map(m=>[m.to,m])).values())highlight(m.to,m.captured?'destination take':'destination')
 }else if(from){
  const request=selectionId
  const legal=await send('legal',game.fen(),from).catch(()=>[])
  if(request===selectionId&&getState().screen==='review')chooseMove(legal.filter(m=>m.to===square),move=>launchVariation(false,move.lan))
 }
})
function launchVariation(resume,manual,line=null){
 const ply=line?.root??currentPly(),choice=manual||vals[ply]?.move
 const variation=line?{side:pos[ply].split(' ')[1],both:true,flipped:rev,
  moves:line.line.slice(0,line.at+1).map(m=>m.lan),future:line.line.slice(line.at+1).map(m=>m.lan)}:resume?savedLine:null
 if(line)resetGuide()
 if(!choice&&!resume)return
 const orientation=rev,wasPreview=preview,owner=reviewOwner
 stop();armed=false;clearSelection()
 send('playFrom',pos[ply],hist.slice(0,ply),choice,variation,state=>{
  savedLine=state.moves.length||state.future?.length?{...state,ply,fen:pos[ply]}:null
  send('saveLine',savedLine)
 },()=>{
  rev=orientation;reviewOwner=owner
  draw(idx,wasPreview)
  if(done!==pos.length)send('reanalyze')
  window.scrollTo(0,0)
 },{flipped:orientation,knownBest:choice===vals[ply]?.move,original:hist[ply]?.san})
}
$('branch').onclick=()=>launchVariation(false)
$('resumeLine').onclick=()=>launchVariation(true)

 function paint(game,last,delta,players,flipped,history){
  board.classList.remove('firstPosition')
  rev=flipped;reviewOwner=null
  paintBoard(game,last,delta,players,history)
 }
 return {paint,explain,pieces,gradeMove,gradeBadge,chooseMove,highlight,arrow,stop}
}

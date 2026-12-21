import {DEFAULT_POSITION} from './chess.js'
// View state comes from the store. Pointer capture and animation belong here.
export function mountPractice(ui){
 const {$,board,say,arrow,highlight,paint,store,gradeBadge}=ui
 const {subscribe,send}=store
 let pointer=null
 function showStrength(input,output,value){
  input.value=value
  const text=value===3200?'3200+ · Max':value<1320?'≈ '+value:String(value)
  say(output,text)
  input.setAttribute('aria-valuetext',value===3200?'3200, full strength':'About '+value)
 }
 subscribe('practice',state=>{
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

 subscribe('practiceTitle',({resume})=>say('practiceTitle',resume?'Resume Stockfish game':'Play Stockfish'))
 subscribe('practiceGrade',grade=>{
  $('feedback').hidden=!grade
  if(!grade)return
  say('feedback',grade.text)
  $('feedback').dataset.grade=grade.label
  if(grade.played)gradeBadge(grade.played,grade.label)
 })
 subscribe('lineEval',({score,height,continuation})=>{
  say('lineScore',score)
  if(height)$('fill').style.height=height
  say('continuation',continuation)
 })
 subscribe('practiceMarkers',({king,selected,hint,targets})=>{
  board.querySelectorAll('.selected,.destination,.suggestion,.checkline').forEach(el=>el.remove())
  if(king)highlight(king,'checkline')
  if(selected){
   highlight(selected,'selected')
   for(const {to,captured} of targets)highlight(to,captured?'destination take':'destination')
  }
  if(hint)arrow(hint)
 })
 subscribe('practiceBoard',({fen,played,delta,players,flipped,history,branch,standalone,rootFen,moves,future})=>{
  paint(new ui.Chess(fen),played,delta,players,flipped,history)
  if(branch||standalone){
   $('bar').style.transform=flipped?'rotate(180deg)':''
   const rootLabel=standalone?(rootFen===DEFAULT_POSITION?'Starting position':'Custom position'):
    branch.original?'Game · '+branch.original:'From game end'
   say('lineRoot',rootLabel)
   $('timeline').replaceChildren(...[null,...moves,...future].map((m,index)=>{
    const button=document.createElement('button')
    button.textContent=m?m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san:'Start'
    button.setAttribute('aria-current',String(index===moves.length))
    button.onclick=()=>send('seek',index)
    return button
   }))
   const current=$('timeline').children[moves.length]
   $('timeline').scrollLeft=current.offsetLeft-$('timeline').clientWidth/2
   return
  }
  say('notation',(branch?'Variation · ':'')+moves.map((m,i)=>(m.color==='w'?m.before.split(' ')[5]+'. ':i===0?m.before.split(' ')[5]+'… ':'')+m.san).join('  '))
  $('notation').scrollTop=$('notation').scrollHeight
 })

 subscribe('practiceScreen',({active,branch,standalone,both})=>{
  clearDrag()
  board.replaceChildren()
  document.body.classList.toggle('practice',active)
  document.body.classList.toggle('exploring',both)
  if(active)document.body.classList.add('review')
  const showLine=branch||!!standalone
  $('mode').hidden=!branch
  $('linePanel').hidden=!showLine
  $('setupPosition').hidden=!standalone
  say('lineTitle',standalone?'Analysis':'Variation')
  $('notation').hidden=showLine
  $('restart').parentElement.hidden=showLine
  $('restart').hidden=$('gameReview').hidden=showLine
  $('resumeReview').hidden=$('returnLine').hidden=!branch
  $('open').hidden=branch
  document.body.classList.toggle('variation',branch)
  if(active)window.scrollTo(0,0)
 })
 subscribe('practiceMode',({both})=>{
  clearDrag()
  document.body.classList.toggle('exploring',both)
  $('forward').hidden=!both
  $('lineScore').hidden=$('continuation').hidden=!both
  $('both').setAttribute('aria-pressed',String(both))
  $('opponent').setAttribute('aria-pressed',String(!both))
  say('undo',both?'‹ Prev':'↶ Undo')
  $('undo').setAttribute('aria-label',both?'Previous move':'Undo')
 })
 const resultDialog=$('practiceResult')
 subscribe('practiceResult',({title,reason,score})=>{
  const finalBoard=store.getState().practiceBoard
  function showResult(){
   const state=store.getState()
   if(!state.practiceScreen.active||state.practiceBoard!==finalBoard)return
   const openDialog=document.querySelector('dialog[open]')
   if(openDialog){
    openDialog.addEventListener('close',showResult,{once:true})
    return
   }
   say('resultTitle',title);say('resultReason',reason);say('resultScore',score)
   resultDialog.showModal()
  }
  showResult()
 })
 for(const [id,action] of [['resultReview','gameReview'],['resultRematch','rematch'],['resultNew','restart']]){
  $(id).onclick=()=>{resultDialog.close();send(action)}
 }
 subscribe('practiceSetup',({side,level,replace})=>{
  $('side').querySelector('[value="'+(side||'w')+'"]').checked=true
  showStrength($('level'),'setupLevel',level??800)
  $('replaceNote').hidden=!replace
  $('setup').showModal()
 })
 $('level').oninput=e=>showStrength(e.target,'setupLevel',e.target.valueAsNumber)
 $('startGame').onclick=()=>{
  const color=$('side').querySelector('input:checked').value
  $('setup').close()
  send('startGame',color,$('level').value)
 }
 $('cancelGame').onclick=()=>$('setup').close()
 $('open').addEventListener('click',event=>{
  if(send('leavePractice'))event.stopImmediatePropagation()
 },{capture:true})
 $('resumeReview').onclick=$('returnLine').onclick=()=>$('open').click()
 for(const id of ['practice','newAnalysis','restart','both','opponent','forward','practiceFlip','retryEngine','ask','hideHint','undo','gameReview']){
  $(id).onclick=()=>send(id)
 }
 function square(event){
  const {flipped}=store.getState().practiceBoard
  const bounds=board.getBoundingClientRect()
  const x=Math.floor(8*(event.clientX-bounds.left)/bounds.width)
  const y=Math.floor(8*(event.clientY-bounds.top)/bounds.height)
  if(x<0||y<0||x>7||y>7)return ''
  return 'abcdefgh'[flipped?7-x:x]+(flipped?y+1:8-y)
 }
 function clearDrag(){
  if(pointer?.piece){
   pointer.piece.classList.remove('dragged')
   pointer.piece.style.translate=''
  }
  pointer=null
 }
 board.addEventListener('pointerdown',e=>{
  if(!store.getState().practiceScreen?.active||!store.getState().practice.canMove||!e.isPrimary||e.button!==0)return
  const from=square(e)
  if(!from)return

  const {own,previous}=send('selectSquare',from)
  if(!own&&!previous)return
  const piece=own?board.querySelector('.piece:not(.captured)[data-s="'+from+'"]'):null
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,from,piece,previous}
  board.setPointerCapture(e.pointerId)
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

  const dropped=()=>{if(dragging&&piece?.dataset.s===to){
   for(const animation of piece.getAnimations())if(animation.transitionProperty==='transform')animation.cancel()
  }}
  send('drop',from,to,previous,!!piece,dragging,dropped)
 })
 subscribe('practiceReset',clearDrag)
 subscribe('practiceExit',()=>$('open').click())
 subscribe('practiceLayout',()=>{void board.offsetWidth})
}

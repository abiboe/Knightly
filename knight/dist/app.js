import {Chess} from './chess.js'
import {setupPractice} from './practice.js'
import {setupReviews} from './reviews.js'
import {setupLibrary,estimateAccuracy} from './library.js'
const $=id=>document.getElementById(id), board=$('board'),say=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
const paths={
 close:'M6 6l12 12M18 6 6 18',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 hidden:'M3 3l18 18M9 5q8-2 13 7l-3 4M5 8l-3 4q5 9 14 6',
 glide:'M2 8h6M2 16h6M5 12h16m-6-6 6 6-6 6',
 down:'M6 9l6 6 6-6',
 line:'M6 20V4m0 13c0-7 12-2 12-13m-4 4 4-4 4 4',
 check:'M5 12l5 5L20 7',
 knight:'M5 20h15M6 17h13C19 9 17 5 10 3l.2 3L5 11l1 3 5-2 2-3c1 4-4 5-5 8M9 8h.1',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 switch:'M3 7h17l-4-4M21 17H4l4 4',
 refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
 rapid:'M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4M12 5V2m0 11 4-4',
 blitz:'M14 2 4 14h7l-1 8 10-12h-7z',
 bullet:'M9 16 6 13l6-6q3-3 9-4-1 6-4 9l-6 6-2-2M10 9l5 5M3 17l2-2m2 6 2-2m-6 2 3-3',
 daily:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 next:'M9 5l7 7-7 7',
 heart:'M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5'
}
function icon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',class:'icon',fill:'none',stroke:'currentColor','stroke-width':'1.9','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v)
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('d',Object.hasOwn(paths,key)?paths[key]:paths.knight)
 svg.append(path);return svg
}
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceChildren(icon(el.dataset.icon)))

// Synthesize a short wooden tap with a softer second contact for captures.
let audio,noise,sounds=recall('sounds')!=='off'
function soundState(){
 $('sound').setAttribute('aria-pressed',String(sounds))
 $('sound').replaceChildren(icon(sounds?'sound':'mute'))
}
function prepareSound(){
 if(!sounds||!window.AudioContext)return
 try{
  if(!audio){
   audio=new AudioContext({latencyHint:'interactive'})
   noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.025),audio.sampleRate)
   const samples=noise.getChannelData(0)
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.exp(-6*i/samples.length)
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{})
 }catch{audio=null}
}
function playSound(move){
 if(!sounds||!audio||document.hidden)return
 const t=audio.currentTime
 function tone(hz,level,delay,duration){
  const osc=audio.createOscillator(),env=audio.createGain(),start=t+delay
  osc.frequency.value=hz
  env.gain.setValueAtTime(0,start)
  env.gain.linearRampToValueAtTime(level,start+.002)
  env.gain.exponentialRampToValueAtTime(.0001,start+duration)
  osc.connect(env).connect(audio.destination);osc.start(start);osc.stop(start+duration)
 }
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
 source.buffer=noise;filter.type='lowpass';filter.frequency.value=2700;gain.gain.value=.25
 source.connect(filter).connect(gain).connect(audio.destination);source.start(t)
 const root=move.captured?306:move.color==='b'?415:471
 tone(root,.17,0,.09);tone(root*1.72,.09,0,.055);tone(root*2.63,.056,0,.04)
 if(move.captured||move.san.startsWith('O-O'))tone(548,.13,.058,.086)
 if(/[+#]$/.test(move.san))tone(880,.066,.075,.19)
 if(move.san.endsWith('#')||move.promotion)tone(1318,.065,.159,.28)
}
soundState()
document.addEventListener('pointerdown',prepareSound,{passive:true})
document.addEventListener('keydown',prepareSound)
$('sound').onclick=()=>{
 sounds=!sounds;remember('sounds',sounds?'on':'off');soundState()
 if(sounds){prepareSound();playSound({san:''})}
}
let hist,pos,idx,rev,vals,timer,names,buttons,done
let playerColor,preview=false,tipKey=''
const motion=$('motion')
if(['0','150','280','420'].includes(recall('glide')))motion.value=recall('glide')
function applyMotion(){
 board.style.setProperty('--glide',motion.value+'ms')
 board.classList.toggle('instant',motion.value==='0')
}
for(const dialog of document.querySelectorAll('dialog')){
 dialog.querySelector('.dismiss').onclick=()=>dialog.close()
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return
  const box=dialog.getBoundingClientRect()
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close()
 })
}
function picker(control,title,symbol,items,extra){
 const triggers=extra?[control,extra]:[control]
 function refresh(){
  const label=items.find(([value])=>String(value)===control.value)[1]
  for(const button of triggers){
   button.replaceChildren(icon(symbol),label,icon('down'))
   button.setAttribute('aria-label',title+', '+label)
  }
 }
 for(const button of triggers)button.onclick=()=>{
  stop()
  say('optionsTitle',title)
  $('optionsIcon').replaceChildren(icon(symbol))
  $('choices').replaceChildren(...items.map(([value,label,detail])=>{
   const item=document.createElement('button'),note=document.createElement('small')
   item.value=value
   item.setAttribute('aria-pressed',String(control.value===item.value))
   note.textContent=detail
   item.append(label,note,icon('check'))
   item.onclick=()=>{
    $('options').close()
    if(control.value===item.value)return
    control.value=item.value;refresh();control.dispatchEvent(new Event('change'))
   }
   return item
  }))
  $('options').showModal()
  $('choices').querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 refresh()
}
picker(motion,'Piece animation','glide',[[420,'Slow','420 ms · Follow each move'],[280,'Medium','280 ms · Smooth slides'],[150,'Fast','150 ms · Quick replay'],[0,'Off','Place pieces instantly']],$('practiceMotion'))
picker($('speed'),'Analysis speed','rapid',[[75,'Quick','75 ms per position'],[450,'Deep','450 ms per position']],null)
motion.onchange=()=>{applyMotion();remember('glide',motion.value)}
applyMotion()
let probes=0
function measureSlide(piece){
 if(location.hash!=='#measure'||probes++>=3)return
 const start=performance.now(),samples=new Set()
 function sample(){
  if(!piece.isConnected)return
  const rect=piece.getBoundingClientRect()
  samples.add(Math.round(rect.x)+','+Math.round(rect.y))
  if(performance.now()-start<Number(motion.value)+60)requestAnimationFrame(sample)
  else console.debug('KnightlyMotion '+motion.value+' '+samples.size)
 }
 requestAnimationFrame(sample)
}
function place(el,s){
 let x=s.charCodeAt(0)-97,y=8-Number(s[1])
 el.style.transform='translate3d('+(rev?7-x:x)*100+'%,'+(rev?7-y:y)*100+'%,0)'
}
let armed=false,inspection=''
function draw(i,showHint=false){
 armed=false;inspection=''
 const prior=preview?idx-1:idx
 if(!showHint&&!preview&&Math.abs(i-idx)===1&&board.querySelector('svg'))playSound(hist[Math.max(i,idx)-1])
 preview=showHint
 const position=preview?i-1:i
 paintBoard(new Chess(pos[position]),preview?null:hist[i-1],position-prior,names,hist.slice(0,position))
 if(preview)arrow(vals[position].move)
 $('bar').style.transform=rev?'rotate(180deg)':''
 buttons[idx]?.classList.remove('active');idx=i;buttons[i]?.classList.add('active')
 if(i)$('moves').scrollTop=buttons[i].offsetTop-$('moves').offsetTop-$('moves').clientHeight/2
 else $('moves').scrollTop=0
 tipKey=''
 update()
}
function paintBoard(game,m,delta,players,history){
 const old=[...board.querySelectorAll('.piece:not(.captured)')],fresh=[]
 board.querySelectorAll('small,span,i,.captured').forEach(e=>e.remove())
 old.forEach(e=>e.classList.remove('moving'))
 for(let s of m?[m.from,m.to]:[]){let el=document.createElement('span');board.prepend(el);place(el,s);if(s===m.to)el.className='landing'}
 for(let j=0;j<8;j++){
 let el=document.createElement('small'),x='abcdefgh'[rev?7-j:j]
 el.textContent=x;board.append(el);place(el,x+(rev?8:1))
 let r=document.createElement('small');r.style.alignItems='start';r.textContent=j+1;board.append(r);place(r,(rev?'h':'a')+(j+1))
 }
 const material={w:0,b:0},worth={p:1,n:3,b:3,r:5,q:9,k:0}
 for(let p of game.board().flat().filter(Boolean)){
 material[p.color]+=worth[p.type]
 let type=p.color+p.type
 let k=old.findIndex(e=>e.dataset.type===type&&e.dataset.s===p.square)
 if(k>=0)place(old.splice(k,1)[0],p.square)
 else fresh.push([type,p.square])
 }
 for(let [t,s] of fresh){
 let k=old.findIndex(e=>e.dataset.type===t),e
 // Preserve the moving node even when the pawn changes identity on promotion.
 if(k<0&&delta===1&&m?.promotion&&s===m.to)k=old.findIndex(e=>e.dataset.s===m.from)
 if(k<0&&delta===-1&&t[1]==='p'&&s[1]===(t[0]==='w'?'7':'2'))
  k=old.findIndex(e=>e.dataset.type[0]===t[0]&&e.dataset.s[1]===(t[0]==='w'?'8':'1'))
 if(k>=0&&Math.abs(delta)<=1){
  e=old.splice(k,1)[0]
  if(e.dataset.type!==t)e.querySelector('use').setAttribute('href','standard.svg#'+t)
  measureSlide(e)
 }else{
  e=document.createElement('div');e.className='piece'
  e.innerHTML='<svg viewBox="-2 -2 44 44"><use href="standard.svg#'+t+'"/></svg>'
  board.append(e)
 }
 // Re-inserting a moving piece cancels its in-flight CSS transition in WebView.
 e.dataset.type=t;e.dataset.s=s;e.classList.add('moving');place(e,s)
 }
 old.forEach(e=>{
  if(delta===1&&m?.captured&&e.dataset.type===(m.color==='w'?'b':'w')+m.captured){
   e.classList.add('captured');setTimeout(()=>e.remove(),Number(motion.value)*.82)
  }else e.remove()
 })
 for(let j=0;j<2;j++){
 let id=j?'bottomP':'topP',white=!!j!==rev
 say(id,players[white?0:1]);$(id).classList.toggle('white',white)
 const color=white?'w':'b',lead=material[color]-material[white?'b':'w']
 const captures=history.filter(move=>move.color===color&&move.captured).map(move=>move.captured).sort((a,b)=>worth[a]-worth[b])
 const taken=$(j?'bottomTaken':'topTaken')
 const symbols=white?'♟♞♝♜♛':'♙♘♗♖♕'
 taken.textContent=captures.map(p=>symbols['pnbrq'.indexOf(p)]).join('')
 if(lead>0){const plus=document.createElement('b');plus.textContent='+'+lead;taken.append(plus)}
 taken.title=captures.map(p=>pieces[p]).join(', ')
 }
}
function arrow(move,kind='suggestion'){
 function point(square){
  const x=square.charCodeAt(0)-97,y=8-Number(square[1])
  return rev?[7-x,7-y]:[x,y]
 }
 const [x,y]=point(move),[toX,toY]=point(move.slice(2))
 const el=document.createElement('i')
 el.className=kind
 Object.assign(el.style,{left:(x+.5)*12.5+'%',top:((y+.5)*12.5-1.1)+'%',
  width:Math.hypot(toX-x,toY-y)*12.5+'%',transform:'rotate('+Math.atan2(toY-y,toX-x)+'rad)'})
 board.append(el)
}
function highlight(square,kind){
 const el=document.createElement('span')
 el.className=kind
 el.dataset.square=square
 place(el,square);board.append(el)
 return el
}
const marks={Inaccuracy:'?!',Mistake:'?',Blunder:'??'}
const symbols={...marks,'Best move':'★','Good move':'✓','Book move':'▤'}
function gradeBadge(played,grade){
 const badge=highlight(played.to,'mark '+grade)
 badge.title=grade
 const symbol=document.createElement('b')
 symbol.textContent=symbols[grade];badge.append(symbol)
}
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
let showBest=recall('bestArrow')!=='off'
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
 if(armed){launchVariation(false);return}
 clearSelection();armed=true
 tipKey='';update()
}
$('arrows').onclick=()=>{
 showBest=!(showBest||armed);armed=false;remember('bestArrow',showBest?'on':'off')
 tipKey='';update()
}
function coach(a,v){
 const key=[idx,preview,a?.move,v?.move,v?.mate,vals[idx]?.move].join('/')
 if(key===tipKey)return
 tipKey=key
 board.querySelectorAll('.mark,.target,.reply,.attack,.checkline,.currentBest').forEach(el=>el.remove())
 $('danger').hidden=true
 const played=hist[idx-1],bad=['Blunder','Mistake','Inaccuracy'].includes(label(idx))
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
 say('tip',text)
}
function gradeMove(best,played,loss){
 return best===played?'Best move':loss>=200?'Blunder':loss>=100?'Mistake':loss>=50?'Inaccuracy':'Good move'
}
const openings=['e4 e5 Nf3 Nc6 Bc4','e4 e5 Nf3 Nc6 Bb5','e4 c5 Nf3 d6','e4 e6 d4 d5','e4 c6 d4 d5','d4 d5 c4','d4 Nf6 c4 g6','c4 e5','Nf3 d5']
function label(i){
 if(!i)return 'Starting position'
 let a=vals[i-1],b=vals[i]
 if(!a||!b)return 'Analyzing…'
 let loss=(a.cp-b.cp)*(i%2?1:-1)
 const grade=gradeMove(a.move,hist[i-1].lan,loss)
 if(grade==='Good move'&&i<=5&&pos[0].startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w')){
  const prefix=hist.slice(0,i).map(m=>m.san).join(' ')
  if(openings.some(line=>(line+' ').startsWith(prefix+' ')))return 'Book move'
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
  if(!marks[grade]&&grade!=='Best move')continue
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
$('advance').onclick=()=>go(idx+1)
function update(){
 let a=vals[idx-1],v=vals[idx]
 if(preview)v=a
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
 $('advance').disabled=idx===hist.length
 $('branch').disabled=!v?.move
 const ply=preview?idx-1:idx
 $('resumeLine').hidden=!(savedLine?.ply===ply&&savedLine.fen===pos[ply])
 say('branch',v?.move?'Explore '+v.san+' ↗':'Explore line')
 graph()
 // Each score resolves one more move. Avoid rebuilding the whole move list per position.
 for(let i=graded+1;i<done;i++){
  const l=label(i)
  if(marks[l]&&(!playerColor||playerColor===hist[i-1].color))faults++
  buttons[i].dataset.grade=l
  buttons[i].dataset.mark=symbols[l]||''
  buttons[i].title=l
  graded=i
 }
 $('errors').disabled=!faults;say('errors',(playerColor?'My errors':faults?'Next error':'Errors')+' ('+faults+')')
 $('progress').style.width=100*done/pos.length+'%'
 say('status',done===pos.length?'Review complete · White perspective':'Stockfish 19 · '+done+' / '+pos.length+' positions')
}
let graded=0,faults=0
// Keep only a few recent parses and evaluations in memory. IndexedDB survives restarts.
const recentGames=new Map(),recentScores=new Map()
function retain(map,key,value){
 map.delete(key);map.set(key,value)
 if(map.size>8)map.delete(map.keys().next().value)
 return value
}
let gameKey,reviewOwner,reviewRecord,savedLine,lineKey
function completed(){
 const speed=Number($('speed').value)
 library.store(reviewRecord,hist,vals,speed)
 const official=reviewRecord?.accuracies&&['white','black'].some(c=>Number.isFinite(reviewRecord.accuracies[c]))
 const scores=official?library.score(reviewRecord):estimateAccuracy(hist,vals)
 say('accuracy',(official?'Chess.com':'Est. accuracy')+'   ♔ '+(scores[0]??'—')+'   ♚ '+(scores[1]??'—'))
}
let reviewTask=null
function reviewChanged(task){
 const finished=task.state==='done'
 if(finished)retain(recentScores,task.key,task.values)
 for(const record of task.records.values()){
  const current=record.cell?.isConnected?record:games.find(g=>g.id===record.id)||record
  if(finished)library.store(current,task.h,task.values,task.speed)
  library.refresh(current)
 }
 if(task!==reviewTask||document.body.classList.contains('practice'))return
 if(task.state==='failed'){
  say('status','Engine unavailable. Reopen the game to retry.')
  return
 }
 vals=task.values;done=vals.length
 update()
 if(finished)completed()
}
function analyze(resuming=false){
 armed=false;clearSelection();tipKey=''
 graded=0;faults=0;chartDone=-1
 buttons.forEach((button,i)=>{
  button.textContent=hist[i-1].san.replace(/^[KQRBN]/,p=>'♔♕♖♗♘'['KQRBN'.indexOf(p)])
  button.title='Analyzing…';button.dataset.grade='';button.dataset.mark=''
 })
 reviewTask=reviews.request({key:gameKey,h:hist,positions:pos},reviewRecord,Number($('speed').value))
 reviews.focus(reviewTask)
 vals=reviewTask.values;done=vals.length
 if(preview&&!resuming)draw(idx)
 else update()
 if(done===pos.length)completed()
 else say('accuracy','')
}
function stop(){clearInterval(timer);timer=null;say('play','▶')}
function go(i){stop();draw(Math.min(hist.length,Math.max(0,i)))}
function parseGame(pgn){
 if(recentGames.has(pgn))return recentGames.get(pgn)
 let c=new Chess();c.loadPgn(pgn.trim());let h=c.history({verbose:true}),g=c.getHeaders()
 if(!h.length||h[0].color!=='w')throw Error()
 return retain(recentGames,pgn,{h,g,positions:[h[0].before,...h.map(m=>m.after)],key:h[0].before+':'+h.map(m=>m.lan).join(' ')})
}
function load(pgn,who='',demo=false,record=null){
 const {h,g,positions,key}=parseGame(pgn)
 const reuse=hist===h&&reviewOwner===who&&reviewRecord?.id===record?.id&&done===positions.length&&recentScores.has('analysis:19-full:'+$('speed').value+':'+key)
 reviewRecord=record
 if(!reuse){
  lineKey='variation:'+who+':'+(record?.id||key)
  try{savedLine=JSON.parse(recall(lineKey))}catch{savedLine=null}
 }
 reviewOwner=who
 hist=h;pos=positions;gameKey=key;names=[g.White,g.Black].map((x,i)=>!x||x==='?'?(i?'Black':'White'):x)
 const priorOrientation=rev
 rev=names[1].toLowerCase()===who.toLowerCase()
 playerColor=rev?'b':names[0].toLowerCase()===who.toLowerCase()?'w':null
 const date=demo?'Demo · The Opera Game':/^[0-9]{4}/.test(g.Date)?g.Date:''
 say('meta',[date,Math.ceil(h.length/2)+' moves',g.Result||'*'].filter(Boolean).join('  ·  '))
 if(reuse){
  const scrolled=window.scrollY>0
  document.body.classList.add('review')
  if(idx!==1||preview||demo||armed||inspection||priorOrientation!==rev){preview=true;go(demo?16:1)}
  if(scrolled)window.scrollTo(0,0)
  return
 }
 const fragment=document.createDocumentFragment();buttons=[];let row
 h.forEach((m,j)=>{if(!(j%2)){row=document.createElement('div');row.textContent=(1+j/2)+'.';fragment.append(row)}
 let b=document.createElement('button');b.onclick=()=>go(j+1);row.append(b);buttons[j+1]=b})
 $('moves').replaceChildren(fragment)
 idx=0;preview=false;board.replaceChildren();document.body.classList.add('review');analyze();go(demo?16:1);window.scrollTo(0,0)
}
$('speed').onchange=()=>analyze()
$('flip').onclick=()=>{rev=!rev;draw(idx,preview)}
$('hint').onclick=()=>{stop();draw(idx,!preview);window.scrollTo(0,0)}
$('play').onclick=()=>{if(timer)return stop();if(preview)draw(idx);if(idx===hist.length)go(0);say('play','Ⅱ');timer=setInterval(()=>{draw(idx+1);if(idx===hist.length)stop()},1050)}
$('errors').onclick=()=>{for(let j=1;j<=hist.length;j++){let i=(idx+j-1)%hist.length+1;if((!playerColor||hist[i-1].color===playerColor)&&marks[label(i)])return go(i)}}
for(let [id,f] of Object.entries({start:()=>0,end:()=>hist.length,next:()=>idx+1,prev:()=>idx-1}))$(id).onclick=()=>go(f())
document.onkeydown=e=>{if(!document.querySelector('dialog[open]')&&document.body.classList.contains('review')&&!document.body.classList.contains('practice')&&['ArrowLeft','ArrowRight'].includes(e.key))go(idx+(e.key==='ArrowLeft'?-1:1))}
if(location.hostname!=='appassets.androidplatform.net'&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
let generation=0, games=[], limit=30, username=''
const db=new Promise(resolve=>{
 try{
 const r=indexedDB.open('knightly-games',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('months')
 r.onsuccess=()=>resolve(r.result)
 r.onerror=r.onblocked=()=>resolve(null)
 }catch{resolve(null)}
})
async function cache(key,data){
 const d=await db
 if(!d)return
 return new Promise(resolve=>{
 try{
 const t=d.transaction('months',data?'readwrite':'readonly').objectStore('months')
 const r=data?t.put(data,key):t.get(key)
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve()
 }catch{resolve()}
 })
}
function remember(key,val){try{localStorage.setItem(key,val)}catch{}}
function recall(key){try{return localStorage.getItem(key)}catch{return null}}
function review(p,u,record){
 try{load(p,u,false,record)}catch{say('message','This game cannot be replayed. Choose another standard chess game.')}
}
// Prepare the newest game while the library is idle. Never start a search here.
function warmLatest(id){
 if(!window.requestIdleCallback)return
 const latest=games.find(g=>g.supported)
 if(!latest||recentGames.has(latest.pgn))return
 window.requestIdleCallback(async()=>{
  if(id!==generation||document.hidden||document.body.classList.contains('review'))return
  try{
   const parsed=parseGame(latest.pgn)
   const speed=Number($('speed').value)
   const key='analysis:19-full:'+speed+':'+parsed.key
   if(recentScores.has(key))return
   const saved=await cache(key)
   if(id===generation&&Array.isArray(saved)&&saved.length===parsed.positions.length&&!recentScores.has(key)){
    retain(recentScores,key,saved)
    library.store(latest,parsed.h,saved,speed)
   }
  }catch{} // Leave unsupported PGNs to the normal review error message.
 })
}
const notationInput=document.querySelector('textarea')
function importPgn(text){
 say('pgnError','')
 try{
  try{parseGame(text)}catch{
   // A phone keyboard can capitalize a pawn file after "4. ". Never change B (bishop).
   const corrected=text.replace(/(\b\d+\.{1,3}\s*)([AC-H])(?=[1-8](?:[+#?!]*)(?:\s|$))/g,(_,n,file)=>n+file.toLowerCase())
   if(corrected===text)throw Error()
   parseGame(corrected)
   text=corrected
  }
  load(text)
 }catch{say('pgnError','Check the moves and letter case. Try 1. e4 e5 2. Nf3 Nc6.')}
}
notationInput.oninput=()=>say('pgnError','')
$('paste').onclick=()=>importPgn(notationInput.value)
document.querySelector('[type=file]').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{importPgn(await file.text())}catch{say('pgnError','Could not read that file. Try pasting the moves.')}
}
$('open').onclick=()=>{
 stop();reviewTask=null;reviews.focus(null)
 const scrolled=window.scrollY>0
 document.body.classList.toggle('warm',!!reviewRecord&&done===pos.length)
 if(idx===1)$('moves').scrollTop=0
 document.body.classList.remove('review')
 if(scrolled)window.scrollTo(0,0)
}
const reviews=setupReviews({Chess,cache,recall,remember,lookup:key=>recentScores.get(key),changed:reviewChanged})
const library=setupLibrary({$,icon,say,recall,remember,progress:reviews.status,render:()=>{limit=30;render()}})
function render(){
 const query=$('search').value.toLowerCase().trim()
 const list=library.list(games,query)
 $('games').replaceChildren()
 for(const g of list.slice(0,limit)){
 const {row,button}=library.card(g)
 g.cell.onclick=()=>{
  const task=reviews.status(g.id)
  if(library.score(g)||(task&&task.state!=='failed')){button.click();return}
  try{
   const next=reviews.request(parseGame(g.pgn),g,Number($('speed').value))
   reviewChanged(next)
  }catch{say('message','This game cannot be reviewed. Check its notation.')}
 }
 button.onclick=()=>{
  const start=performance.now()
  review(g.pgn,username,g)
  if(!document.body.classList.contains('review'))return
  const cached=done===pos.length,ready=performance.now()-start
  requestAnimationFrame(()=>{
   const frame=performance.now()-start
   setTimeout(()=>console.debug('KnightlyTiming '+[cached?1:0,ready.toFixed(1),frame.toFixed(1),(performance.now()-start).toFixed(1)].join(' ')),0)
  })
 }
 $('games').append(row)
 }
 $('more').hidden=list.length<=limit
 if(games.length&&!list.length)say('games','No matching games.')
}
$('search').oninput=()=>{limit=30;render()}
$('more').onclick=()=>{limit+=30;render()}
function add(g){
 let white=g.white.username.toLowerCase()===username,me=white?g.white:g.black,opp=white?g.black:g.white
 let name=opp.username+' ('+opp.rating+')',info=(white?'White':'Black')+' · '+g.time_class+' · '+new Date(g.end_time*1000).toISOString().slice(0,10)
 let result=me.result==='win'?'Win':opp.result==='win'?'Loss':'Draw'
 const opening=(g.eco||'').split('/').pop().replaceAll('-',' ')
 const finish=g.pgn?.match(/\[Termination "([^"]+)"/)?.[1].replace(/^.+ won by /,'')
 const control=g.time_control||''
 const [seconds,bonus]=control.split('+').map(Number)
 const clock=/^\d+(\+\d+)?$/.test(control)?(seconds%60?seconds+'s':seconds/60+(bonus?'':' min'))+(bonus?'+'+bonus:''):
  /^1\/\d+$/.test(control)?Number(control.slice(2))/86400+'d':g.time_class
 games.push({name,format:g.time_class,title:[name,info,result,g.rules,opening,finish].join(' '),result,rules:g.rules,supported:g.rules==='chess'&&!!g.pgn,pgn:g.pgn,
  id:g.uuid||g.url||[g.end_time,g.white.username,g.black.username].join('-'),white:g.white,black:g.black,
  end:g.end_time,rated:g.rated,rating:me.rating,accuracies:g.accuracies,fen:g.fen,clock,opening,finish})
 reviews.restore(games.at(-1),parseGame)
}
function savedProfiles(){
 try{return JSON.parse(recall('profiles')||'[]').filter(u=>typeof u==='string'&&/^[a-z0-9_-]+$/.test(u))}
 catch{return []}
}
function listProfiles(){
 const list=savedProfiles(),container=$('profiles')
 document.querySelector('form button').textContent=list.length?'Add profile →':'Connect profile →'
 container.hidden=!list.length
 container.textContent='Saved profiles'
 for(const name of list){
  const button=document.createElement('button')
  button.textContent=name;button.onclick=()=>sync(name)
  container.append(button)
 }
}
const formats=['rapid','blitz','bullet','daily']
function displayProfile(u){
 let profile={}
 try{profile=JSON.parse(recall('summary:'+u))||{}}catch{}
 const {joined,followers,league,avatar,ratings=[],country}=profile
 const flag=/^[A-Z]{2}$/.test(country)?String.fromCodePoint(...[...country].map(c=>127397+c.charCodeAt(0))):''
 say('who',(profile.username||u)+(flag?' '+flag:''))
 say('joined',joined?'Joined '+new Date(joined*1000).toLocaleDateString('en-GB',{month:'short',year:'numeric'}):'Chess.com')
 const days=new Set(games.map(g=>Math.floor(g.end/86400)))
 const today=Math.floor(Date.now()/86400000)
 const last=days.has(today)?today:today-1
 let streak=0
 while(days.has(last-streak))streak++
 say('bio',[league?league+' League':'',Number.isInteger(followers)?followers+' follower'+(followers===1?'':'s'):'',streak>1?'🔥 '+streak+' days played':''].filter(Boolean).join('   ·   '))
 const picture=$('avatar')
 picture.replaceChildren(icon('knight'))
 if(typeof avatar==='string'&&/^https:\/\/images\.chesscomfiles\.com\/uploads\/v1\/user\//.test(avatar)){
  const img=new Image()
  img.alt='';img.referrerPolicy='no-referrer'
  img.onerror=()=>{if(img.parentNode===picture)picture.replaceChildren(icon('knight'))}
  img.src=avatar;picture.replaceChildren(img)
 }
 library.stats(formats,ratings,games)
}
function showProfile(u){
 remember('profiles',JSON.stringify([u,...savedProfiles().filter(name=>name!==u)]))
 remember('player',u);$('welcome').hidden=true;$('library').hidden=false;displayProfile(u)
}
let lastSync=0
async function sync(u){
 const id=++generation
 const keeping=username===u&&games.length>0
 username=u;library.reset(u)
 if(!keeping){games=[];limit=30;render()}
 $('refresh').disabled=true;document.querySelector('form button').disabled=true
 say('message','Looking up '+u+'…')
 // Show the last saved month while the archive index and fresh games load.
 let replaced=false
 if(!keeping&&savedProfiles().includes(u)){
  let latest
  try{latest=JSON.parse(recall('archives:'+u))?.[0]}catch{}
  if(latest)cache(u+':'+latest).then(stored=>{
   if(replaced||id!==generation||!stored?.games?.length)return
   stored.games.slice().sort((a,b)=>b.end_time-a.end_time).slice(0,30).forEach(add)
   showProfile(u);render();warmLatest(id)
   say('message','Recent games · Checking for updates…')
  })
 }
 async function get(path,retry=true){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000)
 try{
 let r=await fetch('https://api.chess.com/pub/player/'+encodeURIComponent(u)+path,{signal:ctrl.signal,credentials:'omit'})
 if(!r.ok)throw Error(String(r.status));return await r.json()
 }catch(error){
  const transient=ctrl.signal.aborted||error.name==='AbortError'||/^5\d\d$/.test(error.message)
  if(!retry||!transient||id!==generation)throw error
  await new Promise(resolve=>setTimeout(resolve,600))
  if(id!==generation)throw error
  return get(path,false)
 }finally{clearTimeout(timer)}
 }
 try{
 let months,offline=false,missed=0
 try{
 const a=await get('/games/archives')
 months=a.archives.map(x=>x.slice(-7)).reverse()
 remember('archives:'+u,JSON.stringify(months))
 }catch(e){
 months=JSON.parse(recall('archives:'+u))
 if(!months)throw e
 offline=true
 }
 if(id!==generation)return
 showProfile(u)
 lastSync=Date.now()
 const current=new Date().toISOString().slice(0,7).replace('-','/')
 for(let [i,m] of months.entries()){
 if(id!==generation)return
 let key=u+':'+m,stored=await cache(key),data=stored
 if(id!==generation)return
 if(!offline&&(!stored||m===current||i===0||Date.now()-stored.time>7*86400000)){
 try{
 const response=await get('/games/'+m)
 data={games:response.games,time:Date.now()};await cache(key,data)
 }catch(e){if(e.message==='429'||e.message==='Failed to fetch')offline=true;if(stored)missed++}
 }
 if(id!==generation)return
 if(!replaced){games=[];replaced=true}
 const previous=games.length
 if(data)data.games.slice().sort((a,b)=>b.end_time-a.end_time).forEach(add)
 else missed++
 if(previous<=limit||($('search').value&&i%5===0))render()
 if(previous===0&&games.length)warmLatest(id)
 say('message',games.length+' games · Syncing month '+(i+1)+' of '+months.length)
 }
 if(id!==generation)return
 if(!months.length){replaced=true;games=[]}
 render();displayProfile(u)
 say('message',games.length+' games'+(offline?' · Cached history':'')+(missed?' · '+missed+(missed===1?' month':' months')+' could not refresh. Try Refresh later.':months.length?' · '+months.length+(months.length===1?' month':' months'):' · No completed games yet'))
 if(!offline)try{
 const stats=await get('/stats')
 if(id!==generation)return
 let profile={}
 try{profile=JSON.parse(recall('summary:'+u))||{}}catch{}
 profile.ratings=formats.map(k=>stats['chess_'+k]?.last?.rating)
 remember('summary:'+u,JSON.stringify(profile));displayProfile(u)
 const {username,joined,followers,league,avatar,country}=await get('')
 if(id!==generation)return
 remember('summary:'+u,JSON.stringify({username,joined,followers,league,avatar,country:country?.split('/').pop(),ratings:profile.ratings}))
 displayProfile(u)
 }catch{}
 }catch(e){if(id===generation)say('message',e.message==='404'?'Username not found. Check the spelling.':'Chess.com did not respond. Check your connection and try again.')}
 finally{if(id===generation){$('refresh').disabled=false;document.querySelector('form button').disabled=false}}
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();let u=$('user').value.trim().toLowerCase();if(/^[a-z0-9_-]+$/.test(u))sync(u);else say('message','Enter your username without a profile URL.')}
$('refresh').onclick=()=>sync(username)
function refreshOnReturn(){
 if(document.visibilityState==='visible'&&!document.body.classList.contains('review')&&
    !$('library').hidden&&!$('refresh').disabled&&Date.now()-lastSync>60000)sync(username)
}
document.addEventListener('visibilitychange',refreshOnReturn)
$('switch').onclick=()=>{
 generation++;remember('player','');$('welcome').hidden=false;$('library').hidden=true;games=[];$('search').value='';render();say('stats','');say('message','');$('user').value='';document.querySelector('form button').disabled=false;listProfiles();window.scrollTo(0,0)
}
if(recall('player')){showProfile(recall('player'));sync(recall('player'))}
else listProfiles()
function clearSelection(){
 inspection=''
 board.querySelectorAll('.selected,.destination').forEach(el=>el.remove())
}
function legalTargets(game,from){
 highlight(from,'selected')
 const seen=new Set()
 for(const move of game.moves({square:from,verbose:true})){
  if(seen.has(move.to))continue
  seen.add(move.to)
  highlight(move.to,move.captured?'destination take':'destination')
 }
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
board.addEventListener('click',event=>{
 if(document.body.classList.contains('practice'))return
 stop()
 const box=board.getBoundingClientRect()
 const x=Math.floor((event.clientX-box.left)*8/box.width),y=Math.floor((event.clientY-box.top)*8/box.height)
 const square='abcdefgh'[rev?7-x:x]+(rev?y+1:8-y)
 const game=new Chess(pos[currentPly()]),from=inspection
 clearSelection()
 if(armed){armed=false;tipKey='';update()}
 if(from===square)return
 if(game.get(square)?.color===game.turn()){
  inspection=square;legalTargets(game,square)
 }else if(from){
  chooseMove(game.moves({square:from,verbose:true}).filter(m=>m.to===square),move=>launchVariation(false,move.lan))
 }
})
const playFrom=setupPractice({Chess,$,board,say,arrow,highlight,playSound,remember,recall,explain,pieces,gradeMove,gradeBadge,legalTargets,chooseMove,pauseReviews:reviews.pause,
 paint(game,last,delta,players,flipped,history){
  rev=flipped;reviewOwner=null
  paintBoard(game,last,delta,players,history)
 },
 review
})
function launchVariation(resume,manual){
 const ply=currentPly(),choice=manual||vals[ply]?.move
 if(!choice&&!resume)return
 const orientation=rev,wasPreview=preview,owner=reviewOwner
 stop();armed=false;clearSelection()
 playFrom(pos[ply],hist.slice(0,ply),choice,resume?savedLine:null,state=>{
  savedLine=state.moves.length||state.future?.length?{...state,ply,fen:pos[ply]}:null
  remember(lineKey,JSON.stringify(savedLine))
 },()=>{
  rev=orientation;reviewOwner=owner
  draw(idx,wasPreview)
  if(done!==pos.length)analyze(true)
  window.scrollTo(0,0)
 },{flipped:orientation,knownBest:choice===vals[ply]?.move,original:hist[ply]?.san})
}
$('branch').onclick=()=>launchVariation(false)
$('resumeLine').onclick=()=>launchVariation(true)

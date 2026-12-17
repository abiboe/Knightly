export function createBoardRenderer({$,say,board,motion,pieces,symbols,orientation,feedback}){
// Animate the child only. The parent owns the reversible square-to-square slide.
function snap(piece,ms,capture){
 const sprite=piece.querySelector('svg')
 if(!sprite.animate)return
 sprite.getAnimations().forEach(animation=>animation.cancel())
 sprite.animate([
  {transform:'scale(1)'},{transform:'scale(1.05)',offset:.42},
  {transform:capture?'scale(1.06,.92)':'scale(1.025,.966)',offset:.78},
  {transform:'scale(.99,1.015)',offset:.91},{transform:'scale(1)'}
 ],{duration:ms,easing:'linear'})
}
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
 el.style.transform='translate3d('+(orientation()?7-x:x)*100+'%,'+(orientation()?7-y:y)*100+'%,0)'
}
function paintBoard(game,m,delta,players,history){
 const ms=Number(motion.value)
 const animate=ms>0&&Math.abs(delta)===1&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 let landed=false
 const old=[...board.querySelectorAll('.piece:not(.captured)')],fresh=[]
 board.querySelectorAll('small,span,i,.captured').forEach(e=>e.remove())
 old.forEach(e=>e.classList.remove('moving'))
 for(let s of m?[m.from,m.to]:[]){let el=document.createElement('span');board.prepend(el);place(el,s);if(s===m.to)el.className='landing'}
 for(let j=0;j<8;j++){
 let el=document.createElement('small'),x='abcdefgh'[orientation()?7-j:j]
 el.textContent=x;board.append(el);place(el,x+(orientation()?8:1))
 let r=document.createElement('small');r.style.alignItems='start';r.textContent=j+1;board.append(r);place(r,(orientation()?'h':'a')+(j+1))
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
 if(k>=0&&(delta===null||Math.abs(delta)<=1)){
  e=old.splice(k,1)[0]
  if(e.dataset.type!==t)e.querySelector('use').setAttribute('href','standard.svg#'+t)
  if(delta!==null)measureSlide(e)
  if(animate){
   const main=delta===1&&s===m?.to&&e.dataset.s===m.from
   if(main)landed=true
   snap(e,ms,main&&m.captured)
  }
 }else{
  e=document.createElement('div');e.className='piece'
  e.innerHTML='<svg viewBox="-2 -2 44 44"><use href="standard.svg#'+t+'"/></svg>'
  board.append(e)
 }
 // Re-inserting a moving piece cancels its in-flight CSS transition in WebView.
 e.dataset.type=t;e.dataset.s=s;e.classList.toggle('moving',delta!==null&&k>=0);place(e,s)
 }
 old.forEach(e=>{
  if(animate&&delta===1&&m?.captured&&e.dataset.type===(m.color==='w'?'b':'w')+m.captured){
   const sprite=e.querySelector('svg')
   sprite.getAnimations?.().forEach(animation=>animation.cancel())
   sprite.animate?.([{transform:'scale(1)'},{transform:'scale(.72)'}],
    {delay:ms*.48,duration:ms*.32,easing:'ease-in',fill:'forwards'})
   e.classList.add('captured');setTimeout(()=>e.remove(),ms*.82)
  }else e.remove()
 })
 if(landed)feedback?.(!!m.captured)
 for(let j=0;j<2;j++){
 let id=j?'bottomP':'topP',white=!!j!==orientation()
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
  return orientation()?[7-x,7-y]:[x,y]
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
function gradeBadge(played,grade){
 const badge=highlight(played.to,'mark '+grade)
 badge.title=grade
 const symbol=document.createElement('b')
 symbol.textContent=symbols[grade];badge.append(symbol)
}
 return {paintBoard,arrow,highlight,gradeBadge}
}

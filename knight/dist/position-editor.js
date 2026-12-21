import {DEFAULT_POSITION} from './chess.js'
import {validatePosition} from './position.js'

const files='abcdefgh'
const names={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}
const castlePieces={K:[60,63,'K','R'],Q:[60,56,'K','R'],k:[4,7,'k','r'],q:[4,0,'k','r']}
const emptyBoard='8/8/8/8/8/8/8/8 w - - 0 1'
const nameOf=piece=>(piece===piece.toUpperCase()?'White ':'Black ')+names[piece.toLowerCase()]

function sprite(piece){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const use=document.createElementNS(svg.namespaceURI,'use')
 svg.setAttribute('viewBox','-2 -2 44 44')
 svg.setAttribute('aria-hidden','true')
 use.setAttribute('href','standard.svg#'+(piece===piece.toUpperCase()?'w':'b')+piece.toLowerCase())
 svg.append(use)
 return svg
}

// Keep the editor draft separate from chess.js so an unfinished board can lack kings.
function decode(fen){
 const [ranks,turn,rights,ep,half,full]=fen.split(' ')
 const squares=Array.from(ranks.replaceAll('/','').replace(/[1-8]/g,d=>'-'.repeat(Number(d))))
 return {squares,turn,rights,ep,half,full}
}
function encode({squares,turn,rights,ep,half,full}){
 const ranks=[]
 for(let i=0;i<64;i+=8)ranks.push(squares.slice(i,i+8).join('').replace(/-+/g,run=>String(run.length)))
 return [ranks.join('/'),turn,rights||'-',ep,half,full].join(' ')
}

export function mountPositionEditor({store,$}){
 const dialog=$('positionEditor'),grid=$('positionGrid'),palette=$('piecePalette')
 const input=$('positionFen'),turn=$('positionTurn'),error=$('positionError')
 const rights=Array.from($('positionRights').querySelectorAll('input'))
 let draft,current,tool='P',displayedFen=''
 const copyStatus=$('copyPositionStatus')

 function selectTool(piece){
  tool=piece
  for(const button of palette.children)button.setAttribute('aria-pressed',String(button.dataset.piece===piece))
 }
 function createControls(){
  for(const piece of 'KQRBNPkqrbnp-'){
   const button=document.createElement('button')
   button.dataset.piece=piece
   if(piece==='-')button.textContent='Erase piece'
   else{
    button.title=nameOf(piece)
    button.setAttribute('aria-label',button.title)
    button.append(sprite(piece))
   }
   button.onclick=()=>selectTool(piece)
   palette.append(button)
  }
  for(let i=0;i<64;i++){
   const button=document.createElement('button')
   const file=i%8,rank=8-Math.floor(i/8)
   button.dataset.square=files[file]+rank
   button.className='positionSquare'+((file+rank)%2?' dark':'')
   button.tabIndex=i===0?0:-1
   button.onclick=()=>place(i)
   button.onfocus=()=>{
    for(const cell of grid.children)cell.tabIndex=cell===button?0:-1
   }
   button.onkeydown=e=>{
    const offsets={ArrowLeft:file>0?-1:0,ArrowRight:file<7?1:0,ArrowUp:rank<8?-8:0,ArrowDown:rank>1?8:0}
    if(!Object.hasOwn(offsets,e.key))return
    e.preventDefault();grid.children[i+offsets[e.key]].focus()
   }
   for(const [cls,value] of [['rank',file===0?rank:''],['file',rank===1?files[file]:'']]){
    if(!value)continue
    const mark=document.createElement('small')
    mark.className=cls;mark.textContent=value;mark.setAttribute('aria-hidden','true');button.append(mark)
   }
   grid.append(button)
  }
 }
 function canCastle(flag){
  const [king,rook,k,r]=castlePieces[flag]
  return draft.squares[king]===k&&draft.squares[rook]===r
 }
 function render(){
  for(let i=0;i<64;i++){
   const button=grid.children[i],piece=draft.squares[i]
   if(button.dataset.piece===piece)continue
   button.dataset.piece=piece
   button.setAttribute('aria-label',button.dataset.square+', '+(piece==='-'?'empty':nameOf(piece)))
   button.querySelector('svg')?.remove()
   if(piece!=='-')button.prepend(sprite(piece))
  }
  turn.value=draft.turn
  for(const box of rights){
   box.disabled=!canCastle(box.value)
   box.checked=draft.rights.includes(box.value)
  }
  displayedFen=input.value=encode(draft)
  copyStatus.textContent=''
  input.removeAttribute('aria-invalid');error.textContent=''
 }
 function load(fen){
  try{
   draft=decode(validatePosition(fen));render();return true
  }catch(e){
   error.textContent=e.message;input.setAttribute('aria-invalid','true');return false
  }
 }
 function syncInput(){return input.value===displayedFen||load(input.value)}
 function place(index){
  if(!syncInput()||draft.squares[index]===tool)return
  if(tool.toLowerCase()==='k'){
   const old=draft.squares.indexOf(tool)
   if(old!==-1)draft.squares[old]='-'
  }
  draft.squares[index]=tool
  draft.rights=Array.from(draft.rights).filter(flag=>flag!=='-'&&canCastle(flag)).join('')
  draft.ep='-';draft.half='0';render()
 }

 $('setupPosition').onclick=()=>{
  const board=store.getState().practiceBoard
  if(!board?.standalone)return
  current=board.fen
  if(!grid.children.length)createControls()
  selectTool('P');draft=decode(current);render()
  dialog.showModal()
  dialog.querySelector('.positionScroll').scrollTop=0
 }
 $('cancelPosition').onclick=()=>dialog.close()
 $('clearPosition').onclick=()=>{draft=decode(emptyBoard);render()}
 $('startPosition').onclick=()=>{draft=decode(DEFAULT_POSITION);render()}
 $('currentPosition').onclick=()=>{draft=decode(current);render()}
 $('loadPositionFen').onclick=()=>load(input.value)
 input.oninput=()=>{error.textContent='';copyStatus.textContent='';input.removeAttribute('aria-invalid')}
 $('copyPositionFen').onclick=async()=>{
  const text=input.value
  try{
   await navigator.clipboard.writeText(text)
   if(dialog.open&&input.value===text)copyStatus.textContent='Copied'
  }catch{
   if(!dialog.open||input.value!==text)return
   input.focus();input.select()
   let copied=false
   try{copied=document.execCommand('copy')}catch{}
   copyStatus.textContent=copied?'Copied':'FEN selected. Choose Copy.'
  }
 }
 turn.onchange=()=>{
  const value=turn.value
  if(!syncInput()){turn.value=draft.turn;return}
  if(draft.turn!==value)draft.ep='-'
  draft.turn=value;render()
 }
 for(const box of rights)box.onchange=()=>{
  const checked=box.checked
  if(!syncInput()){box.checked=draft.rights.includes(box.value);return}
  box.checked=checked&&!box.disabled
  draft.rights=rights.filter(b=>b.checked).map(b=>b.value).join('')
  render()
 }
 $('applyPosition').onclick=()=>{
  if(!load(input.value))return
  store.send('setAnalysisPosition',displayedFen)
  dialog.close()
 }
}

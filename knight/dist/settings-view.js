export function mountSettings(store){
 const {send,getState}=store
 const recall=key=>getState().preferences[key]
 const remember=(key,value)=>send('preference',key,value)
const $=id=>document.getElementById(id), board=$('board'),say=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
const paths={
 bulb:'M9 17h6m-5 4h4M9 14c0-2-4-3-4-7A7 7 0 0 1 19 7c0 4-4 5-4 7Z',
 star:'M12 2l3 6.4 7 .9-5.1 5 1.2 7L12 18l-6.1 3.3 1.2-7L2 9.3l7-.9z',
 right:'M4 12h16m-7-7 7 7-7 7',
 play:'M7 4l12 8-12 8z',
 back:'M20 12H4m7-7-7 7 7 7',
 share:'M9 11l6-4M9 13l6 4M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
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
  send('stopReplay')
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
const notationInput=document.querySelector('textarea')
function shareState(){
 const {screen,practiceBoard}=getState()
 const button=$('shareGame')
 button.hidden=screen!=='review'&&!(screen==='practice'&&practiceBoard?.history.length)
 button.title=screen==='practice'&&practiceBoard?.standalone?'Share analysis':
  screen==='practice'&&practiceBoard?.branch?'Share variation':'Share game'
 button.setAttribute('aria-label',button.title)
}
store.subscribe('screen',shareState)
store.subscribe('practiceBoard',shareState)
$('shareGame').onclick=()=>send('shareGame')
store.subscribe('downloadGame',({text})=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([text],{type:'application/x-chess-pgn'}))
 link.download='Knightly-game.pgn';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),10000)
})
$('exportData').onclick=()=>{
 try{
  const json=send('export')
  if(!json)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}))
  link.download='Knightly-backup.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
 }catch{say('backupStatus','Could not prepare the backup.')}
}
$('importData').onclick=()=>$('backupFile').click()
$('backupFile').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 try{
  if(file.size>4000000)throw Error('Too large')
  const restore=send('readBackup',await file.text())
  $('confirmRestore').onclick=async()=>{
   $('confirmRestore').disabled=true
   try{await restore();location.reload()}
   catch{$('restore').close();say('backupStatus','Restore failed. Your previous settings were kept.')}
   finally{$('confirmRestore').disabled=false}
  }
  $('restore').showModal()
 }catch{say('backupStatus','Select a valid Knightly 2.0 backup under 4 MB.')}
}

async function importPgn(text){
 say('pgnError','')
 try{await send('playPgn',text)}
 catch{say('pgnError','Check the moves and letter case. Try 1. e4 e5 2. Nf3 Nc6.')}
}
notationInput.oninput=()=>say('pgnError','')
$('paste').onclick=()=>importPgn(notationInput.value)
$('pgnFile').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 try{importPgn(await file.text())}catch{say('pgnError','Could not read that file. Try pasting the moves.')}
}

 return {$,board,say,icon,playSound,motion}
}

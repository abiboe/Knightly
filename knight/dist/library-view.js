export function mountLibrary({store,$,icon,say}){
 const {send,subscribe}=store
 const cells=new Map()
 const title=s=>s.charAt(0).toUpperCase()+s.slice(1)
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag)
  node.className=cls
  if(text!=null)node.textContent=text
  return node
 }
 const colors=['white','black']
 function fillScores(cell,{game:g,scores,status,percent,local}){
  cell.dataset.state=status
  cell.replaceChildren()
  if(status&&!scores){

   const label=status==='failed'?'Retry':status==='queued'?'Queued':percent+'%'
   const tag=el('span','reviewTag',label)
   tag.style.setProperty('--done',percent+'%')
   cell.append(tag)
   cell.title=status==='failed'?'Retry background review':'Open review · '+label
  }else if(!scores){
   cell.append(el('span','reviewTag',g.supported?'Review':'—'))
   cell.title=g.supported?'Knightly Review in background':'Unsupported variant'
  }else{
   cell.title=local?'Knightly estimated accuracy':'Chess.com accuracy'
   colors.forEach((color,i)=>{
    const value=Number.isFinite(scores[i])?(local?'≈':'')+scores[i]:'—'
    const line=el('span','percent',value)
    line.setAttribute('aria-label',color+' '+cell.title+' '+value)
    cell.append(line)
   })
  }
  cell.setAttribute('aria-label',cell.title+' · '+g.name+(scores?' · '+scores.join(' / '):''))
 }
 function chart(points){
  const low=Math.min(...points),high=Math.max(...points),spread=Math.max(10,high-low)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 112 32')
  svg.setAttribute('preserveAspectRatio','none')
  svg.setAttribute('aria-hidden','true')
  const line=points.map((p,i)=>(i?'L':'M')+(i*112/(points.length-1)).toFixed(1)+' '+(16-26*(p-(high+low)/2)/spread).toFixed(1)).join(' ')
  for(const filled of [true,false]){
   const path=document.createElementNS(svg.namespaceURI,'path')
   path.setAttribute('d',line+(filled?' L112 32 H0Z':''))
   path.setAttribute('fill',filled?'currentColor':'none')
   path.setAttribute('stroke',filled?'none':'currentColor')
   path.setAttribute('stroke-width','2')
   if(filled)path.setAttribute('opacity','.13')
   svg.append(path)
  }
  return svg
 }
 function stats(formats,ratings,games,filter){
  $('stats').replaceChildren(...formats.map((format,i)=>{
   const points=games.filter(g=>g.format===format&&g.rated&&g.supported&&Number.isFinite(g.rating)).slice(0,30).reverse().map(g=>g.rating)
   const card=el('button',format),name=el('span','formatTitle',title(format))
   card.setAttribute('aria-pressed',String(filter===format))
   name.prepend(icon(format))
   card.append(name,el('strong','',ratings[i]??points.at(-1)??'—'))
   if(points.length>1){
    const delta=points.at(-1)-points[0]
    card.append(el('small',delta<0?'down':'up',(delta>0?'+':'')+delta),chart(points))
    card.title='Rating change across '+points.length+' rated games'
    card.setAttribute('aria-label',name.textContent+' '+(ratings[i]??points.at(-1))+', '+delta+' over '+points.length+' games')
   }else if(points.length===1)card.append(el('small','up','1 game'))
   card.onclick=()=>send('format',format)
   return card
  }))
 }
 function miniature(fen){
  const thumb=el('span','mini')
  const rows=fen?.split(' ')[0].split('/')||[]
  if(rows.length!==8)return null
  for(const [y,row] of rows.entries()){
   let x=0
   for(const p of row){
    if(/[1-8]/.test(p)){x+=Number(p);continue}
    if(!/[pnbrqk]/i.test(p)||x>=8)return null
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    const use=document.createElementNS(svg.namespaceURI,'use')
    use.setAttribute('href','standard.svg#'+(p===p.toLowerCase()?'b':'w')+p.toLowerCase())
    svg.setAttribute('viewBox','0 0 40 40')
    svg.style.left=x++*12.5+'%';svg.style.top=y*12.5+'%'
    svg.append(use);thumb.append(svg)
   }
   if(x!==8)return null
  }
  return thumb
 }
 const prettyDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 function card(model,boards){
  const {game:g,saved}=model
  const row=el('div','gameRow'),button=el('button','gameOpen'),star=el('button','favorite')
  const names=el('span','names'),points=el('span','points')
  const badge=el('span','clock '+g.format)
  badge.append(icon(g.format),el('small','',g.clock))
  for(const color of colors){
   const player=g[color],name=el('span','name '+color)
   name.append(el('span','handle',player.username),el('small','elo',player.rating??'—'))
   const won=player.result==='win'
   points.append(el('span',won?'won':'',won?'1':g.result==='Draw'?'½':'0'))
   names.append(name)
  }
  const meta=el('span','rowMeta')
  const moves=g.pgn?.match(/(?:^|\s)(\d+)\.(?!\.)/gm)?.at(-1)?.trim().slice(0,-1)
  const date=prettyDate.format(g.end*1000)
  meta.append(el('span',g.result,g.supported?g.result:g.rules),[date,moves?moves+' moves':''].filter(Boolean).join(' · '))
  if(boards){
   const thumb=miniature(g.fen)
   if(thumb)button.append(thumb)
   const detail=[g.opening,g.finish].filter(Boolean).join(' · ')
   if(detail)button.append(el('span','opening',detail))
  }
  const cell=el('button','scores')
  cell.disabled=!g.supported
  cells.set(g.id,cell)
  fillScores(cell,model)
  button.append(badge,names,points,meta)
  button.disabled=!g.supported
  star.setAttribute('aria-label',(saved?'Unsave ':'Save ')+g.name+' '+date)
  star.setAttribute('aria-pressed',String(saved))
  star.append(icon('heart'))
  star.onclick=()=>send('favorite',g.id)
  button.onclick=()=>send('openGame',g)
  cell.onclick=()=>send('reviewGame',g)
  row.append(button,cell,star)
  return {row,button}
 }
 for(const id of ['layout','favorites','order','more'])$(id).onclick=()=>send(id)
 $('search').oninput=()=>send('search',$('search').value)
 subscribe('accuracy',model=>{
  const cell=cells.get(model.game.id)
  if(cell)fillScores(cell,model)
 })
 subscribe('library',({rows,count,more,empty,filters})=>{
  const {boards,onlySaved,oldest,format}=filters
  say('total','('+count.toLocaleString('en-US')+')')
  $('columns').hidden=!count
  $('layout').setAttribute('aria-pressed',String(boards))
  $('games').classList.toggle('boards',boards)
  $('favorites').setAttribute('aria-pressed',String(onlySaved))
  say('order',oldest?'Oldest first ↑':'Latest first ↓')
  for(const c of $('stats').children)c.setAttribute('aria-pressed',String(c.className===format))
  cells.clear()
  $('games').replaceChildren(...rows.map(model=>card(model,boards).row))
  $('more').hidden=!more
  if(empty)say('games','No matching games.')
 })
 subscribe('profiles',list=>{
 const container=$('profiles')
 document.querySelector('#welcome form button').textContent=list.length?'Add profile →':'Connect profile →'
 container.hidden=!list.length
 container.textContent='Saved profiles'
 for(const name of list){
  const button=document.createElement('button')
  button.textContent=name;button.onclick=()=>send('sync',name)
  container.append(button)
 }
 })
 subscribe('profile',({owner:u,profile,games,formats,filter})=>{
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
 stats(formats,ratings,games,filter)
 })
 subscribe('syncStatus',({busy,message,connected})=>{
  $('welcome').hidden=connected;$('library').hidden=!connected
  $('refresh').disabled=busy;document.querySelector('#welcome form button').disabled=busy
  say('message',message)
  if(!connected){$('search').value='';say('stats','')}
 })
 document.querySelector('#welcome form').onsubmit=e=>{e.preventDefault();send('connect',$('user').value)}
 $('homeOptionsButton').onclick=()=>$('homeOptions').showModal()
 $('pgnToggle').onclick=()=>{
  const panel=$('pgnImport')
  panel.hidden=!panel.hidden
  $('pgnToggle').setAttribute('aria-expanded',String(!panel.hidden))
 }
 $('refresh').onclick=()=>send('refresh')
 $('switch').onclick=()=>{send('switch');$('user').value='';window.scrollTo(0,0)}
 return {card}
}

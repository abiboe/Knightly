// Local estimates use only completed searches. Public scores always take priority.
export function estimateAccuracy(moves,values){
 const scores=[[],[]]
 moves.forEach((move,i)=>{
  const side=move.color==='w'?0:1
  const loss=Math.max(0,(values[i].cp-values[i+1].cp)*(side?-1:1))
  scores[side].push(values[i].move===move.lan?100:100*Math.exp(-loss/250))
 })
 return scores.map(row=>row.length?Math.round(row.reduce((a,b)=>a+b,0)*10/row.length)/10:null)
}
export function setupLibrary({$,icon,say,recall,remember,render,progress}){
 let owner='',saved=new Set(),filter='',onlySaved=false,oldest=false,boards=recall('boards')==='yes'
 const title=s=>s.charAt(0).toUpperCase()+s.slice(1)
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag)
  node.className=cls
  if(text!=null)node.textContent=text
  return node
 }
 const colors=['white','black']
 const key=g=>'accuracy-v1:'+g.id
 function publicScore(g){
  return colors.some(c=>Number.isFinite(g.accuracies?.[c]))
 }
 function score(g){
  if(publicScore(g))return colors.map(c=>g.accuracies[c])
  try{return JSON.parse(recall(key(g)))?.scores}catch{return null}
 }
 function store(g,moves,vals,depth){
  if(!g||publicScore(g)||moves.length+1!==vals.length)return
  try{if(JSON.parse(recall(key(g)))?.depth>=depth)return}catch{}
  const scores=estimateAccuracy(moves,vals)
  remember(key(g),JSON.stringify({depth,scores}))
  if(g.cell?.isConnected)fillScores(g,scores)
 }
 function fillScores(g,scores){
  const cell=g.cell
  const task=progress(g.id)
  cell.dataset.state=task?.state||''
  cell.replaceChildren()
  if(task&&!scores){
   const percent=task.values?Math.floor((task.evaluated??task.values.length)*100/task.positions.length):0
   const label=task.state==='failed'?'Retry':task.state==='queued'?'Queued':percent+'%'
   const tag=el('span','reviewTag',label)
   tag.style.setProperty('--done',percent+'%')
   cell.append(tag)
   cell.title=task.state==='failed'?'Retry background review':'Open review · '+label
  }else if(!scores){
   cell.append(el('span','reviewTag',g.supported?'Review':'—'))
   cell.title=g.supported?'Review in background':'Unsupported variant'
  }else{
   const local=!publicScore(g)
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
 function refresh(g){if(g.cell?.isConnected)fillScores(g,score(g))}
 function reset(u){
  if(u===owner)return
  owner=u;filter='';onlySaved=false
  $('favorites').setAttribute('aria-pressed','false')
  try{saved=new Set(JSON.parse(recall('favorites:'+owner))||[])}catch{saved=new Set()}
 }
 function list(games,query){
  const shown=games.filter(g=>(!filter||g.format===filter)&&(!onlySaved||saved.has(g.id))&&(!query||g.title.toLowerCase().includes(query)))
  say('total','('+shown.length.toLocaleString('en-US')+')')
  $('columns').hidden=!shown.length
  $('layout').setAttribute('aria-pressed',String(boards))
  $('games').classList.toggle('boards',boards)
  return oldest?shown.reverse():shown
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
 function stats(formats,ratings,games){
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
   card.onclick=()=>{
    filter=filter===format?'':format
    for(const c of $('stats').children)c.setAttribute('aria-pressed',String(c===card&&!!filter))
    render()
   }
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
 function card(g){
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
  g.cell=el('button','scores')
  g.cell.disabled=!g.supported
  fillScores(g,score(g))
  button.append(badge,names,points,meta)
  button.disabled=!g.supported
  const syncHeart=()=>{
   star.setAttribute('aria-label',(saved.has(g.id)?'Unsave ':'Save ')+g.name+' '+date)
   star.setAttribute('aria-pressed',String(saved.has(g.id)))
  }
  star.append(icon('heart'));syncHeart()
  star.onclick=()=>{
   if(saved.has(g.id))saved.delete(g.id);else saved.add(g.id)
   remember('favorites:'+owner,JSON.stringify([...saved]))
   syncHeart()
   if(onlySaved)render()
  }
  row.append(button,g.cell,star)
  return {row,button}
 }
 $('layout').onclick=()=>{boards=!boards;remember('boards',boards?'yes':'no');render()}
 $('favorites').onclick=()=>{onlySaved=!onlySaved;$('favorites').setAttribute('aria-pressed',String(onlySaved));render()}
 $('order').onclick=()=>{oldest=!oldest;say('order',oldest?'Oldest first ↑':'Latest first ↓');render()}
 return {reset,list,card,stats,store,score,refresh}
}

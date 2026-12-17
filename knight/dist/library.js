// Knightly scores the loss of expected result from each player’s perspective.
export function expectedResult(cp){return 1/(1+Math.exp(-cp/250))}

export function estimateAccuracy(moves,values){
 const scores=[[],[]]
 moves.forEach((move,i)=>{
  const side=move.color==='w'?0:1
  const sign=side?-1:1
  const loss=Math.max(0,expectedResult(sign*values[i].cp)-expectedResult(sign*values[i+1].cp))
  scores[side].push(values[i].move===move.lan?100:100*Math.exp(-4*loss))
 })
 return scores.map(row=>row.length?Math.round(row.reduce((a,b)=>a+b,0)*10/row.length)/10:null)
}

export function setupLibrary({store,repository,progress}){
 const {recall,remember}=repository
 const colors=['white','black']
 const key=g=>'accuracy-v1:'+g.id
 function publicScore(g){
  return colors.some(c=>Number.isFinite(g.accuracies?.[c]))
 }
 function localScore(g){
  try{const saved=JSON.parse(recall(key(g)));return saved?.model===2?saved.scores:null}catch{return null}
 }
 function score(g){return localScore(g)||(publicScore(g)?colors.map(c=>g.accuracies[c]):null)}
 function saveScores(g,moves,vals,depth){
  if(!g||moves.length+1!==vals.length)return
  try{if(localScore(g)&&JSON.parse(recall(key(g))).depth>=depth)return}catch{}
  const scores=estimateAccuracy(moves,vals)
  remember(key(g),JSON.stringify({model:2,depth,scores}))
  refresh(g)
 }

 function describe(g){
  const task=progress(g.id)
  const percent=task?.positions?Math.floor((task.evaluated??task.values.length)*100/task.positions.length):0
  return {scores:score(g),local:!!localScore(g)||!publicScore(g),status:task?.state||'',percent}
 }
 function refresh(game){
  if(game)store.dispatch('accuracy',{game,...describe(game)})
 }
 const state=()=>store.getState().filters
 const initial={owner:'',saved:[],format:'',onlySaved:false,oldest:false,boards:recall('boards')==='yes',query:'',limit:30}
 store.dispatch('filters',initial)
 function reset(owner){
  if(state().owner===owner)return
  let saved=[]
  try{saved=JSON.parse(recall('favorites:'+owner))||[]}catch{}
  store.dispatch('filters',{...initial,oldest:state().oldest,boards:state().boards,owner,saved})
 }
 function render(){
  const filters=state(),games=store.getState().archive?.games||[]
  const {format,onlySaved,query,limit,oldest}=filters,saved=new Set(filters.saved)
  const shown=games.filter(g=>(!format||g.format===format)&&(!onlySaved||saved.has(g.id))&&(!query||g.title.toLowerCase().includes(query)))
  if(oldest)shown.reverse()
  const rows=shown.slice(0,limit).map(game=>({game,saved:saved.has(game.id),...describe(game)}))
  store.dispatch('library',{filters,rows,count:shown.length,more:shown.length>limit,empty:games.length>0&&!shown.length})
 }
 function filter(patch){
  store.dispatch('filters',last=>({...last,limit:30,...patch}))
  render()
 }
 store.on('layout',()=>{
  const boards=!state().boards
  remember('boards',boards?'yes':'no');filter({boards})
 })
 store.on('favorites',()=>filter({onlySaved:!state().onlySaved}))
 store.on('order',()=>filter({oldest:!state().oldest}))
 store.on('search',query=>filter({query:query.toLowerCase().trim()}))
 store.on('more',()=>filter({limit:state().limit+30}))
 store.on('format',name=>filter({format:state().format===name?'':name}))
 store.on('favorite',id=>{
  const {owner,saved,limit}=state()
  const ids=new Set(saved)
  if(ids.has(id))ids.delete(id);else ids.add(id)
  remember('favorites:'+owner,JSON.stringify([...ids]))
  filter({saved:[...ids],limit})
 })
 return {reset,render,store:saveScores,score,refresh,describe}
}

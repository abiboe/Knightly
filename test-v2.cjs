const assert=require('node:assert/strict')
const fs=require('node:fs')
const {JSDOM}=require('jsdom')
const {indexedDB}=require('fake-indexeddb')
const w=new JSDOM('',{url:'https://appassets.androidplatform.net/',runScripts:'outside-only'}).window
w.indexedDB=indexedDB
w.Chess=require('chess.js').Chess
w.eval(['engine','repository','sync','store'].map(name=>fs.readFileSync('knight/dist/'+name+'.js','utf8').replace(/^import .*/gm,'').replaceAll('export function','function')).join('\n'))
function architecture(){
  const store=w.createStore()
  const renders=[]
  const unsubscribe=store.subscribe('screen',next=>renders.push(next))
  store.on('open',name=>store.dispatch('screen',{rows:[{name}]}))
  store.send('open','first')
  const first=store.getState()
  store.dispatch('screen',prior=>({...prior,rows:[...prior.rows,{name:'second'}]}))
  unsubscribe()
  store.send('open','third')
  assert.equal(renders.length,2)
  assert.ok(Object.isFrozen(first.screen.rows[0]))
  assert.equal(first.screen.rows.length,1)
  assert.equal(renders[1].rows.length,2)
  for(const name of ['library-view','practice-view','review-view','settings-view','board-renderer']){
    const source=fs.readFileSync('knight/dist/'+name+'.js','utf8')
    assert.doesNotMatch(source,/\b(localStorage|indexedDB|fetch|createEngine|KnightlyNative|Worker|createRepository)\b/,name)
  }
  for(const name of ['practice','library','history','session']){
    assert.doesNotMatch(fs.readFileSync('knight/dist/'+name+'.js','utf8'),/\bdocument\.|\bwindow\.|\$\('/,name)
  }
  const calls=[]
  const mock={postMessage:cmd=>calls.push(cmd),terminate:()=>calls.push('quit')}
  const engine=w.createEngine(mock)
  engine.analyze('startpos','depth 2')
  engine.stop();engine.quit()
  assert.deepEqual(calls,['position startpos','go depth 2','stop','quit'])
}
architecture()
function setupPositions(){
 const {validatePosition}=require('./knight/dist/position.js')
 const kings='4k3/8/8/8/8/8/8/4K3'
 for(const fen of [
  'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 18 37',
  '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 22',
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
  '4k3/8/8/8/8/8/4R3/4K3 b - - 0 1', // Black to move in check.
  '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1',   // Checkmate.
  '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',   // Stalemate.
 ])assert.equal(validatePosition(fen),fen)
 for(const fen of [
  kings,
  kings+' w - - 1.5 1',
  kings+' w - - 10000 1',
  kings+' w - - 0 1000000',
  kings+' w K - 0 1',                          // No rook on h1.
  kings+' w - d6 0 2',                         // No pawn on d5.
  '4k3/8/8/3pP3/8/8/8/4K3 w - d6 5 22',       // A pawn move must reset the clock.
  '4k3/8/8/8/8/8/PPPPPPPP/Q2QK3 w - - 0 1',   // Two queens and all eight pawns.
  '8/8/8/8/8/8/8/4K3 w - - 0 1',              // No black king.
  '8/8/8/8/8/8/4k3/4K3 w - - 0 1',            // Touching kings.
  'P3k3/8/8/8/8/8/8/4K3 w - - 0 1',           // Unpromoted pawn on rank eight.
  '4k3/8/8/8/8/8/4R3/4K3 w - - 0 1',          // Player who just moved is in check.
 ])assert.throws(()=>validatePosition(fen),Error,fen)
}
setupPositions()
function sharing(){
 const script=fs.readFileSync('knight/dist/sharing.js','utf8').replace(/^import .*/gm,'').replaceAll('export function','function')
 w.eval(script)
 const pgn='[White "guest"]\n[Black "member"]\n\n1. e4 {central} c5 *'
 const url='https://www.chess.com/game/live/123456'
 const share=(url,pgn)=>w.shareNotation({screen:'review',review:{record:{url},data:{pgn}}})
 const text=share(url,pgn)
 assert.ok(text.includes(url)&&text.includes(pgn))
 assert.equal(share(url,text),text)
 const stale='[Link "https://www.chess.com/game/live/98765"]\r\n'+pgn
 assert.equal(share(url,stale),text)
 const daily='https://www.chess.com/game/daily/1234'
 assert.ok(share(daily,pgn).startsWith('[Link "'+daily+'"]'))
 assert.equal(share(url,'[Link "'+url+'"]\n\n1. e4 *'),'[Link "'+url+'"]\n\n1. e4 *')
 const line=new w.Chess()
 line.move('d4')
 const state={screen:'practice',review:{record:{url}},practiceBoard:{history:line.history({verbose:true}),players:['White','Black'],branch:{}}}
 const copy=new w.Chess()
 copy.loadPgn(w.shareNotation(state))
 assert.equal(copy.getHeaders().Source,url)
 assert.equal(copy.getHeaders().Link,undefined)
 assert.deepEqual(copy.history(),['d4'])
 state.practiceBoard.branch=null
 assert.ok(!w.shareNotation(state).includes(url))
 assert.equal(share('https://invalid.example/',pgn),pgn)
 const game=new (require('chess.js').Chess)()
 game.loadPgn(text)
 assert.deepEqual(game.history(),['e4','c5'])
 assert.equal(game.getHeaders().Link,url)
}
sharing()
function motionFeedback(){
 w.eval(fs.readFileSync('knight/dist/board-renderer.js','utf8').replaceAll('export function','function'))
 const board=w.document.createElement('div'),motion={value:'280'},events=[]
 let reduce=false
 w.matchMedia=()=>({matches:reduce})
 const view=w.createBoardRenderer({board,motion,feedback:capture=>events.push(capture),
   $:()=>w.document.createElement('div'),say(){},pieces:{p:'pawn'},orientation:()=>false})
 const game=new w.Chess()
 const paint=(move,delta)=>view.paintBoard(game,move,delta,['White','Black'],game.history({verbose:true}))
 paint(null,null)
 const move=game.move('e4')
 paint(move,1);paint(move,0)
 paint(game.move('d5'),1)
 paint(game.move('exd5'),1)
 game.undo();paint(game.history({verbose:true}).at(-1),-1)
 reduce=true
 paint(game.move('exd5'),1)
 reduce=false;motion.value='0'
 paint(game.move('Qxd5'),1)
 assert.deepEqual(events,[false,false,true])
}
motionFeedback()
async function enduranceHarness(){
 const page=fs.readFileSync('tests/thermal.html','utf8')
 const dom=new JSDOM(page,{url:'https://appassets.androidplatform.net/',runScripts:'outside-only',pretendToBeVisual:true})
 const ctx=dom.window
 ctx.Chess=w.Chess
 const engine=fs.readFileSync('knight/dist/engine.js','utf8').replaceAll('export function','function')
 const test=ctx.document.querySelector('script').textContent.replace(/^import .*/gm,'')
 let count=0,resets=0
 const starts=new Set()
 const completion=new Promise(resolve=>{
  ctx.console.info=msg=>{if(!msg.startsWith('Bench game '))resolve(msg)}
 })
 ctx.KnightlyNative={analyze(id,fen,moves,ms,depth,elo,multi,reset){
  assert.equal(ms,75)
  assert.equal(reset,count%50===0)
  if(reset)resets++
  if(count%50===49)starts.add(fen)
  count++
  const m=new w.Chess(fen).moves({verbose:true})[0]
  queueMicrotask(()=>ctx.knightlyResult(id,'info depth 2 nodes 100 pv '+m.lan+'\nbestmove '+m.lan))
  return true
 }}
 try{
  ctx.eval(engine+'\n'+test)
  assert.equal(count,0)
  ctx.document.querySelector('button').click()
  assert.equal(await completion,'Bench done 1000')
  assert.equal(resets,20)
  assert.equal(starts.size,20)
 }finally{ctx.close()}
}
async function migration(){
  const old=indexedDB.open('knightly-games',1)
  const months={games:[{pgn:'1. e4 e5 *',uuid:'demo'}]}
  old.onupgradeneeded=()=>{
   const store=old.result.createObjectStore('months')
   store.put(months,'sample/2026/01')
   store.put({original:true},'old')
   store.put([['e2e4','cp',30]],'analysis')
  }
  await new Promise(resolve=>old.onsuccess=resolve)
  old.result.close()
  const line=new w.Chess()
  line.move('e4')
  const prefs={player:'sample',profiles:'["sample","guest"]',sounds:'off',boards:'yes',bestArrow:'on',glide:'280',
   'favorites:sample':'["demo"]','accuracy-v1:demo':'{"depth":75,"scores":[98.3,null]}',
   'knightly-practice-v1':JSON.stringify({side:'w',level:800,moves:['d2d4','g8f6']}),
   'variation:sample:demo':JSON.stringify({side:'b',ply:1,fen:line.fen(),moves:['c7c5'],future:['g1f3'],both:true,flipped:true})}
  for(const [key,value] of Object.entries(prefs))w.localStorage.setItem(key,value)
  for(const key of ['android-review:demo','summary:sample','archives:sample','secret'])w.localStorage.setItem(key,'private')
  const repo=w.createRepository()
  assert.equal((await repo.cache('old')).original,true)
  for(const [k,v] of Object.entries(prefs))assert.equal(await repo.cache(k,undefined,'preferences'),v)
  assert.equal(await repo.cache('android-review:demo',undefined,'preferences'),undefined)
  const saved=repo.backup()
  assert.deepEqual(JSON.parse(saved),{format:'knightly',version:2,preferences:prefs})
  await repo.cache('sample','2026/01','sync')
  repo.remember('player','temp')
  repo.remember('glide','150')
  const restore=repo.readBackup(saved)
  assert.equal(repo.recall('player'),'temp')
  await restore()
  const reopened=w.createRepository()
  for(const [k,v] of Object.entries(prefs)){
   assert.equal(reopened.recall(k),v)
   assert.equal(await reopened.cache(k,undefined,'preferences'),v)
  }
  assert.deepEqual(await reopened.cache('sample/2026/01'),months)
  assert.deepEqual(await reopened.cache('analysis'),[['e2e4','cp',30]])
  assert.equal(await reopened.cache('sample',undefined,'sync'),'2026/01')
  const json=preferences=>JSON.stringify({format:'knightly',version:2,preferences})
  for(const bad of [null,[],{},'bad',{glide:'-10'},{player:5},{profiles:'[42]'},{'favorites:sample':'[null]'},
    {'accuracy-v1:demo':'{"scores":[101,62]}'},{'accuracy-v1:demo':'{"scores":[]}'},
    {'knightly-practice-v1':'{"side":"w","moves":["a2a5"]}'},
    {'variation:sample:demo':'{"side":"w","moves":[],"future":["e7e5"]}'},
    {'android-review:demo':'ticket'},{secret:'keep'}])assert.throws(()=>repo.readBackup(json(bad)))
  for(const bad of ['{',saved.replace('"version": 2','"version": 3'),'é'.repeat(2000001)])assert.throws(()=>repo.readBackup(bad))
  const proto=w.Storage.prototype,put=proto.setItem
  let fail=true
  try{
   proto.setItem=function(k,v){
    if(k==='sounds'&&fail){fail=false;throw new w.DOMException('Full','QuotaExceededError')}
    put.call(this,k,v)
   }
   await assert.rejects(repo.readBackup(json({player:'guest','favorites:guest':'[]',sounds:'on'}))(),/Full/)
  }finally{proto.setItem=put}
  assert.deepEqual(JSON.parse(repo.backup()).preferences,prefs)
  assert.equal(await repo.cache('player',undefined,'preferences'),'sample')
  assert.equal(repo.recall('secret'),'private')
  assert.throws(()=>repo.readBackup(saved.replace('sample','../invalid')))
  const sync=w.createSync(repo)
  let calls=0
  w.fetch=async(url,options)=>{
    if(calls++===0)return {ok:true,status:200,headers:{get:()=>'"test"'},json:async()=>({archives:['2026/12']})}
    assert.equal(options.headers['If-None-Match'],'"test"')
    return {status:304}
  }
  for(let i=0;i<2;i++)assert.equal((await sync.get('sample','/games/archives',()=>true)).archives[0],'2026/12')
  await sync.cursor('sample','2026/12')
  assert.equal(await sync.cursor('sample'),'2026/12')
  assert.equal(await sync.cursor('other'),undefined)
}
async function adapter(){
  let command,reviews=0,done=false,stopped=false
  const bridge=w.KnightlyNative={analyze(...args){command=args;return true},cancel(){},
    review(){reviews++;return true},stopReviews(){stopped=true},forget(){},
    result(){return stopped?'failed':done?'[["e2e4","cp",30]]':'running:0'}}
  const engine=w.createEngine(),events=[]
  engine.subscribe(e=>events.push(e.type))
  engine.analyze('startpos moves e2e4','movetime 550')
  assert.equal(command[2],'e2e4')
  assert.equal(command[3],550)
  w.knightlyResult(command[0],'info depth 10 score cp 10\nbestmove e7e5')
  assert.deepEqual(events,['info','progress','bestmove'])
  engine.analyze('startpos','depth 7 movetime 160')
  engine.stop();w.knightlyResult(command[0],'bestmove e2e4')
  assert.equal(events.length,3)
  engine.quit()
  const task={records:new Map(),values:[],positions:['start'],speed:75}
  const finished=new Promise(resolve=>{
    const batches=w.nativeReviews({remember(){},changed(){},finish:(j,status)=>resolve(status),validate:async(_,rows)=>rows})
    assert.equal(reviews,0)
    batches.attach(task)
    assert.equal(reviews,1)
    done=true
  })
  assert.equal(await finished,'done')
  assert.equal(task.values[0][0],'e2e4')
  // An activity that returns from Home collects a result using its saved
  // ticket. It must never submit a second service request.
  const restored={records:new Map(),values:[],positions:['start'],speed:75}
  const recovery=new Promise(resolve=>{
    const batches=w.nativeReviews({remember(){},changed(){},finish:(_,status)=>resolve(status),validate:async(_,rows)=>rows})
    batches.attach(restored,'existing-ticket')
  })
  assert.equal(await recovery,'done')
  assert.equal(reviews,1)
  done=false
  const cancellation=new Promise(resolve=>{
    const batches=w.nativeReviews({remember(){},changed(){},finish:(_,status)=>resolve(status),validate:async()=>assert.fail('Cancelled')})
    batches.attach({records:new Map(),values:[],positions:['start'],speed:75})
    batches.stop()
    assert.equal(stopped,true)
  })
  assert.equal(await cancellation,'failed')
  assert.equal(reviews,2)
  assert.equal(bridge.result(),'failed')
}
migration().then(adapter).then(enduranceHarness).then(()=>console.log('V2 migration, restore rollback, sharing, feedback, sync, engine adapter and endurance harness passed')).finally(()=>w.close())

const assert=require('node:assert/strict')
const fs=require('node:fs')
const {JSDOM}=require('jsdom')
const {indexedDB}=require('fake-indexeddb')
const w=new JSDOM('',{url:'https://appassets.androidplatform.net/',runScripts:'outside-only'}).window
w.indexedDB=indexedDB
w.eval(['engine','repository','sync','store'].map(name=>fs.readFileSync('knight/dist/'+name+'.js','utf8').replaceAll('export function','function')).join('\n'))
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
function sharing(){
 const script=fs.readFileSync('knight/dist/sharing.js','utf8').replace(/^import .*/gm,'').replaceAll('export function','function')
 w.eval(script)
 const pgn='[White "guest"]\n[Black "member"]\n\n1. e4 {central} c5 *'
 const url='https://www.chess.com/game/live/123456'
 const share=(url,pgn)=>w.shareNotation({screen:'review',review:{record:{url},data:{pgn}}})
 const text=share(url,pgn)
 assert.ok(text.includes(url)&&text.includes(pgn))
 assert.equal(share(url,text),text)
 assert.equal(share('https://invalid.example/',pgn),pgn)
 const game=new (require('chess.js').Chess)()
 game.loadPgn(text)
 assert.deepEqual(game.history(),['e4','c5'])
 assert.equal(game.getHeaders().Link,url)
}
sharing()
async function migration(){
  const old=indexedDB.open('knightly-games',1)
  old.onupgradeneeded=()=>old.result.createObjectStore('months').put({original:true},'old')
  await new Promise(resolve=>old.onsuccess=resolve)
  old.result.close()
  w.localStorage.setItem('player','sample')
  const repo=w.createRepository()
  assert.equal((await repo.cache('old')).original,true)
  assert.equal(await repo.cache('player',undefined,'preferences'),'sample')
  const saved=repo.backup()
  repo.remember('player','temp')
  repo.readBackup(saved)()
  assert.equal(repo.recall('player'),'sample')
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
migration().then(adapter).then(()=>console.log('V2 migration, JSON restore, conditional sync, native adapter and explicit review passed')).finally(()=>w.close())

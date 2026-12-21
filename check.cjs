const fs=require('fs'),{JSDOM}=require('jsdom'),assert=require('assert'),{Chess}=require('chess.js')
const w=new JSDOM(fs.readFileSync('knight/dist/index.html','utf8'),{url:'https://appassets.androidplatform.net/',runScripts:'outside-only',pretendToBeVisual:true}).window
w.addEventListener('error',()=>{process.exitCode=1})
w.Chess=Chess;w.indexedDB=require('fake-indexeddb').indexedDB;w.Worker=class{postMessage(){}terminate(){}};w.scrollTo=()=>{}
w.DEFAULT_POSITION=require('chess.js').DEFAULT_POSITION
w.fetch=async url=>({ok:true,json:async()=>url.endsWith('archives')?{archives:['2025/01','2025/02','2025/03','2025/04']}:url.endsWith('stats')?{chess_blitz:{last:{rating:1400}}}:{games:Array.from({length:11},(_,i)=>({white:{username:'user',result:'win'},black:{username:'other'+i,rating:1210},time_class:'blitz',end_time:1700000000+i,pgn:'[White "user"]\n[Black "other"]\n\n1. e4 e5 2. Nf3',rules:'chess'}))}})
w.eval(['board-renderer','repository','sync','store','rules','chess-client','engine','library','history','session','position','position-editor','practice','reviews','library-view','settings-view','comparison','sharing','practice-view','review-view','app'].map(name=>fs.readFileSync('knight/dist/'+name+'.js','utf8').replaceAll('export function','function').replace(/^import .*/gm,'')).join('\n')+`
window.sync=historyController.sync
window.testAccuracy=estimateAccuracy
window.testHighlight=async(pgn,scores,ply,choices=[])=>{
 await session.playPgn(pgn)
 const moves=store.getState().review.data.h
 const values=scores.map((cp,i)=>({cp,move:choices[i]??moves[i]?.lan,san:moves[i]?.san}))
 store.dispatch('analysis',{values,reset:true})
 store.dispatch('cursor',{ply,preview:false})
}
window.saveCounts=values=>store.send('saveGradeTotals',values)
window.testLibrary={...library,card:g=>libraryView.card({game:g,...library.describe(g)},false)}
window.scoreFixture=loss=>{
 const values=[{cp:0,move:'d2d4',san:'d4'},{cp:-loss,move:'e7e5',san:'e5'}]
 store.dispatch('cursor',{ply:1,preview:false})
 store.dispatch('analysis',{values,reset:true})
}`)
let el=id=>w.document.getElementById(id)
;(async()=>{
 const mock=w.fetch
 let attempts=0
 w.fetch=async url=>{
  if(url.endsWith('/games/2025/02')&&attempts++===0)throw new w.DOMException('Timed out','AbortError')
  return mock(url)
 }
 await w.sync('user')
 assert.equal(attempts,2)
 console.log(el('message').textContent)
 assert.equal(el('games').children.length,30)
 const sample={id:'sample',supported:true,accuracies:{white:98.3,black:71},name:'guest',white:{username:'one'},black:{username:'two'},result:'Win',end:1700000000}
 const {row}=w.testLibrary.card(sample)
 assert.deepEqual([...row.querySelectorAll('.percent')].map(e=>e.textContent),['98.3','71'])
 const local={...sample,id:'local',accuracies:null}
 const before=w.testLibrary.card(local)
 assert.equal(before.row.querySelector('.reviewTag').textContent,'Review')
 const plies=[{lan:'e2e4',color:'w'},{lan:'b8c6',color:'b'}]
 const scores=[{cp:0,move:'e2e4'},{cp:0,move:'e7e5'},{cp:250}]
 assert.deepEqual([...w.testAccuracy(plies,scores)],[100,39.7])
 w.testLibrary.store(local,plies,scores,450)
 w.testLibrary.store(local,plies,[{cp:0},{cp:0},{cp:0}],75)
 assert.deepEqual([...w.testLibrary.card(local).row.querySelectorAll('.percent')].map(e=>e.textContent),['≈100','≈39.7'])
 el('more').click()
 assert.equal(el('games').children.length,44)
 el('search').value='other3'
 el('search').oninput()
 assert.equal(el('games').children.length,4)
 await el('games').querySelector('.gameOpen').onclick()
 assert(w.document.body.classList.contains('review'))
 for(const [loss,grade,mark] of [[55,'Inaccuracy','?!'],[110,'Mistake','?'],[220,'Blunder','??']]){
  w.scoreFixture(loss)
  assert.equal(el('grade').textContent,grade)
  assert.equal(w.document.querySelector('.mark[data-square="e4"]').textContent,mark)
  assert(w.document.querySelector('.target[data-square="e5"]'))
  assert.equal(el('errors').textContent,'My errors (1)')
  el('hint').click()
  assert(!w.document.querySelector('.mark,.reply,.target'))
  assert(w.document.querySelector('.suggestion'))
 }
 assert.equal(w.saveCounts([1,1,7]),false)
 assert.equal(w.saveCounts([0,0,1]),true)
 assert.match(el('gradeScope').textContent,/Knightly analysis/)
 assert.ok(el('sourceTotals').textContent.includes('1 Best'))
 w.scoreFixture(49)
 assert.equal(el('gradeCounts').querySelectorAll('b')[2].textContent,'…')
 assert(!w.document.querySelector('.mark.Mistake,.mark.Blunder,.mark.Inaccuracy,.reply,.target'))
 await w.testHighlight('[SetUp "1"]\n[FEN "6k1/5ppp/8/8/8/3B4/8/6K1 w - - 0 1"]\n\n1. Bxh7+ *',[20,20],1)
 assert.equal(el('grade').textContent,'Brilliant')
 assert.deepEqual([...el('gradeCounts').querySelectorAll('b')].map(e=>e.textContent),['1',...Array(9).fill('0')])
 await w.testHighlight('[SetUp "1"]\n[FEN "7k/4q3/8/4N3/8/2N5/8/K7 w - - 0 1"]\n\n1. Nd5 *',[80,75],1)
 assert.equal(el('grade').textContent,'Brilliant')
 assert.ok(el('tip').textContent.includes('knight on e5'))
 await w.testHighlight('1. a4 a5 2. Nf3 *',[0,-150,25,25],3)
 assert.equal(el('grade').textContent,'Great move')
 assert.equal(el('gradeSource').textContent,'Knightly estimate')
 assert.equal(el('sourceTotals').textContent,'')
 await w.testHighlight('1. a3 a6 2. h3 h6 *',[0,0,0,0,0],1)
 const cardFor=grade=>el('gradeCounts').querySelector('[data-grade="'+grade+'"]')
 assert.equal(cardFor('Brilliant').disabled,true)
 assert.equal(el('gradeCounts').firstElementChild,cardFor('Best move'))
 cardFor('Best move').click()
 assert.equal(el('highlightPosition').textContent,'Best move · 1 of 4')
 el('advance').click()
 assert.equal(el('highlightPosition').textContent,'Best move · 2 of 4')
 cardFor('Best move').click()
 assert.equal(el('highlightPosition').textContent,'Best move · 3 of 4')
 el('prev').click();el('next').click();el('next').click();el('next').click()
 assert.equal(el('highlightPosition').textContent,'Best move · 1 of 4')
 el('leaveHighlights').click()
 assert.equal(el('highlightPosition').textContent,'')
 await w.testHighlight('1. a3 a6 2. h3 h6 3. b3 *',[0,-60,50,-180,-181,-340],1,['d2d4','d7d5','d2d4','d7d5','d2d4'])
 for(const [name,count,san] of [['Inaccuracy',1,'a3'],['Mistake',2,'a6'],['Blunder',1,'h3'],['Excellent move',1,'h6']]){
  const card=el('gradeCounts').querySelector('[data-grade="'+name+'"]')
  assert.equal(card.querySelector('b').textContent,String(count))
  card.click()
  assert.equal(el('moves').querySelector('.active').textContent,san)
  assert.equal(el('grade').textContent,name)
 }
 el('gradeCounts').querySelector('[data-grade="Mistake"]').click()
 el('advance').click()
 assert.equal(el('moves').querySelector('.active').textContent,'b3')
 el('advance').click()
 assert.equal(el('moves').querySelector('.active').textContent,'a6')
 for(const [scores,ply,choices] of [
  [[0,0,300,35],3,['a2a3','d7d5','d2d4']],
  [[0,0,0,-300,-35],4,['a2a3','a7a6','d2d4','d7d5']]
 ]){
  await w.testHighlight('1. a3 a6 2. h3 h6 *',scores.concat(Array(5-scores.length).fill(35)),ply,choices)
  assert.equal(el('grade').textContent,'Miss')
  cardFor('Miss').click()
  assert.equal(el('highlightPosition').textContent,'Miss · 1 of 1')
  assert.ok(w.document.querySelector('.mark.Miss'))
 }
 await w.testHighlight('1. a3 *',[305,0],1,['d2d4'])
 assert.equal(el('grade').textContent,'Blunder','An existing lead alone is not a new opportunity')
 const [winning,empty]=w.testAccuracy([{lan:'a2a3',color:'w'}],[{cp:1000,move:'h2h3'},{cp:750}])
 assert.equal(Math.round(winning),89)
 assert.equal(empty,null)
 el('open').click()
 el('switch').click()
 assert.equal(w.localStorage.getItem('player'),'')
 assert.equal(el('profiles').children.length,1)
 w.fetch=async url=>({ok:true,json:async()=>url.endsWith('archives')?{archives:[]}:{} })
 await w.sync('second')
 assert.equal(el('games').children.length,0)
 assert.equal(el('who').textContent,'second')
 el('switch').click()
 assert.deepEqual([...el('profiles').children].map(e=>e.textContent),['second','user'])
 w.fetch=async()=>{throw Error()}
 await el('profiles').lastChild.onclick()
 console.log(el('message').textContent)
 assert(el('message').textContent.includes('44 games'))
 assert.equal(el('who').textContent,'user')
 assert.deepEqual(JSON.parse(w.localStorage.getItem('profiles')),['user','second'])
 console.log('passed')
})().finally(()=>w.close())

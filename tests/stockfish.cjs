// Run the bundled single-thread engine through Knightly's actual event adapter.
// Fixed depth and a cleared hash avoid timing-dependent PV assertions.
const {JSDOM}=require('jsdom')
const {Chess}=require('chess.js')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const w=new JSDOM('',{runScripts:'outside-only'}).window
w.eval(fs.readFileSync('knight/dist/engine.js','utf8').replaceAll('export function','function'))
const fixtures=[
 ['rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2','d8h4',true],
 ['rnbqkbnr/ppppp2p/5p2/6p1/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3','d1h5',true],
 [new Chess().fen(),'e2e4 c7c5 g1f3',false]
]
async function main(){
 let boot
 const ready=new Promise(resolve=>{boot=resolve})
 const sf=require('stockfish')('./knight/dist/stockfish-19-single.js',data=>{
  if(data.startsWith('Stockfish 19 WASM'))boot()
  else transport.onmessage?.({data})
 })
 const transport={postMessage:cmd=>sf.processCommand(cmd),terminate:()=>sf.terminate()}
 const engine=w.createEngine(transport)
 const until=kind=>new Promise(resolve=>{
  const off=engine.subscribe(({type,data})=>{if(type===kind){off();resolve(data)}})
 })
 try{
  await ready
  const uci=until('uciok')
  engine.postMessage('uci')
  await uci
  for(const [fen,expected,mate] of fixtures){
   let previous
   for(let i=0;i<2;i++){
    engine.postMessage('ucinewgame')
    const reset=until('readyok')
    engine.postMessage('isready')
    await reset
    let info
    const off=engine.subscribe(({type,data})=>{if(type==='info'&&data.includes(' pv '))info=data})
    const result=until('bestmove')
    engine.analyze('fen '+fen,'depth 9')
    const best=(await result).split(' ')[1]
    off()
    assert.match(info,/^info depth 9 /)
    const pv=info.split(' pv ')[1].trim().split(/\s+/)
    assert.equal(pv[0],best)
    assert.deepEqual(pv.slice(0,expected.split(' ').length),expected.split(' '))
    const board=new Chess(fen)
    for(const move of pv)assert.equal(board.move(move).lan,move)
    assert.equal(board.isCheckmate(),mate)
    if(mate)assert.match(info,/ score mate 1 /)
    if(previous)assert.deepEqual(pv,previous)
    previous=pv
   }
  }
  console.log('Stockfish 19 passed three fixed FENs twice, including legal PVs and both mate directions')
 }finally{engine.quit();w.close()}
}
const deadline=setTimeout(()=>{console.error('Engine test timeout');process.exit(1)},30000)
main().then(()=>clearTimeout(deadline)).catch(e=>{console.error(e);process.exit(1)})

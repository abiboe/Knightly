// Desktop check for the same 20 synthetic games used by the Android test.
// Stream the large WASM asset directly from a temporary loopback server.
const {chromium}=require('playwright-core')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')

async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN})
 const server=require('node:http').createServer()
 try{
  const page=await browser.newPage({serviceWorkers:'block'})
  const files={'thermal.html':'text/html; charset=UTF-8','chess.js':'application/javascript','engine.js':'application/javascript',
   'stockfish-19-single.js':'application/javascript','stockfish-19-single.wasm':'application/wasm'}
  server.on('request',(req,res)=>{
   const name=req.url.slice(1)
   if(!Object.hasOwn(files,name)){res.writeHead(404);res.end();return}
   const file=path.join(__dirname,name==='thermal.html'?'':'../knight/dist',name)
   res.writeHead(200,{'Content-Type':files[name],'Content-Length':fs.statSync(file).size})
   fs.createReadStream(file).pipe(res)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port
  const games=[],errors=[]
  page.on('crash',()=>console.error('Chromium renderer crashed'))
  page.on('console',m=>{
   if(m.text().startsWith('Bench ')||m.type()==='error')console.log(m.text())
   if(m.text().startsWith('Bench game '))games.push(m.text().split(' ').slice(2).map(Number))
   if(m.type()==='error')errors.push(m.text())
  })
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(origin+'/thermal.html')
  await page.click('button',{timeout:10000})
  await page.waitForFunction(()=>document.querySelector('button').disabled,null,{timeout:200000})
  assert.deepEqual(errors,[])
  assert.equal(await page.innerText('#status'),'Complete · 1000 positions')
  assert.equal(games.length,20)
  games.forEach(([n,plies,ms,nodes],i)=>assert.ok(n===i+1&&plies===50&&ms>0&&nodes>0))
  const duration=games.reduce((total,g)=>total+g[2],0)
  console.log('Desktop WASM · 20 games · 1000 positions · '+duration+' ms')
 }finally{server.close();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})

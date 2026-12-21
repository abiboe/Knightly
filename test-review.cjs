const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')

async function main() {
  if(process.env.KNIGHTLY_SCREENSHOTS)fs.mkdirSync('evidence',{recursive:true})
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  const server=require('node:http').createServer((req,res)=>{
    const name=req.url.split('?')[0]
    const file=path.join(__dirname,'knight/dist',name)
    if(!/^\/[\w-]+\.\w+$/.test(name)||!fs.existsSync(file)){
      res.writeHead(404);res.end();return
    }
    const type={js:'application/javascript',wasm:'application/wasm',html:'text/html',css:'text/css',svg:'image/svg+xml',png:'image/png'}
    res.writeHead(200,{'Content-Type':type[name.split('.').pop()]||'text/plain','Content-Length':fs.statSync(file).size})
    fs.createReadStream(file).pipe(res)
  })
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    const page = await browser.newPage({
      serviceWorkers:'block',
      viewport: { width: 400, height: 840 },
      userAgent: 'Knightly/2.0 (Android game review)'
    })
    const errors = []
    const timing = []
    const engine = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => {
      if (m.text().startsWith('KnightlyTiming 1 ')) timing.push(m.text().split(' ').slice(2).map(Number))
      if (m.type() === 'error') errors.push(m.text())
      if (m.text().startsWith('id name ')) engine.push(m.text())
    })
    const origin = 'http://127.0.0.1:'+server.address().port
    const username = process.env.KNIGHTLY_PLAYER
    let offline = false
    let fetched = 0, archives = 0
    const monthURLs=new Set()
    page.on('response', response => {
      const profile='https://api.chess.com/pub/player/'+username
      if(!username||!(response.url()===profile||response.url().startsWith(profile+'/')))return
      if (!response.ok()) console.log('Chess.com HTTP',response.status())
      if (response.ok()) {
        if (/\/games\/\d{4}\/\d{2}$/.test(response.url())) {fetched++;monthURLs.add(response.url())}
        if (response.url().endsWith('/archives')) archives++
      }
    })
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (username && url.origin === 'https://api.chess.com' &&
          (url.pathname==='/pub/player/'+username || url.pathname.startsWith('/pub/player/' + username + '/'))) {
        return offline ? route.abort() : route.continue()
      }
      return url.origin===origin?route.continue():route.abort()
    })
    await page.addInitScript(() => {
      window.tones=0
      Object.defineProperty(navigator,'share',{value:async data=>{window.sharedText=data.text}})
      const startTone=OscillatorNode.prototype.start
      OscillatorNode.prototype.start=function(...args){
        window.tones++
        return startTone.apply(this,args)
      }
      const NativeWorker = window.Worker
      window.commands=[]
      window.lines=[]
      window.Worker = class extends NativeWorker {
        postMessage(data,...args) {
          if(typeof data==='string')window.commands.push(data)
          super.postMessage(data,...args)
        }
        constructor(...args) {
          super(...args)
          this.addEventListener('message', ({ data }) => {
            if(typeof data!=='string')return
            if (data.startsWith('id name ')) console.log(data)
            if (data.startsWith('info depth 2 ')) window.lines.push(data)
          })
        }
      }
    })
    await page.goto(origin + '/index.html')
    if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/welcome.png'})
    await testPractice(page)
    assert.deepEqual(errors,[])
    await page.click('summary')
    assert.equal(await page.getAttribute('textarea','autocapitalize'),'none')
    await page.fill('textarea','1. z7')
    await page.click('#paste')
    await page.waitForFunction(()=>document.querySelector('#pgnError').innerText.includes('Check the moves'))
    assert.match(await page.innerText('#pgnError'),/Check the moves/)
    await page.fill('textarea','1. e4!! (1. d4?) e5 $1 2. Nf3 {not a !! mark} Nc6')
    await page.click('#paste')
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('complete'))
    const grades=page.locator('#gradeCounts')
    assert.ok(await grades.evaluate(strip=>strip.scrollWidth>strip.clientWidth && document.documentElement.scrollWidth<=innerWidth))
    assert.equal(await page.locator('#next').evaluate(el=>getComputedStyle(el).webkitTapHighlightColor),'rgba(0, 0, 0, 0)')
    assert.ok(await grades.evaluate(strip=>strip.scrollLeft<=1&&!strip.firstElementChild.disabled))
    assert.equal(await grades.locator('[data-grade="Miss"]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(72, 40, 65)')
    await grades.evaluate(strip=>strip.scrollLeft=strip.scrollWidth)
    await page.waitForFunction(()=>document.querySelector('#gradeCounts').scrollLeft>0)
    await grades.locator('[data-grade="Book move"]').click()
    assert.match(await page.innerText('#highlightPosition'),/^Book move · 1 of /)
    await page.click('#leaveHighlights')
    assert.equal(await page.innerText('#grade'),'Book move')
    assert.match(await page.innerText('#gradeSource'),/Knightly estimate · PGN: Brilliant/)
    await page.click('#next')
    assert.match(await page.innerText('#gradeSource'),/PGN: Great move/)
    await page.click('#open')
    await page.fill('textarea','1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. D3 Nf6')
    await page.click('#paste')
    await page.click('#end')
    assert.equal(await page.locator('.piece[data-s=d3][data-type=wp]').count(),1)
    await page.click('#open')
    await page.fill('textarea', '1. f3 e5 2. g4 Qh4# 0-1')
    async function complete(mode) {
      const start = Date.now()
      if (mode === 'Quick') await page.click('#paste')
      else await choose(page,'speed',450)
      await page.waitForFunction(() => /complete|retry|unavailable/.test(document.querySelector('#status').textContent), null, {timeout: 15000})
      const status = await page.innerText('#status')
      console.log(mode, Date.now() - start, 'ms', status, engine.at(-1), errors)
      assert.match(status, /complete/)
      assert.match(engine.at(-1), /Stockfish 19 WASM/)
    }
    await complete('Quick')
    await page.click('#next')
    const motion = await page.locator('[data-s="e5"]').evaluate(el =>
      el.getAnimations().map(a => [a.transitionProperty, a.effect.getTiming().duration]))
    console.log('e7 to e5 transitions', motion)
    const framesDuringSlide=await page.locator('[data-s="e5"]').evaluate(async piece=>{
      const locations=new Set()
      for(let i=0;i<20;i++){
        await new Promise(requestAnimationFrame)
        locations.add(Math.round(piece.getBoundingClientRect().top))
      }
      return locations.size
    })
    console.log('Distinct positions during slide',framesDuringSlide)
    assert.ok(framesDuringSlide>=4)
    const tones=await page.evaluate(()=>window.tones)
    assert.ok(tones>=3)
    await page.click('#sound')
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false')
    await page.click('#end')
    await page.click('#prev')
    assert.equal(await page.evaluate(()=>window.tones),tones)
    await page.click('#end')
    await page.click('#sound')
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true')
    assert.equal(await page.innerText('#score'), 'Mate')
    assert.equal(await page.innerText('#bestNow'),'Checkmate')
    assert.ok(await page.isDisabled('#bestNow'))
    assert.match(await page.innerText('#best'), /Engine choice\s+Qh4#/)
    await complete('Deep')
    await page.click('#shareGame')
    assert.equal(await page.evaluate(()=>window.sharedText),await page.inputValue('textarea'))
    await page.click('#prev')
    assert.equal(await page.innerText('#grade'), 'Blunder')
    await page.click('#explainMove')
    assert.match(await page.innerText('#reviewDetail'),/instead of g4/)
    const originalViewport=page.viewportSize()
    for(const width of [360,1000]){
      await page.setViewportSize({width,height:840})
      const layout=await page.evaluate(()=>{
        const tip=document.querySelector('#tip'),original=tip.textContent
        const measure=()=>['#guide','aside nav','#reviewOptions','#speed'].map(selector=>{
          const rect=document.querySelector(selector).getBoundingClientRect()
          return [rect.top+scrollY,rect.bottom+scrollY]
        })
        const before=measure()
        tip.textContent=Array(20).fill(original||'Find the better move.').join(' ')
        const after=measure(),coach=document.querySelector('.coach').getBoundingClientRect().top+scrollY
        tip.textContent=original
        return {before,after,coach}
      })
      assert.deepEqual(layout.before,layout.after)
      assert.ok(layout.after.every(([,bottom])=>bottom<=layout.coach))
    }
    await page.setViewportSize(originalViewport)
    const original=await page.innerText('#best')
    await page.click('#bestLine')
    assert.equal(await page.locator('#moves .comparisonLine button').count(),1)
    assert.ok(await page.isVisible('#resumeGame'))
    assert.ok(await page.isHidden('#advance'))
    assert.ok(await page.isVisible('#board .alternate'))
    if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/compare.png',fullPage:true})
    await page.click('#explainMove')
    await page.waitForSelector('#reviewDetail button:nth-child(2)',{timeout:15000})
    await page.click('#reviewDetail button:nth-child(2)')
    assert.match(await page.innerText('#grade'),/Continuation/)
    await page.click('#resumeGame')
    assert.equal(await page.innerText('#best'),original)
    assert.equal(await page.innerText('#grade'),'Blunder')
    assert.ok(await page.isVisible('#bestLine'))
    assert.equal(await page.locator('.piece[data-s=g4]').count(),1)
    await page.click('.comparisonLine button:nth-child(2)')
    assert.match(await page.innerText('#grade'),/Continuation/)
    await page.click('#resumeGame')
    assert.equal(await page.innerText('#best'),original)
    assert.equal(await page.innerText('#board .mark[data-square="g4"]'),'??')
    assert.equal(await page.locator('#board .target[data-square="h4"]').count(),1)
    assert.equal(await page.locator('#board .checkline[data-square="e1"]').count(),1)
    assert.equal(await page.locator('#board .attack').count(),1)
    assert.equal(await page.innerText('#bestNow'),'Best move · Black Qh4#')
    assert.equal(await page.locator('#board .currentBest').count(),0)
    await page.click('#arrows')
    assert.equal(await page.locator('#board .reply').count(),0)
    await page.click('#arrows')
    await page.click('#flip')
    assert.equal(await page.locator('#board i.reply').count(),1)
    await page.click('#flip')
    assert.match(await page.innerText('#tip'), /checkmate with Qh4#/)
    if (process.env.KNIGHTLY_SCREENSHOTS) await page.screenshot({ path:'evidence/coach.png', fullPage:true, animations:'disabled' })
    await page.click('#hint')
    assert.ok(await page.isVisible('#bestNow'))
    assert.match(await page.innerText('#grade'), /^Try /)
    assert.equal(await page.locator('#board i').count(), 1)
    assert.equal(await page.locator('#board .attack,#board .mark,#board .target').count(),0)
    assert.equal(await page.locator('[data-s="g2"]').count(), 1)
    if (process.env.KNIGHTLY_SCREENSHOTS) await page.screenshot({ path:'evidence/hint.png', fullPage:true, animations:'disabled' })
    await page.click('#bestNow')
    assert.match(await page.innerText('#bestNow'),/^Play /)
    await page.click('#bestNow')
    assert.equal(await page.locator('#timeline button').count(),2)
    assert.match(await page.innerText('#turn'),/Black to move/)
    await page.waitForFunction(()=>document.querySelector('#lineScore').textContent!=='…')
    assert.match(await page.innerText('#continuation'),/Stockfish 19/)
    if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/variation.png',fullPage:true})
    await checkPhoneWidths(page)
    await page.click('#shareGame')
    const exportedLine=await page.evaluate(()=>window.sharedText)
    assert.match(exportedLine,/Knightly variation/)
    const shared=new (require('chess.js').Chess)()
    shared.loadPgn(exportedLine)
    assert.equal(shared.history().length,3)
    assert.notEqual(shared.history()[2],'g4')
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
    assert.ok((await page.locator('#returnLine').boundingBox()).y<50)
    await page.click('#ask')
    assert.match(await page.innerText('#ask'),/^Play /)
    await page.click('#ask')
    assert.match(await page.innerText('#turn'),/White to move/)
    await page.click('#undo')
    await page.click('#forward')
    assert.equal(await page.locator('#timeline button').count(),3)
    const resume=await page.locator('#resumeReview').boundingBox()
    assert.ok(resume.height>=48&&resume.y+resume.height<=page.viewportSize().height)
    await page.click('#resumeReview')
    assert.match(await page.innerText('#grade'),/^Try /)
    await checkPhoneWidths(page)
    await page.click('#hint')
    assert.equal(await page.locator('[data-s="g4"]').count(), 1)
    assert.equal(await page.locator('#board i.reply').count(), 1)
    const workers = engine.length
    await choose(page,'speed',75)
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('complete'))
    assert.equal(engine.length, workers, 'Quick should reuse the earlier analysis')
    await page.click('#start')
    assert.match(await page.innerText('#bestNow'),/^Best move · White /)
    assert.equal(await page.locator('#board .currentBest').count(),1)
    await page.click('#arrows')
    assert.equal(await page.locator('#board .currentBest').count(),0)
    await page.click('#arrows')
    await page.click('#bestNow')
    await page.click('#next')
    assert.match(await page.innerText('#bestNow'),/^Best move · Black /)
    assert.equal(await page.locator('#board .reply,#board .currentBest').count(),1)
    if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/best-move.png',fullPage:true,animations:'disabled'})
    await page.click('#start')
    await page.click('#play')
    await page.waitForFunction(() => document.querySelector('#score').textContent === 'Mate', null, {timeout: 7000})
    assert.equal(await page.innerText('#play'), '▶')
    await page.click('#flip')
    assert.equal(await page.innerText('#bottomP'), 'Black')
    await page.click('#start')
    const initial=await page.innerText('#bestNow')
    await page.click('#branch')
    await page.waitForSelector('#ask:enabled')
    assert.match(await page.innerText('#feedback'),/Best move/)
    assert.equal(await page.locator('#board .mark.Best').count(),1)
    const variation=await page.innerText('#timeline')
    await page.click('#returnLine')
    await page.click('#resumeLine')
    assert.equal(await page.innerText('#timeline'),variation)
    assert.equal(await page.locator('#board .mark.Best').count(),1)
    assert.match(await page.innerText('#feedback'),/Best move/)
    await page.click('#undo')
    assert.ok(await page.isDisabled('#undo'))
    await page.click('#forward')
    await page.click('#opponent')
    await page.waitForSelector('#ask:enabled')
    assert.equal(await page.locator('#timeline button').count(),3)
    await page.click('#both')
    assert.match(await page.innerText('#turn'),/White to move/)
    await page.click('#returnLine')
    assert.equal(await page.innerText('#bestNow'),initial)
    assert.equal(await page.evaluate(()=>localStorage.getItem('knightly-practice-v1')),null)
    assert.equal(await page.innerText('#bottomP'),'Black')
    await page.locator('#evalChart').click({position:{x:1,y:25}})
    assert.equal(await page.innerText('#grade'),'Starting position')
    await page.click('#advance')
    assert.match(await page.innerText('#bestNow'),/Black/)
    await page.click('#open')
    await page.fill('textarea', '1. e4 d5 2. exd5 Qxd5')
    await page.click('#paste')
    await page.click('#next')
    const square=async (file,rank)=>{
      const box=await page.locator('#board').boundingBox()
      await page.mouse.click(box.x+(file+.5)*box.width/8,box.y+(8.5-rank)*box.height/8)
    }
    await square(4,4)
    await page.waitForSelector('.take[data-square=d5]',{timeout:1000})
    assert.equal(await page.locator('.take[data-square=d5]').count(),1)
    await page.waitForSelector('.destination[data-square=e5]',{timeout:1000})
    assert.equal(await page.locator('.destination[data-square=e5]').count(),1)
    await square(4,5)
    await page.waitForSelector('.piece[data-s=e5]',{timeout:1000})
    assert.ok(await sliding(page,'e5'))
    assert.match(await page.innerText('#turn'),/Black to move/)
    await square(6,8)
    await page.waitForSelector('.destination[data-square=f6]',{timeout:1000})
    assert.equal(await page.locator('.destination[data-square=f6]').count(),1)
    await square(5,6)
    await page.waitForSelector('.piece[data-s=f6]',{timeout:1000})
    assert.ok(await sliding(page,'f6'))
    await page.click('#undo')
    await page.dblclick('#ask')
    await page.click('#undo')
    await page.waitForFunction(()=>document.querySelector('#lineScore').textContent!=='…')
    assert.match(await page.innerText('#turn'),/White to move/)
    await page.click('#forward')
    await square(1,8);await square(2,6)
    await page.waitForFunction(()=>document.querySelector('#timeline').innerText.includes('Nc6'),null,{timeout:1000})
    assert.match(await page.innerText('#timeline'),/Nc6/)
    assert.doesNotMatch(await page.innerText('#timeline'),/Nf6/)
    await page.click('#returnLine')
    assert.equal(await page.locator('.piece[data-s=e4]').count(),1)
    assert.equal(await page.locator('.piece[data-s=d5]').count(),1)
    const beforeCapture=await page.evaluate(()=>window.tones)
    await page.click('#next')
    assert.equal(await page.evaluate(()=>window.tones),beforeCapture+4)
    assert.equal(await page.locator('#board .captured').count(), 1)
    assert.ok(await page.locator('#board .captured svg').evaluate(el=>el.getAnimations().length===1))
    await page.waitForSelector('#board .captured', {state:'detached'})
    assert.equal(await page.locator('#board svg').count(), 31)
    assert.match(await page.innerText('#bottomTaken'),/\+1/)
    await page.click('#next')
    assert.ok(await sliding(page,'d5'))
    await page.click('#open')
    await page.fill('textarea','1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O')
    await page.click('#paste')
    await page.click('#next')
    for(const target of ['f3','c6','c4','c5','g1']){
      await page.click('#next')
      assert.ok(await sliding(page,target),target+' slides')
    }
    assert.ok(await sliding(page,'f1'),'rook slides alongside king')
    assert.ok(await page.locator('[data-s="g1"] svg').evaluate(el=>el.getAnimations()[0].effect.getKeyframes().length===5))
    assert.equal(await page.locator('[data-s="g1"][data-type="wk"],[data-s="f1"][data-type="wr"]').count(), 2)
    await page.click('#prev')
    assert.equal(await page.locator('[data-s="e1"][data-type="wk"],[data-s="h1"][data-type="wr"]').count(), 2)
    await page.click('#open')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.fill('textarea', '1. e4 a6 2. e5 d5 3. exd6')
    await page.click('#paste')
    await page.click('#next')
    assert.equal(await page.locator('[data-s="a6"]').evaluate(e=>e.getAnimations().length), 0)
    assert.equal(await page.locator('[data-s="a6"] svg').evaluate(e=>e.getAnimations().length),0)
    await page.click('#end')
    await page.waitForSelector('#board .captured', {state:'detached'})
    assert.equal(await page.locator('[data-s="d5"]').count(), 0)
    assert.equal(await page.locator('[data-s="d6"][data-type="wp"]').count(), 1)
    await choose(page,'motion',420)
    await page.click('#open')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    assert.deepEqual(errors, [])
    assert.deepEqual(motion, [['transform', 280]])
    await page.click('#sound')
    await page.reload()
    assert.equal(await page.getAttribute('#motion','value'),'420')
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false')
    await page.click('#sound')
    await testQueue(page)
    await testFirstOpen(browser,origin)
    if (username) {
      const waitForSync = async () => {
        await page.waitForFunction(() => /months?$|try again|not found|refresh\./i.test(document.querySelector('#message').textContent) && !document.querySelector('#refresh').disabled, null, {timeout: 120000})
        const message = await page.innerText('#message')
        console.log(message, {archives, fetched})
        assert.match(message, /^\d+ games · (Cached history · )?\d+ months?$/)
        return message
      }
      const start = Date.now()
      await page.fill('#user', username)
      await page.click('form button')
      page.on('requestfailed', req => { if (!offline) console.log('Request failure', req.failure()?.errorText) })
      await page.waitForFunction(() => document.querySelector('#games .gameOpen:enabled') ||
        /try again|not found|refresh\./i.test(document.querySelector('#message').textContent), null, {timeout:40000})
      if (!(await page.locator('#games .gameOpen:enabled').count())) {
        throw Error(await page.innerText('#message') + ' ' + errors.join(', '))
      }
      console.log('First game visible', Date.now()-start, 'ms')
      const total = await waitForSync()
      await page.click('#order')
      assert.match(await page.innerText('#order'),/Oldest/)
      await page.click('#order')
      await page.click('#stats .bullet')
      assert.equal(await page.locator('#stats .bullet').getAttribute('aria-pressed'),'true')
      await page.click('#stats .bullet')
      await page.locator('.favorite').first().click()
      await page.click('#favorites')
      assert.equal(await page.locator('.gameRow').count(),1)
      await page.click('#layout')
      assert.ok(await page.locator('.mini svg').count()>1)
      await page.setViewportSize({width:320,height:720})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await page.setViewportSize({width:400,height:840})
      if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/boards.png',fullPage:true})
      await page.click('#layout')
      await page.click('#favorites')
      if (process.env.KNIGHTLY_SCREENSHOTS) await page.screenshot({path:'evidence/profile.png'})
      assert.equal(await page.locator('#stats strong').count(),4)
      const ratings=await page.locator('#stats strong').allTextContents()
      assert.ok(ratings.some(r=>/^\d+$/.test(r)))
      assert.match(await page.innerText('#joined'),/^Joined /)
      console.log('Full sync', Date.now()-start, 'ms')
      // An aborted response can have delivered headers before the retry succeeds.
      assert.equal(monthURLs.size,Number(total.split(' · ')[1].split(' ')[0]))
      const months = fetched
      await page.reload()
      assert.equal(await waitForSync(), total)
      assert.equal(archives, 2)
      assert.equal(fetched, months + 1)
      offline = true
      await page.reload()
      assert.equal(await waitForSync(), total.replace(' · ', ' · Cached history · '))
      assert.deepEqual(await page.locator('#stats strong').allTextContents(),ratings)
      const reviewStart = Date.now()
      await page.locator('#games .gameOpen:enabled').first().click()
      await choose(page,'motion',280)
      console.log('Cached game', await page.innerText('#meta'))
      await page.click('#play')
      const frames = await page.evaluate(async () => {
        const intervals = []
        let first, previous
        await new Promise(resolve => {
          function measure(time) {
            first ??= time
            if (previous) intervals.push(time - previous)
            previous = time
            if (time - first < 3500) requestAnimationFrame(measure)
            else resolve()
          }
          requestAnimationFrame(measure)
        })
        intervals.sort((a,b) => a-b)
        return {
          frames: intervals.length,
          p95ms: Math.round(intervals[Math.floor(0.95 * intervals.length)] * 10) / 10,
          over50ms: intervals.filter(t => t > 50).length
        }
      })
      console.log('3.5 s Chromium replay during analysis', frames)
      assert.ok(frames.frames > 0)
      await page.waitForFunction(() => /complete|retry|unavailable/.test(document.querySelector('#status').textContent), null, {timeout:60000})
      assert.match(await page.innerText('#status'), /complete/)
      console.log('Cached game review complete', Date.now()-reviewStart, 'ms')
      if (await page.isEnabled('#errors')) {
        await page.click('#errors')
        assert.match(await page.innerText('#best'), /^You played /)
      }
      const count = engine.length
      await page.click('#open')
      assert.equal(await page.locator('.gameRow').first().locator('.percent').count(),2)
      if(process.env.KNIGHTLY_SCREENSHOTS)await page.locator('.gameRow').first().screenshot({path:'evidence/real-accuracy.png'})
      const reopen = Date.now()
      await page.locator('#games .gameOpen:enabled').first().click()
      await page.waitForFunction(() => document.querySelector('#status').textContent.includes('complete'))
      console.log('Reopen cached analysis', Date.now()-reopen, 'ms')
      assert.equal(engine.length, count)
      const measurements=await page.evaluate(async()=>{
        const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
        const samples=[]
        for(let i=0;i<30;i++){
          document.getElementById('open').click()
          await frame()
          await frame()
          const b=document.querySelector('#games .gameOpen:enabled')
          const start=performance.now()
          b.click()
          if(!document.getElementById('status').textContent.includes('complete'))throw Error('Score cache miss')
          const ready=performance.now()
          const next=await frame()
          const painted=await frame()
          samples.push([ready-start,next-start,painted-start])
        }
        return samples
      })
      for(const [index,name] of ['Handler','Next animation frame','Second animation frame'].entries()){
        const sorted=measurements.map(m=>m[index]).sort((a,b)=>a-b)
        console.log(name, '30 cached opens (ms) p50/p95/max', [sorted[14],sorted[28],sorted[29]].map(n=>n.toFixed(1)))
      }
      assert.ok(measurements.every(m=>m[1]<90))
      assert.equal(engine.length,count)
      const firstGame=page.locator('#games .gameOpen:enabled').first()
      for(let i=0;i<12;i++){
        await page.click('#open')
        await firstGame.click()
        await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('complete'))
      }
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
      assert.ok(timing.length>=43)
      console.log('Last 12 real clicks (handler, rAF, post-frame task in ms)',JSON.stringify(timing.slice(-12)))
      assert.ok(timing.slice(-12).every(row=>row[2]<90))
    }
  } finally {
    await browser.close()
    server.close()
  }
}
async function testFirstOpen(browser,origin){
 const {Chess}=require('chess.js')
 const game=new Chess()
 game.setHeader('White','sample');game.setHeader('Black','Visitor')
 game.move('e4')
 for(let i=1;i<66;i++){
  const moves=game.moves()
  game.move(moves[(i*47)%moves.length])
 }
 const games=Array.from({length:8},(_,i)=>({uuid:'speed-'+i,url:'https://www.chess.com/game/live/100'+i,pgn:'[Round "'+i+'"]\n'+game.pgn(),
  white:{username:'sample',result:'win'},black:{username:'Visitor',result:'resigned'},
  time_class:'rapid',rules:'chess',end_time:1770000000-i}))
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:400,height:840}})
 const samples=[],errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.text().startsWith('KnightlyTiming '))samples.push(m.text().split(' ').slice(1).map(Number))})
 await page.route('**/*',route=>{
  const url=route.request().url()
  if(url.startsWith(origin+'/'))return route.continue()
  if(!url.startsWith('https://api.chess.com/pub/player/sample'))return route.abort()
  return route.fulfill({json:url.endsWith('archives')?{archives:['2026/01']}:url.endsWith('2026/01')?{games}:{}})
 })
 await page.goto(origin+'/index.html')
 await page.fill('#user','sample')
 await page.click('form button')
 await page.waitForSelector('.gameOpen')
 await page.waitForFunction(()=>!document.querySelector('#refresh').disabled)
 const row=page.locator('.gameRow').nth(3)
 for(let layout=0;layout<2;layout++){
  assert.ok(await row.getByRole('button',{name:/Knightly Review/}).isVisible())
  assert.equal(await row.getByRole('link',{name:/Chess\.com Review/i}).count(),0)
  await page.click('#layout')
 }
 // The last four rows are outside the idle parse window and have no scores.
 for(const n of [7,6,5]){
  await page.locator('.gameOpen').nth(n).click()
  await page.waitForSelector('.piece[data-s=e4][data-type=wp]')
  await page.waitForSelector('#moves button:nth-child(1)')
  assert.equal(await page.locator('#moves button').count(),66)
  await page.evaluate(()=>{window.KnightlyNative={shareGame:text=>window.sent=text}})
  await page.click('#shareGame')
  const payload=await page.evaluate(()=>{delete window.KnightlyNative;return window.sent})
  const copy=new (require('chess.js').Chess)()
  copy.loadPgn(payload)
  assert.equal(copy.getHeaders().Link,games[n].url)
  assert.deepEqual(copy.history(),game.history())
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await page.click('#open')
 }
 assert.equal(samples.filter(s=>s[0]===0).length,3)
 assert.equal(samples.filter(s=>s[0]===2).length,3)
 console.log('Cold opening and full navigation (type, handler, frame, post-frame ms)',samples)
 assert.ok(samples.filter(s=>s[0]===0).every(s=>s[3]<90))
 // Returning during the very same click must cancel the pending parse.
 await page.evaluate(()=>{
  document.querySelectorAll('.gameOpen')[4].click()
  document.querySelector('#open').click()
 })
 await page.waitForTimeout(250)
 assert.ok(await page.isVisible('#home'))
 assert.deepEqual(errors,[])
 await page.close()
}
async function testQueue(page){
  const white={username:'sample',rating:1250,result:'win'}
  const black={username:'guest',rating:1245,result:'resigned'}
  const games=['1. e4 c5 2. Nf3 Nc6 3. Bb5 e6 4. O-O Nge7 5. Re1 a6 6. Bf1 d5 7. exd5 exd5 8. d4 cxd4',
    '1. d4 d5 2. c4 c6 3. Nc3 Nf6 4. e3 e6 5. Nf3 Nbd7 6. Bd3 dxc4 7. Bxc4 b5 8. Bd3',
     '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#',
     '1. a3 a6 2. Nc3 Nc6','1. h3 h6 2. Nf3 Nf6'].map((pgn,i)=>({
      pgn,uuid:'queue-test-'+i,white,black:{...black,username:['Blake','Taylor','Jamie','Morgan','Alex'][i]},
     time_control:'300',time_class:'blitz',rules:'chess',end_time:1730020000-i
    }))
  const pattern='https://api.chess.com/pub/player/sample**'
  let blockArchive=false,releaseArchive
  const hold=new Promise(resolve=>{releaseArchive=resolve})
  await page.route(pattern,async route=>{
    const url=route.request().url()
    if(blockArchive&&url.endsWith('archives'))await hold
    return route.fulfill({json:url.endsWith('archives')?{archives:['2024/10']}:url.endsWith('2024/10')?{games}:
      url.endsWith('stats')?{chess_blitz:{last:{rating:1250}}}:{username:'sample'}})
  })
  await page.fill('#user','sample')
  await page.click('form button')
  const cells=page.locator('.scores')
  await cells.first().click()
  await cells.nth(1).click()
  await page.waitForSelector('.scores[data-state=queued]')
  assert.ok(await page.isVisible('#home'))
  await page.click('#layout')
  await page.click('#layout')
  assert.equal(await page.locator('.scores[data-state=running]').count(),1)
  assert.equal(await page.locator('.scores[data-state=queued]').count(),1)
  if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/queue.png',fullPage:true})
  await page.waitForFunction(()=>parseInt(document.querySelector('.scores').innerText)>50)
  blockArchive=true
  await page.reload()
  await page.waitForSelector('.gameOpen',{timeout:3000})
  assert.match(await page.innerText('#message'),/Checking for updates/)
  releaseArchive()
  await page.waitForSelector('.scores[data-state=running]')
  assert.ok(await page.isVisible('#home'))
  await page.locator('.gameOpen').nth(1).click()
  await page.waitForFunction(()=>document.querySelector('#status').innerText.includes(' / '))
  await page.click('#open')
  await page.waitForFunction(()=>document.querySelectorAll('.scores .percent').length===4)
  assert.equal(await page.evaluate(()=>localStorage.getItem('pending-reviews-19')),'[]')
  const before=await page.evaluate(()=>window.commands.length)
  await cells.first().click()
  assert.match(await page.innerText('#status'),/complete/)
  assert.equal(await page.evaluate(()=>window.commands.length),before)
  await page.click('#open')
  await page.locator('.gameOpen').nth(2).click()
  await page.click('#open')
  assert.equal(await cells.nth(2).locator('.reviewTag').count(),1)
  await cells.nth(2).click()
  await page.waitForFunction(()=>document.querySelectorAll('.scores .percent').length===6)
  // Test worker handoff independently of how much work finished before the reload.
  // Hold engine startup until both fresh games have entered the queue.
  const offset=await page.evaluate(()=>window.commands.length)
  let startEngine
  const gate=new Promise(resolve=>{startEngine=resolve})
  const workerScript='**/stockfish-19-single.js'
  await page.route(workerScript,async route=>{await gate;await route.fallback()})
  try{
    await cells.nth(3).click()
    await cells.nth(4).click()
    await page.waitForSelector('.scores[data-state=queued]')
  }finally{startEngine()}
  await page.waitForFunction(()=>document.querySelectorAll('.scores .percent').length===10)
  await page.unroute(workerScript)
  const commands=await page.evaluate(offset=>window.commands.slice(offset),offset)
  assert.equal(commands.filter(command=>command==='uci').length,1,'Only one engine starts for both reviews')
  assert.equal(commands.filter(command=>command==='ucinewgame').length,1,'Consecutive reviews reuse the engine')
  await page.click('#switch')
  await page.unroute(pattern)
  console.log('Background queue, reload, immediate back, score replacement and cache reuse passed')
}
async function testPractice(page){
  page.setDefaultTimeout(7500)
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('knightly-practice-v1')))
  const point=async (file,rank)=>{
    const box=await page.locator('#board').boundingBox()
    return [box.x+(file+.5)*box.width/8,box.y+(8.5-rank)*box.height/8]
  }
  const tap=async (file,rank)=>page.mouse.click(...await point(file,rank))
  const waitTurn=()=>page.waitForSelector('#ask:enabled')
  const waitReply=()=>page.waitForFunction(()=>JSON.parse(localStorage.getItem('knightly-practice-v1')).moves.length===2)
  const commands=()=>page.evaluate(()=>window.commands.slice(-6))
  await page.click('#practice')
  assert.equal(await page.inputValue('#level'),'800')
  assert.equal(await page.locator('#setup select').count(),0)
  for(const choice of ['b','random','w']){
    await page.click('#side input[value='+choice+']')
    assert.equal(await page.locator('#side input:checked').inputValue(),choice)
    assert.ok(await page.isVisible('#level'))
  }
  if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/strength.png'})
  await page.press('#level','Home')
  await page.click('#startGame')
  assert.equal((await state()).level,250)
  assert.equal(await page.innerText('#bottomP'),'You')
  assert.equal(await page.locator('#practicePanel input[type=range]').count(),0)
  await page.click('#practiceMotion')
  await page.keyboard.press('Escape')
  assert.ok(await page.isHidden('#options'))
  assert.match(await page.innerText('#practiceMotion'),/Medium/)
  await choose(page,'practiceMotion',150)
  await choose(page,'practiceMotion',280)
  await page.click('#ask')
  await page.waitForSelector('#ask[aria-pressed=true]')
  assert.ok((await commands()).includes('setoption name UCI_LimitStrength value false'))
  assert.ok((await commands()).includes('setoption name MultiPV value 1'))
  assert.equal((await state()).moves.length,0)
  assert.equal(await page.locator('#board i.suggestion').count(),1)
  if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/practice.png',fullPage:true})
  await page.click('#ask')
  await waitReply()
  await waitTurn()
  assert.ok((await commands()).includes('setoption name MultiPV value 8'))
  assert.equal((await commands()).at(-1),'go depth 2')
  const candidates=await page.evaluate(()=>window.lines.slice(-8))
  assert.equal(candidates.length,8)
  assert.ok(candidates.every(line=>line.includes(' pv ')))
  const firstReply=(await state()).moves[1]
  assert.equal(candidates[3].split(' pv ')[1].split(' ')[0],firstReply)
  assert.equal(await page.locator('#board i').count(),0)
  await page.click('#undo')
  assert.deepEqual((await state()).moves,[])
  await page.dblclick('#ask')
  await page.click('#hideHint')
  assert.equal(await page.innerText('#ask'),'Best move')
  assert.deepEqual((await state()).moves,[])
  await page.dblclick('#ask')
  await waitReply()
  await page.click('#undo')
  await page.click('#restart')
  await page.press('#level','End')
  await page.click('#startGame')
  assert.equal((await state()).level,3200)
  await page.click('#restart')
  assert.equal(await page.inputValue('#level'),'3200')
  await page.press('#level','Home')
  await page.click('#cancelGame')
  assert.equal((await state()).level,3200)
  await tap(4,2)
  await page.waitForSelector('#board .destination',{timeout:1000})
  assert.equal(await page.locator('#board .destination').count(),2)
  await tap(4,5)
  assert.deepEqual((await state()).moves,[])
  await tap(4,4)
  await waitReply()
  assert.equal((await commands()).at(-1),'go movetime 2000')
  await page.click('#shareGame')
  assert.match(await page.evaluate(()=>window.sharedText),/Knightly practice/)
  assert.match(await page.innerText('#feedback'),/^e4 · /)
  assert.ok((await commands()).includes('setoption name MultiPV value 1'))
  assert.ok((await commands()).includes('setoption name UCI_LimitStrength value false'))
  const saved=await state()
  const grade=await page.innerText('#feedback')
  assert.equal(saved.level,3200)
  assert.equal(saved.moves[0],'e2e4')
  await page.click('#ask')
  await page.click('#open')
  await page.reload()
  await page.click('#practice')
  assert.deepEqual(await state(),saved)
  assert.equal(await page.innerText('#feedback'),grade)
  assert.equal((await state()).level,3200)
  await page.click('#gameReview')
  await page.waitForSelector('aside:visible')
  assert.match(await page.innerText('#best'),/^You played/)
  await page.click('#open')
  await page.click('#practice')
  await page.click('#restart')
  await page.click('#side input[value=b]')
  await page.press('#level','ArrowLeft')
  await page.click('#startGame')
  await waitTurn()
  assert.ok((await commands()).includes('setoption name UCI_LimitStrength value true'))
  assert.ok((await commands()).includes('setoption name UCI_Elo value 3190'))
  assert.equal((await state()).moves.length,1)
  assert.equal(await page.innerText('#bottomP'),'You')
  await page.click('#ask')
  await page.waitForSelector('#ask[aria-pressed=true]')
  assert.ok((await commands()).includes('setoption name UCI_LimitStrength value false'))
  assert.equal((await commands()).at(-1),'go movetime 550')
  await page.click('#hideHint')
  assert.equal(await page.locator('#board i').count(),0)
  await page.click('#practiceFlip')
  await page.mouse.move(...await point(4,7))
  await page.mouse.down()
  await page.mouse.move(...await point(4,5),{steps:5})
  await page.mouse.up()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('knightly-practice-v1')).moves[1]==='e7e5',null,{timeout:1000})
  assert.equal((await state()).moves[1],'e7e5')
  assert.equal(await page.locator('.piece[data-s=e5]').evaluate(el=>el.getAnimations().filter(a=>a.transitionProperty==='transform').length),0)
  await page.click('#undo')
  assert.equal((await state()).moves.length,1)
  await page.click('#open')
  // Exercise a real legal promotion and a terminal position using saved practice games.
  async function resumeMoves(moves){
    await page.evaluate(moves=>localStorage.setItem('knightly-practice-v1',JSON.stringify({side:'w',level:'0',moves})),moves)
    await page.click('#practice')
  }
  await resumeMoves(['a2a4','h7h5','a4a5','h5h4','a5a6','h4h3','a6b7','h3g2'])
  assert.equal((await state()).level,800)
  await tap(1,7);await tap(0,8)
  await page.waitForSelector('#promotion[open]',{timeout:1000})
  assert.equal(await page.locator('#promotion .controls svg').count(),4)
  if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/promotion.png',animations:'disabled'})
  await page.click('#promotion button[value=n]')
  assert.equal((await state()).moves[8],'b7a8n')
  assert.ok(await sliding(page,'a8'))
  await page.click('#open')
  await resumeMoves(['f2f3','e7e5','g2g4','d8h4'])
  assert.match(await page.innerText('#turn'),/Checkmate/)
  assert.ok(await page.isDisabled('#ask'))
  await page.click('#open')
  await page.evaluate(()=>localStorage.removeItem('knightly-practice-v1'))
  await page.reload()
  page.setDefaultTimeout(30000)
  console.log('Local play, hint, undo, resume, review, Black, drag, promotion and checkmate passed')
}
async function checkPhoneWidths(page){
  const original=page.viewportSize()
  for(const width of [320,360]){
    await page.setViewportSize({width,height:760})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Fits '+width+' px')
  }
  await page.setViewportSize(original)
}
async function sliding(page,square){
  return page.locator('.piece[data-s="'+square+'"]:not(.captured)').evaluate(el=>el.getAnimations().some(a=>a.transitionProperty==='transform'))
}
async function choose(page,id,value){
  await page.click('#'+id)
  assert.equal(await page.locator('#choices [aria-pressed=true]').count(),1)
  if(process.env.KNIGHTLY_SCREENSHOTS)await page.screenshot({path:'evidence/'+id+'.png',animations:'disabled'})
  await page.click('#choices [value="'+value+'"]')
  assert.ok(await page.isHidden('#options'))
}
main().catch(error => { console.error(error); process.exitCode = 1 })

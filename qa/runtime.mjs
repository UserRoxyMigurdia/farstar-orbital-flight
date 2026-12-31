// Exercise both release formats in Chrome. No clock shim in the worker.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
const viewport={width:960,height:600}
const requests=new Map()
const server=createServer((req,res)=>{
  const path=req.url
  if(path==='/favicon.ico'){res.writeHead(204).end();return}
  if(!/^\/(index\.html|game\.js|assets\/[\w-]+\.(jpg|png|webp))$/.test(path)){
    res.writeHead(404).end();return
  }
  const bytes=readFileSync('dist/web'+path)
  requests.set(path,bytes.length)
  const type={html:'text/html',js:'text/javascript',jpg:'image/jpeg',png:'image/png',webp:'image/webp'}[path.split('.').pop()]
  res.writeHead(200,{'Content-Type':type}).end(bytes)
})
async function open(p,url){
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
  await p.goto(url,{timeout:120000})
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{polling:100,timeout:120000})
  assert.equal(await p.getAttribute('body','data-physics'),'worker')
  assert.equal(await p.getAttribute('#runtime','data-ships'),'1')
}
try{
  const p=await browser.newPage({offline:true,viewport})
  await p.addInitScript(()=>{
    const pending=[]
    window.requestAnimationFrame=fn=>pending.push(fn)
    window.draw=async()=>{for(const fn of pending.splice(0))await fn(performance.now())}
    const Native=window.Worker
    window.Worker=class extends Native{
      constructor(...args){
        super(...args)
        if(args[1]?.name!=='farstar-flight')return
        window.physics=this
        this.addEventListener('message',({data})=>{
          if(data.state)window.sample={ticks:data.ticks,elapsed:data.state.helm.elapsed}
        })
      }
    }
  })
  await open(p,pathToFileURL('index.html').href)
  await p.keyboard.press('x')
  // Both requests carry the exact same timestamp. Any elapsed time must
  // have been integrated independently during the main-thread stall.
  const [ticks,elapsed]=await p.evaluate(async()=>{
    const read=performance.now.bind(performance)
    const now=read()
    performance.now=()=>now
    await draw()
    const before=sample
    const end=read()+1000
    while(read()<end){}
    await draw()
    delete performance.now
    return [sample.ticks-before.ticks,sample.elapsed-before.elapsed]
  })
  assert.ok(ticks>=100&&elapsed>.82,JSON.stringify({ticks,elapsed}))
  console.log('Independent flight during 1000 ms main-thread stall:',ticks,'ticks')
  await p.evaluate(async()=>{
    physics.dispatchEvent(new ErrorEvent('error',{cancelable:true,message:'intentional test failure'}))
    await draw()
  })
  assert.equal(await p.getAttribute('body','data-physics'),'local')
  const seconds=await p.textContent('#clockValue')
  assert.notEqual(seconds,'00:00:00')
  await p.keyboard.press('Escape')
  const paused=await p.textContent('#clockValue')
  await p.waitForTimeout(1100)
  await p.keyboard.press('Escape')
  await p.evaluate(()=>draw())
  assert.equal(await p.textContent('#clockValue'),paused)
  await p.close()
  console.log('Offline fallback and pause PASS')

  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const base='http://127.0.0.1:'+server.address().port
  const web=await browser.newPage({viewport})
  await web.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort())
  await open(web,base+'/index.html')
  const names=()=>[...requests.keys()].filter(s=>s.startsWith('/assets/')).map(s=>s.slice(8).split('-')[0]).sort()
  assert.deepEqual(names(),['cloud','day','moon','night','rings','stars'])
  const total=[...requests.values()].reduce((a,b)=>a+b)
  console.log('First scene:',(total/1048576).toFixed(2),'MiB before transport compression')
  await web.keyboard.press('n')
  await web.keyboard.press('5')
  await web.keyboard.press('g')
  await web.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
  assert.deepEqual(names(),['chart','cloud','day','jupiter','lens','moon','night','rings','stars'])
  assert.equal(await web.getAttribute('body','data-physics'),'worker')
  assert.deepEqual(errors,[])
  console.log('Static build and on-demand Jupiter map PASS')
  const art=web.waitForResponse(r=>r.url().includes('/assets/facilities-'))
  await web.keyboard.press('n')
  await web.keyboard.press('d')
  assert.equal((await art).status(),200)
  const maps=['lunaSurvey','lunaEjecta'].map(name=>web.waitForResponse(r=>r.url().includes('/assets/'+name+'-')))
  await web.keyboard.press('5')
  for(const r of await Promise.all(maps))assert.equal(r.status(),200)
  console.log('Lunar slope and ejecta maps load on yard selection PASS')
  await web.keyboard.press('2')
  await web.keyboard.press('0')
  await web.waitForFunction(()=>document.querySelector('#reference').textContent==='叠崖'&&
    document.querySelector('#autoHeading').getAttribute('aria-pressed')==='true',null,{polling:80})
  assert.deepEqual(errors,[])
  console.log('On-demand facility atlas and worker heading control PASS')
}finally{
  await browser.close()
  server.close()
}

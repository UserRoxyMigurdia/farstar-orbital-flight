// Drive the actual offline build on a deterministic frame clock.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {worlds,outfitting} from '../src/system.js'

const mobile=process.argv.includes('--touch')
const gates=!mobile&&process.argv.includes('--gates')
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width:1440,height:850},hasTouch:mobile,isMobile:mobile})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));errors.push(m.text().slice(0,120))}})
await p.addInitScript(()=>{
  const pending=[]
  window.requestAnimationFrame=fn=>pending.push(fn)
  let now
  window.stepFrame=dt=>{
    now=(now??performance.now())+dt
    pending.splice(0).forEach(fn=>fn(now))
  }
})
p.setDefaultTimeout(135000)
const advance=async(n,ms=200)=>p.evaluate(([n,ms])=>{for(let i=0;i<n;i++)window.stepFrame(ms)},[n,ms])
async function until(condition,count=160){
  const ok=await p.evaluate(([condition,count])=>{
    const check=eval('('+condition+')')
    for(let i=0;i<count;i++){
      window.stepFrame(200)
      if(check())return true
    }
    return false
  },[String(condition),count])
  if(!ok)console.log(await p.locator('#telemetry').innerText())
  assert.ok(ok,String(condition))
}
async function shot(name){
  await p.screenshot({path:'qa/'+(mobile?'mobile-':'solar-')+name+'.png'})
  console.log(name,(await p.locator('#telemetry').innerText()).replaceAll('\n',' '))
}

async function click(selector){
  const rect=await p.locator(selector).boundingBox()
  assert.ok(rect,selector)
  const xy=[rect.x+rect.width/2,rect.y+rect.height/2]
  if(mobile)await p.touchscreen.tap(...xy)
  else await p.mouse.click(...xy)
}
const waitChart=async visible=>p.waitForFunction(visible=>document.querySelector('#navigator').hidden!==visible,visible,{polling:80,timeout:15000})
async function chart(){
  if(mobile)await click('#chartButton')
  else await p.keyboard.press('n')
  await waitChart(true)
}
const names=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune','hole']
const pick=async id=>mobile?click('[data-route="'+id+'"]'):p.keyboard.press(String(1+names.indexOf(id)))
async function visit(id,manual=false){
  const from=await p.getAttribute('body','data-region')
  await chart()
  await pick(id)
  if(id==='jupiter'||id==='saturn')await shot(id+'-map')
  if(manual){
    await click('#selectRoute')
    await waitChart(false)
    await advance(3)
    assert.ok(await p.locator('#mode').isHidden())
    if(mobile)await click('#touchGate')
    else await p.keyboard.press('g')
  }else{
    if(mobile)await click('#depart')
    else await p.keyboard.press('g')
    await waitChart(false)
  }
  await advance(1)
  assert.match(await p.locator('#mode').innerText(),/星门引导/)
  if(gates){
    // Capture the actual gate through the bow camera, including its hardware
    // and the selected remote scene. Use only normal keyboard controls.
    const extent=Math.max(156,...outfitting[from].map(([,l])=>l+145))
    const range=extent*worlds[from].scale*2.79
    await p.keyboard.press('c')
    await p.keyboard.press('c')
    await p.keyboard.press('h')
    await p.evaluate(range=>{
      for(let i=0;i<300&&+document.querySelector('#distance').textContent>range;i++)window.stepFrame(66)
      window.stepFrame(17)
    },range)
    assert.equal(await p.getAttribute('body','data-region'),from)
    await p.screenshot({path:'qa/port-'+from+'.png'})
    await p.keyboard.press('h')
    await p.keyboard.press('c')
    console.log('Gate camera',from,'to',id)
  }else if(id==='saturn'){
    await advance(14)
    await shot('jovian-gate')
  }
  await until(()=>document.body.dataset.region==='passage')
  await until(()=>document.body.dataset.region!=='passage')
  assert.equal(await p.getAttribute('body','data-region'),id)
  await advance(4)
  await shot(id)
  if(!mobile&&id!=='earth'){
    await p.keyboard.press('v')
    await advance(12)
    await shot(id+'-horizon')
    assert.ok(+await p.textContent('#velocity')<.5)
    await p.keyboard.press('v')
    await advance(6)
  }
}
async function observe(id){
  if(mobile)await click('#probeButton')
  else await p.keyboard.press('t')
  await advance(1)
  assert.match(await p.locator('#mode').innerText(),/接近引导/)
  await until(()=>document.querySelector('#mode').hidden)
  await until(()=>document.querySelector('#measurement').textContent.includes('已记录'))
  await shot(id+'-observation')
  assert.ok(await p.locator('#science').isVisible())
}
try{
  await p.goto(pathToFileURL(resolve(process.env.GAME||'index.html')).href,{timeout:120000})
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{polling:100,timeout:120000})
  await p.waitForTimeout(750)
  await advance(2)
  await shot('start')
  await chart()
  await p.waitForFunction(()=>document.querySelector('#ephemeris').getContext('2d').getImageData(540,247,1,1).data[3]>0,null,{polling:100,timeout:15000})
  assert.equal(await p.locator('[data-route]').count(),9)
  if(!mobile){
    await p.keyboard.press('ArrowDown')
    assert.equal(await p.locator('#targetName').innerText(),'水星')
    await p.keyboard.press('ArrowUp')
    assert.equal(await p.locator('#targetName').innerText(),'黑洞')
  }
  await pick('saturn')
  await shot('chart')
  await click('#navClose')
  await waitChart(false)
  if(!mobile&&!gates)await observe('earth')
  for(const id of (mobile?['jupiter','saturn']:['jupiter','saturn','uranus','neptune','mercury','venus','mars'])){
    await visit(id,id==='jupiter')
    await observe(id)
  }
  if(!mobile){
    await visit('earth')
    if(gates)await observe('earth')
    await p.keyboard.press('Escape')
    await click('#routes')
    await waitChart(true)
    await pick('neptune')
    assert.match(await p.locator('#navProgress').innerText(),/8 \/ 8/)
    assert.ok(await p.locator('#logText').isVisible())
    await shot('complete')
    await p.keyboard.press('Escape')
    await p.keyboard.press('r')
    await advance(2)
    await chart()
    assert.match(await p.locator('#navProgress').innerText(),/0 \/ 8/)
  }else{
    await p.setViewportSize({width:844,height:390})
    await advance(2)
    await shot('wide')
    await chart()
    await pick('uranus')
    assert.equal(await p.locator('#targetName').innerText(),'天王星')
    assert.ok(await p.locator('#depart').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight))
    await shot('wide-nav')
    await click('#depart')
    await waitChart(false)
    await until(()=>document.body.dataset.region==='uranus')
    await advance(2)
    assert.equal(await p.locator('#probeLabel').innerText(),'衡极')
  }
  assert.deepEqual(errors,[])
  console.log('Navigation, flybys and observations PASS')
}finally{await b.close()}

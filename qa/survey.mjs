// Drive the actual offline build on a deterministic frame clock.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const mobile=process.argv.includes('--touch')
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
  await p.screenshot({path:'qa/'+(mobile?'phone-':'survey-')+name+'.png'})
  console.log(name,(await p.locator('#telemetry').innerText()).replaceAll('\n',' '))
}
const select=async n=>{
  if(!mobile)return p.keyboard.press(n)
  const rect=await p.locator('[data-site="'+n+'"]').boundingBox()
  assert.ok(rect)
  await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2)
}
const settle=()=>until(()=>document.querySelector('#mode').hidden)
try{
  await p.goto(pathToFileURL(resolve(process.env.GAME||'index.html')).href,{timeout:90000})
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{polling:100,timeout:60000})
  await p.waitForTimeout(700)
  await advance(2)
  await p.keyboard.press('g')
  await until(()=>document.body.dataset.region==='hole')
  await advance(5)
  await shot('arrival')
  await select('1')
  await settle()
  await shot('relay')
  await until(()=>document.querySelector('#signal').textContent.includes('等待回执'))
  await shot('tx')
  await until(()=>document.querySelector('#signal').textContent.includes('收到回执'))
  await shot('ack')
  await select('2')
  await settle()
  await shot('stars')
  await select('2')
  await until(()=>document.querySelector('#signal').textContent.includes('等待回执'))
  await advance(12)
  await shot('shadow')
  await until(()=>document.querySelector('#signal').textContent.includes('无回执'))
  await shot('lost')
  await select('3')
  await settle()
  await until(()=>!document.querySelector('#recorder').hidden)
  await shot('recorder')
  await p.keyboard.press('g')
  await until(()=>document.body.dataset.region==='earth')
  assert.ok(await p.locator('#sites').isHidden())
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('#archive').isVisible())
  assert.match(await p.locator('#archive').textContent(),/03:17:42/)
  await p.keyboard.press('r')
  await advance(3)
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('#archive').isHidden())
  assert.deepEqual(errors,[])
  console.log('Investigation and return PASS')
}finally{await b.close()}

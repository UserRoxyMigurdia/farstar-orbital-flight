// Replay recorded input against the offline HTML with a deterministic clock.
import {freezeHeartbeat} from './worker-clock.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {keyboardCodes as codes} from './inputs.mjs'
import {worlds} from '../src/system.js'

export const mobile=process.argv.includes('--touch')
// Existing campaigns use recorded YX-07S inputs. Board it in the game
// before playing them, without writing simulation state into the page.
export const runLegacy=(test,options)=>board('2','YX-07S',test,options)
export const runKeel=(test,options)=>board('1','YX-08',test,options)
function board(n,ship,test,options){
  return run(async ctx=>{
    await ctx.key('b')
    await ctx.key(n)
    await ctx.key('Enter')
    await ctx.ticks(0)
    assert.equal(await ctx.val('hullId'),ship)
    return test(ctx)
  },options)
}
export async function run(test,{touch=mobile,width=1152,height=720}={}){
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const p=await b.newPage({offline:true,viewport:touch?{width:390,height:844}:{width,height},hasTouch:touch,isMobile:touch})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
  await p.addInitScript(freezeHeartbeat)
  await p.addInitScript(()=>{
    const pending=[]
    let clock=1000
    performance.now=()=>clock
    window.requestAnimationFrame=fn=>pending.push(fn)
    window.ticks=async n=>{
      do{
        const delta=Math.min(n,30)
        clock+=delta*1000/120
        for(const fn of pending.splice(0))await fn(clock)
        n-=delta
      }while(n>0)
    }
  })
  const ready=async()=>{
    await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{polling:100,timeout:120000})
    await p.waitForTimeout(720)
    await ticks(0)
    assert.equal(await p.getAttribute('body','data-physics'),'worker')
  }
  const key=k=>p.keyboard.press(k)
  const val=id=>p.textContent('#'+id)
  const region=()=>p.getAttribute('body','data-region')
  const ticks=n=>p.evaluate(n=>window.ticks(n),n)
  const click=async sel=>{
    const r=await p.locator(sel).boundingBox()
    assert.ok(r,sel)
    const xy=[r.x+r.width/2,r.y+r.height/2]
    if(touch)await p.touchscreen.tap(...xy)
    else await p.mouse.click(...xy)
  }
  const play=async tape=>{
    let down=''
    for(const [count,held] of tape){
      for(const k of down)if(!held.includes(k))await p.keyboard.up(codes[k])
      for(const k of held)if(!down.includes(k))await p.keyboard.down(codes[k])
      await ticks(count)
      down=held
    }
    for(const k of down)await p.keyboard.up(codes[k])
  }
  const shot=async name=>{
    await p.screenshot({path:'qa/'+(touch?'phone-':'manual-')+name+'.png',timeout:60000})
    console.log(name,await region(),(await p.locator('#telemetry').innerText()).replaceAll('\n',' '))
  }
  const chart=async id=>{
    if(touch){await click('#chartButton');await click('[data-route="'+id+'"]')}
    else{await key('n');await key(String(worlds[id].index))}
    assert.equal(await val('targetName'),worlds[id].name)
  }
  const connect=async id=>{
    await chart(id)
    if(touch)await click('#depart')
    else await key('g')
    await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
    await ticks(0)
  }
  const mark=async id=>{
    if(touch){
      await click('#targetButton')
      await click('[data-mark="'+id+'"]')
    }
    else await key(({gate:'g',port:'f',probe:'t',relay:'1',axis:'2',wreck:'3'})[id])
    await ticks(0)
  }
  try{
    await p.goto(pathToFileURL(resolve(process.env.GAME||'index.html')).href,{timeout:90000})
    await ready()
    await test({p,key,click,val,region,ready,ticks,play,shot,chart,connect,mark})
    assert.equal(await p.getAttribute('body','data-physics'),'worker')
    assert.deepEqual(errors,[])
  }catch(e){
    console.error(errors)
    console.error((await p.locator('#telemetry').innerText({timeout:1000}).catch(()=>'')))
    throw e
  }finally{await b.close()}
}

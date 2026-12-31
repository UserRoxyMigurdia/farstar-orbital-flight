import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'
import {mainBurn,trimBurns} from './transfer.js'

await run(async({p,val,key,click,ticks,shot,chart})=>{
  const toggle=()=>mobile?click('#trackButton'):key('5')
  const advance=async n=>{while(n>0){const dt=Math.min(n,1200);await ticks(dt);n-=dt}}
  const hold=async (n,...keys)=>{
    for(const k of keys)await p.keyboard.down(k)
    await advance(n)
    for(const k of keys)await p.keyboard.up(k)
  }
  const fits=async()=>{
    assert.ok(await p.isVisible('#trackPanel'))
    const issues=await p.evaluate(()=>{
      const all=document.querySelectorAll('#trackPanel,#trackPanel>div,#trackData>div,#commands,#trackButton')
      return Array.from(all).filter(el=>{
        const r=el.getBoundingClientRect()
        return el.scrollWidth>el.clientWidth+1||r.right>innerWidth+1||r.bottom>innerHeight+1
      }).map(e=>e.id||e.textContent)
    })
    assert.deepEqual(issues,[])
  }
  assert.ok(await p.isHidden('#trackPanel'))
  await toggle();await ticks(4);await fits()
  assert.match(await val('trackPe'),/420\./)
  assert.match(await val('trackType'),/近圆/)
  await toggle();await ticks(2)
  assert.ok(await p.isHidden('#trackPanel'))
  await chart('earth')
  if(mobile)await click('#farTrial')
  else await key('k')
  await ticks(5)
  await toggle();await ticks(8)
  await shot('coast-orbit')
  if(mobile)await click('#drive')
  else await key('x')
  await ticks(240)
  assert.match(await val('trackEngine'),/1:58/)
  await shot('coast-prep')
  await fits()
  if(mobile){
    await p.setViewportSize({width:844,height:390})
    await ticks(5);await fits();await shot('coast-side')
    await p.setViewportSize({width:390,height:844})
    await advance(17755)
  }else await advance(17760)
  await hold(9000,'w')
  await fits()
  assert.match(await val('trackNext'),/入气 36\.4/)
  assert.match(await val('trackBurn'),/1\.82 s/)
  await shot('coast-deadline')
  if(mobile){
    await click('#trackButton');await ticks(10)
    assert.ok(await p.isHidden('#trackPanel'))
    console.log('Touch flight plot, timing and controls PASS')
    return
  }
  await hold(mainBurn-9000,'w')
  await hold(mainBurn/2,'s')
  await shot('coast-retro')
  assert.match(await val('trackBurn'),/保持约 38\.00 s/)
  await hold(mainBurn/2,'s')
  for(const burn of trimBurns)await hold(...burn)
  await ticks(15)
  await fits()
  assert.match(await val('trackType'),/420 km 入轨/)
  assert.match(await val('trackPe'),/421\./)
  await shot('coast-circular')
  await key('c');await key('c')
  await ticks(3)
  await hold(1320,'s')
  assert.ok(Number(await p.locator('#strain').evaluate(el=>el.style.opacity))>0)
  await shot('coast-load')
  await key('r');await ticks(25)
  assert.match(await val('trackType'),/近圆/)
  assert.ok(Number(await p.locator('#strain').evaluate(el=>el.style.opacity))<.01)
  console.log('Coast, field spool, entry fix, braking deadline, circular trim and reset PASS')
},{width:1360,height:800})

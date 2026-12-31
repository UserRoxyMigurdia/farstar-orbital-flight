import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'

// Replay an uncorrected approach from the starting berth. Use real keyboard
// / touch events and read the visible instruments, without injecting state.
await run(async({p,key,click,shot,ticks,mark,val})=>{
  const session=mobile?await p.context().newCDPSession(p):null
  async function hold(k,selector){
    if(!mobile)return p.keyboard.down(k)
    const rect=await p.locator(selector).boundingBox()
    assert.ok(rect,selector)
    const {x,y,width,height}=rect
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]})
  }
  const release=k=>mobile?session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):p.keyboard.up(k)
  const advance=async n=>{
    while(n>0){const step=Math.min(n,1500);await ticks(step);n-=step}
  }
  await mark('port')
  assert.equal(await val('brakeKey'),'归零')
  assert.match(await val('measurement'),/自动归零/)
  await hold('w','#throttle [data-key="KeyW"]')
  await ticks(458)
  await release('w')
  await ticks(3)
  assert.match(await val('measurement'),/横漂/)
  assert.ok(Number(await val('velocity'))>43)
  await advance(33*120)
  assert.match(await val('measurement'),/归零中/)
  assert.ok(Number(await val('velocity'))>5&&Number(await val('velocity'))<23)
  assert.ok(await p.isHidden('#alert'))
  await shot('dock-braking')
  await ticks(560)
  assert.equal(await val('velocity'),'0.00')
  assert.match(await val('signal'),/已归零/)
  assert.match(await val('measurement'),/锁紧/)
  assert.ok(Math.abs(Number(await val('distance'))-36.8)<.5)
  assert.ok(await p.isHidden('#veil'))
  await shot('dock-matched')
  await hold('Enter','#actionKey')
  await ticks(122)
  assert.match(await val('measurement'),/锁紧.*%/)
  await ticks(130)
  await release('Enter')
  assert.equal(await val('panelTitle'),'交会完成')
  await click('#refuel')
  await ticks(1)
  assert.equal(await val('brakeKey'),'制动表')
  await hold('s','#throttle [data-key="KeyS"]')
  await ticks(240)
  await release('s')
  await ticks(60)
  assert.ok(Number(await val('velocity'))>6)
  await mark('port')
  await hold('Space','#brakeKey')
  await ticks(240)
  assert.ok(await p.isHidden('#brakePanel'))
  assert.equal(await val('velocity'),'0.00')
  await release('Space')
  await mark('gate')
  await hold('Space','#brakeKey')
  await ticks(1)
  assert.ok(await p.isVisible('#brakePanel'))
  await release('Space')
  console.log('Approach, braking, station lock, release, early matching and normal brake guide PASS')
})

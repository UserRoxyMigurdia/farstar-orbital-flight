import assert from 'node:assert/strict'
import {runLegacy as run,mobile} from './browser.mjs'
import {travel} from './inputs.mjs'

await run(async({p,key,shot,click,ticks,play,val,region,chart,connect})=>{
  assert.equal(await val('hullId'),'YX-07S')
  await shot('skiff')
  if(!mobile){
    await key('b');await key('3');await key('Enter');await ticks(0)
    assert.equal(await val('hullId'),'YX-07')
    assert.ok(await p.locator('#drive').isHidden())
    await shot('legacy')
    await key('b');await key('2');await key('Enter');await ticks(0)
  }
  await chart('saturn')
  await shot('saturn-route')
  if(mobile)await click('#ringTrial')
  else await key('k')
  await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
  await ticks(0)
  assert.equal(await region(),'saturn')
  assert.equal(await val('reference'),'卡西尼缝')
  assert.equal(await val('rangeUnit'),'km')
  assert.ok(+await val('distance')>39800)
  await shot('test-start')
  const thrust=async (k,n)=>{
    if(mobile){
      const b=await p.locator('#touch [data-key="Key'+k+'"]').boundingBox()
      await p.mouse.move(b.x+b.width/2,b.y+b.height/2)
      await p.mouse.down()
      await ticks(n)
      await p.mouse.up()
    }else await play([[n,k.toLowerCase()]])
  }
  await thrust('W',6000)
  assert.ok(+await val('velocity')>799)
  await shot('sprint')
  await thrust('S',5400)
  assert.match(await val('measurement'),/已穿越卡西尼缝.*93\.7.*达标/)
  await shot('cassini')
  await click('#drive')
  await ticks(0)
  assert.equal(await val('tank'),'推进剂')
  if(!mobile){
    await key('r');await ticks(0)
    assert.ok(+await val('distance')>39800)
    await key('Escape')
    await click('#again')
    await ticks(0)
    await connect('saturn')
    await play(travel['earth-hole'])
    assert.equal(await region(),'saturn')
    await key('4')
    await play([[49,'rb'],[102,'b'],[203,'']])
    await key('x')
    await thrust('W',6000)
    await thrust('S',6000)
    assert.match(await val('measurement'),/已穿越卡西尼缝.*95\.7.*达标/)
    await shot('gate-to-division')
  }
  console.log('Field drive, manual thrust and measured ring transit PASS')
})

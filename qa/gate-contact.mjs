import assert from 'node:assert/strict'
import {runLegacy as run,mobile} from './browser.mjs'
import {travel} from './inputs.mjs'

await run(async({p,click,val,shot,key,ticks,play,region,mark})=>{
  const call='#localGateNotice'
  assert.ok(await p.isVisible(call))
  assert.ok(await p.isHidden('#gateNotice'))
  assert.match(await val('localGateNotice'),/星际通航署.*星门.*黑洞/)
  const rect=await p.locator(call).boundingBox()
  for(const id of ['quickJob','quickRun']){
    const other=await p.locator('#'+id).boundingBox()
    if(other)assert.ok(rect.x>other.x+other.width||rect.y>other.y+other.height)
  }
  await shot('gate-ita')
  await click(call)
  assert.ok(await p.isVisible('#navigator'))
  await key('Escape')
  await ticks(1)
  await mark('port')
  assert.ok(await p.isHidden(call))
  await mark('gate')
  assert.ok(await p.isVisible(call))
  if(mobile)return
  await key('[')
  for(const [route,tape] of Object.entries(travel)){
    const dest=route.split('-')[1]
    await key('g')
    await play(tape.slice(0,-1))
    await ticks(tape.at(-1)[0]-805)
    assert.ok(await p.isVisible(call))
    await shot('gate-near-'+dest)
    await ticks(177)
    assert.equal(await region(),'passage')
    assert.ok(await p.isHidden(call))
    await ticks(493)
    await shot('gate-emerge-'+dest)
    await ticks(135)
    assert.equal(await region(),dest)
    await shot('gate-lit-'+dest)
  }
  console.log('Local ITA notice and both gate transfers PASS')
})

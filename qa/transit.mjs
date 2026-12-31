import assert from 'node:assert/strict'
import {runLegacy as run} from './browser.mjs'
import {travel} from './inputs.mjs'
await run(async({p,mark,ticks,play,shot,region,val,key})=>{
  await p.mouse.click(396,230)
  await ticks(600)
  assert.equal(await val('fuel'),'100.0')
  await key('c')
  await key('[')
  for(const [name,tape] of Object.entries(travel)){
    if(!(await val('reference')).includes('星门'))await mark('gate')
    await play(tape.slice(0,-1))
    const speed=+await val('velocity')
    const left=tape.at(-1)[0]
    await ticks(left-890)
    await shot('rim-'+name)
    await ticks(430)
    assert.equal(await region(),'passage')
    await shot('passage-'+name)
    await ticks(460)
    assert.equal(await region(),name.split('-')[1])
    assert.ok(Math.abs(speed-Number(await val('velocity')))<.3)
    await shot(name)
  }
  console.log('Manual gate round trip PASS')
})

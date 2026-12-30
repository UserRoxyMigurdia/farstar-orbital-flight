import {run,mobile} from './browser.mjs'
import assert from 'node:assert/strict'

await run(async({p,key,val,click,ticks,play,shot,chart,region})=>{
  for(const [hull,num,id] of [['sail','5','YX-05'],['torch','6','YX-06']]){
    if(mobile){await click('#hold');await click('#chooseCraft')}
    else await key('b')
    assert.equal(await p.locator('#fleet button').count(),9)
    if(mobile){
      const button=p.locator('[data-hull="'+hull+'"]')
      await button.scrollIntoViewIfNeeded()
      await click('[data-hull="'+hull+'"]')
    }
    else await key(num)
    await ticks(1)
    await shot(hull+'-bay')
    if(mobile)await click('#board')
    else await key('Enter')
    await ticks(2)
    assert.equal(await val('hullId'),id)
    await shot(hull)
    assert.equal(await p.isVisible('#drive'),hull==='sail')
    if(hull==='sail'){
      if(mobile)await click('#drive')
      else await key('x')
      await ticks(962)
      assert.match(await val('drive'),/展帆/)
      await shot(hull+'-closed')
      await key('x')
      await ticks(975)
      assert.match(await val('drive'),/收帆/)
    }
    await play([[120,'w']])
    await shot(hull+'-burn')
    await key('c');await ticks(0)
    await shot(hull+'-nose')
    await key('r');await ticks(0)
  }
  await chart('saturn')
  if(mobile){await click('#portMode');await click('#ringTrial')}
  else{await key('u');await key('k')}
  await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
  await ticks(0)
  assert.equal(await region(),'saturn')
  await shot('torch-ice')
  await play([[60,'q'],[60,'']])
  assert.equal(await p.isVisible('#veil'),false)
})

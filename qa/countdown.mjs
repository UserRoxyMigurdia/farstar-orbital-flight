import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'

await run(async({p,key,click,ticks,shot,val,chart})=>{
  const press=(k,id)=>mobile?click('#'+id):key(k)
  const check=async name=>{
    assert.ok(await p.isVisible('#hud.counting #remaining'))
    const bounds=await p.locator('#pressure').boundingBox(),view=p.viewportSize()
    assert.ok(Math.abs(bounds.x+bounds.width/2-view.width/2)<1)
    assert.ok(bounds.y>0&&bounds.y+bounds.height<view.height*.36)
    for(const id of ['commands','cruiseStrip','trackPanel','touchCamera','hold']){
      if(!await p.isVisible('#'+id))continue
      const b=await p.locator('#'+id).boundingBox()
      assert.ok(b.x>=bounds.x+bounds.width||b.x+b.width<=bounds.x||
        b.y>=bounds.y+bounds.height||b.y+b.height<=bounds.y,'clock overlaps '+id)
    }
    await shot('alarm-'+name)
  }
  await press('x','drive');await ticks(1)
  await press('8','fastPrep');await ticks(1800)
  assert.equal(await val('remaining'),'T−00:30')
  assert.ok(await p.isHidden('#fastPrep'))
  await check('start')
  await press('p','hold');await ticks(240)
  await click('#resume');await ticks(0)
  assert.equal(await val('remaining'),'T−00:30')
  await press('c','touchCamera');await ticks(2400)
  assert.equal(await val('remaining'),'T−00:10')
  assert.ok(await p.isVisible('#hud.cabin #pressure.urgent'))
  await check('cabin')
  await ticks(1196)
  assert.equal(await val('remaining'),'T−00:01')
  await ticks(5)
  assert.equal(await val('drive'),'主驱 ON')
  assert.ok(!await p.locator('#hud.counting').count())

  await press('p','hold');await click('#again');await ticks(0)
  await chart('earth')
  await press('k','farTrial');await ticks(1)
  await press('9','autopilot');await ticks(1)
  for(let i=0;i<4;i++){await press('8','warp');await ticks(1)}
  await ticks(915)
  assert.equal(await val('warpRate'),'16×')
  assert.equal(await val('cruisePhase'),'主驱倒数')
  assert.equal(await val('remaining'),'T−00:28')
  await press('5','trackButton');await ticks(1)
  await check('autotrack')
  if(mobile){
    await p.setViewportSize({width:844,height:390});await ticks(1)
    await check('auto-side')
  }
  await press('9','autopilot');await ticks(1)
  assert.equal(await val('pressurePhase'),'缓冲液回收')
  assert.ok(!await p.locator('#hud.counting').count())
  console.log('Manual and accelerated countdown, cockpit, pause and takeover PASS')
})

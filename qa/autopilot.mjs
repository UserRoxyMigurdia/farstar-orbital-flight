import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'

await run(async({p,key,click,ticks,shot,val})=>{
  const press=async(k,id)=>{
    if(mobile)await click('#'+id)
    else await key(k)
    await ticks(1)
  }
  const on=async active=>{
    assert.equal(await p.getAttribute('#autopilot','aria-pressed'),String(active))
    assert.equal(await p.locator('#cruiseStrip').isVisible(),active)
  }
  const warp=async()=>{
    for(const speed of [2,4,8,16]){
      await press('8','warp')
      const rate=await val('warpRate')
      if(rate!==speed+'×'){
        assert.ok(parseInt(rate)<speed)
        assert.equal(await val('warpLimit'),'设 '+speed+'×')
      }
    }
  }
  const drag=async()=>{
    const r=await p.locator('#warpSlider').boundingBox(),view=p.viewportSize()
    assert.ok(Math.abs(r.x+r.width/2-view.width/2)<1&&r.y>view.height*.82)
    const y=r.y+r.height/2,client=mobile&&await p.context().newCDPSession(p)
    const pointer=async(type,part)=>{
      const x=r.x+5+(r.width-10)*part
      if(mobile)await client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
      else if(type==='touchEnd')await p.mouse.up()
      else{
        await p.mouse.move(x,y)
        if(type==='touchStart')await p.mouse.down()
      }
      await ticks(1)
    }
    await pointer('touchStart',0)
    for(const [part,speed] of [[1,16],[.5,4],[.25,2],[1,16]]){
      await pointer('touchMove',part)
      assert.equal(await p.getAttribute('#warpSlider','aria-valuetext'),speed+'×')
      await on(true)
    }
    await pointer('touchEnd',1)
    if(client)await client.detach()
  }
  await press('n','chartButton')
  await press('d','facilityTab')
  await click('[data-route="dieya"]')
  await p.waitForTimeout(320)
  await shot('pilot-menu')
  await press('9','facilityCruise')
  await on(true)
  assert.equal(await val('reference'),'叠崖')
  await drag()
  await ticks(90)
  assert.notEqual(await val('velocity'),'0.00')
  await shot('pilot-departure')
  await press('p','hold')
  await click('#resume')
  await ticks(2)
  assert.equal(await val('warpRate'),'1×')
  await on(true)
  await warp()
  await ticks(270)
  await shot('pilot-approach')
  for(let i=0;i<33&&await p.locator('#cruiseStrip').isVisible();i++)await ticks(210)
  await on(false)
  assert.equal(await val('reference'),'叠崖')
  assert.ok(Math.abs(Number(await val('distance'))-2850)<5)
  assert.ok(Number(await val('velocity'))<.2)
  await shot('pilot-arrival')

  await press('p','hold')
  await click('#again')
  await ticks(0)
  await press('n','chartButton')
  await click('[data-route="earth"]')
  await press('k','farTrial')
  await press('9','autopilot')
  await on(true)
  await warp()
  await ticks(120)
  assert.equal(await val('cruisePhase'),'抗压准备')
  await shot('pilot-prep')
  await ticks(1250)
  await on(true)
  assert.equal(await val('tank'),'场驱余量')
  await shot('pilot-far')
  if(mobile)await press('9','autopilot')
  else{
    await p.keyboard.down('ArrowLeft')
    await ticks(3)
    await p.keyboard.up('ArrowLeft')
  }
  await on(false)
  console.log('Automated approach, time scaling, pause, arrival and takeover PASS')
},{width:1320,height:800})

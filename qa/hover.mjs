import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'

// Exercise both sides of the gravity door using only the in-game controls.
await run(async({p,key,click,ticks,val,shot})=>{
  const press=async(k,button)=>{
    if(mobile)await click(button)
    else await key(k)
    await ticks(1)
  }
  async function liftOff(){
    if(!mobile){
      await p.keyboard.down('Shift')
      await ticks(600)
      await p.keyboard.up('Shift')
    }else{
      const button=p.locator('#pad [data-key="KeyE"]')
      assert.equal(await button.textContent(),'上升')
      const r=await button.boundingBox()
      const session=await p.context().newCDPSession(p)
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',
        touchPoints:[{id:1,x:r.x+r.width/2,y:r.y+r.height/2}]})
      await ticks(600)
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await session.detach()
    }
    await ticks(1)
  }

  for(const [hull,slot,id] of [['tower','7','YX-13'],['halo','9','YX-15']]){
    const photo=stage=>shot('hover-'+hull+'-'+stage)
    if(mobile)await press(null,'#hold')
    await press('b','#chooseCraft')
    await press(slot,'[data-hull="'+hull+'"]')
    await press('Enter','#board')
    assert.equal(await val('hullId'),id)
    await press('n','#chartButton')
    await press('d','#facilityTab')
    await press('5','[data-route="qianfan"]')
    assert.equal(await val('targetName'),'千帆')
    await press('k','#facilityTrial')
    assert.ok(await p.isHidden('#evaButton'))
    await press('9','#autopilot')
    for(let i=0;i<4;i++)await press('8','#warp')
    for(let i=0;i<60&&await p.isVisible('#cruiseStrip');i++)await ticks(120)
    await ticks(90)
    assert.equal(await val('hullId'),id)
    assert.equal(await val('reference'),'悬浮停泊')
    const height=Number(await val('distance'))
    assert.ok(height>0)
    assert.equal(await val('closure'),'0.00')
    assert.ok(await p.isVisible('#evaButton'))
    if(!mobile){
      await photo('overview')
      // Leave the site overview and frame the lowest point against the ground.
      await p.mouse.move(770,385)
      await p.mouse.down()
      await p.mouse.move(hull==='tower'?720:830,415,{steps:6})
      await p.mouse.up()
      await p.mouse.wheel(0,320)
      await ticks(180)
    }
    await photo('park')
    if(!mobile){
      await press('h')
      // Swing around to the sunlit side for a second, unobstructed view.
      await p.mouse.move(600,390)
      await p.mouse.down()
      await p.mouse.move(hull==='tower'?1010:800,416,{steps:8})
      await p.mouse.up()
      await ticks(30)
      await photo('profile')
      await press('h')
    }

    await press('b','#evaButton')
    if(await p.isVisible('#walkRecovery'))await ticks(3600)
    await ticks(132)
    assert.ok(await p.isVisible('#walk'))
    assert.equal(await val('walkState'),'反重力下行')
    await photo('door')
    await ticks(88)
    const abovePad=parseFloat(await val('walkSpeed'))
    await photo('down')
    await ticks(180)
    assert.ok(parseFloat(await val('walkSpeed'))<abovePad)
    for(let i=0;i<16&&await p.isHidden('#walkLadder');i++)await ticks(120)
    assert.ok(await p.isVisible('#walkLadder'))
    assert.equal(await val('walkLadder'),'反重力回舱')
    assert.match(await val('walkState'),/月面/)
    assert.equal(await val('walkPressure'),'100%')
    if(!mobile){
      await p.keyboard.down('ArrowUp')
      await p.keyboard.down('ArrowLeft')
      await ticks(36)
      await p.keyboard.up('ArrowUp')
      await ticks(80)
      await p.keyboard.up('ArrowLeft')
    }
    await photo('surface')
    await press('e','#walkLadder')
    await ticks(540)
    assert.ok(await p.isVisible('#walk'))
    assert.ok(await p.isHidden('#walkLadder'))
    assert.equal(await val('walkState'),'反重力上行')
    const returning=parseFloat(await val('walkSpeed'))
    await photo('up')
    await ticks(180)
    assert.ok(parseFloat(await val('walkSpeed'))>returning)
    for(let i=0;i<16&&await p.isVisible('#walk');i++)await ticks(120)
    assert.ok(await p.isHidden('#walk'))
    assert.equal(await val('reference'),'悬浮停泊')
    assert.equal(Number(await val('distance')),height)
    assert.ok(await p.isVisible('#evaButton'))
    await liftOff()
    assert.equal(await val('reference'),'离地高度')
    assert.ok(Number(await val('closure'))<0)
    assert.ok(await p.isHidden('#evaButton'))
    await photo('lift')
    console.log(id,'lunar hover, gravity door and launch PASS')
    if(hull==='tower'){
      await press('p','#hold')
      await click('#again')
      await ticks(1)
    }
  }
},{width:1440,height:860})

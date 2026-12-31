import assert from 'node:assert/strict'
import {mobile} from './browser.mjs'

// Follow the same marked dogleg with keys or the touch pad. Distances
// in metres, measured between the floor stripes of the deployed bridge.
export function lockWalk(p,ticks,shot){
  const zone=()=>p.getAttribute('#transit','data-zone')
  const station=()=>p.getAttribute('#transit','data-station')
  async function walk(k,d){
    const n=120*d/2.45
    if(!mobile){
      await p.keyboard.down(k);await ticks(n);await p.keyboard.up(k)
    }else{
      const session=await p.context().newCDPSession(p)
      const r=await p.locator('#liftPad').boundingBox()
      const x=r.x+r.width/2+(k==='a'?-39:k==='d'?39:0)
      const y=r.y+r.height/2+(k==='w'?-39:k==='s'?39:0)
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await ticks(n)
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await session.detach()
    }
    await ticks(1)
  }
  async function enter(id){
    assert.equal(await station(),id)
    assert.equal(await zone(),'cabin')
    assert.ok(await p.isVisible('#transit'))
    assert.equal(await p.locator('#liftReturn,#boardLift').count(),0)
    await shot(id+'-embark')
    await ticks(240)
    await shot(id+'-stand')
    await p.keyboard.press('b')
    await ticks(1)
    assert.ok(await p.isVisible('#transit'))
    await walk('w',1.89)
    if(mobile){
      const session=await p.context().newCDPSession(p)
      const touch=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:360}]:[]})
      await touch('touchStart',355);await touch('touchMove',41);await touch('touchEnd')
      await session.detach()
    }else{
      await p.keyboard.down('ArrowLeft')
      await ticks(120*Math.PI/3.6)
      await p.keyboard.up('ArrowLeft')
    }
    await ticks(3)
    await shot(id+'-aisle')
    await walk('w',5);await walk('a',2.48)
    await shot(id+'-hatch')
    await walk('w',5)
    assert.equal(await zone(),'collar')
    await shot(id+'-sleeve')
    await walk('w',10)
    assert.equal(await zone(),'hall')
    await shot(id+'-hall')
  }
  async function back(id,z){
    await walk('w',39.02-z)
    assert.equal(await zone(),'collar')
    await shot(id+'-return')
    await walk('w',5);await walk('a',2.48)
    await walk('w',5)
    await shot(id+'-pilot')
    await walk('d',1.85)
    assert.ok(await p.isHidden('#transit'))
  }
  return {zone,station,enter,back,walk}
}

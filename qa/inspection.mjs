// Inspect both faces under actual orbital light via the flight camera.
// Only send player input. Screenshots include the real exposure and HUD.
import {run} from './browser.mjs'
import assert from 'node:assert/strict'
import {prototypes} from '../src/prototypes.js'
await run(async({p,key,val,ticks,shot})=>{
  const drag=async(dx,dy)=>{
    await p.mouse.move(717,463)
    await p.mouse.down()
    await p.mouse.move(717+dx,463+dy,{steps:4})
    await p.mouse.up()
    await ticks(2)
  }
  let slot=7
  for(const [name,s] of Object.entries(prototypes)){
    await key('b')
    await key(String(slot++))
    await key('Enter')
    await ticks(2)
    assert.equal(await val('hullId'),s.id)
    const dx=name==='cargo'?569:name==='halo'?551:535
    await drag(dx,name==='cargo'?-21:-33)
    await p.mouse.wheel(0,name==='cargo'?-199:name==='halo'?-42:-384)
    await p.waitForTimeout(90)
    await ticks(4)
    await shot(name+'-survey')
    if(name==='tower'){
      await p.mouse.wheel(0,244)
      await p.waitForTimeout(90)
    }
    await drag(284-dx,47)
    await shot(name+'-aft')
  }
},{width:1600,height:1000})

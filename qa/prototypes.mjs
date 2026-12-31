import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'
import {prototypes} from '../src/prototypes.js'

await run(async({p,key,val,click,ticks,play,shot,chart,region})=>{
  const preview=process.argv.includes('--preview')
  let slot=7
  for(const [hull,s] of Object.entries(prototypes)){
    if(mobile){await click('#hold');await click('#chooseCraft')}
    else await key('b')
    assert.equal(await p.locator('#fleet button').count(),9)
    if(mobile)await click('[data-hull="'+hull+'"]')
    else await key(String(slot++))
    await ticks(2)
    assert.equal(await val('bayForm'),s.code+' · '+s.path)
    await shot(hull+'-bay')
    if(mobile)await click('#board')
    else await key('Enter')
    await ticks(1)
    assert.equal(await val('hullId'),s.id)
    assert.ok(await p.isVisible('#drive'))
    if(!mobile)assert.match(await val('pressurePhase'),new RegExp(s.name))
    await shot(hull)
    if(preview)continue
    await play([[110,'w']])
    await shot(hull+'-burn')
    await play([[44,'as']])
    await key('c')
    await ticks(2)
    await key('r')
    await ticks(1)
    await key('x')
    await ticks(1)
    assert.equal(await val('remaining'),'02:00')
    await key('x')
    await key('r')
    await ticks(1)
  }
  if(preview)return
  await chart('saturn')
  if(mobile){await click('#portMode');await click('#ringTrial')}
  else{await key('u');await key('k')}
  await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
  await ticks(0)
  assert.equal(await val('hullId'),'YX-15')
  assert.equal(await region(),'saturn')
  assert.equal(await val('distance'),prototypes.halo.ice.toFixed(1))
  await shot('halo-ice')
  await key('Escape');await click('#again');await ticks(0)
  await chart('earth')
  if(mobile)await click('#farTrial')
  else await key('k')
  await ticks(0)
  assert.equal(await val('distance'),'430000.0')
  await key('x')
  await ticks(45)
  assert.equal(await val('remaining'),'02:00')
  await shot('halo-pressure')
  if(process.argv.includes('--full')){
    for(let i=0;i<15;i++)await ticks(1200)
    assert.equal(await val('drive'),'主驱 ON')
    await key('v')
    await play([[210,'w']])
    await shot('halo-field')
    await play([[878,'wl'],[85,'']])
    assert.match(await val('replay'),/解体/)
    await shot('halo-breakup')
  }
  console.log('Original codes, keyboard/touch boarding, propulsion, pressure and trials PASS')
})

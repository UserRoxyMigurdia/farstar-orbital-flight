import assert from 'node:assert/strict'
import {Flight} from '../src/flight.js'
import {run,mobile} from './browser.mjs'
import {atmospheres} from '../src/atmosphere.js'

const ids=process.argv.includes('--all')?Object.keys(atmospheres):process.argv.slice(2).filter(id=>atmospheres[id])
if(!ids.length)ids.push('earth')
await run(async({p,ticks,val,region,key,click,shot,chart})=>{
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-1400))})
  const advance=async n=>{
    while(n>0){const step=Math.min(900,n);await ticks(step);n-=step}
  }
  if(process.argv.includes('--approach')){
    // Dive straight from the remote orbit, no atmosphere start or
    // trajectory adjustment. Exercise the actual high-speed clock.
    await chart('earth');await key('k');await ticks(0)
    await key('x');await advance(15600)
    await key('c') // Leave observation mode before ignition.
    await p.keyboard.down('w')
    await advance(120)
    assert.match(await val('procedure'),/加速度 21\.2 m/)
    await advance(12960)
    assert.doesNotMatch(await val('orbitName'),/入气/)
    await advance(140)
    await p.keyboard.up('w')
    // Changing the camera mid-dive must not change the clock.
    for(const [label,name] of [['外部','external'],['船首','first'],['追尾','follow'],['入气观测','observe']]){
      await ticks(105)
      assert.match(await val('cameraMode'),new RegExp(label))
      assert.match(await val('orbitName'),/地球入气/)
      assert.match(await val('signal'),/慢放/)
      assert.ok(Number(await val('velocity'))>8000)
      assert.ok(await p.isHidden('#replay'))
      await shot('fast-atmosphere-'+name)
      await key('c')
    }
    await advance(280)
    assert.match(await val('replay'),/入气解体/)
    await advance(700);await click('#resume');await ticks(2)
  }
  await chart('mercury')
  assert.ok(await p.isHidden('#entryTrial'))
  await click('#navClose')
  for(const id of ids){
    const f=new Flight(undefined,'heavy'),none=new Set()
    f.startEntry(id)
    let burn=0
    while(!f.result&&burn<7000){f.advance(none);burn++}
    assert.equal(f.result,'entryBreakup')
    await chart(id)
    assert.ok(await p.isVisible('#entryTrial'))
    if(id===ids[0])await shot('entry-menu')
    if(mobile)await click('#entryTrial')
    else await key('e')
    await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
    await ticks(1)
    assert.equal(await region(),id)
    assert.match(await val('orbitName'),/入气/)
    if(id===ids[0])await shot('entry-start')
    const shed=Math.round(f.shed[4].time*120)+112
    await advance(shed-1)
    assert.match(await val('signal'),/已脱落/)
    if(id===ids[0]||id==='earth')await shot('entry-peel-'+id)
    await advance(burn-180-shed)
    assert.ok(await p.isHidden('#veil'))
    await shot('entry-'+id)
    if(id===ids[0]){
      await key('c');await ticks(2)
      await shot('entry-external')
      await key('c');await ticks(2)
      await shot('entry-nose')
      await key('v');await ticks(2)
    }
    await ticks(193)
    assert.match(await val('replay'),/入气解体/)
    await ticks(108)
    await shot('entry-fragments-'+id)
    await ticks(580)
    assert.match(await val('panelTitle'),/大气层内解体/)
    assert.match(await val('brief'),/解体前已脱落/)
    if(id===ids[0])await shot('entry-report')
    await key('r');await ticks(2)
    assert.equal(await region(),id)
    assert.ok(await p.isHidden('#veil'))
    assert.doesNotMatch(await val('signal'),/已脱落/)
  }
  await key('p');await click('#again');await ticks(4)
  assert.equal(await region(),'earth')
  assert.equal(await val('velocity'),'0.00')
  assert.doesNotMatch(await val('orbitName'),/入气/)
  console.log('Atmospheric flight, heating, breakup, retry and reset PASS')
})

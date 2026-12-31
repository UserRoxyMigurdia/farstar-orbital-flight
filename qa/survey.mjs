import assert from 'node:assert/strict'
import {runLegacy as run,mobile} from './browser.mjs'
import {campaign} from './inputs.mjs'

await run(async({p,ticks,key,click,val,mark,ready,play,shot,connect,region})=>{
  const journal=()=>mobile?click('#journalButton'):key('j')
  const close=()=>mobile?click('#bookClose'):key('j')
  await shot('launch')
  await journal()
  await shot('empty-log')
  await close()
  await key('[')
  for(const [name,tape] of Object.entries(campaign)){
    const dest=name.split('-')[1]
    if(dest&&dest.length>1){
      await connect(dest)
      await play(tape)
      assert.equal(await region(),dest)
    }else{
      if(name==='voice'){
        await journal()
        await shot('evidence')
        for(let i=0;i<8;i++)await key('ArrowRight')
        assert.equal(await val('freq'),'142.8 MHz')
        await close()
      }
      const target={wreck:'wreck',relay:'relay',onAxis:'axis',offAxis:'axis',voice:'axis',dock:'port'}[name]||'probe'
      await mark(target)
      if(name==='onAxis'||name==='voice')await key('l')
      if(name==='dock')await key('c')
      await play(tape)
      if(name==='onAxis'||name==='voice')await key('l')
    }
    await shot(name)
    assert.equal(await p.locator('#veil').isVisible(),name==='dock')
  }
  assert.match(await val('panelTitle'),/定位已交付/)
  await click('#refuel')
  await ticks(1)
  assert.equal(await val('fuel'),'100.0')
  await p.reload({timeout:90000})
  await ready()
  await journal()
  assert.match(await val('bookStats'),/6 \/ 6/)
  assert.match(await val('entries'),/系绳断了/)
  assert.match(await val('next'),/已交付/)
  await shot('saved-log')
  if(!mobile){
    await p.locator('#resetLog').evaluate(el=>el.scrollIntoView({block:'center'}))
    await click('#resetLog')
    assert.match(await val('bookStats'),/6 \/ 6/)
    await click('#resetLog')
    await ticks(1)
    await journal()
    assert.match(await val('bookStats'),/0 \/ 6/)
  }
  console.log('Manual mystery, transmission, docking, resupply and journal PASS')
})

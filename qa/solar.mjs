import assert from 'node:assert/strict'
import {runLegacy as run,mobile} from './browser.mjs'
import {solar} from './inputs.mjs'

await run(async({p,ticks,key,val,mark,play,shot,connect,region,chart})=>{
  await mark('probe')
  await key('[')
  for(const [name,tape] of Object.entries(solar)){
    const dest=name.split('-')[1]
    if(dest){
      await connect(dest)
      if(process.argv.includes('--gates')){
        await key('c')
        await play(tape.slice(0,-1))
        const left=tape.at(-1)[0]
        await ticks(left-2480)
        await shot('gate-'+name)
        await ticks(2480)
        await key('c');await key('c');await key('c')
      }else await play(tape)
      assert.equal(await region(),dest)
      if(!mobile){await key('v');await ticks(0);await key('v')}
    }else{
      await play(tape)
      await shot('solar-'+name)
      if(name!=='dock')assert.match(await val('signal'),/已归档/)
    }
  }
  assert.match(await val('archive'),/行星档案 8 \/ 8/)
  assert.equal(await val('panelTitle'),'八星巡航完成')
  await key('r')
  await ticks(0)
  await chart('neptune')
  assert.match(await val('navProgress'),/8 \/ 8/)
  assert.ok(await p.locator('#logText').isVisible())
  await shot('complete')
  console.log('Eight manual surveys and docking PASS')
})

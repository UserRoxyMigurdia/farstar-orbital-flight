import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'
import {storeKey} from '../src/contracts.js'

await run(async({p,click,val,ticks,key,region,ready,shot,chart})=>{
  const stored=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),storeKey)
  await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({seed:5})),storeKey)
  await p.reload();await ready()
  const open=async()=>{
    if(mobile)await click('#quickRun')
    else await key('7')
    assert.ok(await p.isVisible('#outpost'))
  }
  const launched=async()=>{
    await p.waitForFunction(()=>document.querySelector('#veil').hidden,null,{timeout:12000,polling:60})
    await ticks(1)
    assert.ok(await p.isVisible('#workKey'))
  }
  const select=async(i,kind)=>{
    if(mobile)await click('[data-work='+kind+']')
    else await key(String(i))
    await launched()
  }
  async function fly(name){
    let held='',hook=false,seen=false
    async function change(next){
      if(next===held)return
      if(held){
        if(mobile)await p.mouse.up()
        else await p.keyboard.up(held)
      }
      held=next
      if(!next)return
      if(mobile){
        const box=await p.locator(next==='Enter'?'#actionKey':'[data-key="Key'+next+'"]').boundingBox()
        assert.ok(box)
        await p.mouse.move(box.x+box.width/2,box.y+box.height/2)
        await p.mouse.down()
      }else await p.keyboard.down(next)
    }
    for(let i=0;i<95&&!await p.isVisible('#panelTitle');i++){
      const cue=await val('workKey')
      const k=({推进:'W',反推:'S',投索:'Enter',接收:'Enter','↝':''})[cue]??cue
      if(k==='Enter'&&!seen){seen=true;await shot('jobs-'+name)}
      if(await val('jobAim')==='绞盘收回中'&&!hook){
        await change('')
        await ticks(420);hook=true
        await shot('jobs-'+name+'-winch')
      }
      await change(k)
      await ticks(60)
    }
    await change('')
    assert.ok(await p.isVisible('#bankCargo'),await val('panelTitle'))
  }
  await open()
  await p.waitForTimeout(700)
  await shot('jobs-board')
  await select(1,'scan')
  assert.equal(await region(),'saturn')
  await fly('scan')
  assert.equal((await stored()).credits,0)
  await shot('jobs-fork')
  await click('#answerSOS')
  await launched()
  await fly('rescue')
  await shot('jobs-home')
  await click('#bankCargo')
  const first=await stored()
  assert.deepEqual(first.known,['saturn'])
  assert.equal(first.credits,320)
  assert.equal(first.saved,2)
  await ticks(1)
  await click('#stamps button.known')
  assert.match(await val('tradeNote'),/薄帆/)
  await click('#buy-array')
  await click('#buy-line')
  assert.equal((await stored()).credits,20)
  await shot('jobs-shop')
  await click('#portClose');await ticks(1)
  await open()
  await click('#stamps button:first-child')
  await launched()
  assert.equal(await region(),'mercury')
  await key('p');await click('#again');await ticks(1)
  await open()
  await select(2,'salvage')
  await fly('salvage')
  await click('#bankCargo')
  const next=await stored()
  assert.equal(next.cargo,1)
  assert.equal(next.flights,2)
  await p.reload();await ready()
  assert.deepEqual(await stored(),next)
  await chart('neptune')
  assert.ok(await p.isHidden('#navFacts'))
  await click('#navDetails')
  assert.ok(await p.isVisible('#navFacts'))
  await click('#navDetails')
  await click('#solarMode')
  await shot('jobs-map')
  if(mobile)await click('#explore')
  else await key('7')
  await launched()
  assert.equal(await region(),'neptune')
  await key('p');await click('#again');await ticks(1)
  assert.equal(await region(),'earth')
  await key('5');await ticks(6)
  assert.ok(await p.isVisible('#routeView'))
  assert.ok(await p.isHidden('#trackData'))
  await shot('jobs-guide')
  await key('F2');await ticks(4)
  assert.ok(await p.isVisible('#trackData'))
  assert.ok(await p.isHidden('#routeView'))
  console.log('Survey, optional SOS, recovery, market, upgrades, salvage, persistence, map and guide PASS')
},{width:1360,height:800})

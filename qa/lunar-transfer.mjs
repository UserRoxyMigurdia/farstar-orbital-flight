import assert from 'node:assert/strict'
import {run,mobile} from './browser.mjs'

// Real inputs only. LRV 07 starts on the crew lane facing the A-03 drop-off.
await run(async({p,key,click,ticks,val,shot})=>{
  const tap=async(k,id)=>{if(mobile)await click('#'+id);else await key(k);await ticks(2)}
  const status=async name=>{
    console.log(name,...await Promise.all(['walkState','walkSpeed','walkRoute','walkLadder','walkGuide'].map(val)))
    await shot(name)
  }
  const cd=mobile&&await p.context().newCDPSession(p)
  async function hold(k,n){
    if(!mobile){
      await p.keyboard.down(k);await ticks(n);await p.keyboard.up(k)
      return
    }
    const pad=k==='w'?'#walkPad':'#walkJump'
    const r=await p.locator(pad).boundingBox()
    const finger={id:2,x:r.x+r.width/2,y:r.y+(k==='w'?4:r.height/2)}
    await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]})
    await ticks(n)
    await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  await click('#spawnMoon');await ticks(8)
  await tap('b','evaButton');await ticks(1140)
  await status('qf-landing')
  assert.match(await val('walkRoute'),/LRV 07/)
  await tap('g','walkRoute')
  if(mobile)await click('#walkRun')
  else await p.keyboard.down('Shift')
  await hold('w',1452)
  if(!mobile)await p.keyboard.up('Shift')
  await ticks(90)
  await status('qf-rover')
  assert.match(await val('walkLadder'),/驾驶月球车/)
  await tap('e','walkLadder')
  assert.equal(await val('walkState'),'驻车')
  await tap('g','walkRoute')
  assert.match(await val('walkRoute'),/返回飞船/)
  await tap('g','walkRoute')
  assert.match(await val('walkRoute'),/A-03/)
  await hold('w',600)
  await status('qf-drive')
  await tap('e','walkBack')
  assert.equal(await val('walkGuide'),'请先刹停')
  await tap('c','walkView')
  await hold('w',600)
  await status('qf-wheel')
  await hold('Space',1060);await ticks(3)
  await status('qf-stop')
  assert.equal(await val('walkState'),'驻车')
  await tap('e','walkLadder')
  await status('qf-lock')
  await hold('w',600)
  await status('qf-seal')
  assert.match(await val('walkState'),/气闸/)
  await hold('w',551)
  await status('qf-hall')
  assert.match(await val('walkState'),/转运大厅/)
  assert.ok(await p.isHidden('#walkJet'))
  if(!mobile){
    await hold('ArrowLeft',99)
    await status('qf-logistics')
    await hold('ArrowRight',196)
    await status('qf-lounge')
    await hold('ArrowLeft',97)
    await hold('s',1230)
    await ticks(80)
    await status('qf-return')
    assert.match(await val('walkLadder'),/驾驶月球车/)
    await tap('e','walkLadder')
    assert.match(await val('walkShip'),/LRV 07/)
  }
  console.log('Qianfan crew transfer PASS')
},{width:1366,height:768})

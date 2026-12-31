import assert from 'node:assert/strict'
import {run} from './browser.mjs'

// Change ships in one session so stale rooms and lamps show up in captures.
await run(async({p,key,val,ticks,shot})=>{
  async function visit(n){
    for(const k of ['b',n,'Enter','F4']){await key(k);await ticks(1)}
    assert.ok(await p.isVisible('#walk'))
  }
  async function hold(k,t){
    await p.keyboard.down(k);await ticks(t);await p.keyboard.up(k)
  }
  async function view(name){
    await ticks(24)
    console.log(name,await val('walkShip'))
    await key('h');await shot('room-'+name);await key('h')
  }
  await visit('9')
  await view('nose')
  await p.keyboard.down('Shift')
  await hold('w',840)
  await view('turn')
  await hold('w',160)
  await view('hub')
  assert.match(await val('walkShip'),/中枢/)
  await hold('ArrowLeft',27)
  await hold('w',425)
  await view('spoke')
  await key('c');await view('suit');await key('c')
  await hold('w',516)
  await p.keyboard.up('Shift')
  await hold('ArrowLeft',86)
  await view('ring')
  assert.match(await val('walkShip'),/环舱 01/)
  await key('F4')
  await visit('8')
  await view('hold')
  await p.keyboard.down('Shift')
  await hold('w',176)
  await p.keyboard.up('Shift')
  await hold('a',108)
  await key('e');await ticks(670)
  await view('gallery')
  assert.match(await val('walkShip'),/高架栈道/)
  await hold('ArrowLeft',116)
  await p.keyboard.down('Shift')
  await hold('a',467)
  await p.keyboard.up('Shift')
  await view('crossing')
  await hold('w',175)
  await hold('ArrowRight',116)
  await hold('ArrowDown',24)
  await view('crane')
  assert.match(await val('walkShip'),/横桥/)
  await key('F4')
  await visit('4')
  assert.match(await val('walkShip'),/YX-12/)
  await view('legacy')
})

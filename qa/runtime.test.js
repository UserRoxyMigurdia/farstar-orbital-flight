import test from 'node:test'
import assert from 'node:assert/strict'
import {Flight,stepSize} from '../src/flight.js'
import {fleet} from '../src/harbor.js'
import {observationRate,atmospheres} from '../src/atmosphere.js'
import {FlightClock,restoreFlight,snapshot} from '../src/sim-core.js'
import {simulation} from '../src/sim-driver.js'

const copy=f=>structuredClone(snapshot(f))
function original(f,n,keys=[]){
  const held=new Set(keys)
  for(let i=0;i<n&&!f.result;i++){
    const before=f.transits
    f.cameraRate=observationRate(f,stepSize)
    f.advance(held,stepSize*f.cameraRate)
    if(f.transits!==before)held.clear()
  }
}
function same(a,b){
  assert.deepEqual(copy(a),copy(b))
  assert.equal(a.q.angleTo(b.q),b.q.angleTo(b.q))
  assert.equal(a.relative.length(),b.relative.length())
  assert.equal(a.helm.gain,b.helm.gain)
}
test('all nine ships follow the original 120 Hz integrator, including presses between frames',()=>{
  for(const id of Object.keys(fleet)){
    const f=new Flight(undefined,id)
    const c=new FlightClock(copy(f),100)
    const mirror=new Flight(),book=mirror.book,shed=mirror.shed
    let t=0
    for(const [n,keys] of [[13,['KeyW']],[19,['KeyD','KeyW']],[103,[]],[8,['KeyS']],[315,[]]]){
      f.started=true
      c.apply({op:'keys',args:[keys,true],now:100+t*1000/120})
      original(f,n,keys)
      t+=n
      while(c.advanceTo(100+t*1000/120,35)>0){}
      restoreFlight(mirror,copy(c.flight))
      same(mirror,f)
      assert.equal(mirror.book,book)
      assert.equal(mirror.shed,shed)
    }
  }
})
test('a missed frame keeps time debt and replays each burn only once',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar();f.toggleDrive()
  const c=new FlightClock(copy(f),0)
  assert.equal(c.advanceTo(155000),18600-240)
  while(c.advanceTo(155000)){}
  original(f,18600)
  assert.ok(c.flight.cruise)
  c.apply({now:155000,op:'keys',args:[['KeyW'],true]})
  c.apply({now:155500,op:'keys',args:[[],true]})
  original(f,60,['KeyW'])
  c.apply({now:155500,op:'leave',args:[]})
  f.leaveSeat()
  original(f,3600)
  while(c.advanceTo(185500)){}
  assert.equal(c.flight.helm.recovery,0)
  same(c.flight,f)
})
test('restarting a thread during transit or reentry preserves local frames, loads and debris',()=>{
  for(const mode of ['gate','earth','saturn']){
    const f=new Flight(undefined,'tower')
    if(mode==='gate'){
      f.started=true;f.setRoute('saturn',true);f.cross()
    }else f.startEntry(mode)
    const mirror=new Flight()
    restoreFlight(mirror,copy(f))
    let c=new FlightClock(copy(f),0)
    for(let round=0;round<40&&!f.result;round++){
      original(f,144)
      c.advanceTo(1200)
      restoreFlight(mirror,copy(c.flight))
      same(mirror,f)
      if(f.air){
        assert.equal(mirror.air.profile,atmospheres[f.body])
        assert.ok(mirror.air.direction.isVector3)
      }
      if(f.shed.length)assert.equal(mirror.shed[0].q.length(),f.shed[0].q.length())
      c=new FlightClock(copy(mirror),0)
    }
    if(mode==='gate')assert.equal(mirror.arrival,0)
    else assert.ok(mirror.shed.length>0)
  }
})
test('offline fallback pauses, swaps hulls and resumes without counting time in menus',async()=>{
  const f=new Flight(undefined,'heavy'),inputs=new Set(['KeyW'])
  const driver=simulation(f,inputs,'')
  assert.equal(driver.stats.backend,'local')
  f.started=true;driver.begin(1000)
  await driver.frame(1600)
  assert.equal(driver.stats.ticks,72)
  driver.stop()
  const saved=copy(f)
  await driver.frame(30000)
  assert.deepEqual(copy(f),saved)
  f.reset();f.selectHull('keel');f.started=true
  driver.begin(30000)
  await driver.frame(30250)
  const expected=new Flight()
  expected.started=true
  original(expected,30,inputs)
  same(f,expected)
  driver.dispose()
})

test('late pilot input survives an older reply and a stale reply cannot change a new ship',async t=>{
  let port
  class WorkerStub{
    constructor(){port=this}
    postMessage(packet){
      if(packet.type==='begin')this.state=structuredClone(packet.state)
      if(packet.type==='frame'){
        const data={id:packet.id,state:structuredClone(this.state),at:packet.now,ticks:0,backlog:0}
        this.reply=()=>this.onmessage({data})
      }
    }
    terminate(){}
  }
  const previous=globalThis.Worker
  globalThis.Worker=WorkerStub
  t.after(()=>{if(previous)globalThis.Worker=previous;else delete globalThis.Worker})
  const f=new Flight(undefined,'heavy')
  const sim=simulation(f,new Set(),'')
  t.after(()=>sim.dispose())
  sim.begin(0)
  const first=sim.frame(0)
  sim.act('throttle',-1)
  sim.act('steer',.021,-.073)
  const pending=f.helm.pending.clone(),gain=f.helm.gain
  port.reply()
  assert.ok(await first)
  assert.equal(f.helm.gain,gain)
  assert.deepEqual(f.helm.pending,pending)
  const early=sim.frame(90),stale=port.reply
  sim.stop()
  assert.equal(await early,false)
  f.reset();f.selectHull('sail')
  sim.begin(1000)
  const current=sim.frame(1001)
  stale()
  assert.equal(f.hull,'sail')
  port.reply()
  assert.ok(await current)
  assert.equal(f.hull,'sail')
})

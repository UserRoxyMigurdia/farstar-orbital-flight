import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {atmospheres} from '../src/atmosphere.js'
import {FlightClock,canFastPrep,pilot,snapshot} from '../src/sim-core.js'

const copy=f=>structuredClone(snapshot(f))
const tick=stepSize*1000
function departure(){
  const f=new Flight(undefined,'heavy')
  f.startFar()
  assert.ok(pilot(f,'autopilot',[]))
  return f
}

test('time control is opt-in and separate from the pressure preparation shortcut',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  f.toggleDrive()
  assert.ok(pilot(f,'fastPrep',[]))
  assert.equal(pilot(f,'warp',[]),false)
  assert.equal(f.fastPrep,true)
  assert.ok(pilot(f,'autopilot',[]))
  assert.equal(f.fastPrep,false)
  assert.equal(canFastPrep(f),false)
  assert.equal(f.autopilot.warp,1)
  for(const expected of [2,4,8,16,1]){
    assert.ok(pilot(f,'warp',[]))
    assert.equal(f.autopilot.warp,expected)
    assert.ok(f.autopilot.rate>=1&&f.autopilot.rate<=expected)
  }
  assert.ok(pilot(f,'autopilot',[]))
  assert.equal(f.autopilot,null)
  assert.equal(pilot(f,'warp',[]),false)
  assert.equal(pilot(f,'autopilot',[false]),false)
  assert.equal(f.autopilot,null)
})

test('dragging chooses absolute rates and restored legacy clocks cannot exceed 16×',()=>{
  const f=departure()
  for(const speed of [16,16,2,8,1]){
    assert.ok(pilot(f,'warp',[speed]))
    assert.equal(f.autopilot.warp,speed)
    assert.equal(f.autopilot.rate,speed)
  }
  for(const invalid of [0,-2,3,64,Infinity,undefined]){
    assert.equal(pilot(f,'warp',[invalid]),false)
    assert.equal(f.autopilot.warp,1)
  }
  const clock=sampleClock()
  assert.equal(clock.flight.autopilot.warp,16)
  assert.equal(clock.flight.autopilot.rate,16)
  clock.advanceTo(tick)
  assert.equal(Math.round(clock.flight.time/stepSize),16)
})

test('warped guidance and ordinary integration agree through a worker restart',()=>{
  const f=new Flight(undefined,'heavy'),keys=new Set()
  assert.ok(f.designate('qianfan'))
  assert.ok(pilot(f,'autopilot',[true]))
  const clock=new FlightClock(copy(f),0)
  pilot(clock.flight,'warp',[16])
  clock.advanceTo(200,Infinity)
  const restarted=new FlightClock(copy(clock.flight),30000)
  restarted.advanceTo(30100,Infinity)
  const b=restarted.flight
  const steps=Math.round(b.time/stepSize)
  assert.ok(steps>36&&steps<=36*16)
  for(let i=0;i<steps;i++)f.advance(keys)
  for(const field of ['time','orbitTime','p','v','q','spin','fuel','charge','power','burn'])
    assert.deepEqual(b[field],f[field],field)
  assert.equal(b.helm.elapsed,f.helm.elapsed)
  assert.equal(b.autopilot.phase,f.autopilot.phase)
})

test('far Earth flight accelerates preparation and braking, then hands off at real time',()=>{
  const clock=new FlightClock(copy(departure()),0),f=clock.flight
  pilot(f,'warp',[16])
  const rates=new Set()
  let armed=false
  for(let ms=100;f.autopilot&&ms<=90000;ms+=100){
    rates.add(f.autopilot.rate)
    clock.advanceTo(ms)
    if(ms===1000){
      assert.ok(f.helm.preparing)
      assert.ok(Math.abs(f.helm.elapsed-16)<1e-6)
    }
    if(f.cruise)armed=true
  }
  assert.ok(armed)
  assert.ok(rates.has(16)&&rates.has(1))
  assert.equal(f.result,'')
  assert.equal(f.autopilot,null)
  assert.ok(Math.abs(f.altitude-420)<.2)
  const arrival=f.time
  clock.advanceTo(clock.at+1000)
  assert.ok(Math.abs(f.time-arrival-1)<1e-6)
})

test('cruise warp scales the 30-second countdown, a manual takeover silences it immediately',()=>{
  const clock=new FlightClock(copy(departure()),0),f=clock.flight
  pilot(f,'warp',[4])
  clock.advanceTo(30000,Infinity)
  assert.equal(f.helm.finalSeconds,30)
  assert.equal(f.helm.pressureLevel,1)
  clock.advanceTo(35000,Infinity)
  assert.equal(f.helm.finalSeconds,10)
  assert.ok(Math.abs(f.helm.pressureLevel-1/3)<1e-7)
  clock.apply({op:'keys',args:[['KeyW'],true],now:35000})
  assert.equal(f.autopilot,null)
  assert.equal(f.helm.finalSeconds,0)
  assert.ok(f.helm.recovery>0)
})

test('manual controls cancel warp immediately and held inputs block re-engagement',()=>{
  for(const [op,args] of [['keys',[['KeyW'],true]],['keys',[['KeyQ'],true]],['steer',[0,.02]],
    ['steer',[0,0,.01]],['align',[]],['drive',[]],['damper',[]],['throttle',[-1]],['leave',[]]]){
    const clock=new FlightClock(copy(departure()),0)
    const f=clock.flight
    clock.apply({op:'warp',args:[],now:0})
    clock.apply({op:'keys',args:[[],true],now:0})
    assert.equal(f.autopilot.warp,2)
    clock.apply({op,args,now:0})
    assert.equal(f.autopilot,null,op)
    if(op==='keys'){
      clock.apply({op:'autopilot',args:[],now:0})
      assert.equal(f.autopilot,null)
      clock.apply({op:'keys',args:[[],true],now:0})
      clock.apply({op:'autopilot',args:[],now:0})
      assert.equal(f.autopilot.warp,1)
    }
  }
})

// Drive an event on a specified substep to test clock boundaries independent
// of the route planner and the exact moment of its next braking decision.
function sampleClock(){
  const f=new Flight(undefined,'heavy')
  f.started=true
  f.autopilot={rate:64,warp:64,limit:64,waypoint:new Vector3(1,2,3)}
  const clock=new FlightClock(copy(f),0)
  const b=clock.flight
  assert.equal(b.autopilot.waypoint.lengthSq(),14)
  b.advance=(_,dt)=>{assert.equal(dt,stepSize);b.time+=dt}
  return clock
}

test('a lower limit, arrival, hazard, cancellation or result interrupts the active batch',()=>{
  for(const interrupt of [f=>f.autopilot.limit=4,f=>f.arrival=1,f=>f.field=.1,
    f=>f.autopilot=null,f=>f.result='impact']){
    const clock=sampleClock(),f=clock.flight,step=f.advance
    let n=0
    f.advance=(k,dt)=>{
      step(k,dt)
      if(++n===7)interrupt(f)
    }
    clock.advanceTo(tick)
    assert.equal(n,7)
    clock.advanceTo(2*tick)
    assert.equal(n,f.result?7:f.autopilot?.limit===4?11:8)
  }
})

test('fast descent yields to the atmospheric clock, fast tangential flight can still warp',()=>{
  const clock=sampleClock(),f=clock.flight
  const height=(f.world.eq+atmospheres.earth.top+22)*1000
  f.p.copy(f.world.up).multiplyScalar(height).sub(f.world.radial)
  f.v.copy(f.world.up).multiplyScalar(-10000)
  clock.advanceTo(tick)
  assert.equal(f.autopilot.rate,1)
  f.v.copy(f.world.axis).multiplyScalar(10000)
  clock.advanceTo(2*tick)
  assert.equal(f.autopilot.rate,16)
})

test('a late warp frame bounds solver work without skipping any time debt',()=>{
  const clock=sampleClock()
  assert.ok(clock.advanceTo(2000)>0)
  while(clock.advanceTo(2000)>0){}
  assert.equal(clock.ticks,240)
  assert.equal(Math.round(clock.flight.time/stepSize),240*16)
})

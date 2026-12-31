import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {fieldAcceleration,fieldCapacity,ringState,ringCrossing,polarAxis,division} from '../src/cruise.js'
import {codes,travel} from './inputs.mjs'

function run(f,n,...keys){
  const held=new Set(keys)
  for(let i=0;i<n;i++)f.advance(held)
}
function sortie(){
  const f=new Flight(undefined,'falcon')
  f.startTrial()
  f.started=true
  return f
}

test('normal Earth departure and manual gate transfer reach the division within 120 seconds',()=>{
  const f=new Flight(undefined,'falcon')
  assert.ok(f.fast&&f.setRoute('saturn'))
  f.started=true
  f.helm.step(-1)
  for(const [n,down] of travel['earth-hole'])run(f,n,...[...down].map(c=>codes[c]))
  assert.equal(f.transits,1)
  assert.equal(f.arrival,0)
  assert.ok(f.exited>0)
  assert.ok(f.designate('ring'))
  assert.ok(f.distance>39e6&&f.distance<41e6)
  // A fixed input tape. No flight state is used to steer, throttle or brake.
  run(f,49,'ArrowRight','ArrowDown')
  run(f,102,'ArrowDown')
  run(f,203)
  f.helm.step(1)
  assert.ok(f.toggleDrive())
  run(f,6000,'KeyW')
  assert.ok(f.maxSpeed>799e3)
  run(f,6000,'KeyS')
  assert.equal(f.result,'')
  assert.equal(f.ringPass?.name,'卡西尼缝')
  assert.ok(f.ringPass.elapsed>94&&f.ringPass.elapsed<98)
  assert.ok(f.ringPass.radius>division.inner&&f.ringPass.radius<division.outer)
  assert.ok(f.speed<8000)
  assert.ok(f.charge>.59*fieldCapacity)
})

test('practice starts on the same gate, integrates true position and measures a swept crossing',()=>{
  const f=sortie()
  assert.ok(f.p.equals(f.world.exit))
  assert.ok(ringState(f).height>32e6)
  const orientation=f.q.clone()
  run(f,3000,'KeyW')
  const v=f.speed
  assert.ok(Math.abs(v-400024)<25)
  const left=f.charge
  run(f,10600)
  assert.equal(f.result,'')
  assert.ok(f.ringPass.elapsed>111&&f.ringPass.elapsed<112)
  assert.equal(f.ringPass.name,'卡西尼缝')
  assert.equal(f.charge,left)
  assert.ok(f.q.angleTo(orientation)<1e-6)
  assert.ok(ringState(f).height<0)
  const p=f.p.clone().add(f.world.radial).applyAxisAngle(f.world.axis,f.world.rate*f.orbitTime)
    .applyMatrix3(f.world.frame)
  assert.ok(Math.abs(p.y-ringState(f).height)<1e-5)
  assert.ok(Math.abs(Math.hypot(p.x,p.z)-ringState(f).radius)<1e-5)
})
test('a full field burn, coast and reverse use a bounded budget without chemical propellant',()=>{
  const f=sortie()
  const fuel=f.fuel
  run(f,6000,'KeyW')
  assert.ok(Math.abs(f.stopDistance-20e6)<5000)
  assert.ok(Math.abs(fieldCapacity-f.charge-50*fieldAcceleration)<.001)
  run(f,6000,'KeyS')
  assert.equal(f.fuel,fuel)
  assert.ok(f.ringPass.elapsed>93&&f.ringPass.elapsed<94)
  assert.ok(f.ringPass.speed>98e3&&f.ringPass.speed<102e3)
  const charge=f.charge
  run(f,240)
  assert.equal(f.charge,charge)
  f.charge=1
  run(f,1,'KeyW')
  assert.equal(f.charge,0)
  run(f,1,'KeyW')
  assert.equal(f.power,0)
  assert.ok(f.toggleDrive())
  assert.equal(f.extended,true)
  run(f,60,'KeyW')
  assert.ok(f.fuel<fuel&&f.charge===0)
  assert.equal(f.result,'')
  f.reset()
  assert.equal(f.charge,fieldCapacity)
  assert.ok(!f.cruise&&!f.trial&&!f.ringPass)
})
test('the crossing plane labels the actual band and never substitutes for 3D ice collisions',()=>{
  for(const [radius,expected] of [[112e6,'B 环'],[125e6,'A 环'],[119.9e6,'卡西尼缝'],[145e6,'']]){
    const f=sortie()
    const axis=polarAxis(f.world,0)
    const p=f.world.radial.clone().projectOnPlane(axis).setLength(radius).sub(f.world.radial)
    const prior=p.clone().addScaledVector(axis,3600)
    f.p.copy(p).addScaledVector(axis,-3200)
    f.time=f.orbitTime=stepSize
    ringCrossing(f,prior,stepSize)
    assert.equal(f.ringPass?.name||f.result,expected)
  }
})
test('new and legacy drive envelopes, surface impacts and fast hardware collisions',()=>{
  const f=new Flight(undefined,'falcon')
  assert.ok(f.selectHull('transport'))
  assert.ok(!f.toggleDrive())
  assert.ok(f.selectHull('falcon'))
  f.body='hole'
  assert.ok(!f.toggleDrive())
  const h=sortie()
  h.p.copy(h.gate).add(new Vector3(h.aperture+29,0,540))
  h.v.set(0,0,-8e5)
  run(h,1)
  assert.equal(h.result,'gateImpact')
  const j=sortie()
  j.p.copy(j.world.radial).negate().add(new Vector3(1e6,2e6,3e6))
  run(j,1)
  assert.equal(j.result,'surfaceImpact')
  const k=sortie()
  k.p.set(0,0,350e6-1000)
  k.v.set(0,0,800000)
  run(k,120)
  assert.equal(k.result,'')
  assert.equal(k.body,'saturn')
  assert.ok(k.p.z>350e6)
})

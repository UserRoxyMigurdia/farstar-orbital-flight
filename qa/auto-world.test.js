import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight} from '../src/flight.js'
import {highOrbit,planetState,sphereRadius} from '../src/solar.js'
import {orbitState} from '../src/trajectory.js'
import {snapshot,restoreFlight} from '../src/sim-core.js'

const keys=new Set()
function fly(f,seconds){
  const phases=new Set()
  for(let i=0;i<seconds*120&&f.autopilot&&!f.result;i++){
    phases.add(f.autopilot.phase)
    f.advance(keys)
    assert.ok(!f.air)
  }
  assert.equal(f.result,'')
  return phases
}
function circular(f,id){
  assert.equal(f.body,id)
  assert.equal(f.autopilot,null)
  assert.equal(f.cruise,false)
  assert.match(f.message,/圆轨道/)
  const {pe,ap}=orbitState(f)
  assert.ok(Math.abs(pe-f.world.distance)<1000)
  assert.ok(Math.abs(ap-f.world.distance)<1000)
  assert.ok(f.charge>0&&f.charge<f.capacity)
  assert.equal(f.power,0)
}

test('the far trial runs pressure prep, burns, brakes and inserts at 420 km under normal gravity',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  assert.ok(f.toggleAutopilot())
  fly(f,149)
  assert.equal(f.helm.finalSeconds,1)
  assert.ok(f.helm.preparing&&!f.cruise)
  assert.equal(f.charge,f.capacity)
  const phases=fly(f,220)
  for(const phase of ['加速','制动','入轨'])assert.ok(phases.has(phase))
  assert.equal(f.helm.damage,0)
  circular(f,'earth')
})

test('late handover after the documented 75 s manual field burn can still finish in orbit',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  f.started=f.cruise=true
  const throttle=new Set(['KeyW'])
  for(let i=0;i<75*120;i++)f.advance(throttle)
  assert.ok(f.closing>5e6)
  assert.ok(f.toggleAutopilot())
  const phases=fly(f,240)
  assert.ok(phases.has('制动')||phases.has('紧急制动'))
  circular(f,'earth')
})

test('an oblique field handover sheds excess transverse speed and still captures a circular orbit',()=>{
  for(const radius of [430e6,6850e3]){
    const f=new Flight(undefined,'heavy')
    f.startFar()
    Object.assign(f,highOrbit('earth',0,radius))
    f.started=f.cruise=true
    f.v.z-=350000
    assert.ok(f.toggleAutopilot())
    const phases=fly(f,430)
    assert.ok(phases.has('相对制动')&&phases.has('入轨'))
    assert.equal(f.helm.damage,0)
    assert.ok(f.charge>f.capacity*.6)
    circular(f,'earth')
  }
})

test('a Mars course from the initial station clears Earth, crosses into the Sun frame and coasts',()=>{
  const f=new Flight(undefined,'heavy')
  assert.ok(f.setCourse('mars'))
  assert.ok(f.toggleAutopilot())
  const phases=fly(f,800)
  assert.equal(f.body,'sun')
  assert.equal(f.course,'mars')
  assert.equal(f.mark,'world')
  assert.equal(f.transits,0)
  assert.ok(phases.has('滑行')&&f.closing>2.4e7)
  assert.ok(Math.abs(f.closing-f.autopilot.speedCeiling)<20)
  assert.ok(f.charge>f.closing)
})

test('the approach follows a moving planet across a frame change and a simulation snapshot',()=>{
  const f=new Flight(undefined,'tower')
  f.body='sun'
  f.orbitTime=15103
  f.started=f.cruise=true
  const start=planetState('mars',f.orbitTime)
  f.p.copy(start.p).add(new Vector3(0,0,sphereRadius('mars')*1.01))
  f.v.copy(start.v).z-=1500000
  assert.ok(f.setCourse('mars'))
  assert.ok(f.toggleAutopilot())
  // Snapshot on insertion rather than at a fixed elapsed time. The drive
  // now brakes much later and has completed the old route by 320 s.
  for(let i=0;i<250&&f.autopilot&&!f.autopilot.orbitNormal;i++)fly(f,1)
  assert.ok(f.autopilot?.orbitNormal)
  assert.equal(f.body,'mars')
  const worker=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  fly(worker,120)
  circular(worker,'mars')
})

test('an insufficient field reserve ends the flight plan without spending the last charge',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  f.charge=1000
  assert.ok(f.toggleAutopilot())
  fly(f,1)
  assert.equal(f.autopilot,null)
  assert.match(f.message,/余量不足/)
  assert.equal(f.charge,1000)
  assert.equal(f.helm.preparing,false)
})

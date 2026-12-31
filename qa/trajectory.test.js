import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {orbitState,trajectory} from '../src/trajectory.js'
import {engine} from '../src/thrusters.js'
import {planetState,sphereRadius} from '../src/solar.js'
import {engineState,flightFeel} from '../src/flight-feel.js'
import {observationRate} from '../src/atmosphere.js'
import {mainBurn,trimBurns} from './transfer.js'

const V=(...args)=>new Vector3(...args)
function run(f,n,...codes){
  const keys=new Set(codes)
  for(let i=0;i<n&&!f.result;i++)f.advance(keys)
}
function near(x,y,tolerance){
  assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y)
}
function inertial(f,r,v){
  f.p.copy(r).sub(f.world.radial)
  f.v.copy(v).sub(V().crossVectors(f.world.omega,r))
}
function ready(){
  const f=new Flight(undefined,'heavy')
  f.startFar();f.toggleDrive()
  run(f,18000)
  return f
}
test('stationary in the local frame means a 420 km inertial orbit with a closed trace',()=>{
  const f=new Flight()
  f.p.setScalar(0)
  const before=structuredClone(f),plot=trajectory(f)
  assert.deepEqual(structuredClone(f),before)
  near(plot.pe,420000,.01);near(plot.ap,420000,.01)
  near(plot.tangent,7661,2);near(plot.delta,0,.001)
  near(plot.duration,5569.44,.02)
  const end=plot.points.at(-1)
  near(end.x,0,10);near(end.y,6791e3,1)
  f.v.copy(orbitState(f).side).multiplyScalar(240)
  const transfer=trajectory(f)
  near(transfer.pe,420000,.01)
  assert.ok(transfer.ap>1100e3&&transfer.events.apo)
  near(transfer.delta,240,.001)
})
test('live manual far-orbit burns meet the deadline, then radial and transverse trims close the orbit',()=>{
  const f=ready()
  run(f,9000,'KeyW')
  const read=trajectory(f)
  near(read.brake.wait,1.825,.008)
  near(read.brake.hold,75,.01)
  run(f,mainBurn-9000,'KeyW')
  const atIgnition=trajectory(f)
  assert.ok(atIgnition.brake.wait>=0&&atIgnition.brake.wait<stepSize)
  run(f,mainBurn/2,'KeyS')
  near(trajectory(f).brake.hold,38,.005)
  run(f,mainBurn/2,'KeyS')
  assert.ok(f.altitude>=420&&f.altitude<470)
  for(const burn of trimBurns)run(f,...burn)
  const inserted=trajectory(f)
  assert.ok(inserted.pe>420e3&&inserted.ap<422e3)
  assert.ok(inserted.delta<.2)
  assert.ok(!inserted.events.entry&&!inserted.brake)
})
test('entry prediction matches a no-thrust flight and remains separate from vacuum impact',()=>{
  const f=ready()
  run(f,9250,'KeyW')
  const {events,brake}=trajectory(f)
  assert.equal(brake.status,'late')
  assert.ok(events.entry.t<events.surface.t)
  assert.ok(Math.abs(events.entry.lat)<=90&&Math.abs(events.entry.lon)<=180)
  const t=f.time,coast=new Set()
  for(let i=0;i<6200&&!f.air&&!f.result;i++)f.advance(coast,stepSize*observationRate(f,stepSize))
  assert.ok(f.air)
  near(f.time-t,events.entry.t,.015)
  const inside=trajectory(f)
  assert.ok(inside.inside&&!inside.events.entry)
})
test('a radial Mercury descent intersects the solid ellipsoid without a spurious atmosphere',()=>{
  const f=new Flight()
  f.body='mercury';f.started=true
  inertial(f,V(0,1,0).setLength(f.world.eq*1000+50000),V(0,-7500,0))
  const a=trajectory(f)
  assert.ok(a.events.surface&&!a.events.entry)
  run(f,2000)
  assert.equal(f.result,'surfaceImpact')
  near(f.time,a.events.surface.t,.012)
})
test('Jupiter hyperbola bends by 60 degrees and exchanges heliocentric energy without propulsion',()=>{
  const f=new Flight()
  f.body='jupiter'
  const angle=-1.6,p=450e6,c=Math.cos(angle),s=Math.sin(angle)
  inertial(f,V(c,s,0).setLength(p/(1+2*c)),V(-s,2+c,0).multiplyScalar(Math.sqrt(f.world.mu/p)))
  const plot=trajectory(f)
  assert.ok(plot.escape&&plot.events.peri&&plot.events.exit)
  assert.equal(plot.ap,null)
  near(plot.assist.deflection,60,1e-6)
  assert.ok(plot.assist.gain>3000)
  near(Math.hypot(plot.events.peri.x,plot.events.peri.y),150e6,170)
})
test('solar forecast intercepts the moving Earth and stops at the actual patch boundary',()=>{
  const f=new Flight()
  f.body='sun'
  const {p,v}=planetState('earth',0)
  f.p.copy(p);f.p.x+=sphereRadius('earth')*1.3
  f.v.copy(v);f.v.x-=30000
  const {events}=trajectory(f)
  assert.equal(events.encounter.name,'地球')
  near(events.encounter.t,9554,2)
  f.body='hole'
  assert.equal(trajectory(f),null)
})

test('valves stage separately on industrial hulls, a release or reversal resets that channel',()=>{
  const outputs=new Set()
  for(const hull of ['heavy','tower','cargo','halo']){
    const f=new Flight(undefined,hull)
    f.started=true
    run(f,15,'KeyW');assert.equal(engineState(f).stage,'点火')
    run(f,75,'KeyW');assert.equal(engineState(f).stage,'推力建立')
    outputs.add(engineState(f).load.toFixed(3))
    run(f,100,'KeyW');near(engineState(f).load,1,.0001)
    run(f,1,'KeyS');near(engineState(f).load,.18*engine(f).reverse/engine(f).forward,.001)
    run(f,1);assert.equal(engineState(f).stage,'滑行')
  }
  assert.equal(outputs.size,4)
})
test('acceleration moves the seat and loads the hull, but no camera state can steer or create thrust',()=>{
  const f=ready(),rig=flightFeel(),quiet=flightFeel(true)
  run(f,980,'KeyW')
  const before=structuredClone(f)
  for(let i=0;i<120;i++)rig.update(f,1/60)
  assert.ok(rig.state.offset.z>.01&&rig.state.edge>.35&&rig.state.resonance>0)
  assert.equal(quiet.update(f,.1).offset.length(),0)
  assert.deepEqual(structuredClone(f),before)
  run(f,1)
  for(let i=0;i<180;i++)rig.update(f,1/60)
  assert.ok(rig.state.offset.length()<1e-5&&rig.state.edge<.001)
  assert.ok(f.speed>0)
  run(f,980,'KeyS')
  for(let i=0;i<60;i++)rig.update(f,1/60)
  assert.ok(rig.state.offset.z<-.01)
})

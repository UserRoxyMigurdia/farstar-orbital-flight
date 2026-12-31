import assert from 'node:assert/strict'
import test from 'node:test'
import {Flight,stepSize} from '../src/flight.js'
import {fleet} from '../src/harbor.js'
import {instrument} from '../src/instruments.js'
import {engine} from '../src/thrusters.js'

const none=new Set()
function station(hull='heavy'){
  const f=new Flight(undefined,hull)
  f.started=true
  assert.ok(f.designate('port'))
  return f
}
function run(f,n,...keys){
  const input=new Set(keys)
  for(let i=0;i<n&&!f.result;i++)f.advance(input)
}

test('every ship can coast from launch to a velocity match, then lock by hand',()=>{
  for(const hull of Object.keys(fleet)){
    const f=station(hull)
    if(f.sail)f.toggleDrive()
    run(f,360,'KeyW')
    assert.ok(f.speed>6)
    const coastFuel=f.fuel
    run(f,60)
    assert.equal(f.dockMode,'lateral',hull)
    let ignition=0
    for(let i=0;i<230*120&&!f.result;i++){
      f.advance(none)
      if(!f.matching)continue
      if(!ignition)ignition=f.p.z
      if(f.speed<1e-5)break
    }
    assert.ok(ignition>f.dockMax,hull)
    assert.ok(f.speed<1e-5&&f.fuel<coastFuel,hull)
    assert.ok(f.distance>=f.dockMin&&f.distance<=f.dockMax,hull)
    const position=f.p.clone(),fuel=f.fuel
    run(f,720)
    assert.equal(f.result,'',hull)
    assert.equal(f.link,0)
    assert.ok(f.p.distanceTo(position)<.001&&f.fuel<=fuel)
    assert.equal(instrument(f).issue,'',hull)
    run(f,245,f.heavy?'Enter':'Space')
    assert.equal(f.result,'docked',hull)
    assert.ok(f.undock())
    run(f,120,'KeyS')
    run(f,120)
    assert.ok(!f.matching&&f.speed>1&&f.power===0,hull)
  }
})

test('matching uses limited body jets, propellant and all three axes, without correcting position or attitude',()=>{
  const f=station()
  f.p.set(8,2,43)
  f.v.set(1.6,-.8,-5.3)
  f.q.setFromAxisAngle(f.p.clone().set(0,1,0),.45)
  // An identical coasting hull pays the same attitude-damper cost.
  const reference=station()
  reference.designate('gate')
  reference.p.copy(f.p);reference.v.copy(f.v);reference.q.copy(f.q)
  const q=f.q.clone(),v=f.v.clone()
  reference.advance(none)
  f.advance(none)
  assert.ok(f.matching&&f.burn.x<0&&f.burn.y>0&&f.burn.z>0)
  const spec=engine(f)
  const cost=f.burn.manhattanLength()*spec.forward*stepSize/spec.exhaust
  assert.ok(Math.abs(reference.fuel-f.fuel-cost)<1e-9)
  const peak=Math.hypot(spec.reverse,spec.lateral,spec.lateral)/f.mass
  assert.ok(f.v.distanceTo(v)<peak*stepSize+.0001&&f.speed>5)
  run(f,600,'Enter')
  assert.ok(f.speed<1e-6&&f.q.angleTo(q)<1e-6)
  assert.ok(f.p.x>8&&f.p.y<2&&f.p.z<43)
  assert.equal(f.result,'')
  assert.equal(f.link,0)
  run(f,32,'KeyA')
  assert.ok(f.v.x<-.1&&!f.matching)
  run(f,120)
  assert.ok(f.matching&&f.speed<1e-6)
})

test('Space can brake early, respects the throttle and stops firing on release or target change',()=>{
  const f=station()
  f.p.set(24,5,490)
  f.v.set(0,0,-12)
  f.helm.step(-1)
  run(f,120,'Space')
  assert.ok(f.matching&&f.speed>6.8&&f.speed<7)
  run(f,20)
  assert.ok(f.power===0&&!f.matching)
  run(f,30,'Space','KeyW')
  assert.ok(!f.matching&&f.burn.z<0)
  run(f,10,'Space')
  assert.ok(f.matching&&f.burn.z>0)
  assert.ok(f.designate('gate'))
  const fuel=f.fuel
  run(f,30,'Space')
  assert.ok(!f.matching&&f.power===0&&f.fuel===fuel)
})

test('high drive, distant targets and nonstation operations keep inertial flight',()=>{
  for(const mode of ['far','cruise','preparing','probe','other world']){
    const f=station()
    f.p.set(0,0,mode==='far'?2100:42)
    f.v.z=-2
    if(mode==='cruise')f.cruise=true
    if(mode==='preparing')f.toggleDrive()
    if(mode==='probe')f.designate('probe')
    if(mode==='other world'){f.body='mars';f.mark='gate';f.p.z=800}
    run(f,30,'Space')
    assert.ok(!f.canMatch&&!f.dockMode&&f.power===0&&f.speed>1.95,mode)
  }
})

test('too little fuel or too short a stopping distance cannot be rescued by matching',()=>{
  const f=station()
  f.p.z=44;f.v.z=-3;f.fuel=.01
  run(f,4)
  assert.equal(f.result,'fuel')
  assert.ok(f.speed>2.9&&f.fuel>=0)
  const g=station()
  g.p.z=60;g.v.z=-95
  run(g,120)
  assert.equal(g.result,'impact')
  assert.ok(g.impact.velocity.length()>85)
})

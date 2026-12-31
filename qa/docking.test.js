import assert from 'node:assert/strict'
import test from 'node:test'
import {Flight,stepSize} from '../src/flight.js'
import {fleet} from '../src/harbor.js'
import {instrument} from '../src/instruments.js'
import {startContract} from '../src/contracts.js'
import {engine} from '../src/thrusters.js'
import {elevatorTarget,supportElevator} from '../src/docking.js'
import {pilot,restoreFlight,snapshot} from '../src/sim-core.js'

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

test('One match command brakes all three axes on every ship without holding a key',()=>{
  for(const hull of Object.keys(fleet)){
    const f=new Flight(undefined,hull)
    f.v.set(8,-13,-23)
    const before=f.v.clone()
    assert.ok(pilot(f,'match',[true]))
    assert.ok(f.v.equals(before))
    run(f,1)
    assert.ok(f.velocityMatch&&f.relative.length()>20&&f.fuel<f.tank,hull)
    run(f,120*15)
    assert.ok(!f.result&&f.matching&&f.relative.length()<.005,hull)
    assert.ok(f.distance>500&&f.p.x>0&&f.p.y<0&&f.p.z<1500,hull)
    assert.ok(pilot(f,'match',[false]))
    assert.equal(f.velocityMatch,false)
    assert.ok(pilot(f,'match',[true]))
    run(f,30,'KeyW')
    assert.ok(!f.velocityMatch&&f.burn.z<0,hull)
  }
})

test('A matching ship can lock using the interaction key on every hull',()=>{
  for(const hull of Object.keys(fleet)){
    const f=station(hull)
    if(f.sail){f.rig.open=false;f.rig.spread=0}
    f.p.set(0,0,(f.dockMin+f.dockMax)/2)
    f.v.set(.1,.1,-.3)
    assert.ok(pilot(f,'match',[true]))
    run(f,120)
    assert.ok(f.velocityMatch&&!f.link&&f.speed<.005,hull)
    run(f,245,f.heavy?'Enter':'Space')
    assert.equal(f.result,'docked',hull)
    assert.equal(f.velocityMatch,false)
  }
})

test('Velocity matching holds moving reference frames through a worker snapshot',()=>{
  for(const mark of ['moon','qianfan','selene','shuangque','ring','pod']){
    const f=new Flight(undefined,'heavy')
    if(mark==='ring')f.startTrial(true)
    else if(mark==='pod')startContract(f,{kind:'rescue',body:'earth',range:325,offset:11},{})
    else {f.startFacility(mark);f.designate(mark)}
    f.v.x+=2;f.v.y-=7;f.v.z+=15
    assert.ok(pilot(f,'match',[true]))
    run(f,30)
    const copy=restoreFlight(new Flight(),structuredClone(snapshot(f)))
    run(copy,120*15)
    assert.ok(copy.velocityMatch&&copy.relative.length()<.005,mark)
    assert.ok(copy.speed>.05,mark)
    run(copy,120*10)
    assert.ok(copy.relative.length()<.005&&!copy.result,mark)
    if(mark!=='pod'){
      copy.designate('probe')
      assert.equal(copy.velocityMatch,false)
    }
  }
})

test('Matching can take over from cruise, respects the field interlock and leaves the pilot in control of heading',()=>{
  const f=new Flight(undefined,'heavy')
  f.designate('moon')
  f.toggleAutopilot()
  run(f,120*5)
  const elapsed=f.helm.elapsed
  assert.ok(elapsed>0)
  assert.ok(pilot(f,'match',[true]))
  assert.ok(!f.autopilot&&f.matchDrive&&f.helm.elapsed===elapsed)
  run(f,120*143)
  assert.ok(f.helm.preparing&&!f.cruise&&f.relative.length()>5000)
  run(f,120*18)
  assert.ok(f.cruise&&f.charge<f.capacity&&f.relative.length()<.005)
  pilot(f,'align',[])
  assert.ok(f.velocityMatch&&f.aligning)
  run(f,120)
  assert.ok(f.relative.length()<.005)
  f.reset()
  f.startMoon()
  assert.ok(!pilot(f,'match',[true])&&!f.velocityMatch)
})

test('the lock action alone never requests early braking, even on a light ship',()=>{
  for(const hull of ['heavy','keel']){
    const f=station(hull)
    f.p.set(24,5,490)
    f.v.set(0,0,-12)
    const action=f.heavy?'Enter':'Space'
    run(f,30,action)
    assert.ok(!f.matching&&f.power===0)
    assert.ok(pilot(f,'match',[true]))
    run(f,10)
    assert.ok(f.matching&&f.burn.z>0)
    assert.ok(f.designate('gate'))
    const fuel=f.fuel
    run(f,30,action)
    assert.ok(!f.matching&&f.power===0&&f.fuel===fuel)
  }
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

test('all nine ships complete both automatic locks without manual thrust or a lock key',()=>{
  for(const hull of Object.keys(fleet)){
    const stationShip=station(hull)
    assert.ok(stationShip.toggleAutopilot())
    run(stationShip,120*100)
    assert.equal(stationShip.result,'docked',hull)
    assert.ok(stationShip.speed<.005)
    const f=new Flight(undefined,hull)
    assert.ok(f.startFacility('shuangque'))
    assert.ok(f.toggleAutopilot())
    let locked=0
    for(let i=0;i<120*210&&f.autopilot;i++){
      f.advance(none)
      if(f.autopilot?.latch>0)locked++
    }
    assert.equal(f.moored?.id,'shuangque',hull)
    assert.ok(locked>=239)
    assert.ok(!f.cruise&&!f.helm.recovery&&!f.autopilot&&!f.result)
    assert.ok(f.p.distanceTo(elevatorTarget(f,f.moored.side).p)<1e-6)
    assert.ok(f.power===0&&f.relative.length()===0&&f.fuel<f.tank)
  }
})

test('docked ship stays attached across a worker snapshot and time-compressed round trip',()=>{
  const f=new Flight(undefined,'tower')
  f.moored={id:'shuangque',side:-1};f.started=true
  supportElevator(f)
  const next=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  next.orbitTime=next.time=259200
  supportElevator(next)
  assert.ok(next.p.distanceTo(f.p)>1e6)
  run(next,600,'KeyW')
  const expected=elevatorTarget(next,-1)
  assert.ok(next.p.distanceTo(expected.p)<1e-6&&next.q.angleTo(expected.q)<1e-6)
  assert.equal(next.fuel,next.tank)
  assert.ok(!next.toggleDrive()&&!next.toggleAlign())
  assert.ok(pilot(next,'depart',[]))
  assert.ok(!pilot(next,'depart',[]))
  assert.equal(next.moored,null)
  assert.ok(Math.abs(next.v.distanceTo(expected.v)-2)<1e-6)
  run(next,240)
  assert.ok(next.p.distanceTo(elevatorTarget(next,-1).p)>3.9)
  assert.equal(next.result,'')
})

test('cruise releases the clamp, clears the cables and returns to the home port from either side',()=>{
  for(const [side,t,manual] of [[1,43200,false],[-1,259200,false],[1,110000,true]]){
    const f=new Flight(undefined,'tower')
    f.moored={id:'shuangque',side}
    f.orbitTime=t
    f.started=true
    supportElevator(f)
    if(manual){
      assert.ok(pilot(f,'depart',[]))
      run(f,120)
    }
    f.designate('port')
    assert.ok(f.toggleAutopilot())
    run(f,120*60)
    assert.equal(!!f.moored,!manual)
    assert.ok(f.helm.preparing)
    run(f,120*900)
    assert.equal(f.moored,null)
    assert.equal(f.result,'docked',side)
  }
})

test('manual takeover cancels an automatic lock before either port captures the ship',()=>{
  for(const elevator of [true,false]){
    const f=station()
    if(elevator){
      f.reset()
      f.startFacility('shuangque')
    }
    assert.ok(f.toggleAutopilot())
    for(let i=0;i<220*120&&f.autopilot?.phase!=='对接锁紧';i++)f.advance(none)
    assert.equal(f.autopilot?.phase,'对接锁紧')
    run(f,60)
    run(f,10,'KeyS')
    run(f,300)
    assert.ok(!f.autopilot&&!f.moored&&!f.result)
    assert.equal(f.link,0)
  }
})

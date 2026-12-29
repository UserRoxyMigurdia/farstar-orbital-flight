import assert from 'node:assert/strict'
import test from 'node:test'
import {Flight,stepSize,radial,omega,mu,stationFrame,passageSeconds} from '../src/flight.js'
import {Vector3,Euler} from 'three'
const run=(f,duration,...codes)=>{
  const keys=new Set(codes)
  for(let i=0;i<Math.round(duration/stepSize)&&!f.result;i++)f.advance(keys)
}
const launch=()=>{const f=new Flight();f.started=true;return f}
test('the orbit moves before launch without changing propellant or mission time',()=>{
  const f=new Flight(),fuel=f.fuel
  run(f,18)
  assert.ok(Math.abs(f.orbitTime-18)<1e-7)
  assert.equal(f.time,0)
  assert.equal(f.fuel,fuel)
  assert.equal(f.distance,1500)
  f.engage()
  run(f,75)
  assert.equal(f.result,'docked')
})
test('fixed upper arrays and lower radiators share the tilted habitat frame',()=>{
  const {tilt,roll,depth}=stationFrame
  for(const local of [[145,271,0],[-96,-220,0]]){
    const f=launch()
    f.p.set(...local).applyEuler(new Euler(tilt,0,roll,'ZXY'))
    f.p.z-=depth
    run(f,.1)
    assert.equal(f.result,'impact')
  }
})
test('coasting conserves specific energy in the inertial frame',()=>{
 const f=launch()
 f.v.set(3,1,-4)
 const energy=()=>{
   const r=radial.clone().add(f.p)
   const v=new Vector3().crossVectors(omega,r).add(f.v)
   return .5*v.lengthSq()-mu/r.length()
 }
 const e0=energy(),m=f.fuel
 run(f,100)
 assert.ok(Math.abs(energy()-e0)<.001)
 assert.equal(m,f.fuel)
 assert.ok(f.speed>3)
})
test('thrust consumes propellant, release coasts and braking stops relative motion',()=>{
 const f=launch()
 run(f,5,'KeyW')
 assert.ok(f.speed>34&&f.speed<36)
 const m=f.fuel,v=f.speed
 run(f,3)
 assert.ok(m<2400)
 assert.equal(m,f.fuel)
 assert.ok(Math.abs(f.speed-v)<.1)
 run(f,5,'Space')
 assert.ok(f.speed<.01&&f.fuel<m)
})
test('manual approach and braking can reach the capture volume',()=>{
 const f=launch()
 while(f.distance>f.safeDistance+4&&f.time<60)run(f,.025,'KeyW')
 run(f,15,'Space')
 assert.equal(f.result,'docked')
 assert.ok(f.speed<=3&&f.distance<=30)
})
test('automated rendezvous, from initial position and after a lateral burn',()=>{
 for(const change of [false,true]){
   const f=launch()
   if(change)run(f,4,'KeyA','KeyE')
   f.engage()
   run(f,80)
   assert.equal(f.result,'docked')
   assert.ok(f.speed<=3&&f.distance<=30&&f.fuel>0)
 }
})
test('manual commands disengage the flight controller',()=>{
 const f=launch()
 f.engage()
 run(f,1)
 run(f,.1,'KeyQ')
 assert.equal(f.auto,false)
 assert.ok(f.v.y<0)
})
test('high-speed collision with main hub and panel',()=>{
 const f=launch()
 f.p.set(0,0,50);f.v.z=-18
 run(f,3)
 assert.equal(f.result,'impact')
 f.reset()
 f.started=true;f.p.set(80,12,-39);f.v.z=-40
 run(f,3)
 assert.equal(f.result,'impact')
})
test('propellant depletion and leaving the operating area end the flight',()=>{
 const f=launch()
 f.fuel=.01
 run(f,1,'KeyW')
 assert.ok(f.fuel>=0)
 assert.equal(f.result,'fuel')
 f.reset()
 f.started=true;f.p.z=11999;f.v.z=10
 run(f,1)
 assert.equal(f.result,'away')
 f.reset();assert.equal(f.result,'');assert.equal(f.fuel,2400)
})

test('gate guidance goes both ways without resetting the flight and can still dock',()=>{
  const f=launch()
  f.jump();run(f,6)
  assert.ok(f.jumping)
  run(f,17)
  assert.ok(f.deep&&!f.jumping)
  assert.equal(f.transits,1)
  const fuel=f.fuel,time=f.time
  run(f,4,'KeyD')
  assert.ok(f.fuel<fuel&&f.p.x>1)
  f.jump();run(f,16)
  assert.equal(f.transits,2)
  assert.ok(!f.deep&&!f.result&&f.time>time&&f.fuel<fuel)
  f.engage();run(f,75)
  assert.equal(f.result,'docked')
  f.reset();assert.ok(!f.deep&&!f.transits&&!f.jumping)
})
test('coasting manually through the clear aperture enters the observation orbit',()=>{
  const f=launch()
  f.p.copy(f.gate).addScaledVector(f.normal,60)
  f.v.copy(f.normal).multiplyScalar(-35)
  run(f,3)
  assert.equal(f.result,'')
  assert.equal(f.deep,true)
  assert.equal(f.transits,1)
  assert.ok(!f.auto&&f.speed>0)
})
test('striking the gate frame ends the flight while passing outside does not',()=>{
  for(const radius of [125,180]){
    const f=launch()
    f.p.copy(f.gate).addScaledVector(f.normal,60)
    f.p.addScaledVector(new Vector3().crossVectors(f.normal,new Vector3(0,1,0)).normalize(),radius)
    f.v.copy(f.normal).multiplyScalar(-38)
    run(f,4)
    assert.equal(f.result,radius===125?'gateImpact':'')
    assert.ok(!f.deep)
  }
})
test('control input and the gate command can both cancel approach',()=>{
  const f=launch()
  f.jump();run(f,.5);f.jump()
  assert.ok(!f.jumping&&!f.auto)
  f.jump();run(f,.5);run(f,.1,'Space')
  assert.ok(!f.jumping&&!f.auto)
})


test('the passage builds only for a projected transit, not a flyby or a hold',()=>{
  const f=launch()
  f.p.copy(f.gate).addScaledVector(f.normal,15)
  run(f,.05,'Space')
  assert.equal(f.field,0)
  const lateral=new Vector3().crossVectors(f.normal,new Vector3(0,1,0)).normalize()
  f.p.addScaledVector(lateral,96)
  f.v.copy(f.normal).multiplyScalar(-30).addScaledVector(lateral,62)
  run(f,.05)
  assert.equal(f.field,0)
  f.p.copy(f.gate).addScaledVector(f.normal,15)
  f.v.copy(f.normal).multiplyScalar(-30)
  run(f,.05)
  assert.ok(f.field>0)
})
test('exit remains behind the pilot and the approach and exit clocks meet',()=>{
  const f=launch(),keys=new Set()
  for(let trip=0;trip<2;trip++){
    f.jump()
    let prior
    for(let n=0;n<3600&&f.transits===trip;n++){
      prior=f.passageTime
      f.advance(keys)
    }
    assert.equal(f.transits,trip+1)
    assert.ok(prior<0&&prior>=-stepSize)
    assert.equal(f.passageTime,0)
    assert.ok(f.p.clone().sub(f.gate).dot(f.v)>0)
    assert.ok(f.departure.motion.length()>0)
    run(f,passageSeconds+.1)
    assert.equal(f.arrival,0)
  }
})
test('all six thrust axes support fine and boosted commands independently',()=>{
  for(const [key,axis,sign] of [['KeyW','z',-1],['KeyS','z',1],['KeyA','x',-1],['KeyD','x',1],['KeyE','y',1],['KeyQ','y',-1]]){
    const thrust=(...m)=>{
      const f=launch()
      run(f,stepSize,key,...m)
      return f.burn[axis]*sign
    }
    const base=thrust()
    assert.ok(base>0&&thrust('ShiftRight')>base)
    assert.ok(Math.abs(thrust('KeyZ','ShiftLeft')-base*.15)<1e-6)
  }
})
test('simultaneous jets spend propellant per bank without turning the ship',()=>{
  const f=launch()
  run(f,1,'KeyD','KeyE','KeyW')
  assert.ok(f.burn.x>.4&&f.burn.y>.4&&f.burn.z<-.9)
  assert.ok(Math.abs(2400-f.fuel-179000/4340)<.001)
  assert.equal(f.yaw,0)
  assert.equal(f.pitch,0)
  run(f,.1,'ArrowLeft','KeyZ')
  assert.ok(Math.abs(f.aimYaw-.0144)<1e-6)
})

function flyUntil(f,done){
  const keys=new Set()
  for(let n=0;n<60/stepSize&&!f.result&&!done();n++)f.advance(keys)
  assert.equal(f.result,'')
  assert.ok(done(),'guidance timed out')
}
function observationOrbit(){
  const f=launch()
  f.jump()
  flyUntil(f,()=>f.deep&&!f.arrival)
  return f
}
function visit(f,id){
  f.inspect(id)
  assert.ok(f.auto&&f.survey.id===id)
  flyUntil(f,()=>f.survey.hold)
  assert.ok(f.speed<.1&&f.p.distanceTo(f.survey.point)<.1)
}
test('each survey site is reachable from the gate and supports a guided return',()=>{
  for(const id of [1,2,3]){
    const f=observationOrbit()
    visit(f,id)
    if(id===3)run(f,3)
    f.jump()
    flyUntil(f,()=>!f.deep&&!f.arrival)
    assert.equal(f.transits,2)
    assert.equal(f.survey.id,0)
    assert.equal(f.survey.ready,id===3)
  }
})
test('47 s relay acknowledgements fail on the antenna axis and recover off axis',()=>{
  const f=observationOrbit(),s=f.survey
  let previous
  for(const id of [1,2,1]){
    visit(f,id)
    assert.equal(s.blocked,id===2)
    run(f,s.until+2.5)
    assert.equal(s.returned,null)
    run(f,.2)
    assert.equal(s.returned,id!==2)
    if(previous)assert.ok(Math.abs(s.elapsed-previous-47)<stepSize)
    previous=s.elapsed
  }
})
test('manual thrust interrupts the 04 optical transfer and restart erases recovered data',()=>{
  const f=observationOrbit()
  f.inspect(3)
  flyUntil(f,()=>f.survey.download>.2)
  run(f,.4,'KeyE')
  assert.ok(!f.auto&&!f.survey.hold)
  assert.equal(f.survey.download,0)
  visit(f,3)
  run(f,3)
  assert.ok(f.survey.ready)
  f.reset()
  assert.equal(f.survey.download,0)
  assert.equal(f.survey.elapsed,0)
  assert.equal(f.survey.returned,null)
  assert.equal(f.survey.id,0)
})
test('manual steering cancels accelerated waiting and releases position hold',()=>{
  const f=observationOrbit()
  visit(f,1)
  f.inspect(1)
  assert.equal(f.timeScale,8)
  run(f,.1,'ArrowLeft')
  assert.ok(!f.auto&&!f.survey.wait&&!f.survey.hold)
  assert.equal(f.timeScale,1)
})

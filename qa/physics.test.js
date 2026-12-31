import {codes,direct,campaign} from './inputs.mjs'
import {sites,beam,wreck} from '../src/survey.js'
import {required} from '../src/research.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import {Flight,stepSize,radial,omega,mu,stationFrame,passageSeconds} from '../src/flight.js'
import {Vector3,Euler} from 'three'
const run=(f,duration,...codes)=>{
  const keys=new Set(codes)
  for(let i=0;i<Math.round(duration/stepSize)&&!f.result;i++)f.advance(keys)
}
const launch=()=>{const f=new Flight(undefined,'transport');f.started=true;return f}
test('long range refit increases propellant while preserving launch mass for all nine hulls',()=>{
  for(const [hull,tank,mass] of [
    ['keel',3600,13000],['transport',3600,13000],['falcon',3600,13000],
    ['heavy',33000,127000],['sail',3150,10300],['torch',24000,80000],
    ['tower',45000,171000],['cargo',73500,288000],['halo',38250,143500]
  ]){
    const f=new Flight(undefined,hull)
    assert.equal(f.tank,tank,hull)
    assert.equal(f.mass,mass,hull)
    if(f.fast)assert.equal(f.charge,f.heavy?56e6:8e6,hull)
    f.started=true
    run(f,2,'KeyW')
    assert.ok(f.fuel<tank&&f.fuel>0,hull)
    assert.ok(Math.abs(f.mass-mass+tank-f.fuel)<1e-8,hull)
    f.reset()
    assert.equal(f.fuel,tank,hull)
  }
})
test('higher conventional flow across all nine ships preserves absolute fine thrust on each axis',()=>{
  // Pre-refit kN. Derive actual force from acceleration and midpoint mass,
  // independently of controller output, nozzle animation and flight HUD.
  for(const [hull,aft,fore,side] of [
    ['keel',91,65,22],['transport',91,65,44],['falcon',91,65,44],
    ['heavy',1140,810,312],['sail',42,26,12.5],['torch',184,107,62],
    ['tower',1450,995,361],['cargo',1620,1210,536],['halo',1080,807,322]
  ]){
    const f=new Flight(undefined,hull)
    for(const [key,old] of [['KeyW',aft],['KeyS',fore],['KeyA',side],['KeyD',side],
      [f.heavy?'ShiftLeft':'KeyE',side],[f.heavy?'ControlLeft':'KeyQ',side]]){
      f.reset()
      f.started=true
      run(f,1.6,key) // include the complete heavy hull valve ramp
      const check=(ratio,...modifiers)=>{
        const fuel=f.fuel
        run(f,stepSize,key,...modifiers)
        const force=f.helm.acceleration*(f.mass+(fuel-f.fuel)/2)
        assert.ok(Math.abs(force-1000*old*ratio)<.001,hull+' '+key)
        assert.ok(f.fuel<fuel&&f.charge===f.capacity)
      }
      check(f.heavy?1.6:2)
      check(f.heavy?.12:.15,'KeyZ')
      f.helm.step(-1)
      check(f.heavy?.8:1)
    }
  }
})
test('the orbit moves before launch without changing propellant or mission time',()=>{
  const f=new Flight(undefined,'transport'),fuel=f.fuel
  run(f,18)
  assert.ok(Math.abs(f.orbitTime-18)<1e-7)
  assert.equal(f.time,0)
  assert.equal(f.fuel,fuel)
  assert.equal(f.mark,'gate')
  assert.equal(f.distance,f.p.distanceTo(f.gate))
  assert.equal(f.p.length(),1500)
  assert.equal(f.result,'')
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
test('Space never brakes a ship coasting with the gate selected',()=>{
 const f=launch()
 run(f,5,'KeyW')
 assert.ok(f.speed>70&&f.speed<71)
 const m=f.fuel,v=f.speed
 run(f,4,'Space')
 assert.equal(f.fuel,m)
 assert.ok(Math.abs(f.speed-v)<.1)
 run(f,3,'KeyS')
 assert.ok(f.speed<41&&f.speed>39&&f.fuel<m)
})
test('changing targets and routes off the approach path does not apply thrust',()=>{
  for(const body of ['earth','mars','hole']){
    const subject=launch(),reference=launch()
    for(const f of [subject,reference]){
      f.body=body;f.p.set(200,200,1500)
      run(f,2,'KeyA','KeyW')
    }
    for(const target of ['gate','probe','port','axis','relay','wreck']){
      subject.designate(target)
      run(subject,1)
      run(reference,1)
    }
    assert.ok(subject.setRoute('saturn'))
    run(subject,6);run(reference,6)
    for(const field of ['p','v','q','fuel','time','body'])assert.deepEqual(subject[field],reference[field])
  }
})
test('station lock needs a held command, front alignment, low drift and axial clearance',()=>{
  const f=launch()
  f.designate('port')
  f.p.z=20
  run(f,10)
  assert.equal(f.result,'')
  run(f,1.8,'Space')
  assert.ok(f.link>.85)
  run(f,.1)
  assert.equal(f.link,0)
  f.p.x=6;run(f,2.2,'Space')
  assert.equal(f.result,'')
  f.p.x=0;f.v.z=-2;run(f,2.1,'Space')
  assert.equal(f.result,'')
  f.v.setScalar(0);run(f,.45,'ArrowLeft')
  run(f,2.3,'Space')
  assert.equal(f.result,'')
  f.reset()
  f.started=true;f.p.z=22
  run(f,3,'Space')
  assert.equal(f.result,'')
  f.designate('port')
  run(f,2.1,'Space')
  assert.equal(f.result,'docked')
  assert.ok(f.undock())
  assert.equal(f.result,'')
  assert.equal(f.fuelPercent,100)
})
test('a recorded sequence can burn, coast, counter-thrust and dock from spawn',()=>{
 const f=launch()
 f.designate('port')
 f.helm.step(-1) // Replay the original 91 kN burn at half of the new rating.
 replay(f,direct)
 assert.equal(f.result,'docked')
 assert.ok(f.speed<.5&&f.distance<=30)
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
test('propellant depletion ends flight but coasting beyond 12 km from the station is safe',()=>{
 const f=launch()
 f.fuel=.01
 run(f,1,'KeyW')
 assert.ok(f.fuel>=0)
 assert.equal(f.result,'fuel')
 f.reset()
 f.started=true;f.p.z=11999;f.v.z=10
 run(f,1)
 assert.equal(f.result,'')
 assert.equal(f.body,'earth')
 assert.ok(f.p.z>12000)
 f.reset();assert.equal(f.result,'');assert.equal(f.fuel,3600)
})

test('coasting manually through the clear aperture enters the observation orbit',()=>{
  const f=launch()
  f.p.copy(f.gate).addScaledVector(f.normal,60)
  f.v.copy(f.normal).multiplyScalar(-35)
  run(f,3)
  assert.equal(f.result,'')
  assert.equal(f.deep,true)
  assert.equal(f.transits,1)
  assert.ok(f.speed>0)
})
test('striking the gate frame ends the flight while passing outside does not',()=>{
  for(const radius of [125,180]){
    const f=launch()
    f.p.copy(f.gate).addScaledVector(f.normal,60)
    f.p.addScaledVector(new Vector3().crossVectors(f.normal,new Vector3(0,1,0)).normalize(),radius*f.world.scale)
    f.v.copy(f.normal).multiplyScalar(-38)
    run(f,4)
    assert.equal(f.result,radius===125?'gateImpact':'')
    assert.ok(!f.deep)
  }
})
test('the passage builds only for a projected transit, not a flyby or a hold',()=>{
  const f=launch()
  f.p.copy(f.gate).addScaledVector(f.normal,15)
  run(f,.05,'Space')
  assert.equal(f.field,0)
  const lateral=new Vector3().crossVectors(f.normal,new Vector3(0,1,0)).normalize()
  f.p.addScaledVector(lateral,f.aperture-18)
  f.v.copy(f.normal).multiplyScalar(-30).addScaledVector(lateral,62)
  run(f,.05)
  assert.equal(f.field,0)
  f.p.copy(f.gate).addScaledVector(f.normal,15)
  f.v.copy(f.normal).multiplyScalar(-30)
  run(f,.05)
  assert.ok(f.field>0)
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
    assert.ok(Math.abs(thrust('KeyZ','ShiftLeft')-base*.075)<1e-6)
  }
})
test('simultaneous jets spend propellant per bank without turning the ship',()=>{
  const f=launch()
  run(f,1,'KeyD','KeyE','KeyW')
  assert.ok(f.burn.x>.4&&f.burn.y>.4&&f.burn.z<-.9)
  assert.ok(Math.abs(3600-f.fuel-358000/4340)<.001)
  assert.equal(f.yaw,0)
  assert.equal(f.pitch,0)
  run(f,.1,'ArrowLeft','KeyZ')
  assert.ok(Math.abs(f.aimYaw-.0144)<1e-6)
})

function replay(f,tape){
  for(const [count,held] of tape)run(f,count*stepSize,...[...held].map(k=>codes[k]))
}
test('roll is a pilot command and stays set without steering input',()=>{
 const f=launch()
 run(f,1,'Comma')
 run(f,2)
 assert.ok(Math.abs(f.roll-.88)<.001)
 run(f,1,'Period')
 run(f,2)
 assert.ok(Math.abs(f.roll)<.001)
})
test('both directions of transit preserve local velocity including side slip',()=>{
 for(const sign of [-1,1]){
   const f=launch()
   f.p.copy(f.gate).addScaledVector(f.normal,sign*.01)
   f.v.copy(f.normal).multiplyScalar(-sign*61).add(new Vector3(4,-2,0))
   const v=f.localSpeed
   run(f,stepSize)
   assert.equal(f.body,'hole')
   assert.ok(v.distanceTo(f.localSpeed)<.003)
   assert.ok(f.p.clone().sub(f.gate).dot(f.v)>0)
   const p=f.p.clone(),fuel=f.fuel
   run(f,passageSeconds,'KeyW')
   assert.ok(f.p.distanceTo(p)<.01)
   assert.equal(fuel,f.fuel)
 }
})
test('recording an optical link needs a stable manual exposure',()=>{
 const f=launch()
 f.body='hole';f.designate('wreck');f.p.copy(wreck);f.p.z+=23
 run(f,5)
 assert.equal(f.link,0)
 run(f,1,'Space')
 assert.ok(f.link>.3)
 run(f,.35,'Space','KeyA')
 assert.equal(f.link,0)
 f.v.setScalar(0)
 run(f,3,'Space')
 assert.ok(f.book.has('wreck'))
 f.reset()
 assert.ok(f.book.has('wreck'))
 assert.equal(f.link,0)
 assert.equal(f.survey.elapsed,0)
})
function axisPoint(){
 const f=launch()
 f.body='hole';f.designate('axis')
 f.p.copy(sites[2])
 f.yaw=f.aimYaw=Math.atan2(-beam.x,-beam.z)
 f.pitch=f.aimPitch=Math.asin(beam.y)
 return f
}
test('a 47 s reply is observable but never logged without holding for the entire pulse',()=>{
 const f=axisPoint()
 run(f,29)
 assert.equal(f.survey.returned,false)
 assert.equal(f.book.entries.size,0)
 run(f,f.survey.until+1,'Space');run(f,.5);run(f,2,'Space')
 assert.equal(f.book.entries.size,0)
 // Never assume the ship can hover on the measurement line for two
 // orbits of the pulse clock. Isolate the two integrations below.
 assert.ok(f.p.distanceTo(sites[2])>1)
 f.p.copy(sites[2]);f.v.setScalar(0)
 run(f,f.survey.until+3,'Space')
 assert.ok(f.book.has('shadow'))
 f.p.copy(sites[2]);f.v.setScalar(0)
 f.p.x+=8
 run(f,f.survey.until+3,'Space')
 assert.ok(f.book.has('clear'))
 assert.equal(f.survey.returned,true)
})
test('both sets of evidence, position, receiver tuning and exposure are necessary',()=>{
 const f=axisPoint()
 f.p.x+=8
 for(const id of required.slice(1))f.book.add(id,0)
 f.book.tune(8)
 run(f,5,'Space')
 assert.ok(!f.book.has('voice'))
 f.book.add('jupiter',0);f.book.tune(-1)
 run(f,4.1,'Space')
 assert.ok(!f.book.has('voice'))
 f.book.tune(1);f.p.x-=8
 run(f,5,'Space')
 assert.ok(!f.book.has('voice'))
 f.p.x+=8
 run(f,4.1,'Space')
 assert.ok(f.book.has('voice'))
})
test('a manual campaign can be completed in one sortie',()=>{
 const f=launch()
 f.helm.step(-1)
 for(const [name,tape] of Object.entries(campaign)){
   const id=name.split('-')[1]
   if(id&&id.length>1)assert.ok(f.setRoute(id))
   else f.designate(({wreck:'wreck',relay:'relay',onAxis:'axis',offAxis:'axis',voice:'axis',dock:'port'})[name]||'probe')
   if(name==='voice')f.book.tune(8)
   replay(f,tape)
   if(id&&id.length>1)assert.equal(f.body,id)
   assert.equal(f.result,name==='dock'?'docked':'')
 }
 assert.ok(f.book.delivered)
 assert.equal(f.book.count,2)
 assert.equal(f.transits,5)
 assert.ok(f.fuel>0)
})

test('a logbook stores evidence, not a running spacecraft or a partial exposure',()=>{
  const f=launch()
  const memory=new Map()
  const store={setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)}
  f.book.add('wreck',12,'test')
  f.book.tune(5)
  run(f,5,'KeyW')
  f.book.save(store)
  const b=new Flight(undefined,'transport')
  b.book.load(store)
  assert.equal(b.speed,0)
  assert.equal(b.link,0)
  assert.ok(b.book.has('wreck'))
  assert.equal(b.book.frequency,1425)
  b.book.clear()
  b.book.save(store)
  const fresh=new Flight(undefined,'transport')
  fresh.book.load(store)
  assert.equal(fresh.book.entries.size,0)
  assert.equal(fresh.book.frequency,1420)
})

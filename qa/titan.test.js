import test from 'node:test'
import assert from 'node:assert/strict'
import {Flight,stepSize} from '../src/flight.js'
import {shipState} from '../src/solar.js'
import {dry,propellant,exhaust,fieldThrust,reserve} from '../src/titan.js'

function run(f,ticks,...codes){
  const held=new Set(codes)
  for(let i=0;i<ticks&&!f.result;i++)f.advance(held)
}
function near(actual,expected,error){
  assert.ok(Math.abs(actual-expected)<error,`${actual} vs ${expected} exceeds ${error}`)
}
function ready(){
  const f=new Flight(undefined,'heavy')
  assert.ok(f.startFar()&&f.toggleDrive())
  run(f,130*120)
  assert.ok(f.cruise&&!f.helm.interlock)
  return f
}

test('the heavy controls use A/D yaw, Q/E lateral and both Shift/Ctrl pairs for vertical thrust',()=>{
  for(const [key,sign] of [['KeyA',1],['KeyD',-1]]){
    const f=new Flight(undefined,'heavy')
    f.started=true
    run(f,30,key)
    assert.ok(sign*f.yaw>0&&sign*f.spin.y>0)
    assert.equal(f.power,0)
    for(const hull of ['transport','falcon','keel']){
      const old=new Flight(undefined,hull)
      old.started=true
      run(old,30,key)
      assert.ok(-sign*old.burn.x>0&&Math.abs(old.yaw)<1e-7)
      run(old,1,'ShiftLeft')
      assert.equal(old.power,0)
      assert.equal(old.startFar(),false)
    }
  }
  for(const [key,axis,sign] of [
    ['KeyQ','x',-1],['KeyE','x',1],['KeyW','z',-1],['KeyS','z',1],
    ['ShiftLeft','y',1],['ShiftRight','y',1],['ControlLeft','y',-1],['ControlRight','y',-1]
  ]){
    const f=new Flight(undefined,'heavy')
    f.started=true
    run(f,30,key)
    assert.ok(sign*f.localSpeed[axis]>0&&sign*f.burn[axis]===f.power,key)
    assert.ok(Math.abs(f.yaw)<1e-7)
  }
})

test('preparation takes 120 s then counts down 10 s and requires a fresh thrust command',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  assert.ok(f.toggleDrive())
  const h=f.helm
  assert.ok(f.started&&h.preparing&&!f.cruise)
  const stages=new Set()
  for(const [ticks,end] of [[1,20],[2400,70],[6000,100],[3600,120]]){
    run(f,ticks)
    assert.equal(h.phase[0],end)
    stages.add(h.phase[1])
    assert.ok(h.progress<1&&h.preparing&&!f.cruise)
  }
  assert.equal(stages.size,4)
  run(f,20*120-2)
  near(h.remaining,stepSize,1e-8)
  run(f,1)
  assert.equal(h.progress,1)
  assert.equal(h.remaining,10)
  run(f,1199,'KeyW')
  assert.ok(!f.cruise&&h.preparing&&h.acceleration<10)
  assert.equal(f.charge,reserve)
  run(f,1,'KeyW')
  assert.ok(f.cruise&&!h.preparing&&h.interlock)
  assert.equal(h.remaining,0)
  run(f,120,'ShiftRight')
  assert.equal(f.power,0)
  assert.equal(f.charge,reserve)
  run(f,1)
  assert.ok(!h.interlock&&f.power===0)
  run(f,1,'KeyW')
  near(h.acceleration,fieldThrust,1e-8)
})

test('cancelling, changing training or transiting never bypasses the crew sequence',()=>{
  const f=new Flight(undefined,'heavy')
  f.startTrial()
  assert.ok(!f.cruise&&f.toggleDrive())
  run(f,600)
  assert.ok(f.helm.elapsed>4&&f.toggleDrive())
  assert.ok(!f.cruise&&!f.helm.preparing)
  assert.equal(f.helm.elapsed,0)
  f.startTrial(true)
  assert.ok(!f.cruise&&!f.helm.preparing)
  f.reset()
  assert.ok(f.toggleDrive())
  f.p.copy(f.gate).addScaledVector(f.normal,1)
  f.v.copy(f.normal).multiplyScalar(-30)
  run(f,900)
  assert.ok(f.deep&&!f.arrival&&!f.cruise&&!f.helm.preparing)
  assert.equal(f.toggleDrive(),false)
})

test('full thrust spends field Δv, coasting keeps speed, holding S brakes through zero',()=>{
  const f=ready(),fuel=f.fuel
  assert.equal(f.deltaV,28e6)
  run(f,600,'KeyW')
  near(f.localSpeed.z,-400000,1)
  near(f.stopDistance,1e6,5)
  near(f.deltaV,reserve-400000,.001)
  const charge=f.charge,speed=f.localSpeed.z
  run(f,240)
  assert.equal(f.power,0)
  assert.equal(f.charge,charge)
  near(f.localSpeed.z,speed,.01)
  run(f,600,'KeyS')
  near(f.localSpeed.z,0,1)
  near(f.deltaV,reserve-800000,.001)
  run(f,120,'KeyS')
  near(f.localSpeed.z,80000,1)
  assert.equal(f.stopDistance,0)
  assert.equal(f.helm.damage,0)
  assert.equal(f.fuel,fuel)
  const v=f.v.clone(),left=f.charge
  assert.ok(f.toggleDrive()&&!f.cruise)
  assert.ok(v.equals(f.v)&&f.charge===left)
  assert.equal(f.result,'')
})

test('conventional fuel, fine thrust, gain and partial final field impulse obey separate budgets',()=>{
  const f=new Flight(undefined,'heavy')
  f.started=true
  assert.equal(f.fuel,propellant)
  near(f.deltaV,exhaust*Math.log((dry+propellant)/dry),1e-9)
  run(f,120,'KeyW')
  near(propellant-f.fuel,1140000/exhaust,1e-6)
  assert.equal(f.charge,reserve)
  const g=ready()
  g.helm.step(-1)
  run(g,120,'KeyW','KeyZ')
  near(g.helm.acceleration,400,.001)
  near(g.deltaV,reserve-400,.001)
  near(g.stopDistance,g.localSpeed.z**2/(2*400),1e-6)
  run(g,1)
  near(g.stopDistance,g.localSpeed.z**2/(2*40000),1e-6)
  g.charge=20
  run(g,1,'KeyW')
  near(g.helm.acceleration*stepSize,20,.001)
  assert.equal(g.deltaV,0)
  run(g,1,'KeyW')
  assert.equal(g.power,0)
  assert.ok(g.toggleDrive()&&!g.cruise)
  assert.equal(g.toggleDrive(),false)
})

test('armed RCS turns slowly, preserves free rotation and can damp it without braking translation',()=>{
  const f=ready(),normal=new Flight(undefined,'heavy')
  normal.startFar()
  normal.started=true
  run(normal,240,'KeyA')
  run(f,600,'KeyW')
  const v=f.relative.length()
  run(f,240,'KeyA')
  const rate=shipState(f).spin.y
  assert.ok(rate>0&&rate<shipState(normal).spin.y*.2)
  assert.equal(f.helm.toggle(),false)
  run(f,600,'KeyA')
  const fast=shipState(f).spin.y
  assert.ok(fast>rate&&fast<.1)
  const fuel=f.fuel
  run(f,120)
  near(shipState(f).spin.y,fast,1e-8)
  assert.equal(f.fuel,fuel)
  assert.equal(f.helm.toggle(),true)
  run(f,480)
  assert.ok(shipState(f).spin.length()<1e-7)
  near(f.relative.length(),v,.1)
  assert.equal(f.helm.damage,0)
  assert.equal(f.result,'')
})

test('opposed controls cancel, combined thrust respects the drive limit and sustained shear is dangerous',()=>{
  const f=ready()
  run(f,120,'KeyW','KeyS','KeyQ','KeyE','ControlLeft','ShiftRight')
  assert.equal(f.deltaV,reserve)
  assert.equal(f.power,0)
  run(f,60,'ControlRight')
  near(f.helm.acceleration,4400,.001)
  assert.ok(f.burn.y<0&&f.localSpeed.y<0)
  run(f,60,'ShiftLeft')
  assert.ok(f.burn.y>0&&f.localSpeed.y>0)
  run(f,1,'KeyW','ShiftLeft','KeyE')
  near(f.helm.acceleration,fieldThrust,.001)
  assert.ok(f.burn.x>0&&f.burn.y>0&&f.burn.z<0)
  run(f,1200,'ShiftLeft','KeyE')
  assert.equal(f.result,'breakup')
})

test('brief overload recovers, sustained powered turn breaks the hull and records spin at failure',()=>{
  const f=ready()
  run(f,160,'KeyW','KeyA')
  const load=f.helm.damage
  assert.ok(f.helm.stress>1&&load>0&&load<1)
  run(f,600)
  assert.ok(f.helm.damage<load&&f.helm.stress<1)
  run(f,600,'KeyW','KeyA')
  assert.equal(f.result,'breakup')
  assert.equal(f.helm.damage,1)
  assert.equal(f.impact.kind,'breakup')
  assert.ok(f.impact.spin.y>0)
  assert.equal(f.power,0)
  assert.equal(f.burn.lengthSq(),0)
  const p=f.p.clone(),charge=f.charge
  f.advance(new Set(['KeyS']))
  assert.ok(f.p.equals(p)&&f.charge===charge)
})

test('brake margin follows transverse drift and the selected thrust including Z',()=>{
  const f=ready()
  run(f,8728,'KeyW')
  const shell=f.world.eq*1000+420000
  const remaining=f.helm.margin(f,shell)
  assert.ok(remaining>3000&&remaining<3600)
  const stop=f.stopDistance
  run(f,1,'KeyZ')
  near(f.stopDistance/stop,100,.001)
  run(f,1,'KeyW')
  assert.ok(f.helm.margin(f,shell)<0)
  f.charge=1
  assert.equal(f.helm.margin(f,shell),null)
})

test('a remote trial has no station hangar and heavy dock clearance is measured from the centre',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  assert.equal(f.selectHull('keel'),false)
  f.reset()
  f.p.set(0,0,31)
  f.started=true
  f.designate('port')
  run(f,245,'Space')
  assert.equal(f.result,'docked')
  assert.ok(f.selectHull('keel'))
  assert.ok(f.undock())
  assert.equal(f.hull,'keel')
  assert.equal(f.fuel,2400)
  f.reset()
  f.selectHull('heavy')
  f.p.set(0,0,23)
  f.started=true
  run(f,1)
  assert.equal(f.result,'impact')
})

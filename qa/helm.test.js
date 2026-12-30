import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight} from '../src/flight.js'
import {ringMotion,iceWarning} from '../src/ring-space.js'
import {codes} from './inputs.mjs'
import {approach,align,brake,descend,lowPass} from './keel-inputs.mjs'

function fly(f,...tape){
  f.started=true
  for(const [n,cmd] of tape){
    const keys=new Set([...cmd].map(k=>codes[k]))
    for(let i=0;i<n&&!f.result;i++)f.advance(keys)
  }
}

function momentum(f){
  const w=f.world
  return w.omega.clone().applyQuaternion(f.q.clone().invert()).add(f.spin)
    .multiply(new Vector3(32,32,9)).applyQuaternion(f.q).applyAxisAngle(w.axis,w.rate*f.orbitTime)
}

test('keel rate controls apply finite opposing torque, fine taps and relative drags',()=>{
  const f=new Flight()
  assert.ok(f.keel&&f.helm.damped)
  const fuel=f.fuel
  fly(f,[120,'l'])
  const yaw=f.yaw
  assert.ok(f.spin.y>.53&&f.fuel<fuel)
  fly(f,[1,''])
  assert.ok(f.helm.torque.y<-.9&&f.spin.y>.5)
  fly(f,[180,''])
  assert.ok(f.yaw>yaw+.1&&f.spin.length()<1e-8)
  const from=f.q.clone()
  fly(f,[12,'uz'],[60,''])
  assert.ok(from.angleTo(f.q)>.003&&from.angleTo(f.q)<.005)
  f.reset()
  f.steer(.4,0)
  fly(f,[1,''])
  assert.ok(f.yaw<0&&f.yaw>-.001)
  fly(f,[300,''])
  assert.ok(Math.abs(f.yaw+.4)<1e-5)
})

test('free precession conserves inertial angular momentum while the gate frame turns',()=>{
  const f=new Flight()
  assert.equal(f.helm.toggle(),false)
  fly(f,[30,'luk'])
  const L=momentum(f),fuel=f.fuel,spin=f.spin.clone()
  fly(f,[12000,''])
  assert.equal(f.fuel,fuel)
  assert.ok(f.spin.distanceTo(spin)>.1)
  assert.ok(momentum(f).distanceTo(L)<1e-8)
  assert.ok(Math.abs(f.q.length()-1)<1e-10)
  assert.equal(f.helm.toggle(),true)
  fly(f,[240,''])
  assert.ok(f.spin.length()<1e-8&&f.fuel<fuel)
})

test('rotations are about body axes even after rolling and pitching past vertical',()=>{
  const f=new Flight()
  fly(f,[230,'k'],[160,''])
  const start=f.q.clone()
  fly(f,[440,'u'],[160,''])
  const local=new Vector3(0,0,-1).applyQuaternion(f.q).applyQuaternion(start.invert())
  assert.ok(local.y>.9&&local.z>.3&&Math.abs(local.x)<.001)
})

test('gain selection limits thrust, propellant use and indicated braking capability',()=>{
  const f=new Flight()
  const fuel=f.fuel,retro=f.helm.retro(f)
  for(let i=0;i<10;i++)f.helm.step(-1)
  assert.equal(f.helm.gain,.001)
  assert.equal(f.helm.retro(f),retro*.001)
  fly(f,[120,'w'])
  assert.ok(f.helm.acceleration>.0069&&f.helm.acceleration<.0071)
  assert.ok(fuel-f.fuel<.022&&fuel-f.fuel>.020)
  assert.ok(f.toggleDrive())
  const charge=f.charge
  fly(f,[120,'wz'])
  assert.ok(Math.abs(charge-f.charge-.16)<1e-6)
  for(let i=0;i<10;i++)f.helm.step(1)
  assert.equal(f.helm.gain,1)
  assert.equal(f.helm.retro(f),16000)
})

test('manual Earth departure, rate changes and field braking cross the gap in under 120 s',()=>{
  const f=new Flight()
  assert.ok(f.setRoute('saturn'))
  fly(f,...approach)
  assert.ok(f.body==='saturn'&&f.transits===1&&f.exited>0)
  assert.ok(f.designate('ring')&&f.distance>39e6)
  fly(f,...align)
  assert.ok(f.toggleDrive())
  fly(f,[6000,'w'],[6000,'s'])
  assert.equal(f.result,'')
  assert.equal(f.ringPass.name,'卡西尼缝')
  assert.ok(f.ringPass.elapsed>95&&f.ringPass.elapsed<97&&f.maxSpeed>799e3)
})

test('manual field braking matches orbiting ice and a lateral burn clears the descent',()=>{
  const f=new Flight()
  f.startTrial()
  fly(f,...brake)
  const r=ringMotion(f)
  assert.equal(f.result,'')
  assert.ok(f.time>100&&f.time<101&&Math.abs(r.height-42)<1)
  assert.ok(r.relative.length()<.05&&f.speed>5000)
  assert.ok(f.toggleDrive())
  fly(f,...descend)
  assert.equal(f.result,'')
  assert.ok(f.ringPass.elapsed<106&&ringMotion(f).height<0)
  assert.ok(ringMotion(f).relative.length()<15)
  // Same departure, now without the port burn. A specific fragment is hit.
  f.startTrial()
  fly(f,...brake)
  f.toggleDrive()
  fly(f,[240,'w'])
  const impact=iceWarning(f)
  assert.ok(impact>2.4&&impact<2.6)
  fly(f,[600,''])
  assert.equal(f.result,'iceImpact')
})

test('low gate retains incoming motion and allows a conventional crossing from Earth',()=>{
  const f=new Flight()
  assert.ok(f.setRoute('saturn',true))
  fly(f,...approach)
  assert.ok(f.low&&f.body==='saturn'&&!f.cruise)
  const r=ringMotion(f)
  assert.ok(r.height>100&&r.relative.length()>20)
  fly(f,...lowPass)
  assert.equal(f.result,'')
  assert.ok(f.ringPass.elapsed<15&&ringMotion(f).height<0)
})

test('hull transfer is confined to preflight or a locked station berth',()=>{
  const f=new Flight()
  assert.ok(f.selectHull('transport')&&!f.fast)
  assert.equal(f.startTrial(),false)
  assert.equal(f.hull,'transport')
  assert.ok(f.selectHull('falcon')&&f.toggleDrive())
  assert.ok(f.selectHull('keel')&&!f.cruise)
  f.started=true
  assert.equal(f.selectHull('falcon'),false)
  f.body='saturn'
  assert.equal(f.selectHull('transport'),false)
  f.body='earth'
  f.result='docked'
  f.transits=3
  f.sortie.add('earth')
  assert.ok(f.selectHull('transport')&&f.undock())
  assert.equal(f.callsign,'YX-07')
  assert.ok(f.sortie.has('earth')&&f.transits===3)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight} from '../src/flight.js'
import {canFastPrep,pilot,restoreFlight,snapshot} from '../src/sim-core.js'
import {shipState,earthMoon,leaveOrbit} from '../src/solar.js'

const heavy=['heavy','tower','cargo','halo']
const nose=f=>new Vector3(0,0,-1).applyQuaternion(f.q)
const error=f=>nose(f).angleTo(f.target.clone().sub(f.p))
const clone=f=>restoreFlight(new Flight(),structuredClone(snapshot(f)))
function run(f,ticks,...codes){
  const keys=new Set(codes)
  for(let i=0;i<ticks&&!f.result;i++)f.advance(keys)
  assert.equal(f.result,'',f.hull)
}

test('the heavy RCS and mouse cap follow actual thrust, even at interplanetary speeds',()=>{
  for(const hull of heavy){
    const f=new Flight(undefined,hull)
    f.startFar()
    f.cruise=f.started=true
    run(f,1200,'KeyW')
    assert.ok(f.fieldBurn&&f.relative.length()>280000)
    f.steer(-1,0)
    assert.equal(f.helm.pending.y,.009)
    run(f,60,'KeyW','ArrowLeft')
    assert.ok(shipState(f).spin.y<=.049001)
    const coast=clone(f)
    run(f,360,'KeyW','KeyS','ArrowLeft')
    run(coast,360)
    assert.ok(!f.fieldBurn&&shipState(f).spin.y>=.21)
    assert.deepEqual(f.v,coast.v)
    assert.deepEqual(f.p,coast.p)
    assert.equal(f.charge,coast.charge)
    f.steer(1,0)
    assert.equal(f.helm.pending.y,-.061)
  }
})

test('align turns through an exact half turn without snapping or moving the craft',()=>{
  for(const hull of [...heavy,'keel','torch','sail','falcon','transport']){
    const f=new Flight(undefined,hull)
    f.q.setFromUnitVectors(new Vector3(0,0,1),f.target.clone().sub(f.p).normalize())
    f.syncAngles()
    const q=f.q.clone(),fuel=f.fuel
    assert.ok(pilot(f,'align',[])&&f.aligning&&f.started)
    assert.deepEqual(f.q,q)
    run(f,1)
    assert.ok(error(f)>3.14)
    run(f,2400)
    assert.ok(error(f)<.0001,hull)
    assert.equal(f.power,0)
    if(f.modern)assert.ok(f.fuel<fuel)
  }
})

test('a live orbital target is tracked across worker snapshots while roll stays manual',()=>{
  const f=new Flight(undefined,'tower')
  assert.ok(f.designate('shuangque'))
  const initial=f.target.clone().sub(f.p)
  f.steer(.2,-.2)
  assert.ok(f.toggleAlign())
  assert.equal(f.helm.pending.lengthSq(),0)
  run(f,80,'KeyQ')
  assert.ok(f.aligning&&f.spin.z>0)
  const worker=clone(f),drift=clone(f)
  assert.ok(drift.toggleAlign()&&!drift.aligning)
  run(worker,3000)
  run(drift,3000)
  assert.ok(worker.aligning&&error(worker)<.001)
  assert.ok(nose(worker).angleTo(initial)>.01)
  assert.deepEqual(worker.v,drift.v)
  assert.deepEqual(worker.p,drift.p)
  assert.equal(worker.charge,drift.charge)
})

test('tracking sheds a fast coasting turn before a manual burn reaches full thrust',()=>{
  for(const hull of heavy){
    const f=new Flight(undefined,hull)
    f.startFar()
    f.cruise=f.started=true
    run(f,360,'ArrowLeft','ArrowUp')
    const before=shipState(f).spin.length()
    assert.ok(f.toggleAlign())
    run(f,1,'KeyW')
    assert.ok(shipState(f).spin.length()>before-.01)
    run(f,1200,'KeyW')
    assert.ok(f.fieldBurn&&f.aligning&&shipState(f).spin.length()<.027)
    assert.equal(f.helm.damage,0)
    run(f,2400)
    assert.ok(error(f)<.001)
  }
})

test('manual steering, switching targets, leaving the seat and transfers release alignment',()=>{
  const f=new Flight(undefined,'heavy')
  for(const action of [
    ()=>f.steer(.01,0),()=>run(f,1,'ArrowUp'),()=>pilot(f,'damper',[]),
    ()=>f.setRoute('saturn'),()=>f.setCourse('mars'),()=>f.setCourse('venus'),
    ()=>f.designate('dieya'),()=>f.designate('yangang'),()=>f.leaveSeat()
  ]){
    assert.ok(f.toggleAlign()&&f.aligning)
    action()
    assert.equal(f.aligning,false)
  }
  assert.ok(!f.canAlign&&!f.toggleAlign())
  f.takeSeat()
  assert.ok(f.toggleAlign())
  f.cross()
  assert.ok(!f.aligning&&!f.toggleAlign())
  f.startFar()
  f.toggleDrive()
  assert.ok(pilot(f,'fastPrep',[]))
  assert.ok(pilot(f,'align',[])&&!f.fastPrep&&!canFastPrep(f))
  f.changedFrame()
  assert.equal(f.aligning,false)
})

test('Luna tracks the moving centre on all nine hulls with no translation or main burn',()=>{
  for(const id of [...heavy,'keel','falcon','transport','sail','torch']){
    const f=new Flight(undefined,id)
    const course=f.p.clone(),before=f.q.clone()
    assert.ok(pilot(f,'target',['moon',true]))
    assert.deepEqual(f.q,before)
    assert.deepEqual(f.p,course)
    assert.deepEqual(f.target,earthMoon(f.orbitTime).p)
    const initial=f.target.clone().sub(f.p)
    const control=clone(f)
    control.cancelAlign()
    run(f,3600)
    assert.ok(error(f)<1e-5,id)
    const worker=clone(f)
    run(worker,6000)
    run(f,6000)
    run(control,9600)
    assert.ok(f.trackingMoon&&!f.autopilot)
    assert.ok(initial.angleTo(f.target.clone().sub(f.p))>.07)
    assert.ok(error(f)<1e-5,id)
    assert.equal(f.power,0)
    assert.equal(f.charge,f.capacity)
    if(!f.sail){
      assert.deepEqual(f.p,control.p)
      assert.deepEqual(f.v,control.v)
    }
    assert.deepEqual(f.q,worker.q)
    assert.deepEqual(f.target,earthMoon(f.orbitTime).p)
  }
})

test('Moon lock survives manual thrust, frame changes and roll, yields to steering and a new mark',()=>{
  const f=new Flight(undefined,'heavy')
  f.designate('moon',true)
  run(f,600)
  run(f,250,'KeyW','KeyQ')
  assert.ok(f.trackingMoon&&f.power>0)
  run(f,180)
  assert.ok(error(f)<.0001)
  f.p.set(2e9,5e7,3e8)
  const range=f.distance
  assert.equal(leaveOrbit(f),'sun')
  f.changedFrame()
  assert.ok(f.trackingMoon&&f.mark==='moon')
  assert.ok(Math.abs(f.distance-range)<.001)
  run(f,2200)
  assert.ok(error(f)<.0001)
  run(f,1,'ArrowRight')
  assert.equal(f.aligning,false)
  f.toggleAlign()
  assert.ok(f.designate('qianfan'))
  assert.equal(f.aligning,false)
  const port=f.target
  f.designate('moon',true)
  assert.ok(Math.abs(port.distanceTo(f.target)-1737400)<.001)
})

test('only an explicit cruise command moves the lunar target to the landing pad',()=>{
  const f=new Flight(undefined,'heavy')
  f.designate('moon',true)
  assert.ok(!f.autopilot&&!f.cruise&&!f.helm.preparing)
  pilot(f,'autopilot',[true])
  assert.ok(f.autopilot&&f.helm.preparing&&!f.aligning)
  assert.equal(f.mark,'qianfan')
  f.reset()
  f.body='saturn'
  assert.ok(f.designate('ring'))
  assert.equal(f.mark,'ring')
  f.body='hole'
  assert.ok(!f.designate('moon',true))
})

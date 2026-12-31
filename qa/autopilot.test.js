import assert from 'node:assert/strict'
import test from 'node:test'
import {Flight} from '../src/flight.js'
import {Quaternion,Vector3} from 'three'
import {luna,lunarState,skidHeight,support} from '../src/lunar.js'
import {facilities,facilityState} from '../src/earthworks.js'
import {aimVector,instrument} from '../src/instruments.js'
import {ringMotion} from '../src/ring-space.js'
import {division} from '../src/cruise.js'
import {pilot,snapshot,restoreFlight} from '../src/sim-core.js'

const empty=new Set()
const heavy=()=>new Flight(undefined,'heavy')
function fly(f,mark,seconds=800){
  assert.ok(f.designate(mark))
  assert.ok(f.toggleAutopilot(),mark)
  const phases=new Set()
  for(let i=0;i<seconds*120&&f.autopilot;i++){
    phases.add(f.autopilot.phase)
    f.advance(empty)
    assert.ok(!f.air,mark)
  }
  assert.equal(f.autopilot,null,mark)
  assert.equal(f.result,mark==='port'?'docked':'',mark)
  if(mark==='port')assert.ok(phases.has('对接锁紧'))
  assert.equal(f.power,0)
  assert.ok(f.fuel>0&&f.fuel<f.tank)
  return phases
}

test('a gate course flies through the aperture and returns control on passage',()=>{
  for(const id of ['heavy','tower','cargo','halo','transport','keel','falcon','sail','torch']){
    const f=new Flight(undefined,id)
    assert.ok(f.setRoute('mars'))
    const phases=fly(f,'gate',135)
    assert.ok(phases.has('穿门'))
    assert.equal(f.transits,1)
    assert.equal(f.body,'mars')
    assert.ok(f.arrival>0&&f.speed>0)
    assert.equal(f.mark,'probe')
  }
})

test('each selected structure is approached from the original launch, without teleportation',()=>{
  for(const {id,name,span} of facilities){
    const f=heavy()
    const phases=fly(f,id)
    assert.match(f.message,new RegExp(name))
    if(id==='qianfan'){
      assert.equal(f.landed.pad,true)
      assert.ok(phases.has('垂直着陆'))
    }else if(id==='shuangque'){
      assert.equal(f.moored?.id,id)
      assert.ok(phases.has('对齐接驳轴')&&phases.has('对接锁紧'))
    }else assert.ok(f.distance>span&&f.distance<span*1.2)
    assert.ok(f.relative.length()<.11)
    assert.ok(phases.has('制动'))
    assert.equal(f.transits,0)
    assert.equal(f.helm.damage,0)
    if(id==='shuangque'){
      assert.ok(phases.has('抗压准备')&&phases.has('主驱倒数'))
      assert.ok(f.charge<f.capacity)
    }
  }
})

test('full-speed departures clear passing structures and the atmosphere at different orbital epochs',()=>{
  for(const [mark,epoch] of [['chawan',15000],['yangang',740000]]){
    const f=heavy()
    f.orbitTime=epoch
    fly(f,mark)
    const {span,name}=facilities.find(site=>site.id===mark)
    assert.ok(f.message.includes(name),f.message)
    assert.ok(f.distance>span&&f.distance<span*1.2)
    assert.ok(f.relative.length()<.11)
    assert.equal(f.helm.damage,0)
  }
})

test('pressure fill and countdown track the moving target before steering around obstacles',()=>{
  for(const id of ['qianfan','chawan','mars']){
    const f=heavy()
    assert.ok(id==='mars'?f.setCourse(id):f.designate(id))
    assert.ok(f.toggleAutopilot())
    const start=aimVector(f)
    for(const t of [45,78,125,149]){
      while(f.time<t&&f.autopilot)f.advance(empty)
      assert.ok(f.helm.preparing&&f.autopilot)
      assert.equal(f.autopilot.phase,t<120?'抗压准备':'主驱倒数')
      assert.equal(f.charge,f.capacity)
      assert.equal(f.power,0)
      const nose=new Vector3(0,0,-1).applyQuaternion(f.q)
      assert.ok(nose.angleTo(aimVector(f))<.0002,id)
      assert.ok(nose.angleTo(start)>.002,id)
    }
    f.advance(new Set(['ArrowRight']))
    assert.equal(f.autopilot,null)
    assert.equal(f.helm.preparing,false)
  }
})

test('short transfers include pressure preparation and the station clearance leg in drive selection',()=>{
  // Same destination. An immediately available light drive wins, while
  // the refitted heavy and cargo hulls beat the wait for a pressure fill.
  for(const [id,field,deadline] of [['heavy',false,150],['cargo',false,180],['keel',true,35]]){
    const f=new Flight(undefined,id)
    const phases=fly(f,'dieya',deadline)
    assert.equal(f.charge<f.capacity,field,id)
    assert.equal(phases.has('抗压准备'),field&&f.heavy,id)
    assert.ok(phases.has('绕行')&&phases.has('制动'),id)
    assert.match(f.message,/已抵达叠崖/)
    assert.ok(f.relative.length()<.11,id)
  }
})

test('lunar sprint uses a full burn, then brakes once into the moving approach',()=>{
  const f=heavy()
  assert.ok(f.designate('qianfan')&&f.toggleAutopilot())
  let peak=0,braking=false
  for(let i=0;i<450*120&&f.autopilot;i++){
    f.advance(empty)
    const speed=f.relative.length()
    peak=Math.max(peak,speed)
    if(speed>1e6&&f.autopilot?.phase==='制动')braking=true
    if(braking&&speed>1e6)assert.equal(f.autopilot.phase,'制动')
    assert.equal(f.helm.damage,0)
  }
  assert.ok(braking&&peak>5e6)
  assert.ok(f.landed?.pad)
  assert.equal(f.transits,0)
  assert.ok(f.charge>f.capacity*.75)
})

test('SELENE arrival stops in its rotating approach corridor without traversing the gate',()=>{
  for(const origin of ['station','yard','trial','far side','rear']){
    let f=heavy()
    if(origin==='trial')assert.ok(f.startFacility('selene'))
    if(origin==='yard'||origin==='far side'){
      const pad=origin==='yard',sign=pad?1:-1
      const orientation=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),pad?0:Math.PI)
      const offset=new Vector3(0,sign*(luna.radius+skidHeight(f)),0)
      f.landed={offset,orientation,pad}
      support(f)
      offset.y-=sign*lunarState(f).height
      support(f)
    }
    if(origin==='rear'){
      const {p,v,q,omega}=facilityState('selene',f.orbitTime)
      const arm=new Vector3(0,0,-11000).applyQuaternion(q)
      f.p.copy(p).add(arm)
      f.v.copy(v).add(omega.cross(arm))
      f.q.copy(q)
    }
    assert.ok(f.designate('selene')&&f.toggleAutopilot())
    let around=false,restored=false
    for(let i=0;i<120*820&&f.autopilot;i++){
      if(f.autopilot.phase==='绕月')around=true
      if(f.autopilot.gateLeg&&!restored){
        f=restoreFlight(new Flight(),structuredClone(snapshot(f)))
        restored=true
      }
      f.advance(empty)
    }
    assert.equal(f.result,'',origin)
    assert.equal(f.autopilot,null,origin)
    assert.equal(f.transits,0)
    if(origin==='far side')assert.ok(around)
    if(origin==='rear')assert.ok(restored)
    const {p,v,q,omega}=facilityState('selene',f.orbitTime)
    const arm=f.p.clone().sub(p)
    assert.ok(arm.distanceTo(new Vector3(0,0,8000).applyQuaternion(q))<1,origin)
    assert.ok(f.v.clone().sub(v).sub(omega.cross(arm)).length()<.11,origin)
    assert.ok(new Vector3(0,0,-1).applyQuaternion(f.q).angleTo(aimVector(f))<.001)
  }
})

test('a multi-leg tour waits for pressure recovery and routes around Earth before final docking',()=>{
  const f=heavy()
  const phases=new Set()
  for(const mark of ['qianfan','dieya','yangang','chawan','shuangque','port']){
    for(const phase of fly(f,mark,1200))phases.add(phase)
    assert.match(f.message,mark==='qianfan'?/已降落千帆/:/已抵达/)
  }
  assert.ok(phases.has('回收缓冲液')&&phases.has('绕行'))
  assert.ok(f.p.z>=f.dockMin&&f.p.z<=f.dockMax)
  assert.equal(instrument(f).issue,'')
  assert.ok(f.speed<.005)
  assert.equal(f.result,'docked')
})

test('probe and deep survey navigation stop in range and leave science to the player',()=>{
  for(const mark of ['probe','axis','wreck','relay']){
    const f=new Flight(undefined,'tower')
    if(mark!=='probe'){
      f.body='hole'
      f.destination='earth'
      f.p.set(0,0,-233)
    }
    fly(f,mark)
    assert.equal(f.link,0)
    assert.equal(instrument(f).issue,'')
  }
})

test('Saturn transfer meets ring speed above the ice, including after a snapshot',()=>{
  const a=heavy()
  a.startTrial()
  assert.ok(a.toggleAutopilot())
  for(let i=0;i<20000;i++)a.advance(empty)
  const b=restoreFlight(new Flight(),structuredClone(snapshot(a)))
  for(let i=0;i<40000&&a.autopilot;i++){
    a.advance(empty)
    b.advance(empty)
  }
  assert.equal(a.autopilot,null)
  assert.equal(a.result,'')
  assert.deepEqual(a.p,b.p)
  assert.deepEqual(a.v,b.v)
  assert.deepEqual(a.q,b.q)
  const ring=ringMotion(a)
  assert.ok(Math.abs(ring.radius-division.radius)<1)
  assert.ok(ring.height>100&&ring.height<120)
  assert.ok(ring.relative.length()<.11)
})

test('autopilot refuses incompatible jobs, hands back on retarget or steering and leaves manual gain intact',()=>{
  const f=heavy()
  f.job={index:1}
  assert.equal(f.toggleAutopilot(),false)
  f.reset()
  const gain=f.helm.step(-2)
  assert.ok(f.toggleAutopilot())
  f.advance(empty)
  f.designate('probe')
  assert.equal(f.autopilot,null)
  assert.ok(f.toggleAutopilot())
  f.steer(.1,0)
  assert.equal(f.autopilot,null)
  assert.equal(f.helm.gain,gain)
  assert.ok(f.toggleAutopilot())
  f.advance(new Set(['KeyW']))
  assert.equal(f.autopilot,null)
  assert.ok(f.power>0)
  f.startFar()
  assert.ok(f.toggleAutopilot())
  assert.ok(f.helm.preparing)
  pilot(f,'drive',[])
  assert.equal(f.autopilot,null)
  assert.equal(f.helm.preparing,false)
})

test('an inbound ship brakes during pressure preparation, before it can drift into the station',()=>{
  const f=heavy()
  f.v.set(0,0,-30)
  assert.ok(f.designate('moon')&&f.toggleAutopilot())
  assert.equal(f.v.z,-30)
  f.advance(empty)
  assert.equal(f.autopilot.phase,'相对制动')
  assert.ok(f.helm.preparing&&f.power>0&&f.v.z< -29&&f.v.z> -30)
  const worker=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  for(let i=0;i<120*8;i++){
    worker.advance(empty)
    f.advance(empty)
  }
  assert.deepEqual(f.p,worker.p)
  assert.deepEqual(f.v,worker.v)
  assert.ok(f.speed<.11&&f.p.z>1300&&f.p.z<1500)
  assert.ok(f.fuel<f.tank&&f.charge===f.capacity)
  assert.equal(f.autopilot.phase,'抗压准备')
  for(let i=0;i<120*800&&f.autopilot;i++)f.advance(empty)
  assert.equal(f.result,'')
  assert.equal(f.landed?.pad,true)
})

test('a sideways handover clears the gate and probe before docking or flying to the city',()=>{
  for(const [id,x,z] of [['port',-60,20],['dieya',50,-50]]){
    const f=heavy()
    f.v.set(x,0,z)
    const phases=fly(f,id,350)
    assert.ok(phases.has('相对制动')&&phases.has('对齐'))
    assert.match(f.message,/已抵达/)
    assert.ok(f.relative.length()<.11)
  }
})

test('a high lateral handover starts slewing while the conventional jets brake clear of the station',()=>{
  const f=heavy()
  f.v.set(-60,0,20)
  assert.ok(f.designate('port')&&f.toggleAutopilot())
  const heading=f.q.clone()
  for(let i=0;i<120;i++)f.advance(empty)
  assert.ok(f.power>0&&f.speed>45&&f.speed<63)
  assert.ok(f.q.angleTo(heading)>.1)
  const resumed=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  // While arresting the drift the director must show the actual braking
  // axis, even though the pilot has the station marked on the windshield.
  assert.ok(resumed.autopilot.commandAxis.angleTo(f.autopilot.driftHeading)<1e-6)
  assert.ok(resumed.autopilot.commandAxis.angleTo(aimVector(f))>.5)
  let slowest=Infinity
  for(let i=0;i<120*8;i++){
    f.advance(empty)
    resumed.advance(empty)
    slowest=Math.min(slowest,f.speed)
  }
  assert.deepEqual(f.q,resumed.q)
  assert.deepEqual(f.v,resumed.v)
  assert.ok(slowest<.1&&!f.autopilot.holdStation&&f.helm.damage===0)
})

test('a clear field approach slews into the drift and settles without exceeding the shear budget',()=>{
  for(const hull of ['heavy','tower','cargo','halo']){
    const f=new Flight(undefined,hull)
    f.p.set(11e6,8e6,3e6)
    f.v.set(120e3,0,0)
    f.started=f.cruise=true
    assert.ok(f.designate('yangang')&&f.toggleAutopilot())
    const initial=f.q.clone()
    let settled=false,facing=false,peak=0
    for(let i=0;i<120*20;i++){
      f.advance(empty)
      const angle=new Vector3(0,0,-1).applyQuaternion(f.q).angleTo(aimVector(f))
      if(i===119){
        const turn=initial.angleTo(f.q)
        assert.ok(turn>.04&&turn<.2&&f.relative.length()>1e5,hull)
      }
      if(f.relative.length()<.11)settled=true
      if(angle<.035)facing=true
      peak=Math.max(peak,f.helm.stress)
    }
    assert.ok(f.autopilot&&settled&&facing,hull)
    assert.ok(peak<1&&f.helm.damage===0&&f.charge<f.capacity&&f.fuel<f.tank,hull)
  }
})

test('an off-course field burn matches a moving target promptly and stays out of the atmosphere',()=>{
  const f=heavy()
  f.p.set(11e6,8e6,3e6)
  f.v.set(60e3,10e3,-166e3)
  f.started=f.cruise=true
  assert.ok(f.designate('yangang')&&f.toggleAutopilot())
  f.advance(empty)
  assert.equal(f.autopilot.phase,'相对制动')
  for(let i=0;i<120*12&&f.autopilot?.phase==='相对制动';i++)f.advance(empty)
  assert.ok(f.relative.length()<.11)
  assert.ok(f.charge<f.capacity)
  for(let i=0;i<120*300&&f.autopilot;i++)f.advance(empty)
  assert.equal(f.result,'')
  assert.match(f.message,/已抵达Kivi/)
  assert.ok(f.relative.length()<.11)
})

test('a departure opposite the yard clears the Moon and uses rotating waypoints before descent',()=>{
  let f=heavy()
  const orientation=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI)
  const offset=new Vector3(0,-luna.radius-skidHeight(f),0)
  f.landed={offset,orientation,pad:false}
  support(f)
  offset.y+=lunarState(f).height
  support(f)
  assert.ok(f.designate('qianfan')&&f.toggleAutopilot())
  let resumed=false,turned=false
  for(let i=0;i<120*850&&f.autopilot;i++){
    f.advance(empty)
    const ap=f.autopilot
    if(!ap)break
    if(ap.phase==='绕月'){
      if(!resumed){
        f=restoreFlight(new Flight(),structuredClone(snapshot(f)))
        resumed=true
      }
      if(i%120===0)assert.ok(f.p.distanceTo(lunarState(f).pose.center)>luna.radius+8000)
    }
    if(resumed&&ap.phase==='月面下降')turned=true
  }
  assert.ok(turned)
  assert.equal(f.result,'')
  assert.equal(f.landed?.pad,true)
})

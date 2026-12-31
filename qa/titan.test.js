import test from 'node:test'
import assert from 'node:assert/strict'
import {Flight,stepSize} from '../src/flight.js'
import {shipState} from '../src/solar.js'
import {dry,propellant,exhaust,fieldThrust,reserve,brakingPlan} from '../src/titan.js'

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
  run(f,150*120)
  assert.ok(f.cruise&&!f.helm.interlock)
  return f
}

// Independent impulse and first moment of the two logarithmic coils.
// The integral of t*a(t) is the distance travelled while braking to zero.
const rating=t=>29965/(1+t/.5)+90000/(1+t/144)
function impulse(t){
  const r=Math.min(t,144)
  return 29965*.5*Math.log1p(r/.5)+90000*144*Math.log1p(r/144)+rating(144)*(t-r)
}
function stopRange(t){
  const r=Math.min(t,144)
  const moment=tau=>tau*(r-tau*Math.log1p(r/tau))
  return 29965*moment(.5)+90000*moment(144)+rating(144)*(t*t-r*r)/2
}
function sideImpulse(t){
  const r=Math.min(8,t)
  return .11*r+4399.89*r**5/(5*8**4)+4400*(t-r)
}
function sideRange(t){
  const r=Math.min(8,t)
  return .055*r*r+4399.89*r**6/(6*8**4)+2200*(t*t-r*r)
}

test('the heavy controls use mouse or arrow yaw, A/D lateral and both Shift/Ctrl pairs for vertical thrust',()=>{
  for(const [key,sign] of [['ArrowLeft',1],['ArrowRight',-1]]){
    const f=new Flight(undefined,'heavy')
    f.started=true
    run(f,30,key)
    assert.ok(sign*f.yaw>0&&sign*f.spin.y>0)
    assert.equal(f.power,0)
    for(const hull of ['transport','falcon','keel']){
      const old=new Flight(undefined,hull)
      old.started=true
      run(old,30,sign>0?'KeyA':'KeyD')
      assert.ok(-sign*old.burn.x>0&&Math.abs(old.yaw)<1e-7)
      run(old,1,'ShiftLeft')
      assert.equal(old.power,0)
      assert.equal(old.startFar(),false)
    }
  }
  for(const [key,axis,sign] of [
    ['KeyA','x',-1],['KeyD','x',1],['KeyW','z',-1],['KeyS','z',1],
    ['ShiftLeft','y',1],['ShiftRight','y',1],['ControlLeft','y',-1],['ControlRight','y',-1]
  ]){
    const f=new Flight(undefined,'heavy')
    f.started=true
    run(f,30,key)
    assert.ok(sign*f.localSpeed[axis]>0&&sign*f.burn[axis]===f.power,key)
    assert.ok(Math.abs(f.yaw)<1e-7)
  }
})

test('preparation takes 120 s then counts down 30 s and requires a fresh thrust command',()=>{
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
  assert.equal(h.remaining,30)
  assert.equal(h.finalSeconds,30)
  run(f,3599,'KeyW')
  assert.equal(h.finalSeconds,1)
  assert.ok(!f.cruise&&h.preparing&&h.acceleration>14&&h.acceleration<16)
  assert.equal(f.charge,reserve)
  run(f,1,'KeyW')
  assert.ok(f.cruise&&!h.preparing&&h.interlock)
  assert.equal(h.remaining,0)
  assert.equal(h.finalSeconds,0)
  run(f,120,'ShiftRight')
  assert.equal(f.power,0)
  assert.equal(f.charge,reserve)
  run(f,1)
  assert.ok(!h.interlock&&f.power===0)
  run(f,1,'KeyW')
  near(h.acceleration,impulse(stepSize)/stepSize,1e-8)
  run(f,960,'KeyW')
  near(h.acceleration,(impulse(8+stepSize)-impulse(8))/stepSize,1e-6)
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
  assert.equal(f.deltaV,56e6)
  run(f,1200,'KeyW')
  near(f.localSpeed.z,-impulse(10),1)
  near(f.stopDistance,stopRange(10),5)
  near(f.deltaV,reserve-impulse(10),.001)
  const charge=f.charge,speed=f.localSpeed.z
  run(f,240)
  assert.equal(f.power,0)
  assert.equal(f.charge,charge)
  near(f.localSpeed.z,speed,.01)
  run(f,1200,'KeyS')
  near(f.localSpeed.z,0,1)
  near(f.deltaV,reserve-2*impulse(10),.001)
  run(f,120,'KeyS')
  near(f.localSpeed.z,impulse(11)-impulse(10),1)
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
  near(propellant-f.fuel,1824000/exhaust*(.18+.82/(3*1.5**2)),1e-6)
  run(f,120,'KeyW')
  near(propellant-f.fuel,1824000/exhaust*(2-1.5*.82*2/3),1e-6)
  assert.equal(f.charge,reserve)
  const g=ready()
  g.helm.step(-1)
  run(g,1080,'KeyW','KeyZ')
  near(g.helm.acceleration,.005*(impulse(9)-impulse(9-stepSize))/stepSize,.001)
  near(g.deltaV,reserve-.005*impulse(9),.001)
  const fine=g.helm.stop(g)
  near(fine.along,.005*stopRange(fine.duration),1e-6)
  near(.005*impulse(fine.duration),-g.localSpeed.z,1e-6)
  run(g,1)
  const normal=g.helm.stop(g)
  near(normal.along,.5*stopRange(normal.duration),1e-6)
  near(.5*impulse(normal.duration),-g.localSpeed.z,1e-6)
  assert.ok(normal.along<fine.along)
  run(g,961,'KeyW')
  g.charge=20
  run(g,1,'KeyW')
  near(g.helm.acceleration*stepSize,20,.001)
  assert.equal(g.deltaV,0)
  run(g,1,'KeyW')
  assert.equal(g.power,0)
  assert.ok(g.toggleDrive()&&!g.cruise)
  assert.equal(g.toggleDrive(),false)
})

test('armed coasting restores full RCS, preserves free rotation and can damp it without braking translation',()=>{
  const f=ready(),normal=new Flight(undefined,'heavy')
  normal.startFar()
  normal.started=true
  run(normal,240,'ArrowLeft')
  run(f,600,'KeyW')
  const v=f.relative.length()
  run(f,240,'ArrowLeft')
  const rate=shipState(f).spin.y
  near(rate,shipState(normal).spin.y,1e-7)
  assert.equal(f.helm.toggle(),false)
  run(f,600,'ArrowLeft')
  const fast=shipState(f).spin.y
  assert.ok(fast>rate&&fast<1.51)
  const fuel=f.fuel
  run(f,120)
  near(shipState(f).spin.y,fast,1e-8)
  assert.equal(f.fuel,fuel)
  assert.equal(f.helm.toggle(),true)
  run(f,720)
  assert.ok(shipState(f).spin.length()<1e-7)
  near(f.relative.length(),v,.1)
  assert.equal(f.helm.damage,0)
  assert.equal(f.result,'')
})

test('opposed controls cancel, combined thrust respects the drive limit and sustained shear is dangerous',()=>{
  const f=ready()
  run(f,120,'KeyW','KeyS','KeyA','KeyD','ControlLeft','ShiftRight')
  assert.equal(f.deltaV,reserve)
  assert.equal(f.power,0)
  run(f,961,'ControlRight')
  near(f.helm.acceleration,4400,.001)
  assert.ok(f.burn.y<0&&f.localSpeed.y<0)
  run(f,1,'ShiftLeft')
  near(f.helm.acceleration,sideImpulse(stepSize)/stepSize,1e-8)
  run(f,960,'ShiftLeft')
  assert.ok(f.burn.y>0&&f.localSpeed.y>0)
  // At high substep resolution the newly fired axial coil and already
  // open side valve together would exceed the shared instantaneous cap.
  f.helm.advance(f,new Set(['KeyW','ShiftLeft','KeyD']),stepSize/16)
  near(f.helm.acceleration,fieldThrust,.001)
  assert.ok(f.burn.x>0&&f.burn.y>0&&f.burn.z<0)
  run(f,961,'KeyW','ShiftLeft','KeyD')
  run(f,1200,'ShiftLeft','KeyD')
  assert.equal(f.result,'breakup')
})

test('brief overload recovers, sustained powered turn breaks the hull and records spin at failure',()=>{
  const f=ready()
  run(f,960,'KeyW')
  run(f,160,'KeyW','ArrowLeft')
  const load=f.helm.damage
  assert.ok(f.helm.stress>1&&load>0&&load<1)
  run(f,600)
  assert.ok(f.helm.damage<load&&f.helm.stress<1)
  run(f,1500,'KeyW','ArrowLeft')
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
  const shell=f.world.eq*1000+420000
  let remaining=Infinity
  for(let i=0;i<10000&&remaining>1e5;i++){
    run(f,1,'KeyW')
    remaining=f.helm.margin(f,shell)
  }
  assert.ok(remaining>0&&remaining<1e5)
  const stop=f.stopDistance
  const {duration}=f.helm.stop(f)
  const v=f.localSpeed
  const r=f.target.clone().sub(f.p).applyQuaternion(f.q.clone().invert())
  const across=Math.hypot(r.x-v.x*duration,r.y-v.y*duration)
  near(remaining,-r.z-Math.sqrt(shell**2-across**2)-stop,1e-6)
  run(f,1,'KeyZ')
  near(f.stopDistance,.01*stopRange(f.helm.stop(f).duration),1e-4)
  assert.ok(f.stopDistance>f.distance)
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
  run(f,245,'Enter')
  assert.equal(f.result,'docked')
  assert.ok(f.selectHull('keel'))
  assert.ok(f.undock())
  assert.equal(f.hull,'keel')
  assert.equal(f.fuel,3600)
  f.reset()
  f.selectHull('heavy')
  f.p.set(0,0,23)
  f.started=true
  run(f,1)
  assert.equal(f.result,'impact')
})

test('Space is read-only during ordinary flight and never locks a heavy ship to the station',()=>{
  for(const hull of ['heavy','tower','cargo','halo']){
    const a=new Flight(undefined,hull),b=new Flight(undefined,hull)
    assert.ok(a.heavy)
    for(const f of [a,b]){
      f.started=true
      f.v.set(4,-2,-20)
    }
    for(let i=0;i<90;i++){
      const plan=brakingPlan(a)
      assert.deepEqual(plan.steps.map(s=>s.key),['S','A','Shift'])
      run(a,1,'Space')
      run(b,1)
    }
    for(const k of ['p','v','q','spin','charge','fuel','power','link'])assert.deepEqual(a[k],b[k],hull+' '+k)
    a.reset()
    a.designate('port')
    a.p.set(0,0,a.dockMin+3)
    a.started=true
    run(a,245,'Space')
    assert.equal(a.result,'')
    assert.equal(a.link,0)
    run(a,245,'Enter')
    assert.equal(a.result,'docked')
  }
})

test('the field stop projection includes coasting on the other axes, fine thrust and reserve limits',()=>{
  const f=new Flight(undefined,'heavy')
  f.cruise=true
  f.v.set(4400,-2200,-160000)
  for(const gain of [1,.01]){
    f.helm.fine=gain<1
    const p=brakingPlan(f)
    assert.deepEqual(p.steps.map(s=>s.key),['S','A','Shift'])
    const [z,x,y]=p.steps.map(s=>s.duration)
    near(impulse(z)*gain,160000,1e-6)
    near(sideImpulse(x)*gain,4400,1e-6)
    near(sideImpulse(y)*gain,2200,1e-6)
    near(p.seconds,z+x+y,1e-9)
    const distance=Math.hypot(stopRange(z)*gain,
      4400*z+sideRange(x)*gain,2200*(z+x)+sideRange(y)*gain)
    near(p.distance,distance,1e-6)
  }
  f.v.negate()
  assert.deepEqual(brakingPlan(f).steps.map(s=>s.key),['W','D','Ctrl'])
  f.charge=161000
  const short=brakingPlan(f)
  assert.ok(short.short&&short.distance===null&&short.seconds===null)
  assert.equal(f.charge,161000)
})

test('conventional stop estimate matches a hand-flown S burn as propellant mass falls',()=>{
  const f=new Flight(undefined,'heavy')
  f.v.z=-18
  const plan=brakingPlan(f)
  const spent=(dry+propellant)*-Math.expm1(-18/exhaust)
  near(plan.seconds,spent*exhaust/1296000+1.5*.82*2/3,1e-8)
  const controls=new Set(['KeyS'])
  // Resolve the curved acceleration profile with a fine midpoint integral.
  const step=stepSize/16
  let distance=0,time=0
  for(let i=0;time<plan.seconds;i++){
    if(i===1440||i===4800){
      const remaining=brakingPlan(f)
      near(remaining.seconds,plan.seconds-time,1e-8)
      near(remaining.distance,plan.distance-distance,1e-6)
    }
    const dt=Math.min(step,plan.seconds-time)
    const a=f.helm.advance(f,controls,dt)
    distance-=dt*(f.v.z+a.z*.5*dt)
    f.v.addScaledVector(a,dt)
    time+=dt
  }
  near(propellant-f.fuel,spent,1e-6)
  near(f.v.z,0,1e-7)
  near(plan.distance,distance,1e-6)
})

test('a held field brake carries its existing thrust into the time and distance remaining',()=>{
  // Isolate the straight-line assumptions of the guide from orbital drift.
  const f=new Flight(undefined,'heavy'),controls=new Set(['KeyS'])
  f.body='sun'
  f.cruise=true
  f.v.z=-impulse(10)
  for(let tick=0;tick<1200;tick++){
    const t=tick*stepSize
    if(tick%60===0){
      const plan=brakingPlan(f)
      near(plan.seconds,10-t,1e-8)
      const remaining=stopRange(10)-stopRange(t)-t*(impulse(10)-impulse(t))
      near(plan.distance,remaining,1e-5)
      near(f.stopDistance,remaining,1e-5)
    }
    const a=f.helm.advance(f,controls,stepSize)
    f.v.addScaledVector(a,stepSize)
  }
  near(f.v.z,0,1e-6)
  near(reserve-f.charge,impulse(10),1e-5)
})

test('all four crewed field drives pass 100 km/s within one second, then accelerate more gently',()=>{
  for(const hull of ['heavy','tower','cargo','halo']){
    const f=new Flight(undefined,hull)
    f.body='sun'
    f.cruise=true
    const controls=new Set(['KeyW'])
    let previous=fieldThrust
    for(let tick=1;tick<=1200;tick++){
      const a=f.helm.advance(f,controls,stepSize)
      f.v.addScaledVector(a,stepSize)
      assert.ok(a.z<0&&-a.z<previous)
      previous=-a.z
      if(tick===60)near(-f.v.z,55307,1)
      if(tick===113)assert.ok(-f.v.z>100000)
      if(tick===120)near(-f.v.z,106149,1)
      if(tick===1200)near(-f.v.z,915740,1)
    }
    near(reserve-f.charge,-f.v.z,1e-5)
    assert.equal(f.helm.damage,0)
  }
})

test('the brake projection crosses from logarithmic response into continuous power without a jump',()=>{
  const f=new Flight(undefined,'heavy')
  f.body='sun'
  f.cruise=true
  f.v.z=-impulse(180)
  const controls=new Set(['KeyS'])
  let t=0
  for(const end of [0,.1,80,143.99,144,144.01,160,180]){
    if(end>t)f.v.addScaledVector(f.helm.advance(f,controls,end-t),end-t)
    const plan=f.helm.stop(f)
    near(plan.duration,180-end,1e-7)
    near(plan.along,stopRange(180)-stopRange(end)-end*(impulse(180)-impulse(end)),1e-5)
    t=end
  }
  near(f.v.z,0,1e-7)
})

test('the same tap and long burn give equal impulses across physics substeps and irregular time steps',()=>{
  const forward=new Set(['KeyW'])
  for(const hull of ['heavy','tower','cargo','halo']){
    for(const parts of [[stepSize],[.017,.002,.031,.0001],[.375,.1875]]){
      const f=new Flight(undefined,hull)
      f.body='sun'
      f.cruise=true
      let time=0
      for(const end of [.1,1,4,7.9,8.2,10]){
        for(let i=0;time<end;i++){
          const dt=Math.min(end-time,parts[i%parts.length])
          const a=f.helm.advance(f,forward,dt)
          f.v.addScaledVector(a,dt)
          time+=dt
        }
        near(f.v.z,-impulse(end),1e-6)
        near(reserve-f.charge,impulse(end),1e-5)
      }
      assert.ok(f.helm.acceleration>rating(10)&&f.helm.acceleration<rating(9.5))
      assert.equal(f.fuel,f.tank)
    }
  }
})

test('a release, opposed inputs and direct reversal restart only the affected thrust ramp',()=>{
  const f=ready()
  run(f,480,'KeyW')
  const charge=f.charge
  run(f,1)
  assert.equal(f.power,0)
  assert.equal(f.charge,charge)
  run(f,1,'KeyW')
  near(f.helm.acceleration,impulse(stepSize)/stepSize,1e-7)
  run(f,480,'KeyW')
  const before=f.charge
  run(f,2,'KeyW','KeyS')
  assert.equal(f.power,0)
  assert.equal(f.charge,before)
  run(f,1,'KeyW')
  near(f.helm.acceleration,impulse(stepSize)/stepSize,1e-7)
  run(f,479,'KeyW')
  run(f,1,'KeyW','KeyD')
  near(f.burn.x*fieldThrust/2.6,sideImpulse(stepSize)/stepSize,1e-7)
  near(-f.burn.z*fieldThrust/2.6,(impulse(4+stepSize)-impulse(4))/stepSize,1e-6)
  run(f,1,'KeyS')
  assert.ok(f.burn.z>0)
  near(f.helm.acceleration,impulse(stepSize)/stepSize,1e-7)
})

test('continuous power preserves the maximum field delta-v and cannot spend more than the remaining charge',()=>{
  const f=new Flight(undefined,'heavy'),forward=new Set(['KeyW'])
  f.body='sun'
  f.cruise=true
  const untilEmpty=Math.ceil(144+(reserve-impulse(144))/rating(144))
  for(let i=0;i<=untilEmpty;i++){
    const a=f.helm.advance(f,forward,1)
    f.v.add(a)
    assert.ok(f.charge>=0)
    near(-f.v.z,Math.min(reserve,impulse(i+1)),1e-5)
  }
  assert.equal(f.power,0)
  assert.equal(f.charge,0)
  assert.equal(f.fuel,propellant)
})

test('a held lateral key interlocks the field, while Q and E command opposite rolls',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  f.toggleDrive()
  run(f,150*120-1)
  run(f,1,'KeyD')
  assert.ok(f.cruise&&f.helm.interlock)
  assert.equal(f.power,0)
  run(f,18,'KeyQ')
  assert.ok(!f.helm.interlock&&f.spin.z>0)
  run(f,60,'KeyE')
  assert.ok(f.spin.z<0)
  assert.equal(f.charge,reserve)
  run(f,1,'KeyD')
  assert.ok(f.burn.x>0)
})

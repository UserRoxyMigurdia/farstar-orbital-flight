import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {fleet} from '../src/harbor.js'
import {cloudDepth} from '../src/entry-sky.js'
import {atmospheres,density,airForces,observationRate} from '../src/atmosphere.js'
import {polarAxis} from '../src/cruise.js'
import {gasLag} from '../src/entry-debris.js'

const V=(...v)=>new Vector3(...v),none=new Set()
const run=(f,n,dt=stepSize)=>{for(let i=0;i<n&&!f.result;i++)f.advance(none,dt)}
function entry(body,hull='heavy'){
  const f=new Flight(undefined,hull)
  assert.ok(f.startEntry(body))
  return f
}
function polar(body,height,velocity){
  const f=new Flight(undefined,'heavy')
  f.started=true;f.body=body
  const up=polarAxis(f.world,0)
  const radius=up.clone().multiplyScalar((f.world.polar+height)*1000)
  f.p.copy(radius).sub(f.world.radial)
  f.v.crossVectors(f.world.omega,radius).negate().addScaledVector(up,-velocity)
  return f
}

test('seven density profiles are monotone, taper to vacuum and preserve their reference values',()=>{
  assert.equal(Object.keys(atmospheres).length,7)
  for(const profile of Object.values(atmospheres)){
    let rho=Infinity
    for(let h=0;h<profile.top;h+=.5){
      const sample=density(profile,h)
      assert.ok(sample>0&&sample<=rho)
      rho=sample
    }
    assert.equal(density(profile,profile.top),0)
    for(const [z,d] of profile.layers.slice(0,-1))assert.ok(Math.abs(density(profile,z)-d)<1e-9)
  }
})

test('all 63 hull and atmosphere pairings fail in flight, without a surface impact or a fixed countdown',()=>{
  const causes=new Set()
  for(const body of Object.keys(atmospheres))for(const hull of Object.keys(fleet)){
    const f=entry(body,hull)
    run(f,1)
    const [alt,speed]=atmospheres[body].trial
    assert.ok(Math.abs(f.air.height-alt)<1e-4)
    assert.ok(Math.abs(f.air.speed-speed)<1e-3)
    const dry=f.dryMass
    for(let i=0;i<7200&&!f.result;i++){
      assert.equal(observationRate(f,stepSize),1,hull+' / '+body)
      f.advance(none)
    }
    assert.equal(f.result,'entryBreakup',hull+' / '+body)
    assert.ok(f.impact.height>0&&f.impact.height<alt)
    assert.ok(f.air.load>=1&&f.air.glow>.4)
    assert.ok(f.time>5&&f.time<60)
    assert.equal(f.shed.length,8)
    assert.ok(cloudDepth(f.air)>.24)
    assert.ok(f.time-f.shed[0].time>5)
    assert.ok(f.time-f.shed.at(-1).time>.2)
    assert.ok(f.shed.every((x,i)=>x.mass>0&&x.speed>0&&x.pressure>0&&(!i||f.shed[i-1].time<x.time)))
    assert.ok(Math.abs(f.shedMass-dry*.18)<1e-6)
    assert.ok(Math.abs(f.mass-(dry*.82+f.fuel))<1e-6)
    assert.ok(f.impact.velocity.length()>1000&&f.impact.normal.dot(f.impact.velocity)<0)
    causes.add(f.impact.cause)
    assert.equal(f.power,0)
    assert.equal(f.impact.kind,f.result)
  }
  assert.ok(causes.has('热防护失效')&&causes.has('结构疲劳'))
})

test('real flight at high latitude uses oblate heights and atmospheric-relative velocity under every target',()=>{
  for(const id of ['earth','mars','venus','uranus','saturn','neptune']){
    const h=atmospheres[id].trial[0]*.85
    const f=polar(id,h,3000),a=V()
    f.orbitTime=stepSize
    airForces(f,a,stepSize)
    assert.equal(f.trial,false)
    assert.ok(Math.abs(f.air.height-h)<1e-5)
    assert.ok(Math.abs(f.air.speed-3000)<1e-6)
    assert.ok(Math.abs(f.air.pressure-.5*f.air.rho*3000**2)<.001)
    assert.ok(a.dot(f.air.direction)<0)
    const g=polar(id,h,0)
    g.orbitTime=stepSize
    airForces(g,V(),stepSize)
    assert.ok(g.air.drag<1e-12&&g.air.glow===0)
  }
})

test('turning broadside increases drag, and an outbound skim can cool without failure',()=>{
  const f=entry('earth'),g=entry('earth')
  g.q.multiply(g.q.clone().setFromAxisAngle(V(0,1,0),Math.PI/2))
  run(f,1);run(g,1)
  assert.ok(g.air.drag>f.air.drag*2&&g.heat>f.heat)
  const flyby=polar('earth',160,-1900)
  flyby.heat=.4
  run(flyby,1500)
  assert.equal(flyby.result,'')
  assert.equal(flyby.air,null)
  assert.ok(flyby.heat<.4)
  flyby.reset()
  assert.equal(flyby.heat,0)
  assert.equal(flyby.entryTrial,'')
  assert.equal(flyby.air,null)
})

test('a single extreme speed step cannot skip atmospheric failure, Mercury remains airless',()=>{
  const f=polar('earth',201,28e6)
  run(f,1)
  assert.equal(f.result,'entryBreakup')
  assert.ok(f.air.height>0&&f.air.height<=atmospheres.earth.top)
  assert.ok(f.time<stepSize)
  const g=polar('mercury',2,7000)
  assert.equal(g.startEntry('mercury'),false)
  run(g,130)
  assert.equal(g.result,'surfaceImpact')
  assert.equal(g.air,null)
  assert.equal(g.heat,0)
})

test('the giant planet reference pressure level cannot behave like a rocky landing pad',()=>{
  for(const id of ['jupiter','saturn','uranus','neptune']){
    const f=polar(id,4,12)
    run(f,2)
    assert.equal(f.result,'entryBreakup')
    assert.equal(f.impact.cause,'外压超限')
    assert.ok(f.air.height>0&&f.air.glow===0)
  }
})

test('entry heating converges with smaller steps and lighter pieces lose more ground in air',()=>{
  const f=entry('earth'),g=entry('earth')
  run(f,5000);run(g,10000,stepSize/2)
  assert.ok(Math.abs(f.impact.height-g.impact.height)<.04)
  assert.equal(gasLag(7600,0,.03,2),0)
  const skin=gasLag(7600,5200,.03,2)
  assert.ok(skin>gasLag(7600,5200,.003,2))
  assert.ok(skin>0&&skin<7600*2)
})

test('shed mass and fatigue persist during a skip out of the air, repair on docking or reset',()=>{
  const f=entry('earth'),mass=f.mass,retro=f.helm.retro(f)
  run(f,3300)
  assert.ok(!f.result&&f.shed.length>=5&&f.fatigue>0)
  assert.ok(f.mass<mass&&f.helm.retro(f)>retro&&Math.abs(f.mass+f.shedMass-mass)<1e-6)
  const events=f.shed,damage=f.fatigue,count=events.length,heat=f.heat
  const r=polarAxis(f.world,f.orbitTime).multiplyScalar((f.world.polar+201)*1000)
  f.p.copy(r).sub(f.world.radial)
  run(f,3)
  assert.equal(f.air,null)
  assert.equal(f.fatigue,damage)
  assert.ok(f.heat<heat)
  assert.equal(f.shed.length,count)
  f.result='docked';f.undock()
  assert.equal(f.shed.length,0)
  assert.equal(f.mass,mass)
  assert.equal(f.fatigue,0)
  assert.notEqual(f.shed,events)
  f.startEntry('mars')
  run(f,2000)
  assert.ok(f.shed.length>0)
  f.reset()
  assert.equal(f.shedMass,0)
  assert.equal(f.shed.length,0)
})

test('a steeper or faster entry can still overload joints, normal flight requires no target or trial',()=>{
  const f=polar('earth',80,18000)
  f.mark='gate'
  run(f,1200)
  assert.equal(f.entryTrial,'')
  assert.equal(f.impact.cause,'动压超限')
  assert.ok(f.impact.height>22)
  assert.equal(f.mark,'gate')
})

function observe(f){
  const stages=new Set()
  let ticks=0,largestJump=0,load=0
  while(!f.result&&ticks<2500){
    const rate=observationRate(f,stepSize)
    assert.ok(rate>0&&rate<=1)
    f.advance(none,rate*stepSize)
    if(f.air){
      stages.add(f.shed.length)
      largestJump=Math.max(largestJump,f.air.load-load)
      load=f.air.load
    }
    ticks++
  }
  assert.equal(f.result,'entryBreakup',f.body)
  assert.ok(largestJump<.003,f.body+' load jump '+largestJump)
  assert.equal(stages.size,9)
  return ticks
}

test('entry clock resolves field-speed dives through all seven atmospheres without braking',()=>{
  for(const [id,profile] of Object.entries(atmospheres)){
    const f=polar(id,profile.top+26,28e6)
    const ticks=observe(f)
    assert.ok(ticks>400&&ticks<1300)
    assert.ok(f.time<stepSize)
    assert.ok(f.impact.speed>27.99e6)
  }
})

test('a shallow Jovian skim and a rapid pressure failure preserve every separation stage',()=>{
  const f=polar('jupiter',atmospheres.jupiter.top+.002,150000)
  const tangent=V().crossVectors(polarAxis(f.world,0),V(1,0,0)).normalize()
  f.v.addScaledVector(tangent,Math.sqrt((28e6)**2-150000**2))
  observe(f)
  assert.equal(f.impact.cause,'热防护失效')
  const g=polar('earth',atmospheres.earth.top+.5,18000)
  observe(g)
  assert.equal(g.impact.cause,'动压超限')
})

test('clock anticipates an oblate atmosphere crossing even on a radially outbound trajectory',()=>{
  const f=polar('saturn',2000,0)
  const w=f.world,pole=polarAxis(w,0)
  const east=V().crossVectors(pole,w.sun).normalize()
  const radial=pole.clone().add(east).normalize()
  const tangent=east.clone().sub(pole).normalize()
  const surface=w.eq/Math.sqrt(1+((w.eq/w.polar)**2-1)*.5)
  const r=radial.clone().multiplyScalar((surface+atmospheres.saturn.top+1)*1000)
  f.p.copy(r).sub(w.radial)
  f.v.crossVectors(w.omega,r).negate().addScaledVector(tangent,27.99e6).addScaledVector(radial,1000)
  assert.ok(f.v.dot(radial)>0)
  assert.ok(observationRate(f,stepSize)<1)
  observe(f)
  assert.ok(f.time<stepSize)
})

test('outbound coasting and high-speed flight in vacuum do not slow the clock',()=>{
  for(const f of [polar('earth',177,-28e6),polar('earth',720,28e6),polar('mercury',2,28e6)]){
    assert.equal(observationRate(f,stepSize),1)
  }
})

test('a full-power dive from far Earth orbit gives the pilot time to see all eight failures',()=>{
  const f=new Flight(undefined,'heavy')
  assert.ok(f.startFar())
  assert.ok(f.toggleDrive())
  run(f,18000)
  const forward=new Set(['KeyW'])
  let start,visible=0
  const stages=new Set()
  for(let i=0;i<15000&&!f.result;i++){
    const rate=observationRate(f,stepSize)
    f.advance(forward,stepSize*rate)
    if(!f.air)continue
    start??=f.time
    visible+=stepSize
    stages.add(f.shed.length)
  }
  assert.equal(f.result,'entryBreakup')
  assert.equal(stages.size,9)
  // The logarithmic drive reaches the air at ~7,251 km/s. The onboard
  // clock advances just over a millisecond during the slowed breakup.
  assert.ok(f.time-start>.001&&f.time-start<.0012)
  assert.ok(visible>5&&visible<7)
  assert.ok(Math.abs(f.impact.speed-7.251e6)<1e4)
  assert.ok(f.impact.height>160)
})

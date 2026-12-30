import {mainBurn,trimBurns} from './transfer.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {planetList,worlds,moonPosition} from '../src/system.js'
import {polarAxis} from '../src/cruise.js'
import {AU,sunWorld,sphereRadius,planetState,frameRotation,sunDirection,
  shipState,leaveOrbit,targetState,targetMotion,solarStep,solarGravity,
  moonState,earthMoon,moonCollisions,moonGravity,surfaceHit} from '../src/solar.js'

const V=(...a)=>new Vector3(...a)
function near(a,b,bound){
  assert.ok(Math.abs(a-b)<bound,`${a} vs ${b} exceeds ${bound}`)
}
const coast=new Set()
function run(f,n,...keys){
  const inputs=keys.length?new Set(keys):coast
  for(let i=0;i<n&&!f.result;i++)f.advance(inputs)
}

test('all eight orbits have real scale, continuous positions, velocities and illumination',()=>{
  assert.equal(AU,149597870700)
  assert.ok(sphereRadius('earth')>924e6&&sphereRadius('earth')<926e6)
  for(const w of planetList){
    const id=w.id,t=813789
    const {p,v}=planetState(id,t)
    const r=w.au*AU
    near(p.length(),r,.002)
    near(v.length(),Math.sqrt(sunWorld.mu/r),1e-8)
    const diff=planetState(id,t+1).p.sub(planetState(id,t-1).p).multiplyScalar(.5)
    assert.ok(v.distanceTo(diff)<.002)
    assert.ok(sunDirection(id,0).distanceTo(w.sun)<1e-12)
    assert.ok(sunDirection(id,t).applyQuaternion(frameRotation(id,t)).distanceTo(p.normalize().negate())<1e-12)
    const {p:next}=planetState(id,t+2*Math.PI*r/v.length())
    assert.ok(next.distanceTo(planetState(id,t).p)<.02)
  }
  const gravity=solarGravity(V(AU,0,0),0)
  near(gravity.x,-sunWorld.mu/AU**2,1e-6)
})

test('entry, exit and target velocities agree in all rotating and inertial frames',()=>{
  for(const w of planetList){
    const id=w.id,t=21954,r=sphereRadius(id)
    const center=planetState(id,t)
    const f={body:'sun',orbitTime:t,p:center.p.clone().add(V(r*.985,0,0)),
      v:center.v.clone().add(V(-28e6,8100,1)),spin:V(.015,.091,-.02),
      q:new Quaternion().setFromAxisAngle(V(1,0,0),.7)}
    const state=shipState(f)
    assert.equal(solarStep(f,V(),0),id)
    const actual=shipState(f)
    assert.ok(state.p.distanceTo(actual.p)<.003)
    assert.ok(state.v.distanceTo(actual.v)<1e-6)
    assert.ok(state.spin.distanceTo(actual.spin)<1e-12)
    assert.ok(state.q.angleTo(actual.q)<1e-7)
    assert.equal(leaveOrbit(f),null)
    const local=targetState(f,id)
    assert.ok(local.p.distanceTo(w.radial.clone().negate())<1e-6)
    assert.equal(local.v.lengthSq(),0)
    for(const other of ['sun','earth','neptune']){
      const motion=targetMotion(f,other)
      const inertial=planetState(other,t)
      const frame=frameRotation(id,t)
      assert.ok(motion.relative.applyQuaternion(frame).distanceTo(state.v.clone().sub(inertial.v))<1e-6)
      assert.ok(motion.p.sub(f.p).applyQuaternion(frame).distanceTo(inertial.p.sub(state.p))<.01)
    }
    // Move beyond the outer edge and repeat in the opposite direction.
    f.p.add(w.radial).multiplyScalar(1.03).sub(w.radial)
    const outward=shipState(f)
    assert.equal(leaveOrbit(f),'sun')
    assert.ok(outward.p.equals(f.p)&&outward.v.equals(f.v))
    assert.equal(solarStep(f,V(),stepSize),null)
  }
})

test('solar gravity permits inertial travel beyond Neptune and catches the photosphere',()=>{
  const f={body:'sun',p:V(52*AU,0,0),v:V(6e6,200,80),orbitTime:stepSize}
  assert.equal(solarStep(f,V(),stepSize),null)
  assert.ok(f.p.x>52*AU&&f.v.x>5999999)
  f.v.set(-28e6,0,0)
  f.p.set(sunWorld.eq*1000+1000,0,0)
  solarStep(f,V(),stepSize)
  assert.equal(f.result,'surfaceImpact')
  near(f.p.x,sunWorld.eq*1000,.001)
  assert.ok(f.impact.normal.x>.999)
})

test('planetary impact uses oblate radii and detects a high-speed grazing chord',()=>{
  const w=worlds.saturn,n=polarAxis(w,stepSize)
  const prior=n.clone().multiplyScalar(w.polar*1000+1200).sub(w.radial)
  const f={body:'saturn',p:prior.clone().addScaledVector(n,-6000),v:n.clone().multiplyScalar(-720000),orbitTime:stepSize}
  assert.ok(surfaceHit(f,prior,stepSize))
  near(f.p.clone().add(w.radial).length(),w.polar*1000,.003)
  assert.ok(f.impact.normal.dot(n)>.99999&&f.impact.velocity.dot(n)<0)
  // Both endpoints are clear, yet the swept segment enters Earth's surface.
  const start=V(6370999,-100000,0).sub(worlds.earth.radial)
  const earth={body:'earth',p:start.clone().add(V(0,200000,0)),v:V(0,24e6,0),orbitTime:stepSize}
  assert.ok(surfaceHit(earth,start,stepSize))
  near(earth.p.clone().add(worlds.earth.radial).length(),6371000,.001)
})

test('local moon geometry matches the sky and intercepts swept paths at 28,000 km/s',()=>{
  const t=1945.89
  near(earthMoon(t).p.add(worlds.earth.radial).length(),384400e3,.001)
  for(const w of planetList){
    const m=moonState(w.id,t)
    assert.equal(m!==null,!!w.moon||w.id==='earth')
    if(!m)continue
    if(w.moon){
      const image=m.p.clone().add(w.radial).applyAxisAngle(w.axis,w.rate*t)
        .applyMatrix3(w.frame).divideScalar(w.eq*1000)
      assert.ok(moonPosition(w,t).distanceTo(image)<1e-11)
    }
    const d=moonState(w.id,t+.01).p.sub(moonState(w.id,t-.01).p).multiplyScalar(50)
    assert.ok(m.v.distanceTo(d)<.01)
    assert.equal(moonGravity(V(),w,t).lengthSq(),0)
    assert.ok(moonGravity(m.p.clone().add(V(m.radius*1.01,0,0)),w,t).x<0)
    const before=moonState(w.id,t-stepSize)
    const prior=before.p.clone().add(V(m.radius+1000,0,0))
    const f={body:w.id,orbitTime:t,p:m.p.clone().add(V(m.radius+1000-28e6*stepSize,0,0)),
      v:m.v.clone().add(V(-28e6,0,0))}
    assert.ok(moonCollisions(f,prior,stepSize))
    assert.equal(f.result,'moonImpact')
    near(f.p.distanceTo(m.p),m.radius,.001)
    assert.ok(f.impact.velocity.dot(f.impact.normal)<-27e6)
  }
})

test('manual reverse burn escapes Earth without a jump or a velocity reset',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  assert.ok(f.toggleDrive())
  run(f,15600)
  run(f,14400,'KeyS')
  assert.equal(f.result,'')
  assert.equal(f.body,'sun')
  assert.equal(f.transits,0)
  assert.equal(f.course,'earth')
  near(f.relative.length(),9088012.8,5)
  near(f.distance,946268126,1000)
  assert.ok(f.setCourse('mars'))
  assert.ok(f.distance>.3*AU)
})

test('manual thrust, reverse and tangential trim insert the heavy ship into low orbit',()=>{
  const f=new Flight(undefined,'heavy')
  assert.ok(f.startFar())
  assert.ok(f.toggleDrive())
  run(f,15600)
  near(f.distance,430e6,.1)
  run(f,mainBurn,'KeyW')
  assert.ok(f.closing>5.56e6)
  run(f,mainBurn,'KeyS')
  for(const burn of trimBurns)run(f,...burn)
  assert.equal(f.result,'')
  assert.ok(f.time<305)
  near(f.altitude,421.29762,.2)
  near(f.orbitalSpeed,Math.sqrt(worlds.earth.mu/f.distance)/1000,.0002)
  assert.ok(Math.abs(f.closing)<.5)
  const altitude=f.altitude
  run(f,24000)
  near(f.altitude,altitude,.1)
  assert.equal(f.result,'')
})

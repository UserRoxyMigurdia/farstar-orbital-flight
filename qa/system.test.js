import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {Flight,stepSize,portalRadius} from '../src/flight.js'
import {worlds,routes,planetList,orbitSpeed,moonPosition,braces,outfitting,solarFlux} from '../src/system.js'

const none=new Set()
function until(f,ready,seconds=140){
  for(let n=0;n<seconds/stepSize&&!f.result&&!ready();n++)f.advance(none)
  assert.ok(ready(),[f.body,'->',f.destination,f.result,f.time,f.p.toArray()].join(' '))
}
function trip(f,w){
  const origin=f.world,transits=f.transits
  assert.ok(f.setRoute(w.id))
  f.jump()
  assert.ok(f.jumping)
  assert.ok(!f.setRoute(origin.id==='earth'?'mars':'earth'))
  until(f,()=>!!f.arrival)
  assert.equal(f.departure.body,origin.id)
  assert.equal(f.body,w.id)
  assert.ok(!f.setRoute(origin.id))
  assert.equal(f.transits,transits+1)
  until(f,()=>!f.arrival)
  assert.equal(f.result,'')
  assert.ok(f.visited.has(w.id))
  assert.equal(f.destination,w.id==='earth'?'hole':'earth')
  assert.ok(!f.auto&&!f.jumping&&!f.observing)
  assert.ok(f.gateDistance>90)
  if(f.planetary){
    assert.equal(f.target,w.site)
    assert.ok(Math.abs(f.altitude-w.height)<1)
    assert.ok(Math.abs(f.orbitalSpeed-orbitSpeed(w))<.002)
  }
}

test('all 72 directed routes cross exactly once, without an Earth layover',()=>{
  assert.equal(routes.length,9)
  assert.equal(planetList.length,8)
  assert.equal(new Set(planetList.map(p=>p.satellite)).size,8)
  let pairs=0
  for(const from of routes)for(const to of routes){
    if(from===to)continue
    const f=new Flight()
    if(from.id!=='earth')trip(f,from)
    assert.ok(!f.setRoute(from.id))
    assert.ok(!f.setRoute('invalid'))
    assert.ok(!f.setRoute('__proto__'))
    trip(f,to)
    pairs++
  }
  assert.equal(pairs,72)
})

test('reference rates, photosphere, and central gravity are world-specific',()=>{
  const speeds=[2.16,6.03,7.66,2.86,35.58,16.08,13.04,14.49]
  for(const [i,w] of planetList.entries()){
    assert.ok(Math.abs(orbitSpeed(w)-speeds[i])<.01)
    assert.ok(Math.abs(w.frame.determinant()-1)<1e-9)
    assert.ok(Math.abs(w.axis.dot(w.up))<1e-9)
    assert.ok(Math.abs(w.sun.length()-1)<1e-9)
    if(i>0)assert.ok(solarFlux(w)<solarFlux(planetList[i-1]))
    const f=new Flight()
    f.body=w.id
    f.started=true
    f.p.set(331,-702,515)
    f.v.set(.45,2.4,-1.7)
    const energy=()=>.5*(f.orbitalSpeed*1000)**2-w.mu/f.p.clone().add(w.radial).length()
    const e=energy(),fuel=f.fuel
    until(f,()=>f.time>=120)
    assert.equal(f.fuel,fuel)
    assert.ok(Math.abs((energy()-e)/e)<1e-10,w.id)
    assert.ok(Math.abs(f.orbitalSpeed-orbitSpeed(w))<.01)
    if(w.moon){
      const m=moonPosition(w,0),later=moonPosition(w,4000)
      assert.ok(m.distanceTo(later)>.001)
      assert.ok(Math.abs(later.length()-w.moon.a)<1e-9)
      assert.ok(w.moon.a>w.distance*.001/w.eq+w.moon.radius)
    }
  }
})

test('Io lies sunward, with its shadow on the visible southern cloud deck',()=>{
  const w=worlds.jupiter
  const o=new Vector3(1,w.eq/w.polar,1)
  const src=moonPosition(w,0).multiply(o)
  const eye=w.radial.clone().multiplyScalar(.001/w.eq).applyMatrix3(w.frame).multiply(o)
  const sun=w.sun.clone().applyMatrix3(w.frame).multiply(o).normalize()
  const t=src.dot(sun),h=t*t-src.lengthSq()+1
  assert.ok(h>0&&t>0)
  const hit=src.clone().addScaledVector(sun,-t+Math.sqrt(h))
  assert.ok(hit.y<0&&hit.dot(eye)>1)
})

test('unassisted passage works from either side of every aperture',()=>{
  for(const w of planetList)for(const side of [-1,1]){
    const f=new Flight()
    f.body=w.id
    f.started=true
    const offset=new Vector3(1,0,0).projectOnPlane(f.normal).normalize()
    assert.equal(f.aperture,w.scale*portalRadius)
    f.p.copy(f.gate).addScaledVector(offset,f.aperture-13).addScaledVector(f.normal,side*.15)
    f.v.copy(f.normal).multiplyScalar(-3*side)
    until(f,()=>!!f.transits,1)
    assert.equal(f.body,'hole')
    assert.equal(f.assisted,false)
    assert.ok(f.arrival>0)
  }
})

test('heating shields, service trunks, truss hoops and coils are solid',()=>{
  for(const w of planetList){
    const points=[[126,0],...outfitting[w.id].map(([deg,length])=>[143+length*.55,deg])]
    if(braces[w.id])points.push([braces[w.id],36])
    for(const [r,angle] of points){
      const f=new Flight()
      f.body=w.id;f.started=true
      const dir=new Vector3(1,0,0).projectOnPlane(f.normal).normalize().applyAxisAngle(f.normal,angle*Math.PI/180)
      f.p.copy(f.gate).addScaledVector(dir,r*w.scale)
      f.advance(none)
      assert.equal(f.result,'gateImpact',w.id+' '+angle)
    }
    const f=new Flight()
    f.started=true;f.body=w.id
    f.p.copy(w.site).z+=w.span*.5+7
    f.advance(none)
    assert.equal(f.result,'contactImpact',w.id)
  }
})

test('a single unrefuelled survey covers all planets, returns and docks',()=>{
  const f=new Flight()
  for(const [index,w] of planetList.entries()){
    if(f.body!==w.id)trip(f,w)
    f.visitProbe()
    until(f,()=>f.observing&&f.logs.has(w.id))
    assert.equal(f.logs.size,index+1)
    assert.equal(f.timeScale,1)
    assert.ok(Math.abs(f.distance-w.standoff)<.16)
    assert.ok(f.speed<.14)
  }
  trip(f,worlds.earth)
  // Earth is both the initial and finishing orbit and the third survey.
  assert.equal(f.transits,9)
  assert.equal(f.logs.size,8)
  assert.ok(f.fuelPercent>20)
  f.engage()
  until(f,()=>f.result==='docked')
  f.reset()
  assert.equal(f.logs.size,0)
  assert.deepEqual([...f.visited],['earth'])
  assert.equal(f.fuelPercent,100)
})

test('stable, slow line of sight is necessary for telemetry and manual thrust releases hold',()=>{
  const f=new Flight()
  trip(f,worlds.mars)
  f.visitProbe()
  until(f,()=>f.link>.15)
  assert.equal(f.logs.size,0)
  const turn=new Set(['ArrowLeft'])
  for(let i=0;i<150;i++)f.advance(turn)
  assert.ok(!f.auto&&!f.observing)
  assert.equal(f.link,0)
  f.visitProbe()
  until(f,()=>f.observing&&f.logs.has('mars'))
  f.advance(new Set(['KeyE']))
  assert.equal(f.observing,false)
  assert.ok(f.power>0)
  f.jump()
  assert.equal(f.timeScale,5)
  f.advance(new Set(['ArrowRight']))
  assert.ok(!f.jumping&&!f.auto)
  assert.equal(f.timeScale,1)
  assert.ok(f.logs.has('mars'))
})

test('returning via a planet does not erase spacecraft 04 or planetary logs',()=>{
  const f=new Flight()
  trip(f,worlds.hole)
  f.inspect(3)
  until(f,()=>f.survey.ready)
  trip(f,worlds.uranus)
  f.visitProbe()
  until(f,()=>f.observing&&f.logs.has('uranus'))
  trip(f,worlds.hole)
  assert.ok(f.survey.ready&&f.logs.has('uranus'))
  assert.equal(f.survey.id,0)
  assert.equal(f.survey.hold,false)
})

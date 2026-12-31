import {codes,solar} from './inputs.mjs'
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
  const origin=f.world
  assert.ok(f.setRoute(w.id))
  f.started=true
  f.p.copy(f.gate).addScaledVector(f.normal,24)
  f.v.copy(f.normal).multiplyScalar(-9)
  until(f,()=>!!f.arrival)
  assert.equal(f.departure.body,origin.id)
  assert.equal(f.body,w.id)
  assert.ok(!f.setRoute(origin.id))
  until(f,()=>!f.arrival)
  assert.equal(f.result,'')
  assert.ok(f.visited.has(w.id))
  assert.equal(f.destination,w.id==='earth'?'hole':'earth')
  assert.ok(f.p.distanceTo(f.gate)>90)
  if(f.planetary){
    assert.equal(f.target,w.site)
    assert.ok(Math.abs(f.altitude-w.height)<1)
    assert.ok(Math.abs(f.orbitalSpeed-orbitSpeed(w))<.01)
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

test('all eight planets can be measured in one manual flight without refuelling',()=>{
  const f=new Flight(undefined,'transport')
  f.started=true
  f.designate('probe')
  f.helm.step(-1)
  for(const [name,tape] of Object.entries(solar)){
    const dest=name.split('-')[1]
    if(dest)assert.ok(f.setRoute(dest))
    for(const [n,input] of tape){
      const keys=new Set([...input].map(k=>codes[k]))
      for(let i=0;i<n;i++)f.advance(keys)
    }
    if(dest)assert.equal(f.body,dest)
    else if(name!=='dock')assert.ok(f.book.has(name),name)
  }
  assert.equal(f.result,'docked')
  assert.equal(f.transits,8)
  assert.equal(f.book.count,8)
  assert.ok(f.fuelPercent>20)
  f.reset()
  assert.equal(f.book.count,8)
  assert.equal(f.sortie.size,0)
  assert.equal(f.fuelPercent,100)
})
test('a first station by itself cannot complete a baseline observation',()=>{
  const f=new Flight()
  f.started=true;f.body='jupiter';f.designate('probe')
  f.p.set(0,0,47)
  const keys=new Set(['Space'])
  for(let i=0;i<960;i++)f.advance(keys)
  assert.ok(f.firstFix&&!f.book.count)
  f.p.x+=6
  for(let i=0;i<480;i++)f.advance(keys)
  assert.equal(f.book.count,0)
})
test('a closed window and a broken line of sight both interrupt sampling',()=>{
  const f=new Flight()
  const keys=new Set(['Space'])
  f.started=true;f.body='saturn';f.designate('probe');f.p.set(0,0,34)
  for(let i=0;i<480;i++)f.advance(keys)
  assert.equal(f.link,0)
  f.orbitTime=17
  for(let i=0;i<120;i++)f.advance(keys)
  assert.ok(f.link>0)
  keys.add('ArrowLeft')
  for(let i=0;i<100;i++)f.advance(keys)
  assert.equal(f.link,0)
  assert.equal(f.book.count,0)
})

test('the 866.4 m Earth gate leaves 287.4 m off axis for the enlarged tower',()=>{
  for(const offset of [287,288]){
    const f=new Flight(undefined,'tower')
    assert.ok(Math.abs(f.aperture-433.2)<1e-6)
    assert.ok(Math.abs(f.aperture-f.clearance-287.4)<1e-6)
    const lateral=new Vector3(1,0,0).projectOnPlane(f.normal).normalize()
    f.p.copy(f.gate).addScaledVector(lateral,offset).addScaledVector(f.normal,.1)
    f.v.copy(f.normal).multiplyScalar(-12)
    f.started=true
    until(f,()=>!!(f.arrival||f.result),1)
    if(offset<287.4)assert.ok(f.arrival)
    else assert.equal(f.result,'gateImpact')
  }
})

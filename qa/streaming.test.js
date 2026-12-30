import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight} from '../src/flight.js'
import {planetList,worlds} from '../src/system.js'
import {sphereRadius,planetState,frameRotation,solarStep} from '../src/solar.js'
import {polarAxis} from '../src/cruise.js'
import {solarUniforms} from '../src/solar-light.js'
import {preparePlanets} from '../src/planets.js'

const V=(...v)=>new Vector3(...v)
function approach(id,range){
  const f=new Flight(undefined,'heavy')
  f.body='sun';f.started=true;f.orbitTime=435226.24
  f.setCourse('sun')
  const {p,v}=planetState(id,f.orbitTime)
  const direction=polarAxis(worlds[id],f.orbitTime).applyQuaternion(frameRotation(id,f.orbitTime))
  f.p.copy(p).addScaledVector(direction,range)
  f.v.copy(v).addScaledVector(direction,-28e6)
  return f
}

async function sky(){
  const u={},requested=[],released=[],uploaded=[]
  const sources={rings:'rings'}
  for(const {id} of planetList)if(id!=='earth')sources[id]=id
  const loader={async loadAsync(id){
    requested.push(id)
    return {id,image:{width:4096},dispose(){released.push(id)}}
  }}
  const renderer={capabilities:{getMaxAnisotropy:()=>4},initTexture(t){uploaded.push(t.id)}}
  const solar=solarUniforms(u)
  const maps=await preparePlanets(u,loader,renderer,8192,sources)
  function draw(f,offset=V()){
    const camera={position:offset}
    const near=solar(f,camera)
    maps.update(f,camera,near)
    return near
  }
  return {u,maps,draw,requested,released,uploaded}
}

test('every planet resolves before gravity handoff, preserving camera coordinates and the loaded map',async()=>{
  for(const {id,index,eq,radial} of planetList){
    const {draw,maps,u,requested,uploaded}=await sky()
    const sphere=sphereRadius(id)
    const outer=Math.max(sphere*1.25,eq*1e6),inner=Math.max(sphere,eq*5e5)
    const offset=V(-81,77,3)
    assert.equal(draw(approach(id,outer*2)),null)
    const warm=draw(approach(id,outer+12*28e6))
    assert.ok(Math.abs(warm.eta-12)<1e-6)
    assert.equal(warm.blend,0)
    assert.equal(u.liveMap.value,null)
    const midway=draw(approach(id,(inner+outer)/2))
    assert.equal(midway.id,id)
    assert.ok(Math.abs(midway.blend-.5)<1e-7)
    if(id!=='earth'){
      assert.deepEqual(requested,['rings',id])
      assert.ok(u.liveMap.value.isDataTexture)
    }
    await maps.load(id)
    const f=approach(id,.989*sphere)
    const near=draw(f,offset)
    assert.equal(near.blend,1)
    assert.equal(u.liveID.value,0)
    assert.equal(u.resolvedBody.value.x,index)
    const map=u.liveMap.value
    const eye=u.livePlanet.value.eye.clone()
    const localOffset=offset.applyQuaternion(frameRotation(id,f.orbitTime).invert())
    assert.equal(solarStep(f,V(),0),id)
    f.changedFrame()
    assert.ok(near.eye.distanceTo(f.p.clone().add(localOffset))<.003)
    assert.equal(draw(f,localOffset),null)
    assert.equal(u.liveID.value,index)
    assert.equal(u.resolvedBody.value.y,0)
    if(id==='earth')continue
    assert.equal(map.id,id)
    assert.equal(u.liveMap.value,map)
    assert.deepEqual(uploaded,[id])
    assert.ok(eye.distanceTo(u.livePlanet.value.eye)<1e-8)
    assert.ok(Math.abs(eye.length()-near.eye.add(radial).length()/(1000*eq))<1e-8)
  }
})

test('streaming follows physical proximity, keeps the linked gate resident and releases obsolete maps',async()=>{
  const {draw,maps,u,released,requested}=await sky()
  const f=approach('mars',1.01*sphereRadius('mars'))
  f.setCourse('neptune')
  draw(f)
  assert.deepEqual(requested,['rings','mars'])
  await maps.load('mars')
  await maps.load('saturn')
  const next=approach('saturn',1.01*sphereRadius('saturn'))
  draw(next)
  assert.deepEqual(released,['mars'])
  assert.equal(u.liveMap.value.id,'saturn')
  const home=new Flight()
  home.setRoute('saturn')
  draw(home)
  assert.equal(u.linkMap.value.id,'saturn')
  assert.deepEqual(released,['mars'])
  home.setRoute('hole')
  draw(home)
  assert.deepEqual(released,['mars','saturn'])
})

test('preheat follows arrival time, rejecting slow passes, lateral misses and receding trajectories',async()=>{
  const {draw,requested}=await sky()
  const outer=worlds.mercury.eq*1e6
  const f=approach('mercury',outer+80e6)
  const {p,v}=planetState('mercury',f.orbitTime)
  const towards=p.sub(f.p).normalize()
  const side=V().crossVectors(towards,V(0,1,0)).normalize()
  f.v.copy(v).addScaledVector(towards,1e6)
  assert.equal(draw(f),null)
  f.v.copy(v).addScaledVector(towards,4e6).addScaledVector(side,27e6)
  assert.equal(draw(f),null)
  f.v.copy(v).addScaledVector(towards,-28e6)
  assert.equal(draw(f),null)
  assert.deepEqual(requested,['rings'])
  f.v.copy(v).addScaledVector(towards,10e6)
  const near=draw(f)
  assert.ok(Math.abs(near.eta-8)<1e-6)
  assert.deepEqual(requested,['rings','mercury'])
})

test('arrival uses the live acceleration vector, including braking, and stops burning at the delta-v limit',async()=>{
  const {draw}=await sky()
  const f=approach('mars',worlds.mars.eq*1e6+12e6)
  const {p,v}=planetState('mars',f.orbitTime)
  const towards=p.sub(f.p).normalize()
  f.cruise=true
  f.helm.acceleration=80000
  f.q.setFromUnitVectors(V(0,0,-1),towards)
  f.burn.set(0,0,2.6)
  f.v.copy(v).addScaledVector(towards,1e6)
  assert.equal(draw(f),null) // Full reverse stops the ship before the shell.
  f.burn.negate()
  f.v.copy(v)
  f.charge=1e5
  assert.equal(draw(f),null)
  f.charge=2e6
  assert.ok(Math.abs(draw(f).eta-Math.sqrt(2*12e6/80000))<.01)
  assert.equal(f.charge,2e6)
  assert.ok(f.v.equals(v))
})

test('a brief turn and small ETA fluctuations keep the same map until the path stays clear',async()=>{
  const {draw,maps,requested,released}=await sky()
  const outer=worlds.mars.eq*1e6
  const f=approach('mars',outer+20*28e6)
  draw(f)
  await maps.load('mars')
  f.p.copy(approach('mars',outer+29*28e6).p)
  f.orbitTime+=.25
  assert.ok(draw(f).eta>28)
  f.v.negate()
  f.orbitTime+=.5
  assert.equal(draw(f).id,'mars')
  assert.deepEqual(released,[])
  f.orbitTime+=2
  assert.equal(draw(f),null)
  assert.deepEqual(released,['mars'])
  assert.deepEqual(requested,['rings','mars'])
})

test('obsolete image decodes are discarded before GPU upload and explicit route requests can adopt them',async()=>{
  const {draw,maps,u,uploaded,released,requested}=await sky()
  const f=approach('mars',1.01*sphereRadius('mars'))
  const home=new Flight()
  draw(f)
  let disposed=0
  u.liveMap.value.addEventListener('dispose',()=>disposed++)
  draw(home)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(uploaded,[])
  assert.deepEqual(released,['mars'])
  assert.equal(disposed,1)
  draw(f)
  const ready=maps.load('mars')
  draw(home)
  await ready
  home.setRoute('mars')
  draw(home)
  assert.equal(u.linkMap.value.id,'mars')
  assert.deepEqual(uploaded,['mars'])
  assert.deepEqual(requested,['rings','mars','mars'])
})

test('a continuous unmarked Mars approach from heliocentric flight encounters air without a trial',()=>{
  const f=approach('mars',sphereRadius('mars')*1.01)
  const coast=new Set()
  for(let i=0;i<3500&&!f.air&&!f.result;i++)f.advance(coast)
  assert.equal(f.body,'mars')
  assert.equal(f.trial,false)
  assert.equal(f.transits,0)
  assert.ok(f.air.height>0&&f.air.descent>0)
  assert.equal(f.air.profile.name,'火星')
})

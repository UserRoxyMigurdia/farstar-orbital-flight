import {mainBurn,trimBurns} from './transfer.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,SRGBColorSpace,NoColorSpace} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {fleet} from '../src/harbor.js'
import {instrument} from '../src/instruments.js'
import {breakBodies} from '../src/fracture.js'
import {decode,families} from '../design/lineage.js'
import {buildModel} from '../design/ships.js'
import {dimensions} from '../design/studio.js'
import {hullAtlas,exhaustField} from '../src/hull-finish.js'

const variants=[
  ['tower','F05','天碑','078','逆折',[76.1,23.2,101.3]],
  ['cargo','F06','垒城','049','紧凑',[53,18.9,39.1]],
  ['halo','F01','回环','024','后掠',[51.2,82.7,64.6]]
]
const V=(...a)=>new Vector3(...a)
const near=(actual,expected,error=1e-6)=>assert.ok(Math.abs(actual-expected)<error,actual+' vs '+expected)
function run(f,count,...codes){
  const keys=new Set(codes)
  for(let i=0;i<count&&!f.result;i++)f.advance(keys,stepSize)
}

test('the original gallery codes, not variants of the second gallery, select slots 7 through 9',()=>{
  assert.deepEqual(Object.keys(fleet).slice(6),variants.map(v=>v[0]))
  const f=new Flight(undefined,'heavy')
  for(const [hull,code,name,path,variant,size] of variants){
    assert.ok(f.selectHull(hull))
    const spec=decode(path)
    assert.deepEqual([f.variant.code,f.variant.name,f.variant.path],[code,name,path])
    assert.equal(families[spec.family][0],name)
    assert.equal(spec.variant,variant)
    const model=buildModel({...spec,code})
    assert.deepEqual(dimensions(model),size)
    model.geometry.dispose()
    assert.ok(f.heavy&&f.modern&&f.fast)
    assert.equal(f.fuel,f.variant.fuel)
  }
  assert.ok(f.selectHull('keel')&&!f.heavy)
})

test('service plates use one shared set of colour, normal and packed metal/roughness maps',()=>{
  const a=hullAtlas()
  assert.equal(a,hullAtlas())
  assert.equal(a.map.colorSpace,SRGBColorSpace)
  assert.equal(a.normalMap.colorSpace,NoColorSpace)
  assert.equal(a.roughnessMap.colorSpace,NoColorSpace)
  assert.equal(a.roughnessMap,a.metalnessMap)
  const {width,height,data}=a.normalMap.image
  assert.equal(width,a.map.image.width)
  assert.equal(height,a.roughnessMap.image.height)
  let relief=0
  for(let j=0;j<data.length;j+=4*2131){
    const [x,y,z]=data.subarray(j,j+3)
    near(Math.hypot(x-128,y-128,z-128),127,1)
    assert.ok(z>128)
    if(z<254)relief++
  }
  assert.ok(relief>0)
})

test('the two field-supported hulls scale their flight dimensions without changing turn authority',()=>{
  for(const [hull,hover,extent,length,nose,dock,view,ice,first,moment,arm,jet] of [
    ['tower',138,81,101,36,39,163,96,[0,0,-31,5],555,27,506000],
    ['halo',72,44,83,28,31,114,62,[0,0,-21,5],355,26,420000]
  ]){
    const f=new Flight(undefined,hull),s=f.variant
    assert.equal(s.scale,1.8)
    assert.equal(s.hover,hover)
    assert.deepEqual([f.clearance,s.length,s.nose,f.dockMin,s.view,s.ice],
      [extent,length,nose,dock,view,ice].map(v=>v*1.8))
    assert.deepEqual(s.sections[0],first.map(v=>v*1.8))
    near(s.moments.x,moment*1.8**2)
    near(s.jets.x*s.arms.x/s.moments.x,jet*arm/moment)
  }
  const cargo=new Flight(undefined,'cargo')
  assert.equal(cargo.clearance,34)
  assert.equal(cargo.variant.hover,undefined)
})

test('thermal wear follows both opposed nozzles and stays in local metres on rescaled hulls',()=>{
  for(const scale of [6,13]){
    const ports=[-1,1].map(k=>({type:'main',p:V(k*21,0,0),n:V(k,0,0),r:3}))
    const texture=exhaustField(ports,scale)
    const {width:n,data}=texture.image
    const at=x=>data[Math.floor(n*(.5+x/(14*scale)))+n*n/2*(1+n)]
    assert.ok(at(-16)>150)
    assert.equal(at(-16),at(16))
    assert.equal(at(0),0)
    assert.equal(at(26),0)
    texture.dispose()
  }
})

for(const [hull] of variants){
  test(hull+' keeps heavy pilot axes and its own wet mass, braking and fragment momentum',()=>{
    const f=new Flight(undefined,hull),spec=f.variant
    f.started=true
    const a=f.helm.advance(f,new Set(['KeyW']),stepSize)
    const opening=.18+.82*(stepSize/1.5)**2/3
    near(a.z,-opening*spec.forward/(spec.dry+(f.fuel+spec.fuel)*.5))
    f.v.z=-12
    const distance=f.stopDistance
    assert.ok(distance>72*f.mass/spec.reverse)
    let travelled=0
    for(let i=0;f.v.z<0&&i<600;i++){
      const v=f.v.z
      f.v.addScaledVector(f.helm.advance(f,new Set(['KeyS']),stepSize),stepSize)
      travelled-=(v+f.v.z)*.5*stepSize
    }
    assert.ok(f.v.z>=0)
    near(travelled,distance,.001)
    run(f,12,'ArrowLeft','KeyD','ShiftLeft')
    assert.ok(f.spin.y>0&&f.burn.x>0&&f.burn.y>0)
    run(f,12,'ControlLeft','KeyA')
    assert.ok(f.burn.x<0&&f.burn.y<0)
    assert.equal(f.selectHull('heavy'),false)
    f.impact={kind:'impact',velocity:V(0,0,-18),normal:V(0,0,1),spin:V()}
    const shards=[-1,1].map(i=>({origin:V(i,1,i),weight:1,radius:2}))
    const event=breakBodies(f,shards)
    near(event.ship.mass,spec.dry+f.fuel)
    assert.ok(f.impact.impulse>0)
  })

  test(hull+' conserves inertial angular momentum and kinetic energy in undamped flight',()=>{
    const f=new Flight(undefined,hull)
    f.body='sun';f.helm.toggle()
    f.spin.set(.13,-.17,.24)
    const momentum=()=>f.spin.clone().multiply(f.variant.moments)
    const initial=momentum(),energy=f.spin.dot(initial)
    for(let i=0;i<2400;i++)f.helm.orient(f,V(),false,stepSize)
    assert.ok(momentum().applyQuaternion(f.q).distanceTo(initial)<1e-8)
    near(f.spin.dot(momentum()),energy,1e-8)
    near(f.fuel,f.tank)
  })

  test(hull+' starts above ring ice, can dock and remains clear on undocking',()=>{
    const f=new Flight(undefined,hull)
    f.startTrial(true)
    near(f.distance,f.variant.ice)
    f.started=true
    run(f,600)
    assert.equal(f.result,'')
    f.reset()
    f.designate('port')
    f.p.z=f.dockMin+1
    assert.equal(instrument(f).issue,'')
    assert.equal(f.touchesStation(),false)
    f.started=true
    run(f,245,'Enter')
    assert.equal(f.result,'docked')
    assert.ok(f.undock())
    run(f,90,'KeyS')
    assert.equal(f.result,'')
    assert.ok(f.v.z>0)
    f.reset();f.p.z=f.dockMin-6
    assert.equal(f.touchesStation(),true)
  })

  test(hull+' passes the 120 + 30 second interlock, manual descent and overload failure',()=>{
    const f=new Flight(undefined,hull)
    assert.ok(f.startFar()&&f.toggleDrive())
    run(f,14400)
    near(f.helm.remaining,30)
    assert.ok(!f.cruise&&f.helm.preparing)
    run(f,3600)
    assert.ok(f.cruise)
    run(f,mainBurn,'KeyW')
    const fast=f.speed
    assert.ok(fast>5560000)
    run(f,mainBurn,'KeyS')
    for(const burn of trimBurns)run(f,...burn)
    near(f.altitude,421.2848,.02)
    assert.equal(f.result,'')
    // Face planetward but accelerate outward so surface contact cannot
    // pre-empt the slower cargo ship's overload.
    run(f,1080,'KeyS','ArrowLeft')
    assert.equal(f.result,'breakup')
  })
}

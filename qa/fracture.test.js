import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {breakBodies,makeFracture,separateHull} from '../src/fracture.js'

const V=(...v)=>new T.Vector3(...v)
const q=new T.Quaternion().setFromEuler(new T.Euler(.47,-.34,.29))
const cross=(a,b)=>V().crossVectors(a,b)

function flight(kind='iceImpact'){
  return {q,time:7.2,fuel:12000,hull:'heavy',result:kind,impact:{
    kind,otherMass:3250,normal:V(.63,.22,.744).normalize(),radius:1.24,
    velocity:V(-23.5,8.1,-82),spin:V(.014,.027,.089)
  }}
}
function shards(){
  return Array.from({length:33},(_,k)=>({
    origin:V(4*Math.cos(k),Math.sin(3*k),k-16),weight:1+k%4,radius:.23+(k%5)/3
  }))
}
function total(pieces){
  const linear=V(),angular=V()
  let kinetic=0
  for(const p of pieces){
    linear.addScaledVector(p.velocity,p.mass)
    angular.addScaledVector(cross(p.origin,p.velocity),p.mass).addScaledVector(p.spin,p.moment)
    kinetic+=.5*(p.mass*p.velocity.lengthSq()+p.moment*p.spin.lengthSq())
  }
  return {linear,angular,kinetic}
}
test('off-axis ice impact transfers momentum and conserves linear and angular totals',()=>{
  const f=flight()
  const event=breakBodies(f,shards(),shards())
  const {ship,cloud,velocity,spin,normal,stored,energyLoss}=event
  const before=velocity.clone().multiplyScalar(ship.mass)
  const angular=cross(ship.center,before).add(spin.clone().applyMatrix3(ship.inertia))
  const kinetic=.5*(ship.mass*velocity.lengthSq()+spin.dot(spin.clone().applyMatrix3(ship.inertia)))
  const after=total([...ship.pieces,...cloud.pieces])
  assert.ok(after.linear.distanceTo(before)<1e-6)
  assert.ok(after.angular.distanceTo(angular)<1e-5)
  assert.ok(Math.abs(after.kinetic-(kinetic-energyLoss+f.impact.released))<1e-4)
  const received=total(cloud.pieces).linear
  assert.ok(received.dot(normal)<0&&f.impact.impulse>0)
  assert.ok(Math.abs(received.length()-f.impact.impulse)<1e-7)
  assert.ok(f.impact.released>stored&&f.impact.released<stored+energyLoss)
})
test('internal breakup stays in the drifting frame and only uses stored energy',()=>{
  const f=flight('breakup')
  f.impact.velocity.multiplyScalar(1e6)
  f.impact.storedEnergy=28500
  const {ship,spin}=breakBodies(f,shards())
  const after=total(ship.pieces)
  const angular=spin.clone().applyMatrix3(ship.inertia)
  assert.equal(f.impact.impulse,0)
  assert.ok(after.linear.length()<1e-6)
  assert.ok(after.angular.distanceTo(angular)<1e-6)
  assert.ok(Math.abs(after.kinetic-.5*spin.dot(angular)-28500)<1e-6)
  assert.ok(ship.pieces.some(p=>p.spin.length()>.5))
})
test('ultrafast impulse remains physical when presentation uses slow motion',()=>{
  const f=flight('gateImpact')
  f.impact.otherMass=Infinity
  f.impact.velocity=V(0,0,-8e5)
  f.impact.normal=V(0,0,1)
  const {rate,spread,ship}=breakBodies(f,shards())
  assert.ok(f.impact.impulse>5e10)
  assert.ok(rate>0&&rate<.001&&spread*rate<20)
  assert.ok(ship.pieces.every(p=>Number.isFinite(p.velocity.length())))
})
test('breakup preserves flight scale and offsets below a resized hull root',()=>{
  const model=new T.Group()
  const plate=new T.Mesh(new T.BoxGeometry(4,1,3),new T.MeshStandardMaterial())
  plate.position.set(-2,11,5)
  plate.scale.setScalar(2)
  model.scale.setScalar(1.8)
  model.add(plate)
  const bounds=new T.Box3(),vertex=V()
  for(const part of separateHull(model,'tower',q))for(const mesh of part.group.children){
    for(const i of mesh.geometry.index.array){
      vertex.fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrix)
      vertex.applyQuaternion(part.rotation).add(part.origin).applyQuaternion(q.clone().invert())
      bounds.expandByPoint(vertex)
    }
  }
  assert.ok(bounds.getCenter(V()).distanceTo(plate.position.clone().multiplyScalar(1.8))<1e-6)
  assert.ok(bounds.getSize(V()).distanceTo(V(8,2,6).multiplyScalar(1.8))<1e-6)
})

test('original triangles are partitioned once and disposed without damaging the source',()=>{
  const model=new T.Group(),mat=new T.MeshStandardMaterial()
  const geo=new T.CylinderGeometry(2,1,13,20,5).rotateX(Math.PI/2)
  const skin=new T.Mesh(geo,mat)
  skin.scale.setScalar(3)
  model.add(skin)
  const chunks=separateHull(model,'heavy',q)
  let count=0
  for(const p of chunks)for(const mesh of p.group.children){
    count+=mesh.geometry.index.count
    assert.notEqual(mesh.geometry.attributes.position,geo.attributes.position)
    assert.notEqual(mesh.material,mat)
  }
  assert.equal(count,geo.index.count)
  assert.ok(chunks.length>=12)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1.65,.18,18000)
  const effect=makeFracture(scene)
  const f=flight()
  camera.position.set(18,12,56)
  const original=geo.attributes.position.array.slice()
  assert.ok(effect(f,model,camera,0))
  assert.ok(f.impact.fragments>100)
  effect(f,model,camera,2)
  const poses=scene.children[0].children.map(m=>m.position.clone())
  effect(f,model,camera,4)
  effect(f,model,camera,2)
  assert.ok(scene.children[0].children.every((m,i)=>m.position.distanceTo(poses[i])===0))
  f.impact=null
  assert.equal(effect(f,model,camera,0),false)
  assert.equal(scene.children.length,0)
  assert.deepEqual(geo.attributes.position.array,original)
})

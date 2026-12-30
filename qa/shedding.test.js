import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeShedding} from '../src/shedding.js'
import {separateHull,breakBodies} from '../src/fracture.js'

const V=(...v)=>new T.Vector3(...v)
function vessel(){
  const ship=new T.Group(),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  camera.position.set(30,15,-8)
  const panels=[]
  for(let i=0;i<12;i++)for(let j=-5;j<=5;j++){
    const angle=i*Math.PI/6
    panels.push(new T.BoxGeometry(.06,.41,.68).toNonIndexed().translate(1,0,j*.75).rotateZ(angle))
  }
  const geometry=mergeGeometries(panels),material=new T.MeshStandardMaterial()
  geometry.userData.partSizes=panels.map(g=>g.attributes.position.count)
  const mesh=new T.Mesh(geometry,material)
  mesh.scale.setScalar(2)
  ship.add(mesh)
  const q=new T.Quaternion().setFromEuler(new T.Euler(-.2,.5,.8))
  const f={time:0,shed:[],q,hull:'heavy',shedMass:0}
  const update=makeShedding(scene)
  const step=(t,first=false)=>{f.time=t;update(f,ship,camera,first)}
  const shed=(time,pressure=1000)=>{
    f.shed.push({time,pressure,speed:7800,direction:V(0,0,-1).applyQuaternion(q),
      q,spin:V(),mass:360,glow:.85,drag:pressure*.001})
    f.shedMass+=360
    step(time)
  }
  return {scene,ship,mesh,geometry,material,f,step,shed}
}
function count(root){
  let total=0
  root.traverse(o=>{
    if(o.isMesh&&!o.material.transparent){
      const g=o.geometry
      total+=Math.min(g.index?.count??g.attributes.position.count,g.drawRange.count)
    }
  })
  return total
}

test('live plates, shed components and terminal pieces partition the original triangles exactly once',()=>{
  const {scene,ship,mesh,geometry,material,f,step,shed}=vessel()
  let disposed=false
  for(const item of [geometry,material])item.addEventListener('dispose',()=>{disposed=true})
  const total=count(ship)
  shed(0)
  const first=count(ship)
  assert.ok(first<total&&first>0)
  assert.equal(first+count(scene),total)
  assert.equal(geometry.index,null)
  shed(2)
  assert.ok(count(ship)<first)
  assert.equal(count(ship)+count(scene),total)
  const chunks=separateHull(ship,f.hull,f.q)
  assert.equal(chunks.reduce((n,p)=>n+count(p.group),0),count(ship))
  f.impact={kind:'entryBreakup',pressure:45000,normal:V(0,0,1)}
  assert.equal(breakBodies(f,chunks).ship.mass,105000-f.shedMass)
  f.shed=[]
  step(0)
  assert.equal(count(ship),total)
  assert.equal(mesh.geometry,geometry)
  assert.equal(mesh.material,material)
  assert.equal(material.emissive.getHex(),0)
  assert.equal(scene.children.length,0)
  assert.ok(!disposed)
})

test('joints peel in sequence, higher dynamic pressure separates fragments faster, expired wakes clear',()=>{
  const run=pressure=>{
    const {scene,f,step,shed}=vessel()
    shed(0,pressure)
    const burst=scene.children[0]
    const parts=burst.children.filter(c=>c.isGroup)
    const first=parts[0],last=parts.at(-1)
    const start=first.position.clone(),other=last.position.clone()
    step(.22,true)
    assert.equal(burst.visible,false)
    assert.ok(first.position.distanceTo(start)>.01)
    assert.ok(last.position.distanceTo(other)<1e-8)
    step(1.3)
    assert.equal(burst.visible,true)
    const after=first.position.clone()
    step(1.7)
    step(1.3)
    assert.ok(after.distanceTo(first.position)<1e-8)
    assert.ok(first.quaternion.angleTo(f.q)>.2)
    const lag=start.sub(after).dot(f.shed[0].direction)
    step(5)
    assert.equal(scene.children.length,0)
    return lag
  }
  const low=run(1400),high=run(26000)
  assert.ok(low>0&&high>low*3)
})

test('eight simultaneous failures interrupt the peeling joints without a replay position jump',()=>{
  const {scene,f,step,shed}=vessel()
  for(let i=0;i<8;i++)shed(0,62000)
  assert.equal(scene.children.length,8)
  const panels=scene.children.flatMap(g=>g.children.filter(c=>c.isGroup))
  assert.equal(panels.length,40)
  const start=panels.map(p=>p.position.clone())
  f.impact={kind:'entryBreakup',rate:.12}
  step(0)
  assert.ok(panels.every((p,i)=>p.position.distanceTo(start[i])<1e-10))
  f.wreckTime=.65
  step(0)
  assert.ok(panels.every((p,i)=>p.position.distanceTo(start[i])>.1))
  assert.ok(panels.every(p=>Math.abs(p.quaternion.length()-1)<1e-10))
})

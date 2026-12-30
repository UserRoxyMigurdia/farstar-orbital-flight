import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {division} from '../src/cruise.js'
import {ringOrbit,ringMotion,scanIce,iceImpact} from '../src/ring-space.js'
import {makeRingMesh} from '../src/ring-mesh.js'
import {worlds} from '../src/system.js'

const w=worlds.saturn
function observe(p,t,reach){
  const ice=new Map()
  scanIce(p,t,reach,(x,y,z,size,id)=>{
    ice.set(id,{offset:new Vector3(x,y,z),size})
  })
  return ice
}
function inertial(p,t){
  return p.clone().add(w.radial).applyAxisAngle(w.axis,w.rate*t).applyMatrix3(w.frame)
}

test('a vessel matching a ring orbit sees the local flow and the right inclination',()=>{
  const t=16430,r=division.radius
  const state=ringOrbit(t,r,42,8)
  const motion=ringMotion({...state,orbitTime:t})
  assert.ok(Math.abs(motion.height-42)<1e-6)
  assert.ok(Math.abs(motion.radius-r)<1e-6)
  assert.ok(motion.relative.distanceTo(state.along.clone().multiplyScalar(8))<1e-7)
  assert.ok(new Vector3(0,0,-1).applyQuaternion(state.q).distanceTo(state.along)<1e-8)
  assert.ok(new Vector3(0,1,0).applyQuaternion(state.q).distanceTo(state.normal)<1e-8)
  const dt=.02
  const derivative=ringOrbit(t+dt,r,42,0).p.sub(ringOrbit(t-dt,r,42,0).p).divideScalar(2*dt)
  assert.ok(derivative.distanceTo(ringOrbit(t,r,42,0).v)<1e-4)
})

test('ice has fixed identities, true parallax and differential orbits across a longitude wrap',()=>{
  const initial=ringOrbit()
  const sample=observe(initial.p,0,110)
  assert.ok(sample.size>=10)
  const moved=initial.p.clone().addScaledVector(initial.radial,72)
  const shifted=observe(moved,0,190)
  const dt=Math.PI*2*Math.sqrt(division.radius**3/w.mu)
  const later=ringOrbit(dt)
  const sheared=observe(later.p,dt,1300)
  for(const [id,rock] of sample){
    const center=rock.offset.clone().add(initial.p)
    assert.ok(shifted.get(id).offset.clone().add(moved).distanceTo(center)<1e-5)
    const before=inertial(center,0)
    const after=inertial(sheared.get(id).offset.clone().add(later.p),dt)
    const r=Math.hypot(before.x,before.z)
    before.applyAxisAngle(new Vector3(0,1,0),dt*Math.sqrt(w.mu/r**3))
    assert.ok(Math.hypot(before.x-after.x,before.z-after.z)<1e-5)
    assert.equal(rock.size,sheared.get(id).size)
  }
})

test('a rendered ice block collides even when both physics samples miss the layer',()=>{
  const scene=new Scene()
  const camera=new PerspectiveCamera(58,1.65,.18,18000)
  const render=makeRingMesh(scene)
  const f={...ringOrbit(),body:'saturn',world:w,orbitTime:0}
  camera.quaternion.copy(f.q)
  render(f,camera)
  const group=scene.children[0]
  const visible=group.children.filter(m=>m.visible&&m.isInstancedMesh)
  assert.ok(visible.length>1)
  assert.ok(group.children.some(m=>m.isPoints&&m.geometry.drawRange.count>0))
  const matrix=new Matrix4()
  let nearest=new Vector3(1e6,0,0)
  for(const mesh of visible){
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      const p=new Vector3().setFromMatrixPosition(matrix)
      if(p.lengthSq()<nearest.lengthSq())nearest=p
    }
  }
  assert.ok(nearest.length()<250)
  const [iceId,rock]=[...observe(f.p,0,250)].find(([,r])=>r.offset.distanceTo(nearest)<1e-4)
  assert.ok(rock)
  const dt=1/120
  const crossing=(center,speed)=>{
    const span=f.v.clone().addScaledVector(f.normal,speed).multiplyScalar(dt/2)
    const finish={...f,orbitTime:dt/2,p:center.clone().add(span)}
    return iceImpact(finish,center.clone().sub(span),dt)
  }
  assert.equal(crossing(f.p.clone().add(nearest),720000),true)
  assert.equal(crossing(f.p.clone().add(nearest),1),true)
  assert.equal(crossing(f.p,1),false)
  assert.equal(crossing(f.p,720000),false)
  // The fracture replay owns the impacted piece. The local ice renderer
  // must not leave the intact duplicate at the same position.
  render({...f,impact:{iceId}},camera)
  for(const mesh of group.children.filter(m=>m.visible&&m.isInstancedMesh)){
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      assert.ok(new Vector3().setFromMatrixPosition(matrix).distanceTo(nearest)>1e-4)
    }
  }
  render({...f,body:'earth'},camera)
  assert.equal(group.visible,false)
})

function verticalPass(radius,hull){
  const dt=1/120
  const state=ringOrbit(0,radius,0,0)
  const v=state.v.clone().addScaledVector(state.normal,-720000)
  const prior=state.p.clone().addScaledVector(v,-dt/2)
  const f={...state,p:state.p.clone().addScaledVector(v,dt/2),hull,body:'saturn',v,orbitTime:dt/2,time:4}
  const collided=iceImpact(f,prior,dt)
  return {collided,f}
}

test('the large YX-12 envelope can strike ice cleared by a short hull',()=>{
  const radius=division.radius+32
  assert.ok(!verticalPass(radius,'keel').collided)
  const {collided,f}=verticalPass(radius,'heavy')
  assert.ok(collided)
  const hit=f.impact
  assert.equal(hit.kind,'iceImpact')
  assert.ok(hit.fraction>.49&&hit.fraction<.5)
  assert.ok(Math.abs(hit.normal.length()-1)<1e-9&&hit.normal.dot(hit.velocity)<0)
  assert.ok(Math.abs(hit.velocity.length()-720000)<1&&hit.otherMass>0)
  const local=observe(f.p,f.orbitTime,40).get(hit.iceId)
  assert.ok(local)
  assert.equal(local.size,hit.radius)
  const center=hit.contact.clone().addScaledVector(hit.normal,-hit.radius)
  assert.ok(center.distanceTo(local.offset)<1e-4)
  assert.ok(Math.abs(f.time-4+(1-hit.fraction)/120)<1e-10)
})

test('a fast descent through the B ring stops at the first of several contacts',()=>{
  const {collided,f}=verticalPass(112e6,'heavy')
  assert.ok(collided)
  // This column meets seven rocks. The third scan candidate reaches the
  // hull at +11.592 m, earlier than the first scan candidate at +10.176 m.
  assert.equal(f.impact.iceId,616863466)
  assert.ok(Math.abs(ringMotion(f).height-11.592)<.002)
})

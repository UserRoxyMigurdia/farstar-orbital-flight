import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Quaternion,Vector3} from 'three'
import {catalog,confirmed} from '../design/earthworks/catalog.js'
import {worlds} from '../src/system.js'
import {frameRotation,shipState,earthMoon} from '../src/solar.js'
import {facilities,facility,facilityState,facilityApproach,facilityMotion,facilityVisible,
  elevator,hitFacility,facilityHazard} from '../src/earthworks.js'

const V=(...p)=>new Vector3(...p),earth=worlds.earth
const point=(st,x,y,z)=>V(x,y,z).applyQuaternion(st.q).add(st.p)
const dt=1/120

test('orbital facilities and the synchronous lunar yard have continuous motion and clear starting views',()=>{
  assert.deepEqual(facilities.map(s=>s.code),confirmed)
  assert.equal(facility('port'),undefined)
  const spawn={body:'earth',orbitTime:0,p:V(0,0,1500),v:V()}
  for(const {id,code,name,alias} of facilities){
    assert.equal(catalog.find(s=>s.code===code).name,alias??name)
    assert.ok(facilityVisible(spawn,id))
    for(const t of [0,810,10371,80821]){
      const {p,v,q}=facilityState(id,t)
      assert.ok(Math.abs(q.length()-1)<1e-12)
      const r=p.clone().add(earth.radial)
      assert.ok(r.length()>earth.eq*1000)
      assert.ok(p.length()>10000)
      const velocity=V().crossVectors(earth.omega,r).add(v)
      if(id==='qianfan'){
        const {p:center,radius}=earthMoon(t)
        const normal=p.clone().sub(center)
        assert.ok(Math.abs(normal.length()-radius)<1e-6)
        assert.ok(normal.normalize().distanceTo(V(0,1,0).applyQuaternion(q))<1e-9)
      }else{
        assert.ok(Math.abs(velocity.length()-Math.sqrt(earth.mu/r.length()))<1e-7)
        assert.ok(Math.abs(r.clone().normalize().dot(velocity))<1e-7)
      }
      const diff=facilityState(id,t+.01).p.sub(facilityState(id,t-.01).p).multiplyScalar(50)
      assert.ok(diff.distanceTo(v)<.001)
      const beyond={...spawn,p:r.negate().sub(earth.radial),orbitTime:t}
      assert.equal(facilityVisible(beyond,id),false)
      assert.equal(facilityVisible(beyond,id,V(),p),false)
      assert.equal(hitFacility({...spawn,orbitTime:t},V(0,0,490),dt),null)
    }
  }
})

test('the elevator stays anchored to a single equatorial surface point',()=>{
  const map=new Quaternion().setFromEuler(new Euler(.6,.15,.25,'YXZ'))
  let anchor
  for(const t of [0,367,18453,86400,432000]){
    const port=facilityState('shuangque',t)
    const base=point(port,0,elevator.anchorY,0).add(earth.radial)
    assert.ok(Math.abs(base.length()-earth.eq*1000)<1e-5)
    assert.ok(Math.abs(port.p.add(earth.radial).length()-42164000)<2000)
    base.applyAxisAngle(earth.axis,earth.rate*t).applyQuaternion(map).applyAxisAngle(V(0,1,0),.00007292*t)
    assert.ok(Math.abs(base.y)<1e-5)
    if(anchor)assert.ok(anchor.distanceTo(base)<1e-5)
    anchor=base
  }
})

test('preview poses face the centre with matched inertial velocity and clear hulls',()=>{
  for(const {id,span} of facilities)for(const t of [0,1103,81200]){
    const f={body:'earth',contactRadius:100,orbitTime:t,...facilityApproach(id,t)}
    const {p,relative}=facilityMotion(f,id)
    assert.ok(relative.length()<1e-7)
    const direction=p.sub(f.p)
    if(id==='qianfan')assert.ok(Math.abs(direction.length()-6100)<.001)
    else assert.ok(direction.length()>1.5*span&&direction.length()<2*span)
    assert.ok(direction.normalize().distanceTo(V(0,0,-1).applyQuaternion(f.q))<1e-10)
    assert.equal(hitFacility(f,f.p.clone().addScaledVector(f.v,-dt),dt),null)
    assert.ok(facilityVisible(f,id))
  }
})

test('position and relative velocity agree between Earth, Sun and arbitrary planetary frames',()=>{
  const t=35102
  for(const {id} of facilities){
    const target=shipState({body:'earth',orbitTime:t,spin:V(),...facilityState(id,t)})
    for(const body of ['earth','sun','mars','saturn']){
      const f={body,orbitTime:t,p:V(-3300,7000,93000),v:V(10,50,1103),q:new Quaternion(),spin:V()}
      const {p,relative}=facilityMotion(f,id),craft=shipState(f)
      const rotation=frameRotation(body,t)
      const separation=p.sub(f.p).applyQuaternion(rotation)
      assert.ok(separation.distanceTo(target.p.clone().sub(craft.p))<.003)
      assert.ok(relative.applyQuaternion(rotation).distanceTo(craft.v.sub(target.v))<1e-7)
    }
  }
})

// Sweep between two samples taken in each end's moving frame.
function cross(id,x,y,z,delta){
  const t=8145,begin=facilityState(id,t-dt),end=facilityState(id,t)
  const prior=point(begin,x,y,z),p=point(end,x+delta.x,y+delta.y,z+delta.z)
  const v=p.clone().sub(prior).divideScalar(dt)
  return hitFacility({body:'earth',p,v,orbitTime:t,contactRadius:8},prior,dt)
}
test('swept contact catches fast through-flights without filling empty slips or gaps',()=>{
  for(const {id,span} of facilities){
    const hit=cross(id,0,span,id==='qianfan'?-3110:0,V(0,-2*span,0))
    assert.equal(hit?.id,id)
    assert.ok(hit.fraction>0&&hit.fraction<1)
    assert.ok(Math.abs(hit.normal.length()-1)<1e-10)
    assert.ok(hit.normal.dot(hit.velocity)<0)
  }
  assert.equal(cross('shuangque',0,600,400,V(0,0,-800)),null)
  assert.equal(cross('qianfan',300,800,300,V(0,-1600,0)),null)
})

test('both converging and parallel cables are physical, with open space between them',()=>{
  for(const s of [-1,1])for(const [x,y] of [
    [elevator.cableX/2,(elevator.anchorY-1600)/2],[elevator.cableX,elevator.tipY/2]
  ]){
    const hit=cross('shuangque',s*x,y,100,V(0,0,-200))
    assert.equal(hit?.id,'shuangque')
    assert.ok(Math.abs(hit.fraction-.42)<1e-5)
    assert.ok(Math.abs(hit.velocity.length()-200/dt)<.1)
    assert.equal(cross('shuangque',0,y,100,V(0,0,-200)),null)
  }
})

test('preparation lookahead checks closing paths and cables, while launch is clear',()=>{
  const f={body:'earth',p:V(0,0,1500),v:V(),orbitTime:0,contactRadius:80}
  assert.equal(facilityHazard(f),null)
  for(const {id} of facilities){
    const site=facilityState(id,0)
    f.p=point(site,0,20000,id==='qianfan'?-3110:0)
    f.v=V(0,-4000,0).applyQuaternion(site.q).add(site.v)
    assert.equal(facilityHazard(f)?.id,id)
    assert.equal(facilityHazard(f,2),null)
  }
  const st=facilityState('shuangque',0)
  f.p=point(st,elevator.cableX,elevator.tipY*.4,50)
  f.v=V().crossVectors(st.omega,f.p.clone().sub(st.p)).add(st.v)
  assert.equal(facilityHazard(f)?.id,'shuangque')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {landingGear,legs} from '../src/landing-gear.js'
import {skidHeight} from '../src/lunar.js'
import {fleet} from '../src/harbor.js'

const matrix=new Matrix4()
function dimensions(craft){
  const sizes=[]
  for(const mesh of craft.children){
    assert.ok(mesh.visible&&mesh.count>0&&mesh.count<=mesh.instanceMatrix.count)
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      assert.ok(matrix.determinant()>0)
      sizes.push(...new Vector3().setFromMatrixScale(matrix))
    }
  }
  return sizes
}

function feet(craft){
  // The last cylinder in each quadrant is the dark sole.
  const mesh=craft.children.find(m=>m.geometry.type==='CylinderGeometry')
  return Array.from({length:4},(_,i)=>{
    mesh.getMatrixAt((i+1)*mesh.count/4-1,matrix)
    return new Vector3(0,-.5,0).applyMatrix4(matrix)
  })
}

test('hover hulls have no gear in flight or on the pad, even after a hangar swap',()=>{
  const craft=new Group(),update=landingGear(craft)
  assert.deepEqual(Object.keys(fleet).filter(h=>!legs[h]).sort(),['halo','tower'])
  for(const hull of ['heavy','tower','cargo','halo','heavy']){
    for(const moon of [null,{height:0}]){
      update({hull,time:0},moon)
      assert.ok(craft.children.every(mesh=>mesh.visible===!!legs[hull]))
    }
  }
})

test('all seven folded racks keep rigid links and meet their exact suit and landing footprint',()=>{
  const craft=new Group(),update=landingGear(craft)
  for(const hull of Object.keys(legs)){
    const f={hull,time:0}
    update(f,null)
    const original=dimensions(craft)
    const [,station,span]=legs[hull],floor=-skidHeight(f)
    let prior=feet(craft)
    for(let step=1;step<=20;step++){
      f.time+=.5
      update(f,{height:620-575*step/20})
      const dims=dimensions(craft),next=feet(craft)
      assert.equal(dims.length,original.length)
      assert.ok(dims.every((v,i)=>Math.abs(v-original[i])<1e-5),hull)
      next.forEach((p,i)=>assert.ok(p.y<prior[i].y&&p.y>=floor-1e-5,hull))
      prior=next
    }
    for(const p of prior){
      assert.ok(Math.abs(p.y-floor)<1e-5,hull)
      assert.ok(Math.abs(Math.abs(p.z)-station*1.3)<1e-5,hull)
      assert.ok(Math.abs(Math.abs(p.x)-span)<1e-5,hull)
    }
  }
})

test('rapid liftoff retracts over simulation time, survives a pause and stays folded in space',()=>{
  const craft=new Group(),update=landingGear(craft),f={hull:'heavy',time:0}
  const foot=(time,moon)=>{
    f.time=time
    update(f,moon)
    return feet(craft)[0].y
  }
  const start=foot(0,{height:0}),early=foot(.05,{height:1200})
  assert.ok(early>start&&early-start<.1)
  const middle=foot(1.8,null)
  assert.equal(foot(1.8,null),middle)
  const end=foot(3.7,null)
  assert.ok(early<middle&&middle<end)
  assert.equal(foot(11,null),end)
  assert.ok(craft.children.every(m=>m.visible))
  assert.equal(foot(0,{height:0}),start)
})

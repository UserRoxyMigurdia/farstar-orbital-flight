import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Vector3} from 'three'
import {animateSuit} from '../src/crew.js'
import {advanceGait} from '../src/suit-gait.js'

// The real animator only needs joint transforms, not a browser texture atlas.
function skeleton(){
  const root=new Group()
  function add(parent,name,x=0,y=0){
    const joint=new Group()
    joint.name=name; joint.position.set(x,y,0)
    parent.add(joint)
    return joint
  }
  const chest=add(root,'chest')
  add(chest,'helmet',0,.652)
  for(const s of [-1,1]){
    add(add(chest,'arm'+s,s*.242,.388),'elbow'+s,0,-.308)
    add(add(add(root,'hip'+s,s*.11),'knee'+s,0,-.409),'boot'+s,0,-.417)
  }
  return root
}

test('the deck cycle tracks ground travel, eases out at rest and never sprints into a wall',()=>{
  for(const hz of [20,60,144]){
    const p={}
    for(let i=0;i<hz;i++)advanceGait(p,6.6/hz,1/hz)
    assert.ok(Math.abs(p.gait-6.6/1.73)<1e-9)
    const phase=p.gait
    assert.ok(p.runBlend>.99)
    advanceGait(p,0,.02)
    assert.equal(p.gait,phase)
    assert.ok(p.stride>.5&&p.stride<1)
    advanceGait(p,0,1)
    assert.ok(p.stride<1e-6&&p.runBlend<1e-6)
    assert.equal(p.gait,phase)
  }
})

test('boot contact stays fixed through heel strike and toe-off, with flight only at running pace',()=>{
  for(const speed of [1.48,2.45,5.8,6.6]){
    const root=skeleton(),pose=animateSuit(root)
    const p={clock:0,x:0,z:0,floor:0,facing:0}
    advanceGait(p,speed*3,3)
    let airborne=0,plantZ=null,contacts=0,flex=0
    for(let i=0;i<400;i++){
      p.gait=i/200;p.z=p.gait*p.pace;p.clock=p.z/speed
      pose(p)
      root.updateMatrixWorld()
      let grounded=false
      for(const side of [-1,1]){
        const boot=root.getObjectByName('boot'+side)
        const heel=new Vector3(0,-.114,-.091).applyMatrix4(boot.matrixWorld)
        const toe=new Vector3(0,-.114,.193).applyMatrix4(boot.matrixWorld)
        const low=Math.min(heel.y,toe.y)
        assert.ok(low>=-1e-7)
        if(low>1e-7)continue
        grounded=true
        if(side===-1){
          const z=toe.y<heel.y?toe.z-.193:heel.z+.091
          plantZ??=z
          assert.ok(Math.abs(z-plantZ)<1e-6)
          contacts++
        }
      }
      if(!grounded)airborne++
      flex=Math.max(flex,root.getObjectByName('knee-1').rotation.x)
    }
    assert.ok(contacts>85)
    if(speed>5){
      assert.ok(airborne>100&&flex>1.9&&flex<2.45)
    }else assert.equal(airborne,0)
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3,Quaternion} from 'three'
import {Flight} from '../src/flight.js'
import {restoreFlight,snapshot} from '../src/sim-core.js'
import {luna,terrainClearance,skidHeight,support} from '../src/lunar.js'
import {lunarRelief} from '../src/lunar-relief.js'
import {yardRovers,stationLock} from '../src/lunar-layout.js'
import {liftSite} from '../src/eva-lift.js'
import {moonWalk} from '../src/eva-walk.js'
const V=(...v)=>new Vector3(...v)

function landed(hull='heavy',axis=V(0,1,0),tilt=0){
  const f=new Flight(undefined,hull)
  const pad=axis.y===1,r=luna.radius
  const h=pad?0:lunarRelief(axis.x*r,axis.y*r,axis.z*r)
  const offset=axis.clone().multiplyScalar(r+h+skidHeight(f))
  const orientation=new Quaternion().setFromUnitVectors(V(0,1,0),axis)
  orientation.multiply(new Quaternion().setFromAxisAngle(V(0,0,1),tilt))
  f.started=true
  f.landed={offset,orientation,pad}
  support(f)
  return restoreFlight(new Flight(),structuredClone(snapshot(f)))
}

test('every hull can disembark, stay parked without its pilot and launch after reboarding',()=>{
  for(const id of ['heavy','tower','cargo','halo','keel','falcon','transport','torch','sail']){
    const f=landed(id)
    assert.ok(f.leaveSeat(),id)
    const w=moonWalk(f,liftSite(f)),p=w.pose
    assert.ok(Math.abs(p.base+skidHeight(f)-.07)<1e-5,id)
    assert.equal(p.stage,'lower')
    assert.equal(w.board(),false)
    w.jump()
    assert.equal(p.airborne,false)
    assert.equal(f.toggleDrive(),false)
    const thrust=new Set([f.heavy?'ShiftLeft':'KeyE'])
    const before=f.p.clone(),fuel=f.fuel
    for(let k=0;k<360;k++)f.advance(thrust)
    assert.ok(f.landed&&f.fuel===fuel&&before.distanceTo(f.p)>100,id)
    w.update(14)
    assert.ok(p.canBoard,id)
    w.held.add('KeyW');w.update(4.7);w.clear();w.update(1.4)
    assert.ok(p.range>4.25&&!p.canBoard,id)
    assert.equal(w.board(),false)
    w.held.add('KeyW');w.update(4.1);w.clear();w.update(1.4)
    assert.ok(w.board(),id)
    w.update(14)
    assert.equal(p.stage,'inside',id)
    f.takeSeat()
    for(let k=0;k<600&&f.landed;k++)f.advance(thrust)
    assert.equal(f.landed,null,id)
  }
})

test('ventral doors open before descent and retrieve a walker from either side without jet gas',()=>{
  for(const id of ['tower','halo'])for(const side of [-1,1]){
    const f=landed(id),site=liftSite(f),w=moonWalk(f,site),p=w.pose
    assert.ok(site.field&&site.top<0)
    assert.equal(p.open,0)
    w.update(.7)
    assert.equal(p.open,1)
    assert.equal(p.height,site.top)
    w.update(3)
    assert.equal(p.open,0)
    assert.equal(p.suspension,1)
    assert.ok(p.height>p.base&&p.height<site.top)
    assert.equal(w.board(),false)
    w.update(10)
    assert.ok(p.canBoard&&p.range<.001)
    assert.equal(p.suspension,0)
    assert.ok(Math.abs(p.floor+skidHeight(f))<.0001)
    // Traverse straight through the old rail footprint, in both directions.
    p.yaw=0
    w.held.add(side>0?'KeyD':'KeyA');w.update(1.2);w.clear();w.update(1)
    assert.ok(side*(p.x-site.x)>1.9&&p.canBoard)
    w.jump()
    assert.ok(!w.board())
    w.update(6)
    assert.ok(w.board())
    const pressure=p.pressure
    w.update(2)
    assert.ok(p.height>p.base+2&&p.range<.001)
    w.update(12)
    assert.equal(p.stage,'inside')
    assert.equal(p.open,0)
    assert.equal(p.pressure,pressure)
    assert.equal(p.height,site.top)
  }
})

test('hovering ships leave clear ground below the wing and ring but arrest a jetpack strike',()=>{
  for(const id of ['tower','halo']){
    const f=landed(id),w=moonWalk(f,liftSite(f)),p=w.pose
    const [x,y,z,r]=f.variant.sections.reduce((a,b)=>a[1]-a[3]<b[1]-b[3]?a:b)
    w.update(14)
    Object.assign(p,{x:x-2,z,yaw:0})
    w.held.add('KeyD');w.update(1.2);w.clear();w.update(1)
    assert.ok(Math.abs(p.x-x)<.1)
    w.jump();w.held.add('Space');w.update(2.5)
    assert.ok(p.floor> -skidHeight(f)+4&&p.floor+1.92<y-r&&p.vy<=0,id)
    w.clear();w.update(6)
    assert.ok(!p.airborne)
  }
})

test('the field axis reaches sloped off-site regolith and tracks a return through the same door',()=>{
  for(const id of ['tower','halo']){
    const f=landed(id,V(.42,-.25,.35).normalize(),.09)
    const site=liftSite(f),w=moonWalk(f,site),p=w.pose
    const local=()=>V(p.x,p.floor,p.z).applyQuaternion(p.frame)
    w.update(4)
    assert.ok(local().distanceTo(V(site.x,p.height,site.z))<.001)
    w.update(10)
    assert.ok(p.canBoard&&Math.abs(p.floor-w.ground(p.x,p.z))<.001)
    assert.ok(w.board())
    w.update(4)
    assert.ok(local().distanceTo(V(site.x,p.height,site.z))<.001)
    w.update(10)
    assert.ok(local().distanceTo(V(site.x,site.top,site.z))<.001)
  }
})

test('parked lunar rovers block footsteps, support a landing and leave the charger passable',()=>{
  const f=landed(),w=moonWalk(f,liftSite(f)),p=w.pose
  w.update(12)
  const deck=p.floor,{x,z}=yardRovers[0]
  Object.assign(p,{x,z:z+6,yaw:0})
  w.held.add('KeyW');w.update(3);w.clear()
  assert.ok(p.z>z+3&&p.z<z+3.5)
  Object.assign(p,{x,z,floor:deck+5,vy:-2,airborne:true})
  w.update(1)
  assert.ok(!p.airborne&&Math.abs(p.floor-deck-3.06)<.001)
  w.held.add('KeyD');w.update(1.8)
  assert.ok(p.airborne&&p.vy<0)
  w.clear();w.update(2)
  assert.ok(!p.airborne&&Math.abs(p.floor-deck)<.001)
  Object.assign(p,{x:stationLock.x+8,z:stationLock.z,vx:0})
  w.jump();w.held.add('Space')
  w.update(1.3)
  assert.ok(p.airborne&&p.floor-deck<3.15&&p.vy<=0)
  w.clear();w.update(3)
  assert.ok(!p.airborne&&Math.abs(p.floor-deck)<.001)
})

test('a tap adds a short impulse, coasts ballistically and leaves two boot contacts',()=>{
  const f=landed(),w=moonWalk(f,liftSite(f)),p=w.pose
  w.update(10)
  const start=p.floor
  w.jump()
  assert.equal(w.board(),false)
  w.update(.5)
  assert.equal(p.thrust,0)
  assert.ok(Math.abs(p.vy-(2.08+5.5*.4-1.62*.5))<1e-8)
  w.held.add('KeyW')
  w.update(2.14)
  assert.ok(Math.abs(p.floor-start-5.214)<.01)
  assert.equal(Math.hypot(p.vx,p.vz),0)
  assert.ok(p.airborne&&!p.canBoard)
  w.clear();w.update(2.6)
  assert.ok(!p.airborne&&p.canBoard&&Math.abs(p.floor-start)<1e-6)
  assert.equal(p.prints.length,2)
  assert.ok(p.prints.every(s=>s.impact))
  w.update(.4)
  w.held.add('KeyD');w.held.add('ShiftLeft');w.update(2)
  const x=p.x,z=p.z,vx=p.vx,vz=p.vz
  assert.ok(Math.hypot(vx,vz)>3)
  w.jump();w.clear();w.update(.5);w.held.add('KeyA');w.update(.5)
  assert.ok(Math.hypot(p.x-x-vx,p.z-z-vz)<1e-6)
  w.clear();w.update(4.5)
  assert.equal(p.airborne,false)
})

test('holding for boost reserves gas for a second press on final, then recharges on foot',()=>{
  const f=landed(),w=moonWalk(f,liftSite(f)),p=w.pose
  w.update(12)
  const start=p.floor
  w.held.add('Space');w.jump();w.update(5.35)
  assert.ok(Math.abs(p.floor-start-19.29)<.02)
  assert.ok(Math.abs(p.pressure-.6)<1e-8)
  assert.ok(p.jetDust.length>0&&p.jetDust.length<=24)
  w.update(4.05)
  assert.ok(p.vy< -6.5&&!p.thrust)
  assert.ok(!p.braking&&!w.board())
  w.clear();w.held.add('Space');w.jump();w.update(1.4)
  assert.ok(p.braking&&p.thrust>0&&p.pressure<.2)
  assert.ok(Math.abs(p.vy+1.45)<.001)
  w.update(.85)
  assert.ok(!p.airborne&&p.canBoard&&p.pressure<.3&&!p.thrust)
  w.clear();w.update(5)
  assert.equal(p.pressure,1)
})

test('jet steering trades lift for lateral acceleration and cannot recharge in free flight',()=>{
  const f=landed(),w=moonWalk(f,liftSite(f)),p=w.pose
  w.update(12)
  w.held.add('JetTouch');w.stick(1,0);w.jump();w.update(.8)
  const speed=Math.hypot(p.vx,p.vz)
  assert.ok(speed>1.9&&speed<2)
  assert.ok(p.vy<2.08+(5.5-1.62)*.8)
  w.clear()
  const pressure=p.pressure
  w.stick(-1,0);w.update(1.2)
  assert.equal(Math.hypot(p.vx,p.vz),speed)
  assert.equal(p.pressure,pressure)
  assert.equal(p.thrust,0)
})

test('tilted off-site exit uses the local vertical, follows relief and bounds the tread history',()=>{
  const f=landed('heavy',V(-1,0,0),.09)
  const w=moonWalk(f,liftSite(f)),p=w.pose
  const rotation=f.landed.orientation.clone().multiply(p.frame)
  const vertical=V(0,1,0).applyQuaternion(rotation)
  assert.ok(vertical.distanceTo(V(-1,0,0))<1e-7)
  w.update(12)
  assert.ok(p.canBoard)
  w.held.add('KeyD')
  for(let i=0;i<240;i++){
    w.update(.25)
    const a=V(p.x,p.floor,p.z).applyQuaternion(rotation).add(f.landed.offset)
    assert.ok(Math.abs(terrainClearance(a.x,a.y,a.z))<.001)
  }
  assert.ok(p.distance>90)
  assert.equal(p.prints.length,110)
})

test('lunar ejecta stream only outside the apron and survive a return to the landing site',()=>{
  const pad=landed()
  const first=moonWalk(pad,liftSite(pad))
  first.update(12)
  for(const layer of first.pose.rocks.layers)assert.equal(layer.tiles.size,0)
  const axis=V(.42,-.25,.35).normalize()
  const f=landed('heavy',axis),w=moonWalk(f,liftSite(f))
  w.update(12)
  const {x,z,floor,rocks}=w.pose
  const signature=b=>[...b.tiles.values()].flat().map(s=>s.matrix.elements)
  const reference=rocks.layers.map(signature)
  const stable=rocks.layers.map(b=>b.tiles)
  rocks.update(x,floor,z)
  for(const [i,b] of rocks.layers.entries()){
    assert.equal(b.tiles,stable[i])
    assert.ok(reference[i].length>0)
    assert.ok(reference[i].length<=(2*b.reach+1)**2*b.count)
  }
  const rock=[...rocks.layers[2].tiles.values()].flat().find(s=>s.top>.185&&Math.hypot(s.x-x,s.z-z)<19)
  assert.ok(rock)
  assert.ok(rocks.blocked(rock.x,rock.y,rock.z,.36))
  assert.ok(!rocks.blocked(rock.x,rock.y+1.5,rock.z,.36))
  rocks.update(x+380,w.ground(x+380,z),z)
  rocks.update(x,floor,z)
  for(const [i,b] of rocks.layers.entries())assert.deepEqual(signature(b),reference[i])
})

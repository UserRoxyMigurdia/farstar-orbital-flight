import assert from 'node:assert/strict'
import test from 'node:test'
import {BufferAttribute,BufferGeometry,Vector3} from 'three'
import {trajectory} from '../src/trajectory.js'
import {lunarOpacity} from '../src/lunar-detail.js'
import {lunarGrid} from '../src/lunar-grid.js'
import {createLunarYard,warmLunarYard} from '../src/lunar-yard.js'
import {moonRadius as R,lunarRelief} from '../src/lunar-relief.js'
import {lunarPose,lunarState,skidHeight,terrainClearance,steepGround,touchMoon} from '../src/lunar.js'
import {ferrum,krios,saha,transfers,yardGround} from '../src/lunar-layout.js'
import {berths,nearbyBerth} from '../src/lunar-berths.js'
import {moonWalk} from '../src/eva-walk.js'
import {liftSite} from '../src/eva-lift.js'
import {fleet} from '../src/harbor.js'
import {hitFacility} from '../src/earthworks.js'
import {fieldThrust,preparation,countdown} from '../src/titan.js'
import {Flight,stepSize} from '../src/flight.js'
import {FlightClock,snapshot,restoreFlight} from '../src/sim-core.js'
const V=(...a)=>new Vector3(...a)
const empty=new Set()
test('walking to a parked ship keeps the suit in place through the handover and boards all nine hulls',()=>{
  const f=new Flight(undefined,'heavy')
  f.startMoon()
  for(const stand of berths){
    const before=moonWalk(f,liftSite(f)),p=before.pose
    function place(dx){
      const {x,z}=stand.entry
      const point=V(x-dx,R,z).sub(f.landed.offset).applyQuaternion(f.landed.orientation.clone().invert())
        .applyQuaternion(p.frame.clone().invert())
      Object.assign(p,{x:point.x,z:point.z,floor:before.ground(point.x,point.z),first:true,stage:'walk'})
    }
    place(7)
    assert.equal(nearbyBerth(f,p).ready,false)
    place(stand.site.field?.84:3.5)
    const berth=nearbyBerth(f,p)
    assert.ok(berth?.ready,stand.hull)
    assert.ok(f.selectHull(stand.hull,berth))
    const after=moonWalk(f,liftSite(f)),q=after.pose
    assert.ok(after.beginBoarding(berth,p))
    assert.equal(q.first,true)
    const here=V(q.x,q.floor,q.z).applyQuaternion(q.frame).applyQuaternion(f.landed.orientation).add(f.landed.offset)
    assert.ok(here.distanceTo(berth.point)<.01)
    after.update(18)
    assert.equal(q.stage,'inside')
  }
})

test('the yard and streamed ground blend together without an orbital disk',()=>{
  assert.equal(lunarOpacity(0),1)
  assert.equal(lunarOpacity(63000),1)
  assert.equal(lunarOpacity(114000),.5)
  assert.equal(lunarOpacity(165000),0)
  assert.equal(lunarOpacity(530000),0)
  for(let h=1000;h<=200000;h+=1000){
    const step=lunarOpacity(h-1000)-lunarOpacity(h)
    assert.ok(step>=0&&step<.015)
  }
})

function overPad({hull='heavy',x=0,z=0,h=.014,sink=2,slide=0,roll=0}={}){
  const f=new Flight(undefined,hull)
  f.started=true
  f.orbitTime=85141
  const {p,v,q,omega}=lunarPose(f.orbitTime)
  f.q.copy(q)
  f.q.multiply(f.q.clone().setFromAxisAngle(V(0,0,1),roll))
  const off=V(x,h+skidHeight(f),z).applyQuaternion(q)
  f.p.copy(p).add(off)
  f.v.copy(v).add(V().crossVectors(omega,off)).add(V(slide,-sink,0).applyQuaternion(q))
  f.spin.copy(omega).applyQuaternion(f.q.clone().invert())
  f.syncAngles()
  return f
}

test('field braking preserves drift, survives worker handoff and holds the keel clear of the pad',()=>{
  for(const hull of ['tower','halo']){
    const f=overPad({hull,h:1.3,sink:3.7,slide:2.6,roll:.09})
    const initial=lunarState(f)
    f.advance(empty)
    assert.ok(f.capturing&&!f.landed)
    const first=lunarState(f)
    assert.ok(first.vertical< -3.5&&first.slide>2.4)
    assert.ok(first.v.distanceTo(initial.v)<8*stepSize)
    const copy=restoreFlight(new Flight(),structuredClone(snapshot(f)))
    const descent=new Set(['ControlLeft'])
    for(let i=0;i<600&&!copy.landed;i++){
      copy.advance(descent)
      assert.ok(lunarState(copy).clearance>5)
    }
    assert.ok(copy.landed?.pad&&!copy.capturing)
    assert.equal(copy.result,'')
    const fuel=copy.fuel
    for(let i=0;i<1200;i++)copy.advance(empty)
    const final=lunarState(copy)
    assert.ok(final.local.x>.5&&final.local.x<2)
    assert.ok(Math.abs(final.height)<.001&&final.v.length()<.001)
    assert.ok(Math.abs(final.altitude-copy.variant.hover)<.001)
    assert.ok(final.clearance>10&&final.clearance<16)
    assert.equal(copy.fuel,fuel)
  }
})

test('overspeed, lateral drift and excessive tilt bypass the field and hit the actual hull',()=>{
  for(const hull of ['tower','halo']){
    for(const options of [{sink:4.5},{slide:3.5},{roll:.5},{sink:7000000}]){
      const f=overPad({hull,...options})
      f.advance(empty)
      if(options.sink!==7000000){
        assert.equal(f.result,'')
        assert.ok(lunarState(f).height<0&&lunarState(f).clearance>0)
      }
      for(let i=0;i<720&&!f.result;i++)f.advance(empty)
      assert.equal(f.result,'moonImpact')
      assert.ok(Math.abs(lunarState(f).clearance)<.1)
      assert.ok(f.impact.velocity.length()>4)
      assert.ok(!f.capturing&&!f.landed)
    }
  }
})

test('manual soft landing is persistent in the rotating Moon frame, even away from the pad',()=>{
  for(const x of [0,24000]){
    const f=overPad({x,h:yardGround(x,0)+.01})
    for(let i=0;i<100&&!f.landed;i++)f.advance(empty)
    assert.ok(f.landed)
    assert.equal(f.landed.pad,!x)
    const copy=restoreFlight(new Flight(),structuredClone(snapshot(f)))
    const p=copy.p.clone()
    const fuel=f.fuel
    for(let i=0;i<1200;i++)copy.advance(empty)
    assert.ok(copy.p.distanceTo(p)>1e6)
    const state=lunarState(copy)
    assert.ok(Math.abs(state.height)<.001)
    assert.ok(state.v.length()<.001)
    assert.equal(copy.fuel,fuel)
    assert.equal(copy.result,'')
  }
})

test('vertical speed, drift, attitude and gantry collisions remain physical',()=>{
  for(const options of [{sink:4.5},{slide:3.5},{roll:.5},{sink:7000000}]){
    const f=overPad(options)
    f.advance(empty)
    assert.equal(f.result,'moonImpact')
    assert.ok(f.impact.normal.length()>.99)
    assert.ok(Math.abs(f.impact.velocity.length()-Math.hypot(options.sink??2,options.slide??0))<.25)
  }
  const crash=overPad({z:-3110,h:2950,sink:480000})
  crash.advance(empty)
  assert.equal(crash.result,'facilityImpact')
  assert.equal(crash.impact.id,'qianfan')
})

test('outlying industrial sites block swept flight while the viaduct bays remain open',()=>{
  const t=85141,dt=1/120
  const start=lunarPose(t-dt),end=lunarPose(t)
  const point=(pose,x,y,z)=>V(x,y,z).applyQuaternion(pose.q).add(pose.p)
  function cross(x,y,z,dy,dz){
    const prior=point(start,x,y,z),p=point(end,x,y+dy,z+dz)
    const v=p.clone().sub(prior).divideScalar(dt)
    return hitFacility({body:'earth',orbitTime:t,p,v,contactRadius:8},prior,dt)
  }
  for(const pad of [...saha,...krios,...ferrum]){
    const {x,y,z}=pad
    assert.ok(Math.hypot(x,z)>13200)
    assert.ok(y>yardGround(x,z))
    const hit=cross(x,2050,z,-2000,0)
    assert.equal(hit?.id,'qianfan')
    assert.ok(hit.fraction>0&&hit.fraction<.85)
  }
  for(const {piers,rail,z} of transfers){
    const x=(piers[5].x+piers[6].x)/2
    assert.equal(cross(x,rail,z-200,0,400)?.id,'qianfan')
    assert.equal(cross(x,rail-85,z-200,0,400),null)
    assert.equal(cross(piers[5].x,rail-85,z-200,0,400)?.id,'qianfan')
  }
})

test('Qianfan gives each hull its own stand, an unobstructed ascent and a solid parked model',()=>{
  assert.deepEqual(berths.map(b=>b.hull).sort(),Object.keys(fleet).sort())
  for(const b of berths){
    const f=new Flight()
    f.startMoon()
    assert.ok(f.selectHull(b.hull,b))
    const {body,orbitTime,p,v}=f
    assert.ok(lunarState(f).local.distanceTo(V(b.x,b.y,b.z))<.001)
    assert.equal(hitFacility(f,p,0),null,b.hull)
    assert.equal(hitFacility({body,orbitTime,p,v,contactRadius:.2},p,0)?.id,'qianfan',b.hull)
    const lift=new Set([f.heavy?'ShiftLeft':'KeyE'])
    for(let i=0;i<600;i++)f.advance(lift)
    assert.equal(f.result,'',b.hull)
    assert.equal(f.landed,null,b.hull)
    assert.ok(lunarState(f).height>1,b.hull)
  }
})

test('all hulls can land and take off on ordinary propulsion at the lunar trial',()=>{
  for(const id of ['heavy','tower','cargo','halo','keel','falcon','transport','torch','sail']){
    const f=new Flight(undefined,id)
    assert.ok(f.startFacility('qianfan'))
    assert.ok(f.toggleAutopilot())
    const fuel=f.fuel
    for(let i=0;i<210*120&&f.autopilot;i++)f.advance(empty)
    assert.equal(f.result,'',id)
    assert.equal(f.landed?.pad,true,id)
    assert.ok(f.fuel<fuel&&f.fuel>0)
    assert.ok(!f.cruise&&!f.autopilot)
    const keys=new Set([f.heavy?'ShiftLeft':'KeyE'])
    for(let i=0;i<600;i++)f.advance(keys)
    assert.equal(f.landed,null,id)
    assert.ok(lunarState(f).height>1,id)
    assert.ok(lunarState(f).vertical>0,id)
  }
})

test('a 16× journey from the station to the yard settles on the surface, without a gate',()=>{
  const f=new Flight(undefined,'heavy')
  f.designate('qianfan')
  assert.ok(f.toggleAutopilot())
  // Even a constant peak acceleration, thrust reversal at the halfway
  // point and no steering losses need 2*sqrt(distance/acceleration).
  const lowerBound=preparation+countdown+2*Math.sqrt(f.distance/fieldThrust)
  f.autopilot.warp=16
  const clock=new FlightClock(snapshot(f),0)
  const stages=new Set()
  for(let i=1;i<120*90&&clock.flight.autopilot;i++){
    clock.advanceTo(i*1000*stepSize)
    stages.add(clock.flight.autopilot?.phase)
  }
  const ship=clock.flight
  assert.equal(ship.landed?.pad,true)
  assert.ok(stages.has('抗压准备')&&stages.has('月面下降')&&stages.has('垂直着陆'))
  assert.equal(ship.transits,0)
  assert.ok(ship.time>lowerBound&&ship.time<450&&ship.charge<ship.capacity)
  assert.ok(clock.at<36000)
  assert.ok(lunarState(ship).v.length()<.001)
})

function overTerrain(axis,h=0,hull='heavy'){
  const f=new Flight(undefined,hull)
  f.started=true
  const {center,q,velocity,omega}=lunarPose(0)
  const arm=axis.clone().setLength(R)
  const rock=lunarRelief(...arm)
  arm.setLength(R+rock+skidHeight(f)+h).applyQuaternion(q)
  f.p.copy(arm).add(center)
  f.v.copy(velocity).add(V().crossVectors(omega,arm)).addScaledVector(arm,-2/arm.length())
  f.q.setFromUnitVectors(V(0,1,0),arm.normalize())
  f.syncAngles()
  return f
}

test('a high ridge under an off-centre fin raises the field berth above its flat-pad datum',()=>{
  for(const [hull,y,h] of [['tower',.04,10],['halo',.24,2]]){
    const f=overTerrain(V(1,y,-.076),h,hull)
    for(let i=0;i<600&&!f.landed&&!f.result;i++)f.advance(empty)
    const s=lunarState(f)
    assert.equal(f.landed?.pad,false)
    assert.ok(s.altitude>skidHeight(f)+1)
    assert.ok(Math.abs(s.clearance-5)<.01)
    assert.ok(s.level>.99999)
  }
})

test('landing contact and the plotted impact use the same highlands and valleys across Luna',()=>{
  for(const axis of [V(1,0,0),V(-1,0,0),V(0,0,-1),V(.43,-.92,.15)]){
    const f=overTerrain(axis,20)
    const s=lunarState(f)
    assert.ok(Math.abs(s.height-20)<.001)
    assert.ok(Math.abs(f.p.distanceTo(s.pose.center)-R)>300)
    const forecast=trajectory(f)
    assert.ok(forecast.events.moon.t>3&&forecast.events.moon.t<5)
    const low=overTerrain(axis,.01)
    low.advance(empty)
    assert.equal(low.landed?.pad,false)
    assert.ok(Math.abs(lunarState(low).height)<.001)
    const worker=restoreFlight(new Flight(),structuredClone(snapshot(low)))
    for(let i=0;i<60;i++)worker.advance(empty)
    assert.ok(Math.abs(lunarState(worker).height)<.001)
  }
  const slope=overTerrain(V(0,0,1),.01)
  assert.ok(steepGround(slope,lunarState(slope)))
  slope.advance(empty)
  assert.equal(slope.result,'moonImpact')
})

test('a grazing pass strikes a raised crater rim even when both endpoints clear the surface',()=>{
  const dt=1/120,f=new Flight(undefined,'heavy')
  const from=lunarPose(0),to=lunarPose(dt)
  const a=V(-18000,800,-38700),b=V(4000,800,-38700)
  for(const p of [a,b])assert.ok(terrainClearance(p.x,p.y+R,p.z)>300)
  const prior=a.applyQuaternion(from.q).add(from.p)
  f.p.copy(b).applyQuaternion(to.q).add(to.p)
  f.v.subVectors(f.p,prior).divideScalar(dt)
  f.orbitTime=dt
  assert.ok(touchMoon(f,prior,dt))
  assert.equal(f.result,'moonImpact')
  assert.ok(Math.abs(lunarState(f).height)<.01)
  assert.ok(f.p.distanceTo(to.center)>R+800)
})

test('nested grid edges are stitched, stream on movement and agree with the landing datum',()=>{
  for(const compact of [true,false]){
    const {geo,anchor,update}=lunarGrid(compact)
    const eye=V(0,0,-R)
    assert.ok(update(eye,3))
    assert.equal(update(eye,3),false)
    eye.x+=41
    assert.ok(update(eye,3))
    assert.ok(update(eye,1,true))
    assert.equal(update(eye,1,true),false)
    const edges=new Map(),point=V(),p=geo.getAttribute('position')
    let nearest=Infinity
    for(let i=0;i<geo.drawRange.count;i+=3){
      for(let j=0;j<3;j++){
        const a=geo.index.array[i+j],b=geo.index.array[i+(j+1)%3]
        const key=p.count*Math.min(a,b)+Math.max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
        point.fromBufferAttribute(p,a).add(anchor)
        const scale=-R/point.z
        const range=Math.hypot(point.x*scale-eye.x,point.y*scale-eye.y)
        if(range<10)assert.ok(Math.abs(terrainClearance(...point))<.003)
        nearest=Math.min(range,nearest)
      }
    }
    assert.ok(nearest<.01)
    // Only the four outer edges can have a single neighbouring triangle.
    const boundary=[...edges.values()].filter(x=>x!==2)
    assert.equal(boundary.length,compact?160:256)
    assert.ok(boundary.every(x=>x===1))
    assert.ok(update(V(0,-R,0),45000))
    assert.ok(geo.drawRange.count>0)
    geo.dispose()
  }
})

test('staged grids converge and partial uploads retain the same seam normals as a full rebuild',()=>{
  const {geo,update}=lunarGrid(true,true)
  const attributes=[geo.index,geo.attributes.position,geo.attributes.normal]
  const copies=attributes.map(attr=>attr.array.slice())
  function draw(){
    for(const [i,attr] of attributes.entries()){
      for(const {start,count} of attr.updateRanges){
        copies[i].set(attr.array.subarray(start,start+count),start)
      }
      attr.clearUpdateRanges()
      assert.ok(Buffer.from(copies[i].buffer).equals(Buffer.from(attr.array.buffer)))
    }
    const count=geo.drawRange.count
    const check=new BufferGeometry()
    check.setAttribute('position',geo.attributes.position)
    check.setIndex(new BufferAttribute(geo.index.array.subarray(0,count),1))
    check.computeVertexNormals()
    const expected=check.attributes.normal.array
    let worst=0
    for(let i=0;i<count;i++){
      const a=3*copies[0][i]
      for(let j=a;j<a+3;j++)worst=Math.max(worst,Math.abs(expected[j]-copies[2][j]))
    }
    assert.ok(worst<1e-5)
    check.dispose()
  }
  const eye=V(0,0,-R)
  let steps=0
  while(update(eye,1200)){
    draw()
    assert.ok(++steps<20)
  }
  assert.ok(steps>1)
  assert.equal(geo.userData.first,5)
  for(let i=0;i<20;i++)update(eye,1,true)
  assert.equal(geo.userData.first,0)
  draw()
  for(const x of [1,2,-8,17,-81,160,151,152]){
    eye.x=x
    eye.y=-x*.43
    update(eye,1,true)
    draw()
  }
  update(eye,3400)
  draw()
  // A direct start on the ground cannot defer the fine contact layers.
  update(V(0,-R,0),1,true)
  assert.equal(geo.userData.first,0)
  draw()
  geo.dispose()
})

test('preparing Qianfan in slices leaves the same pad and structures as a direct trial',()=>{
  for(let i=0;!warmLunarYard();i++)assert.ok(i<500)
  const warm=createLunarYard(),direct=createLunarYard()
  assert.equal(warm.children.length,direct.children.length)
  for(const [i,mesh] of warm.children.entries()){
    const other=direct.children[i]
    assert.deepEqual(mesh.geometry.attributes.position.array,other.geometry.attributes.position.array)
    assert.deepEqual(mesh.geometry.index?.array,other.geometry.index?.array)
    assert.deepEqual(mesh.instanceMatrix?.array,other.instanceMatrix?.array)
  }
  const basin=warm.children[0].geometry
  const original=basin.attributes.normal.array.slice()
  basin.computeVertexNormals()
  assert.ok(basin.attributes.normal.array.every((v,i)=>Math.abs(v-original[i])<1e-5))
})

test('the highland launch holds against gravity until field ignition and lands at Qianfan',()=>{
  const f=new Flight(undefined,'heavy')
  assert.ok(f.startFacility('moon'))
  assert.equal(f.mark,'qianfan')
  const height=lunarState(f).height
  assert.ok(height>12000&&height<14000)
  assert.ok(f.toggleAutopilot())
  for(let i=0;i<120*450&&f.autopilot;i++){
    f.advance(empty)
    if(i%120===0&&f.helm.preparing)assert.ok(lunarState(f).height>height-10)
  }
  assert.equal(f.result,'')
  assert.equal(f.landed?.pad,true)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {itinerary,passageSeconds,rideTime,travel,walk,walkable,
  nearbyService,freightManifest,beginTransfer,moveLoad} from '../src/lift-motion.js'

test('reciprocal elevator journeys agree on the orbit clock and preserve the speed envelope',()=>{
  const top=itinerary(0,true),bottom=itinerary(rideTime,true)
  assert.equal(top.height,travel)
  assert.equal(bottom.height,0)
  assert.equal(top.speed+bottom.speed,0)
  assert.equal(bottom.seconds,passageSeconds)
  assert.ok(passageSeconds>=travel/400&&passageSeconds<26*3600)
  let previous=top
  for(let i=1;i<=2000;i++){
    const t=rideTime*i/2000
    const down=itinerary(t,true),up=itinerary(rideTime-t,false)
    assert.ok(down.height<previous.height&&down.seconds>previous.seconds)
    assert.ok(down.speed<=400&&down.speed>=0)
    assert.ok(Math.abs(down.height-up.height)<.001)
    assert.ok(Math.abs(passageSeconds-down.seconds-up.seconds)<1e-6)
    assert.ok(Math.abs(down.speed-previous.speed)<=1.81*(down.seconds-previous.seconds)+.0001)
    previous=down
  }
})

test('the elevator cannot be left between stops or walked through the seals and planters',()=>{
  assert.ok(walkable(0,5,'port',[]))
  assert.ok(!walkable(0,5,null,[]))
  assert.ok(!walkable(3,5,'base',[]))
  assert.ok(!walkable(5,1,'base',[]))
  const p={x:0,z:12,yaw:0,distance:0,stride:0,facing:Math.PI}
  walk(p,0,-1,2,'port',[],true)
  assert.ok(p.z<0)
  walk(p,0,1,2,null,[],true)
  assert.ok(p.z>4&&p.z<5)
  walk(p,0,1,3,'base',[[0,13,1,2]],true)
  assert.ok(p.z>10&&p.z<11)
  walk(p,1,0,1,'base',[],true)
  walk(p,0,1,25,'base',[],true)
  assert.ok(p.z>145&&p.z<147)
})

test('both passenger aisles lead to the services, freight gallery and central exit',()=>{
  for(const station of ['port','base',null])for(const dir of [-1,1]){
    const p={x:0,z:2.7,yaw:0,distance:0,stride:0,facing:Math.PI}
    const move=(dx,dz)=>walk(p,Math.sign(dx)*dir,Math.sign(dz),Math.hypot(dx,dz)/6.6,station,[],true)
    move(10,0)
    move(0,-6.5)
    move(32,0)
    assert.ok(Math.abs(p.x-42*dir)<.1&&p.z<-3.7)
    move(0,-20)
    assert.ok(p.z>-6&&p.z<-5)
    move(-32,0)
    move(0,2.1-p.z)
    for(const [x,kind] of [[13,'water'],[16,'meal'],[32,'bunk'],[40,'wash']]){
      move(x-Math.abs(p.x),0)
      assert.equal(nearbyService(p.x,p.z)?.kind,kind)
      assert.ok(!walkable(x*dir,0,station,[]))
    }
    move(-40,0)
    move(0,6)
    assert.equal(p.z>5,!!station)
  }
})

test('a load can only be collected at its own terminal and can never transfer in motion',()=>{
  const {ship,cargo}=freightManifest()
  assert.equal(beginTransfer(ship,null),null)
  const transfer=beginTransfer(ship,'base')
  assert.ok(!moveLoad(transfer,1))
  assert.equal(ship.cover,1)
  assert.equal(ship.at,'onboard')
  assert.ok(moveLoad(transfer,2))
  assert.equal(ship.cover,0)
  assert.equal(ship.at,'base')
  assert.equal(cargo.at,'onboard')
  assert.equal(beginTransfer(ship,'port'),null)
  assert.ok(moveLoad(beginTransfer(ship,'base'),3))
  assert.equal(ship.at,'onboard')
})

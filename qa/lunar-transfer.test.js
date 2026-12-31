import assert from 'node:assert/strict'
import test from 'node:test'
import {Flight} from '../src/flight.js'
import {pilot,restoreFlight,snapshot} from '../src/sim-core.js'
import {liftSite} from '../src/eva-lift.js'
import {moonWalk} from '../src/eva-walk.js'
import {stationLock,yardRovers} from '../src/lunar-layout.js'
import {roverGap} from '../src/rover-spec.js'

function excursion(){
  const f=new Flight(undefined,'heavy')
  f.startMoon()
  f.leaveSeat()
  const w=moonWalk(f,liftSite(f)),p=w.pose
  const run=(t,...keys)=>{
    for(const k of keys)w.held.add(k)
    w.update(t);w.clear()
  }
  run(12)
  return {f,w,p,run}
}

test('walk from the lift, drive LRV 07, park and traverse both pressure gates in both directions',()=>{
  const {f,w,p,run}=excursion()
  assert.match(p.waypoint.label,/07/)
  w.aim()
  run(12.1,'KeyW','ShiftLeft')
  run(.8)
  assert.equal(p.nearCar.id,'07')
  assert.ok(w.vehicle())
  const car=p.car
  assert.equal(car.driving,true)
  assert.equal(w.board(),false)
  run(5,'KeyW')
  assert.equal(w.vehicle(),false)
  assert.equal(p.car,car)
  assert.ok(car.speed>5)
  p.first=true
  run(5,'KeyW')
  assert.ok(p.driveView&&p.eye.distanceTo({x:p.x,y:p.floor,z:p.z})<3)
  run(8.8,'Space')
  assert.equal(car.speed,0)
  assert.ok(w.vehicle())
  assert.ok(!p.car&&p.visible===false)
  assert.ok(roverGap(car,p.x,p.z)>.36)
  assert.ok(pilot(f,'parkRovers',[w.parking()]))
  const clone=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  const next=moonWalk(clone,liftSite(clone))
  assert.equal(next.pose.apron.cars.find(c=>c.id==='07').x,car.x)
  assert.equal(yardRovers.find(c=>c.id==='07').x,-22)
  function through(dir){
    let equalising=false
    for(let i=0;i<110;i++){
      run(.1,dir)
      const {inner,outer,pressure}=p.apron
      assert.ok(inner===0||outer===0)
      if(pressure>0&&pressure<1){
        equalising=true
        assert.equal(inner+outer,0)
      }
      if(p.inLock||p.inHall){
        w.jump()
        assert.equal(p.airborne,false)
      }
    }
    assert.ok(equalising)
  }
  through('KeyW')
  assert.ok(p.inHall)
  assert.equal(p.apron.pressure,1)
  through('KeyS')
  assert.ok(!p.inHall&&!p.inLock)
  assert.equal(p.apron.pressure,0)
  assert.equal(p.nearCar,car)
})

test('A-03 side wall blocks the suit, the transfer aisle reaches logistics, reversing the lock is safe',()=>{
  const {w,p,run}=excursion()
  const {x,z}=stationLock
  Object.assign(p,{x:x-7,z:z+3,yaw:0})
  run(4,'KeyW')
  assert.ok(p.z>z&&p.apron.outer===0)
  Object.assign(p,{x,z:z+2.8,vz:0})
  run(3.3,'KeyW')
  assert.ok(p.inLock)
  run(3.8,'KeyS')
  assert.ok(!p.inLock&&!p.inHall&&!p.apron.inner)
  run(9.1,'KeyW')
  run(.9)
  assert.ok(p.inHall)
  assert.ok(Math.abs(p.z-z+8)<1.3)
  run(4.8,'KeyA')
  assert.ok(p.x<x-6)
  assert.match(p.zone,/货运/)
  run(4.8,'KeyD')
  assert.ok(p.x>x-2)
  assert.match(p.zone,/转运/)
  w.jump()
  assert.equal(p.airborne,false)
})

test('LRV 12 can leave its canopy, reverse and release the original parking spot',()=>{
  const {w,p,run}=excursion()
  const car=p.apron.cars.find(c=>c.id==='12')
  const {x,z}=car
  Object.assign(p,{x:x+2.4,z})
  run(0)
  assert.ok(w.vehicle())
  run(4.5,'KeyW')
  run(4.5,'Space')
  assert.ok(car.z>z+20)
  const delta=car.z
  run(2,'KeyS')
  run(2,'Space')
  assert.ok(car.z<delta-2)
  assert.ok(w.vehicle())
  Object.assign(p,{x,z:z+4,yaw:0})
  run(3,'KeyW')
  assert.ok(p.z<z)
})

test('loose soil receives a bounded double track, the apron does not',()=>{
  const {w,p,run}=excursion()
  const car=p.apron.cars.find(c=>c.id==='12')
  Object.assign(car,{x:20,z:439,yaw:Math.PI})
  Object.assign(p,{x:22.4,z:439})
  run(0)
  assert.ok(w.vehicle())
  w.aim();run(0)
  assert.match(p.waypoint.label,/飞船/)
  w.aim();run(0)
  assert.match(p.waypoint.label,/A-03/)
  for(let i=0;i<16;i++)run(.25,'KeyW')
  assert.equal(p.tracks.length,0)
  for(let i=0;i<22;i++)run(.25,'KeyW')
  assert.ok(p.tracks.length>40&&p.tracks.length<=400)
  const [left,right]=p.tracks
  assert.ok(Math.abs(Math.abs(left.x-right.x)-2.53)<.01)
  assert.equal(left.z,right.z)
})

test('a rover parked alongside the tender clears ascent, returning pilots see the same spot',()=>{
  const {f,w}=excursion()
  const cars=w.parking()
  Object.assign(cars[1],{x:17,z:-23})
  assert.ok(pilot(f,'parkRovers',[cars]))
  f.takeSeat()
  const lift=new Set(['ShiftLeft'])
  for(let i=0;i<720;i++)f.advance(lift)
  assert.equal(f.landed,null)
  assert.equal(f.result,'')
  assert.equal(f.parkedRovers[1].x,17)
  f.startMoon()
  assert.equal(f.parkedRovers,null)
})

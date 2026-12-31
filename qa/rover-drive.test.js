import assert from 'node:assert/strict'
import test from 'node:test'
import {driveRover} from '../src/rover-drive.js'
import {axle,track,tread,wheelRadius} from '../src/rover-spec.js'
import {yardGround} from '../src/lunar-layout.js'

const flat=()=>0,clear=()=>false
const parked=()=>({x:0,y:0,z:0,yaw:0,pitch:0,roll:0,steer:0,speed:0,distance:0,brake:false})
function run(car,seconds,throttle,steering=0,brake=false,ground=flat,blocked=clear){
  for(let i=0;i<seconds*60;i++)driveRover(car,throttle,steering,brake,1/60,ground,blocked)
}

test('drive, coast, hold the brakes, then reverse along the same tracks',()=>{
  const car=parked()
  run(car,5,1)
  const speed=car.speed
  assert.ok(speed>6&&speed<7&&car.z< -16)
  run(car,2,0)
  assert.ok(car.speed<speed&&car.speed>5&&car.z< -28)
  run(car,5,1,0,true)
  assert.ok(car.brake&&car.speed===0)
  const stop=car.z
  run(car,1,-1,0,true)
  assert.equal(car.z,stop)
  run(car,10,-1)
  assert.equal(car.speed,-6)
  assert.ok(!car.brake&&car.z>stop+40)
  assert.equal(car.distance,-car.z)
})

test('opposite drive command brakes to zero and never swaps direction in one step',()=>{
  const car=parked()
  run(car,20,1)
  assert.equal(car.speed,18)
  run(car,3,-1)
  assert.ok(car.brake&&car.speed>12)
  for(let i=0;i<600&&car.speed>0;i++)driveRover(car,-1,0,false,1/60,flat,clear)
  assert.equal(car.speed,0)
  run(car,1,-1)
  assert.ok(car.speed<0&&!car.brake)
})

test('counter-steering axles turn left, reverse yaw in reverse and limit high-speed cornering',()=>{
  const left=parked(),right=parked(),back=parked(),fast=parked()
  run(left,2,1,1)
  run(right,2,1,-1)
  run(back,2,-1,1)
  assert.ok(left.yaw>.7&&left.x<0&&left.steer>0)
  assert.equal(left.x,-right.x)
  assert.equal(left.yaw,-right.yaw)
  assert.ok(back.yaw<0&&back.z>0)
  fast.speed=18
  run(fast,2,1,1)
  assert.ok(fast.yaw>0&&fast.yaw*18/2<1.62)
  assert.ok(fast.steer<left.steer*.05)
})

test('six contacts follow a real crater slope and isolate an uneven front wheel',()=>{
  const car={...parked(),x:-1710,z:3100}
  run(car,2,1,0,false,yardGround)
  assert.equal(car.y,yardGround(car.x,car.z))
  assert.ok(car.pitch>.2&&car.speed<2.2)
  assert.ok(car.suspension.every(h=>Math.abs(h)<.001))
  const bump=parked()
  run(bump,1,0,0,false,(x,z)=>x<0&&z< -1?.18:0)
  assert.ok(bump.pitch>0&&bump.roll<0&&bump.suspension[0]>.09)
  assert.ok(bump.suspension.every(h=>Math.abs(h)<=.23))
})

test('a thin obstacle catches the bumper at full speed and reversing clears it',()=>{
  const car={...parked(),speed:18}
  const wall=(x,z,y,r,h)=>Math.abs(z+30)<r+.02&&y+h>2.9
  run(car,3,1,0,false,flat,wall)
  assert.ok(car.z>=-26.98&&car.z< -26.97&&car.speed===0)
  run(car,2,-1,0,false,flat,wall)
  assert.ok(car.z> -25&&car.speed<0)
})

test('a sharp ledge stops the leading axle without preventing retreat',()=>{
  for(const step of [-1.5,1.5]){
    const car={...parked(),speed:12},ledge=(x,z)=>z< -20?step:0
    run(car,2,1,0,false,ledge)
    assert.ok(car.z> -18&&car.z< -17&&car.y===0&&car.speed===0)
    run(car,2,-1,0,false,ledge)
    assert.ok(car.z> -16&&car.speed<0)
  }
})

test('a wheel at an oblique angle cannot sweep through a narrow post',()=>{
  const car={...parked(),yaw:Math.PI/4,speed:8}
  // The front right corner follows x-z = 1.17 * sqrt(2), clear of the centre.
  const x=-8+1.17*Math.SQRT2
  const post=(px,pz,y,r)=>Math.hypot(px-x,pz+8)<r+.08
  run(car,2,1,0,false,flat,post)
  assert.ok(car.speed===0&&car.z> -6)
  run(car,2,-1,1,false,flat,post)
  assert.ok(car.speed<0&&car.z> -5)
})

test('steering at rest respects the extra reach of each inner tyre without widening the cabin',()=>{
  for(const side of [-1,1])for(const end of [-1,1]){
    const car=parked()
    const pillar=(x,z,y,r)=>side*x+r>1.80&&Math.abs(z-end*2.32)<r+.05
    run(car,1,0,-side,false,flat,pillar)
    assert.ok(-side*car.steer>.35&&-side*car.steer<.50)
    // The outer wheel describes a smaller sweep past this same pillar.
    run(car,1,0,side,false,flat,pillar)
    assert.ok(side*car.steer>.55)
    const overhang=(x,z,y,r,h)=>pillar(x,z,y,r)&&y+h>1.5
    run(car,1,0,-side,false,flat,overhang)
    assert.ok(-side*car.steer>.55)
  }
})

test('a low-speed turn contacts the wall at the rendered tyre edge, then backs away',()=>{
  const car=parked()
  const wall=(x,z,y,r)=>x-r< -1.98
  run(car,1,0,1,false,flat,wall)
  run(car,2,.3,1,false,flat,wall)
  const k=Math.tan(car.steer)/axle
  const yaw=car.yaw+Math.atan2(axle*k,1-track*k)
  const hub=car.x-track*Math.cos(car.yaw)-axle*Math.sin(car.yaw)
  const edge=hub-tread*Math.cos(yaw)-wheelRadius*Math.sin(yaw)
  assert.ok(edge>=-1.98&&edge< -1.97)
  assert.ok(car.speed===0&&car.z<0)
  run(car,2,-1,0,false,flat,wall)
  assert.ok(car.speed<0&&car.z>1)
})

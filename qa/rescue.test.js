import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight} from '../src/flight.js'
import {FlightClock,snapshot,restoreFlight,pilot,canFastPrep} from '../src/sim-core.js'
import {launchRescue,rescueStep,towStep,recoveryState,podMass} from '../src/rescue.js'
import {directions,readScores,recordRun} from '../src/rescue-panel.js'
import {ringOrbit} from '../src/ring-space.js'
import {tides} from '../src/blackhole.js'
import {fleet} from '../src/harbor.js'
const V=(...args)=>new Vector3(...args)
function launch(index,hull='heavy'){
  const f=new Flight(undefined,hull)
  assert.ok(launchRescue(f,index))
  return f
}
function run(f,n,code){
  const keys=new Set(code?[code]:[])
  if(code)f.started=true
  for(let i=0;i<n&&!f.result;i++)f.advance(keys)
}
function clone(f){return restoreFlight(new Flight(),structuredClone(snapshot(f)))}

test('each hull retains its own hardware and its logbook across quick starts',()=>{
  for(const hull of Object.keys(fleet)){
    const f=new Flight(undefined,hull)
    f.book.add('earth',12)
    const book=f.book
    for(const i of [0,1,2]){
      assert.ok(launchRescue(f,i))
      const p=f.p.clone()
      run(f,120)
      assert.equal(f.time,0)
      assert.ok(f.p.equals(p))
      assert.equal(f.hull,hull)
      assert.equal(f.mass,f.tank+f.dryMass)
      assert.equal(f.designate('gate'),false)
      assert.equal(f.setCourse('mars'),false)
      assert.equal(f.setRoute('mars'),false)
      assert.ok(directions(clone(f),false)[1])
    }
    f.reset()
    assert.equal(f.job,null)
    assert.equal(f.book,book)
    assert.ok(f.book.has('earth'))
    assert.equal(f.book.count,1)
    assert.equal(launchRescue(f,-1),false)
  }
})
test('delivery requires the real gate transit and sustained low speed after exit',()=>{
  const f=launch(0)
  run(f,390,'KeyW');run(f,2297)
  assert.equal(f.transits,1)
  assert.equal(f.body,'saturn')
  assert.equal(f.arrival,0)
  assert.equal(f.job.phase,1)
  assert.equal(f.job.progress,0)
  assert.ok(f.job.speed>30)
  assert.ok(f.speed>30)
  run(f,485,'KeyS')
  assert.ok(f.job.progress>0&&f.job.progress<1)
  const lost=clone(f)
  lost.v.set(0,0,-14)
  run(lost,1)
  assert.equal(lost.job.progress,0)
  assert.equal(lost.result,'')
  run(f,400)
  assert.equal(f.result,'jobDone')
  assert.ok(f.job.skill)
  assert.equal(f.book.count,0)
  const offset=launch(0)
  run(offset,390,'KeyW');run(offset,1580)
  assert.ok(offset.field&&!offset.transits)
  assert.ok(offset.closing<22)
  assert.match(directions(offset,false)[1],/松开推进键/)
  const miss=launch(0)
  miss.p.x+=300
  run(miss,625,'KeyW');run(miss,3000)
  assert.notEqual(miss.result,'jobDone')
  assert.equal(miss.transits,0)
})
test('ice-band reception is cumulative but the continuous pass badge is optional',()=>{
  const f=launch(1)
  run(f,224,'ControlLeft');run(f,1320)
  assert.ok(f.job.progress>.15)
  const b=clone(f)
  run(f,480,'ShiftLeft')
  assert.equal(f.job.phase,2)
  assert.equal(f.result,'')
  run(f,800)
  assert.equal(f.result,'jobDone')
  assert.ok(f.job.skill)
  const partial=b.job.progress
  b.p.copy(ringOrbit(b.orbitTime,undefined,140).p)
  rescueStep(b,new Set(),1)
  assert.equal(b.job.progress,partial)
  b.p.copy(ringOrbit(b.orbitTime,undefined,77).p)
  rescueStep(b,new Set(),5.8)
  assert.equal(b.job.phase,2)
  assert.equal(b.job.skill,false)
  assert.equal(b.result,'')
})
test('a drifting pod needs a real approach, uninterrupted lock and physical capture',()=>{
  const f=launch(2)
  run(f,100,'KeyW');run(f,1320)
  assert.ok(!recoveryState(f).ready)
  run(f,255,'KeyS')
  assert.equal(recoveryState(f).ready,true)
  run(f,150,'Enter')
  assert.ok(f.job.progress>.6)
  run(f,1)
  assert.equal(f.job.progress,0)
  run(f,240,'Enter')
  assert.equal(f.job.phase,2)
  assert.equal(f.result,'')
  const b=clone(f)
  run(f,2100);run(b,2100)
  assert.equal(f.result,'jobDone')
  assert.ok(f.job.skill)
  assert.ok(f.job.cradle)
  assert.ok(f.relative.length()<=1.4)
  assert.ok(f.distance>f.contactRadius)
  assert.ok(f.job.pod.equals(b.job.pod)&&f.v.equals(b.v))
})
test('fast reeling needs a new press and a short pulse beats a passive recovery',()=>{
  const f=launch(2)
  run(f,100,'KeyW');run(f,1320);run(f,255,'KeyS')
  run(f,276,'Enter')
  assert.equal(f.job.phase,2)
  assert.equal(f.job.fastReel,false)
  run(f,72)
  const passive=clone(f),rushed=clone(f)
  run(passive,2400)
  run(f,60,'Enter')
  assert.ok(f.job.fastReel)
  run(f,2400)
  assert.equal(f.result,'jobDone')
  assert.equal(passive.result,'jobDone')
  assert.ok(f.time+2<passive.time)
  run(rushed,2400,'Enter')
  assert.equal(rushed.result,'podImpact')
  assert.equal(rushed.job.phase,2)
})
test('tension transfers equal opposite impulses, slack cannot push, overload releases the line',()=>{
  const f=launch(2)
  const j=f.job
  j.phase=2
  j.pod.copy(f.p).add(V(0,0,-108))
  j.drift.copy(f.v)
  const dt=1/120
  function cable(len){
    j.length=len
    const a=V(),before=j.drift.clone().addScaledVector(tides(j.pod,j.drift),dt)
    towStep(f,a,dt)
    const dp=j.drift.clone().sub(before).multiplyScalar(podMass)
    assert.ok(dp.addScaledVector(a,dt*f.mass).length()<1e-7)
    return a
  }
  assert.equal(cable(120).length(),0)
  assert.ok(cable(104).z<0)
  assert.equal(cable(50).length(),0)
  assert.equal(j.phase,0)
  assert.equal(j.breaks,1)
  j.pod.copy(f.p).add(V(1,0,0))
  run(f,1,'KeyW')
  assert.equal(f.result,'podImpact')
  assert.equal(f.impact.otherMass,podMass)
})
test('records preserve the fastest finish and independently earned skill marks',()=>{
  const records=readScores({getItem(){throw Error('disabled')}})
  const job={index:1,skill:false}
  assert.ok(recordRun(records,job,20))
  job.skill=true
  assert.equal(recordRun(records,job,26),false)
  assert.deepEqual(records[1],{time:20,skill:true})
  assert.deepEqual(readScores({getItem:()=>JSON.stringify(records)}),records)
  assert.deepEqual(readScores({getItem:()=>'[{"time":-1}]'}),[null,null,null])
})

test('8x preparation runs the exact same 14400 ticks, countdown and drive remain real time',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  f.toggleDrive()
  const clock=new FlightClock(structuredClone(snapshot(f)),0)
  assert.ok(pilot(clock.flight,'fastPrep',[]))
  run(f,14400)
  clock.advanceTo(15000,Infinity)
  const fast=clock.flight
  assert.equal(fast.fastPrep,false)
  assert.equal(fast.helm.elapsed,120)
  assert.ok(fast.p.equals(f.p)&&fast.v.equals(f.v)&&fast.q.equals(f.q))
  assert.equal(fast.fuel,f.fuel)
  assert.equal(pilot(fast,'fastPrep',[]),false)
  clock.advanceTo(44990,Infinity)
  assert.ok(!fast.cruise)
  clock.advanceTo(45000)
  assert.ok(fast.cruise)
})
test('preparation fast-forward cancels on manual control and is unavailable around immediate hazards',()=>{
  const f=new Flight(undefined,'heavy')
  f.toggleDrive()
  assert.ok(canFastPrep(f))
  pilot(f,'fastPrep',[])
  pilot(f,'steer',[.01,0])
  assert.ok(!f.fastPrep)
  pilot(f,'fastPrep',[])
  pilot(f,'keys',[['KeyW'],true])
  assert.ok(!f.fastPrep)
  f.p.copy(f.gate)
  assert.equal(canFastPrep(f),false)
  f.startTrial(true);f.toggleDrive()
  assert.equal(canFastPrep(f),false)
  f.startEntry('earth');f.toggleDrive()
  assert.equal(canFastPrep(f),false)
})

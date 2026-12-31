import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {gateSite,seleneState,seleneNear,tuneGate,sweepSelene,linkProgress,remoteAddress} from '../src/selene.js'
import {seleneOpening} from '../src/lunar-gate-glsl.js'
import {primaryPhase,primaryAddress,primaryLow,switchPrimary} from '../src/gate-switch.js'
import {gateSignal} from '../src/gate-console.js'
import {reflectionClock} from '../src/gate-light.js'
import {restoreFlight,snapshot} from '../src/sim-core.js'
import {facilityVisible} from '../src/earthworks.js'
import {luna} from '../src/lunar.js'
import {worlds} from '../src/system.js'
import {earthMoon} from '../src/solar.js'
const V=(...n)=>new Vector3(...n)
const empty=new Set()
function trial(){
  const f=new Flight(undefined,'heavy')
  assert.ok(f.startFacility('selene'))
  return f
}
test('primary transponder follows actual gate distance and suppresses outbound chatter',()=>{
  const f=new Flight()
  const start=gateSignal(f)
  assert.ok(start.target&&start.distance>1000)
  assert.equal(gateSignal(trial()),null)
  f.p.copy(f.gate).addScaledVector(f.normal,f.aperture*13)
  assert.equal(gateSignal(f),null)
  f.mark='port'
  f.p.copy(f.gate).addScaledVector(f.normal,460)
  f.v.copy(f.normal).multiplyScalar(-3)
  assert.equal(gateSignal(f).target,false)
  f.v.negate()
  assert.equal(gateSignal(f),null)
  f.mark='gate'
  f.field=.45
  assert.equal(gateSignal(f),null)
  f.cross()
  assert.equal(gateSignal(f),null)
})

test('the local gate switches behind a closed iris without starting the ship or retuning SELENE',()=>{
  let f=new Flight(undefined,'heavy')
  assert.ok(switchPrimary(f,'hole'))
  assert.equal(f.gateSwitch,null)
  assert.ok(switchPrimary(f,'saturn',true))
  assert.equal(primaryAddress(f),'hole')
  assert.equal(primaryLow(f),false)
  for(let i=0;i<287;i++)f.advance(empty)
  assert.equal(primaryAddress(f),'hole')
  assert.equal(seleneOpening(primaryPhase(f)),0)
  f=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  f.advance(empty);f.advance(empty)
  assert.equal(primaryAddress(f),'saturn')
  assert.equal(primaryLow(f),true)
  assert.equal(seleneOpening(primaryPhase(f)),0)
  for(let i=289;i<576;i++)f.advance(empty)
  assert.equal(f.gateSwitch,null)
  assert.equal(f.seleneLink,'hole')
  assert.equal(f.started,false)
  assert.ok(switchPrimary(f,'saturn',false))
  assert.equal(primaryLow(f),true)
  for(let i=0;i<390;i++)f.advance(empty)
  assert.equal(primaryLow(f),false)
  const before=seleneOpening(primaryPhase(f))
  assert.ok(switchPrimary(f,'mars'))
  assert.ok(Math.abs(seleneOpening(primaryPhase(f))-before)<1e-8)
  assert.equal(primaryAddress(f),'saturn')
})
test('a local retune blocks passage until reopening and leaves the rim solid',()=>{
  for(const rim of [false,true]){
    const f=new Flight()
    f.p.copy(f.gate).addScaledVector(f.normal,.1)
    if(rim)f.p.addScaledVector(V(1,0,0).projectOnPlane(f.normal).normalize(),f.aperture+10)
    f.v.copy(f.normal).multiplyScalar(-20)
    f.started=true
    assert.ok(switchPrimary(f,'venus'))
    f.advance(empty)
    assert.equal(f.field,0)
    assert.equal(f.transits,0)
    if(rim){assert.equal(f.result,'gateImpact');continue}
    for(let i=1;i<576;i++)f.advance(empty)
    f.v.copy(f.normal).multiplyScalar(30)
    for(let i=0;i<600&&!f.arrival;i++)f.advance(empty)
    assert.equal(f.transits,1)
    assert.equal(f.body,'venus')
  }
})

test('gate reflections follow the window, preserve the entry frame and refresh at emergence',()=>{
  let f=new Flight()
  const sample=reflectionClock(),relative=V(0,0,1000)
  const pass=(link=9,map=null)=>sample(f,null,map,link,.91,relative,228)
  assert.equal(pass(),2)
  assert.equal(pass(),0)
  assert.equal(pass(6),2)
  const decoded={}
  assert.equal(pass(6,decoded),2)
  relative.z=200
  f.orbitTime+=.3
  assert.equal(pass(6,decoded),2)
  assert.equal(pass(6,decoded),0)
  const q=f.q.clone()
  f.cross()
  f=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  assert.ok(f.departure.orientation.equals(q))
  assert.equal(pass(),0)
  f.arrival=.78
  assert.equal(pass(),1)
  assert.equal(pass(),0)
  f.arrival=.24
  assert.equal(pass(),1)
  f.arrival=0
  assert.equal(pass(3),2)
  relative.z=1e5
  assert.equal(pass(3),1)
  assert.equal(pass(3),0)
})
test('SELENE orbits Luna and terminal visibility follows both solid bodies',()=>{
  const radius=luna.radius+gateSite.altitude
  for(const t of [0,50,3127,75082]){
    const {p,v,q}=seleneState(t),moon=earthMoon(t)
    const offset=p.clone().sub(moon.p)
    const velocity=v.clone().sub(moon.v).add(V().crossVectors(worlds.earth.omega,offset))
    assert.ok(Math.abs(offset.length()-radius)<1e-6)
    assert.ok(Math.abs(velocity.length()-Math.sqrt(luna.gm/radius))<1e-6)
    assert.ok(velocity.normalize().dot(V(0,0,1).applyQuaternion(q))>.9999999)
    const diff=seleneState(t+.01).p.sub(seleneState(t-.01).p).multiplyScalar(50)
    assert.ok(diff.distanceTo(v)<.002)
    assert.equal(facilityVisible({body:'earth',orbitTime:t,p:moon.p.clone().sub(offset)},'selene'),false)
  }
})
test('the radio is local and route selection is committed at a closed aperture, including worker handoff',()=>{
  assert.equal(tuneGate(new Flight(),'saturn'),false)
  let f=trial()
  const delta=f.p.clone().sub(seleneNear(f).p).normalize()
  f.p.addScaledVector(delta,20000)
  assert.equal(tuneGate(f,'saturn'),false)
  f.p.addScaledVector(delta,-20000)
  assert.equal(f.setRoute('mars'),true)
  for(const id of ['hole','earth','sun','unknown'])assert.equal(tuneGate(f,id),false)
  assert.ok(tuneGate(f,'saturn'))
  for(let i=0;i<287;i++)f.advance(empty)
  assert.equal(remoteAddress(f),'hole')
  assert.equal(seleneOpening(linkProgress(f)),0)
  f=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  assert.equal(tuneGate(f,'neptune'),false)
  f.advance(empty);f.advance(empty)
  assert.equal(remoteAddress(f),'saturn')
  assert.equal(seleneOpening(linkProgress(f)),0)
  for(let i=289;i<576;i++)f.advance(empty)
  assert.equal(f.seleneNext,'')
  assert.equal(f.destination,'mars')
  assert.equal(f.seleneLink,'saturn')
  assert.equal(f.transits,0)
  assert.ok(tuneGate(f,'hole'))
})
test('swept inclined and lateral strikes hit the moving rim, dormant throat has no passage',()=>{
  const f=trial(),t=f.orbitTime=17
  const site=seleneState(t),start=seleneState(t-stepSize)
  function cross(a,b){
    const prior=a.applyQuaternion(start.q).add(start.p)
    f.p.copy(b).applyQuaternion(site.q).add(site.p)
    f.v.subVectors(f.p,prior).divideScalar(stepSize)
    return sweepSelene(f,prior,stepSize)
  }
  for(const [a,b] of [[V(2580,0,6000),V(2760,0,-6800)],[V(0,-13000,20),V(0,13000,20)],[V(),V(7500,0,100)]]){
    const {impact}=cross(a,b)
    assert.equal(impact.kind,'gateImpact')
    assert.ok(impact.fraction>0&&impact.fraction<1)
    assert.ok(impact.velocity.length()>700000)
    assert.ok(Math.abs(impact.normal.length()-1)<1e-8)
  }
  assert.equal(cross(V(4500,0,1800),V(4500,0,-1900)),undefined)
  assert.ok(cross(V(0,0,-4000),V(0,0,5000)).pass)
  assert.ok(tuneGate(f,'jupiter'))
  assert.equal(cross(V(0,0,4000),V(0,0,-5000)),undefined)
})
test('crossing in either direction transports only gate-relative momentum to the chosen exit',()=>{
  for(const direction of [1,-1]){
    const f=trial(),{p,v,q,omega}=seleneState(0)
    f.seleneLink='saturn'
    f.started=true
    const arm=V(0,0,.6*direction).applyQuaternion(q)
    f.p.copy(p).add(arm)
    f.v.copy(v).add(V().crossVectors(omega,arm)).add(V(0,0,-120*direction).applyQuaternion(q))
    f.advance(empty)
    assert.equal(f.transits,1)
    assert.equal(f.body,'saturn')
    assert.ok(f.departure.selene)
    assert.ok(Math.abs(f.speed-120)<.1)
    assert.ok(f.v.z<0)
    for(let k=0;k<700;k++)f.advance(empty)
    assert.equal(f.arrival,0)
    assert.equal(f.transits,1)
    assert.equal(f.result,'')
  }
})

test('all planetary SELENE exits clear the local science probe on an axial approach',()=>{
  for(const id of ['mercury','venus','mars','jupiter','saturn','uranus','neptune']){
    for(const hull of ['tower','heavy']){
      const f=new Flight(undefined,hull)
      const gate=seleneState(0)
      f.started=true
      f.seleneLink=id
      f.p.copy(gate.p)
      f.q.copy(gate.q)
      f.v.copy(gate.v).add(V(0,0,-400).applyQuaternion(gate.q))
      f.cross(gate)
      assert.equal(f.body,id)
      assert.ok(f.p.x+f.clearance<f.aperture)
      for(let k=0;k<120*11&&!f.result;k++)f.advance(empty)
      assert.equal(f.result,'',id+' / '+hull)
      assert.ok(f.p.z<0)
    }
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {Flight,stepSize} from '../src/flight.js'
import {fleet} from '../src/harbor.js'
import {sunlight,sailMoments,reef} from '../src/explorers.js'
import {AU} from '../src/solar.js'
import {instrument} from '../src/instruments.js'
import {breakBodies} from '../src/fracture.js'

function step(f,n,...keys){
  const down=new Set(keys)
  for(let i=0;i<n&&!f.result;i++)f.advance(down)
}
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const V=(...v)=>new Vector3(...v)

test('append two conventional ships without reassigning an existing berth or the field drive',()=>{
  assert.deepEqual(Object.keys(fleet).slice(0,6),['keel','falcon','transport','heavy','sail','torch'])
  const f=new Flight(undefined,'heavy')
  for(const hull of ['sail','torch']){
    assert.ok(f.selectHull(hull))
    assert.ok(f.modern&&!f.fast)
    assert.ok(!f.startTrial(false)&&!f.startFar())
    assert.equal(f.toggleDrive(),hull==='sail')
    assert.ok(!f.cruise&&!f.extended)
    assert.ok(f.selectHull('heavy'))
    assert.equal(f.rig,null)
    assert.ok(f.heavy&&f.fast)
  }
})

test('a complete reef takes eight seconds, may be reversed, and changes clearance without burning propellant',()=>{
  const f=new Flight(undefined,'sail')
  const fuel=f.fuel
  f.p.copy(f.gate).addScaledVector(f.normal,25)
  f.p.add(V(0,1,0).cross(f.normal).setLength(f.aperture-41))
  f.v.copy(f.normal).multiplyScalar(-10)
  assert.equal(f.intercept.clear,false)
  f.toggleDrive()
  step(f,480)
  near(f.rig.spread,.5)
  f.toggleDrive()
  step(f,120)
  near(f.rig.spread,.625)
  f.toggleDrive()
  step(f,600)
  assert.equal(f.rig.spread,0)
  assert.equal(f.intercept.clear,true)
  assert.equal(f.fuel,fuel)
  assert.equal(f.started,false)
  f.reset()
  assert.equal(f.rig.spread,1)
  f.startTrial(true)
  assert.equal(f.rig.spread,0)
  assert.equal(f.hull,'sail')
})

test('reefing conserves angular momentum and solar pressure falls with distance and grazing angle',()=>{
  const f=new Flight(undefined,'sail')
  f.body='sun';f.started=true
  f.spin.set(.18,.12,.26)
  const momentum=f.spin.clone().multiply(sailMoments(1))
  f.toggleDrive()
  reef(f,4)
  assert.ok(f.spin.clone().multiply(sailMoments(.5)).distanceTo(momentum)<1e-10)
  f.p.set(0,0,AU)
  const a=V(),mass=f.explorer.dry+f.fuel
  sunlight(f,a,mass)
  assert.ok(a.z>0&&a.z<1e-5)
  const b=V()
  f.p.multiplyScalar(2)
  sunlight(f,b,mass)
  near(b.z,a.z/4,1e-16)
  f.q.setFromAxisAngle(V(0,1,0),Math.PI/2)
  const c=V()
  sunlight(f,c,mass)
  assert.ok(c.length()<1e-18)
  f.q.identity();f.body='hole'
  sunlight(f,c,mass)
  assert.equal(f.rig.pressure,0)
})

for(const hull of ['sail','torch']){
  test(hull+' uses its own main engine, fuel, inertia, manual brake and impact mass',()=>{
    const f=new Flight(undefined,hull)
    f.started=true
    const s=f.explorer,m=s.dry+f.fuel
    const impulse=f.helm.advance(f,new Set(['KeyW']),stepSize)
    near(impulse.z,-s.forward/(m-.5*(s.fuel-f.fuel)))
    near(f.fuel,s.fuel-stepSize*s.forward/s.exhaust)
    near(f.deltaV,s.exhaust*Math.log1p(f.fuel/s.dry))
    f.v.z=-10
    near(f.stopDistance,50*(s.dry+f.fuel)/s.reverse)
    step(f,2,'KeyD','KeyE')
    assert.ok(f.burn.x>0&&f.burn.y>0&&!f.burn.z)
    step(f,1200,'KeyS')
    assert.ok(f.v.z>0)
    assert.ok(!f.selectHull('keel'))
    f.impact={kind:'impact',velocity:V(0,0,-18),normal:V(0,0,1),spin:V()}
    const shards=[-1,1].map(i=>({origin:V(i,1,i),weight:1,radius:2}))
    const event=breakBodies(f,shards)
    near(event.ship.mass,s.dry+f.fuel)
    assert.ok(f.impact.impulse>0)
  })

  test(hull+' docks with safe nose clearance and supports a dockside change of ship',()=>{
    const f=new Flight(undefined,hull)
    f.designate('port')
    f.p.set(0,0,f.explorer.dock+1)
    assert.equal(f.touchesStation(),false)
    if(f.sail){
      assert.match(instrument(f).issue,/收帆/)
      f.toggleDrive()
      step(f,960)
    }
    f.started=true
    step(f,245,'Space')
    assert.equal(f.result,'docked')
    assert.ok(f.selectHull(f.sail?'torch':'sail'))
    assert.ok(f.undock())
    step(f,60,'KeyS')
    assert.equal(f.result,'')
    assert.ok(f.v.z>0)
    f.reset()
    f.p.z=f.explorer.dock-5
    assert.ok(f.touchesStation())
  })
  test(hull+' can reach the transmitter observation line outside the hull collision radius',()=>{
    const f=new Flight(undefined,hull)
    f.body='hole'
    f.designate('axis')
    f.p.copy(f.target)
    assert.ok(instrument(f).geometryNow.inside)
    assert.ok(!f.survey.impact(f.p,f.clearance+7))
  })
}

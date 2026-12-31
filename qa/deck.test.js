import test from 'node:test'
import assert from 'node:assert/strict'
import {X,Z,spokeA,spokeB,theta} from '../src/halo-layout.js'
import {stepDeck} from '../src/deck-layout.js'
import {Flight} from '../src/flight.js'
import {deck,walker} from '../src/deck-walk.js'

function hold(w,keys,seconds){
  w.clear()
  for(const key of keys)w.held.add('Key'+key)
  for(let i=0;i<seconds*60;i++)w.update(1/60)
  w.clear()
}
test('Deck stride is metric, diagonal input cannot outrun straight walking',()=>{
  const a=walker(),b=walker()
  hold(a,'W',1);hold(b,'WA',1)
  assert.ok(a.pose.z>5.8&&a.pose.z<6)
  assert.ok(Math.abs(a.pose.distance-b.pose.distance)<1e-6)
  assert.ok(b.pose.x>0)
  assert.ok(a.pose.visible)
})
test('The pilot can walk the length of the ship without leaving the pressure shell',()=>{
  const w=walker(),p=w.pose
  hold(w,'W',14)
  assert.ok(p.z>deck.aft-.9&&p.z<deck.aft-.85)
  hold(w,'S',14)
  assert.ok(p.z<deck.front+.78&&p.z>=deck.front+.74)
  assert.ok(p.eye.z>deck.front)
  assert.equal(p.visible,false)
  w.reset()
  assert.equal(p.stride,0)
  assert.equal(p.visible,true)
})
test('Side window recess is accessible, the adjacent console blocks movement',()=>{
  const w=walker(),p=w.pose
  hold(w,'W',2.3)
  hold(w,'A',3.8)
  assert.ok(p.x>2.91&&p.x<2.96)
  hold(w,'S',3)
  assert.ok(p.z>deck.front+2*deck.bay+.35)
  for(let i=0;i<=360;i++){
    w.look(Math.PI/180,0)
    w.update(1/60)
    if(p.eye.z<deck.front+2*deck.bay)assert.ok(p.eye.x<2.27)
    assert.ok(p.eye.y>deck.floor&&p.eye.y<deck.roof)
    assert.ok(Math.abs(p.eye.x)<3.2)
  }
})
test('First person uses a standing eye height. Releasing the pad cancels movement',()=>{
  const w=walker()
  w.pose.first=true
  w.look(0,5)
  w.stick(0,-2)
  w.update(.125)
  assert.equal(w.pose.visible,false)
  assert.equal(w.pose.x,w.pose.eye.x)
  assert.ok(w.pose.eye.y-deck.floor>1.6&&w.pose.eye.y-deck.floor<1.7)
  w.clear()
  for(let i=0;i<120;i++)w.update(1/60)
  assert.ok(Math.abs(w.pose.vz)<1e-8&&w.pose.stride<1e-8)
})

const empty=new Set()
function advance(f,seconds,keys=empty){
  for(let i=0;i<Math.round(seconds*120);i++)f.advance(keys)
}

test('Both ladders join the same upper deck, with a clear crossing aft',()=>{
  for(const sign of [-1,1]){
    const w=walker(),p=w.pose
    assert.equal(w.climb(),false)
    if(sign>0)hold(w,'A',.98)
    hold(w,'W',4.34)
    assert.ok(w.climb())
    assert.ok(!w.climb())
    for(let i=0;i<340;i++){
      w.update(1/60)
      assert.ok(p.floor>=deck.floor&&p.floor<=deck.upper+.00001)
      assert.ok(p.eye.y<deck.roof)
    }
    assert.ok(p.upper)
    assert.equal(Math.sign(p.x),sign)
    hold(w,sign<0?'D':'A',.55)
    assert.ok(Math.abs(p.x)>3.21,'inside rail')
    hold(w,'S',1.97)
    hold(w,sign<0?'D':'A',4.67)
    assert.equal(Math.sign(p.x),-sign)
    hold(w,'W',1.98)
    assert.ok(w.climb())
    hold(w,'',5.6)
    assert.ok(!p.upper&&!p.climb&&p.floor===deck.floor)
    assert.ok(Math.abs(p.z-deck.ladderZ)<.01)
  }
})

test('A wet seat drains over 30 seconds. Cancelling a walk or using X cannot bypass recovery',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar();f.toggleDrive()
  advance(f,45)
  assert.ok(Math.abs(f.helm.fluid-.5)<1e-6)
  assert.ok(f.leaveSeat())
  assert.equal(f.helm.recovery,30)
  assert.ok(!f.cruise&&!f.helm.preparing)
  advance(f,10)
  assert.ok(f.helm.fluid>0&&f.helm.fluid<.5)
  f.takeSeat()
  assert.equal(f.toggleDrive(),false)
  advance(f,5)
  assert.ok(f.leaveSeat()&&Math.abs(f.helm.recovery-15)<1e-6)
  advance(f,14)
  assert.ok(f.helm.seal>0&&f.helm.seal<1)
  advance(f,1)
  assert.equal(f.helm.recovery,0)
  assert.equal(f.helm.fluid,0)
  assert.equal(f.helm.seal,0)
  f.takeSeat()
  assert.ok(f.toggleDrive())
  advance(f,24)
  f.toggleDrive()
  advance(f,3)
  f.leaveSeat()
  assert.ok(Math.abs(f.helm.recovery-27)<1e-6)
})
test('Leaving a dry seat does not start the pump, airborne trials advance and preflight stays available',()=>{
  const f=new Flight(undefined,'heavy')
  assert.ok(f.leaveSeat())
  advance(f,4)
  assert.ok(f.inHangar&&f.orbitTime>3.99)
  f.takeSeat()
  f.startFar()
  assert.ok(f.leaveSeat())
  const pos=f.p.clone()
  advance(f,2)
  assert.ok(f.time>1.99&&f.p.distanceTo(pos)>1)
  f.takeSeat();f.toggleDrive()
  advance(f,12)
  assert.ok(f.leaveSeat())
  assert.equal(f.helm.recovery,0)
  assert.equal(f.helm.preparing,false)
  assert.equal(new Flight(undefined,'falcon').leaveSeat(),false)
})
test('A powered field cut preserves momentum, ignores pilot inputs and leaves all fuel aboard',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar();f.toggleDrive()
  advance(f,150);advance(f,4,new Set(['KeyW']))
  assert.ok(f.power>0&&f.cruise)
  const v=f.v.clone(),p=f.p.clone(),{charge,fuel}=f
  f.leaveSeat()
  assert.equal(f.power,0)
  assert.ok(f.v.equals(v)&&f.helm.recovery===30&&f.helm.fluid===1)
  advance(f,31,new Set(['KeyW','Space','ArrowLeft','KeyE','ShiftLeft']))
  assert.ok(f.unattended&&!f.helm.recovery&&!f.cruise&&!f.result)
  assert.ok(f.p.distanceTo(p)>1000&&f.speed>1)
  assert.equal(f.charge,charge)
  assert.equal(f.fuel,fuel)
  assert.equal(f.burn.length(),0)
  f.takeSeat()
  advance(f,.4,new Set(['KeyS']))
  assert.ok(f.power>0&&!f.cruise)
})
test('Unattended coasting follows free translation and rotation even with a dock selected',()=>{
  const f=new Flight(undefined,'heavy'),reference=new Flight(undefined,'heavy')
  for(const ship of [f,reference]){
    ship.started=true
    ship.p.set(.03,0,112)
    ship.v.set(0,0,-.84)
    ship.spin.set(.015,-.04,.08)
  }
  reference.helm.damped=false
  f.mark='port';f.dockMode='match'
  f.steer(.006,.04)
  f.leaveSeat()
  advance(f,8,new Set(['Space','KeyA','KeyW','Enter','KeyQ']))
  advance(reference,8)
  assert.ok(f.helm.damped&&!f.dockMode&&!f.canMatch)
  assert.equal(f.fuel,reference.fuel)
  for(const field of ['v','p','spin','q'])assert.ok(f[field].equals(reference[field]),field)
  f.takeSeat()
  assert.ok(f.canMatch)
})
test('A cabin visit cannot prevent atmospheric loss or fracture',()=>{
  const f=new Flight(undefined,'heavy')
  f.startEntry('earth')
  f.leaveSeat()
  advance(f,44)
  assert.equal(f.result,'entryBreakup')
  assert.ok(f.impact&&f.shed.length)
})

test('A gate transit preserves the unattended coast and does not restart or skip fluid recovery',()=>{
  const f=new Flight(undefined,'heavy')
  f.toggleDrive();advance(f,65)
  f.p.copy(f.gate).addScaledVector(f.normal,-150)
  f.v.copy(f.normal).multiplyScalar(20)
  const fuel=f.fuel
  f.leaveSeat()
  advance(f,18,new Set(['KeyW','KeyD']))
  assert.ok(f.unattended&&!f.arrival&&!f.result&&f.transits===1)
  assert.equal(f.body,'hole')
  assert.ok(Math.abs(f.helm.recovery-12)<1e-6)
  assert.equal(f.fuel,fuel)
  assert.equal(f.power,0)
  assert.ok(f.speed>19)
})

test('YX-15: walk through the bend, visit all eight districts and return via B',()=>{
  const w=walker('halo'),p=w.pose
  const move=(x,z)=>{
    const dx=x-p.x,dz=z-p.z
    const step=stepDeck(p,w.layout,dx,dz)
    assert.ok(Math.hypot(step.dx-dx,step.dz-dz)<.001,'Blocked en route to '+x+', '+z)
    w.update(0)
    assert.doesNotMatch(w.layout.guide(p),/NaN|undefined/)
  }
  const bend=key=>{
    w.held.add(key)
    for(let i=0;i<350;i++){
      const prev=p.eye.clone(),frame=p.frame
      w.update(1/60)
      assert.ok(p.eye.distanceTo(prev)<.041)
      assert.ok(p.frame.angleTo(frame)<.01)
      if(p.level===(key==='KeyW'?1:0))break
    }
    w.clear()
    p.vx=p.vz=0
  }
  move(0,37)
  bend('KeyW')
  assert.equal(p.level,1)
  assert.equal(w.climb(),false)
  move(0,spokeA.z)
  move(spokeA.tx,spokeA.tz)
  const seen=new Set()
  for(let j=0;j<=480;j++){
    const a=theta+Math.PI*j/200
    move(X*Math.sin(a),Z*Math.cos(a))
    seen.add(w.layout.zone(p.x,p.z,p.level))
  }
  assert.equal(seen.size,8)
  assert.match(w.layout.guide(p),/B 辐廊/)
  move(spokeB.x,spokeB.z)
  move(0,spokeB.z)
  bend('KeyS')
  assert.equal(p.level,0)
  move(0,2.35)
  assert.ok(p.frame.w>.9999)
})

test('YX-14: both ladders reach the stern crossover, cargo wells stop foot traffic',()=>{
  const w=walker('cargo'),p=w.pose
  const move=(x,z)=>stepDeck(p,w.layout,x-p.x,z-p.z)
  move(0,deck.ladderZ)
  move(2.09,deck.ladderZ)
  assert.ok(w.climb())
  w.update(5.5)
  assert.equal(p.level,1)
  move(3.49,33.4)
  move(-3.49,33.4)
  move(-3.49,deck.ladderZ)
  assert.ok(p.x< -3.4)
  assert.ok(w.climb())
  w.update(5.5)
  assert.equal(p.level,0)
  move(0,deck.ladderZ)
  move(0,15)
  move(3.5,15)
  assert.ok(p.x>1&&p.x<1.23)
  move(0,15)
  move(...w.layout.hatch)
  assert.ok(p.z>34)
})

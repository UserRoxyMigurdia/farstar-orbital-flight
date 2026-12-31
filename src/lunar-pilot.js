import {Vector3} from 'three'
import {moonGravity} from './solar.js'
import {luna,lunarPose,lunarState,skidHeight} from './lunar.js'

const V=(...a)=>new Vector3(...a)
const clamp=(v,r)=>Math.max(-r,Math.min(r,v))

// Plan chords above the terrain, not through the Moon. A waypoint lives
// in the same rotating frame as the pad and survives a worker restart.
// The angle swept by a chord outside a sphere cannot exceed the sum of
// the two horizon angles. Use 80% of that on the intermediate legs.
const guard=luna.radius+8000,wayRadius=luna.radius+160000
const horizon=r=>Math.acos(Math.min(1,guard/r))
export function lunarApproach(f,ap,target=null){
  const {center,velocity,q,omega}=lunarPose(f.orbitTime)
  const inv=q.clone().invert()
  const start=f.p.clone().sub(center).applyQuaternion(inv)
  const goal=target?target.clone().sub(center).applyQuaternion(inv):V(0,luna.radius+10500,1200)
  if(ap.lunarArc&&start.distanceTo(ap.lunarArc)<300){
    ap.lunarArc=null
    ap.oriented=false
    ap.settling=undefined
  }
  if(!ap.lunarArc){
    const angle=start.angleTo(goal),from=horizon(start.length())
    if(angle>from+horizon(goal.length())){
      const up=start.normalize()
      const along=goal.clone().projectOnPlane(up)
      if(along.lengthSq()<.001)
        along.copy(Math.abs(up.x)<.8?V(1,0,0):V(0,0,1)).projectOnPlane(up)
      const step=Math.min(angle,.8*(from+horizon(wayRadius)))
      ap.lunarArc=up.multiplyScalar(Math.cos(step)).addScaledVector(along.normalize(),Math.sin(step))
        .multiplyScalar(wayRadius)
    }else if(target)return null
  }
  const arm=(ap.lunarArc??goal).clone().applyQuaternion(q)
  const point=center.add(arm)
  const relative=f.v.clone().sub(velocity).sub(V().crossVectors(omega,arm))
    .add(V().crossVectors(f.world.omega,f.p.clone().sub(point)))
  return {point,relative}
}

function liftBias(f,pose,v){
  const r=f.p.clone().add(f.world.radial)
  const tide=r.clone().multiplyScalar(f.world.mu/r.length()**3-luna.speed**2)
  const bias=tide.sub(moonGravity(f.p,f.world,f.orbitTime))
  return bias.addScaledVector(V().crossVectors(pose.omega.clone().add(f.world.omega),v),2)
}

// Descend in the frame fixed to the yard. The requested lift includes
// lunar gravity and the small tidal acceleration from Earth. No velocity
// or position is set by the descent controller.
export function descent(f,ap,s){
  const {local,pose,v,height}=s
  const q=pose.q,inv=q.clone().invert()
  ap.landingUp=V(0,1,0).applyQuaternion(q)
  const aim=V(0,0,-1).applyQuaternion(q)
  const velocity=v.clone().applyQuaternion(inv)
  const horizontal=Math.hypot(local.x,local.z)
  const pad=horizontal<250
  const field=f.cruise
  // Stop over the centre before the final flare. The outer approaches
  // clear even the top of the lifting bridges on the back of the site.
  const corridor=local.z>-50&&Math.abs(local.x)<2000
  const floor=pad?0:corridor?Math.min(650,horizontal*.3):2100
  const h=local.y-skidHeight(f)
  const target=pad&&s.slide<4&&s.level>.98?-.95:Math.max(35,floor)
  const gap=target-h
  const soft=Math.max(.1,Math.abs(gap))
  // Spend the high-altitude part of the descent at up to 12 m/s² of
  // braking, leaving more than half the lift command for attitude and
  // gravity. Blend back to the original 2 m/s² flare over 340–160 m.
  const high=soft>340?soft-250:Math.max(0,soft-160)**2/360
  const envelope=field?4*soft+20*high:.42*soft
  const vertical=Math.sign(gap)*Math.min(field?420:24,soft*.36,Math.sqrt(envelope))
  const acc=V()
  for(const axis of ['x','z']){
    const dx=-local[axis],speed=axis==='z'?116:48
    const braking=field?12:axis==='z'?2.9:1.12
    const wanted=Math.sign(dx)*Math.min(speed,Math.abs(dx)*.43,Math.sqrt(braking*Math.abs(dx)))
    acc[axis]=clamp((wanted-velocity[axis])*1.38,field?28:axis==='z'?4.6:1.44)
  }
  acc.y=clamp((vertical-velocity.y)*1.85,field?26:1.3)
  const accel=acc.applyQuaternion(q).add(liftBias(f,pose,v))
  const phase=f.capturing?'悬浮制动':height<40?(f.variant?.hover?'垂直悬停':'垂直着陆'):pad?'月面下降':'进近千帆'
  const limit=height<3?1:height<50?4:16
  return {aim,accel,phase,limit}
}

export function climb(f,ap){
  const {up,height,v,pose}=lunarState(f)
  const remaining=luna.radius+12500-f.p.distanceTo(pose.center)
  if(f.cruise&&remaining<100&&v.length()<12){
    ap.climb=false
    delete ap.landingUp
    return
  }
  const aim=V(0,0,-1).applyQuaternion(f.q).projectOnPlane(up)
  if(aim.lengthSq()<1e-8)aim.set(0,1,0).applyQuaternion(f.q).projectOnPlane(up)
  ap.landingUp=up
  // Remain supported until field ignition. If engaged in mid-air, the
  // conventional jets must still counter gravity throughout preparation.
  const speed=f.cruise?Math.min(720,Math.sqrt(110*Math.max(0,remaining))):0
  const accel=f.landed&&!f.cruise?V():up.clone().multiplyScalar(speed).sub(v)
    .clampLength(0,180).add(liftBias(f,pose,v))
  return {aim:aim.normalize(),accel,phase:'月面起飞',limit:height<200&&!f.landed?4:16}
}

import {Vector3} from 'three'
import {fieldThrust,stopBurn} from './thrust-profile.js'
import {fieldAcceleration} from './cruise.js'
import {targetMotion,sunWorld} from './solar.js'
import {approachSpeed,cruiseCeiling,fieldRating} from './auto-profile.js'

const V=(...v)=>new Vector3(...v)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
// Use the existing survey altitude, except at the Sun, where the game
// has no station. Keep six solar radii between the ship and the centre.
const radius=w=>w===sunWorld?w.eq*1000*6:w.distance
const cross=(a,b)=>V().crossVectors(a,b)
const inward=up=>up.clone().negate()
const trimAcceleration=1900

// Do not accelerate through the planet behind the launch station. Clear
// the local installations radially before turning onto the departure leg.
// For a target behind the primary keep moving out along the limb until the
// direct segment clears the planetary exclusion sphere.
function departure(f,r,line){
  const w=f.world,R=r.length(),up=r.clone().normalize()
  const body=w.eq*1000,guard=body*(f.solar?3:1.16)
  const launched=R<guard*1.2||!f.solar&&f.p.length()<4000
  const dot=line.dot(up)
  const blocked=dot<0&&R*Math.sqrt(Math.max(0,1-dot*dot))<guard
  if(!launched&&!blocked)return null
  const aim=up.clone()
  if(blocked){
    const along=line.clone().projectOnPlane(up)
    if(along.lengthSq()<1e-10)along.copy(cross(w.axis,up))
    aim.addScaledVector(along.normalize(),launched?.24:2.6).normalize()
  }
  const limit=!f.solar&&f.p.length()<4000?4:16
  const accel=V()
  if(f.cruise&&V(0,0,-1).applyQuaternion(f.q).dot(aim)>.998)
    accel.copy(aim).multiplyScalar(fieldRating(f))
  return {aim,accel,phase:blocked?'绕飞':'离轨',limit:f.cruise?limit:16}
}

// Choose an orbital plane only once on approach. When close to a circular
// orbit, keep the existing sense of motion rather than reversing the orbit.
function prograde(ap,w,up,tangent,near){
  if(!ap.orbitNormal){
    let n=near&&tangent.length()>200?cross(up,tangent).normalize():w.axis.clone()
    if(Math.abs(n.dot(up))>.95)n=Math.abs(up.x)<.8?V(1,0,0):V(0,1,0)
    ap.orbitNormal=n.projectOnPlane(up).normalize()
  }
  return cross(ap.orbitNormal,up).normalize()
}

// A large cross-track velocity grows as 1/r on a plunging approach.
// If it cannot be trimmed before arrival, put the stronger axial drive
// along the existing velocity and brake first. Never zero orbital speed
// during circular insertion or interfere with an on-axis emergency stop.
function cancelDrift(f,ap,{w,v,up,gap,radial,tangent,goal,circular,gravity}){
  const nose=V(0,0,-1).applyQuaternion(f.q)
  const near=gap<.85*goal
  const side=tangent.length()
  if(!ap.capture){
    const time=gap/Math.max(1,-radial,approachSpeed(f,Math.abs(gap),-radial,2.8))
    // Keep most of the transverse authority for angular momentum coupling.
    if(side<Math.max(near?circular+50000:12000,time*trimAcceleration*.4))return
    ap.retainOrbit=near
  }
  if(ap.retainOrbit){
    const along=prograde(ap,w,up,tangent,true)
    v=v.clone().addScaledVector(along,-circular)
    gravity-=circular*along.dot(tangent)/(gap+goal)
  }
  const speed=v.length()
  if(!ap.capture){
    ap.capture=nose.dot(v)<0?-1:1
    ap.turning=true
  }
  if(speed<.1){ap.capture=0;return}
  const aim=speed<100?nose:v.clone().multiplyScalar(ap.capture/speed)
  const rating=f.heavy?fieldThrust*.72:fieldAcceleration*.85
  // Coasting allows a quick turn. If clearance is already limited, start
  // braking on the present axes instead of waiting for the turn to finish.
  const misses=radial>=0||(goal+gap)*side>goal*Math.hypot(radial,side)
  if(ap.turning&&nose.dot(aim)<.99995&&(misses||gap>speed*(16+speed/rating)))
    return {aim,accel:V(),phase:'调头',limit:16}
  ap.turning=false
  const accel=v.clone().multiplyScalar(-2.5).clampLength(0,rating).addScaledVector(up,gravity)
  return {aim,accel,phase:'相对制动',limit:16}
}

export function worldGuidance(f,ap){
  const w=ap.homeTransfer?f.world:f.courseWorld,here=f.body===w.id
  const goal=radius(w),local=f.p.clone().add(f.world.radial)
  const motion=here?null:targetMotion(f,w.id)
  const r=here?local:f.p.clone().sub(motion.p)
  const R=r.length(),up=r.clone().normalize()
  const v=here?cross(w.omega,r).add(f.v):motion.relative
  const radial=v.dot(up),tangent=v.clone().addScaledVector(up,-radial)
  const gap=R-goal,d=Math.abs(gap),circular=Math.sqrt(w.mu/goal)
  if(here&&d<120&&Math.abs(radial)<.25&&Math.abs(tangent.length()-circular)<.25)
    return {done:(f.solar?'太阳':w.name)+'　圆轨道已建立'}
  if(ap.speedCeiling===undefined&&f.charge<v.length()+circular+100)
    return {error:'场驱余量不足　无法入轨'}
  if(!here){
    const bypass=departure(f,local,inward(up))
    if(bypass)return bypass
  }
  const aim=inward(up),accel=V()
  if(!f.cruise)return {aim,accel,phase:'对齐',limit:16}
  const gravity=here?w.mu/(R*R):0
  if(here&&ap.speedCeiling===undefined){
    const brake=cancelDrift(f,ap,{w,v,up,gap,radial,tangent,goal,circular,gravity})
    if(brake)return brake
  }
  // Set the cruise ceiling once, reserving the return burn and capture
  // impulse. Repeatedly recomputing it from remaining charge would cause
  // a slow deceleration throughout interplanetary coast.
  if(ap.speedCeiling===undefined){
    ap.speedCeiling=cruiseCeiling(f,v.length(),-radial*Math.sign(gap),circular)
  }
  const alignment=V(0,0,-1).applyQuaternion(f.q).dot(aim)
  if(alignment<.9997&&d>Math.max(1000,-radial*18))
    return {aim,accel,phase:'调头',limit:16}
  const safe=approachSpeed(f,gap,-radial,2.4+1.1*d/(d+1200))
  const speed=Math.min(ap.speedCeiling,safe)
  const requested=-Math.sign(gap)*speed
  const coast=speed<safe&&Math.abs(requested-radial)<5
  const terminal=here&&d<.85*goal
  const along=(requested-radial)*(d<1e5?1.8:.95)
  const correction=gravity-tangent.lengthSq()/R
  // Use all available axial authority in either direction. Actuators
  // still enforce spool, charge, spin and shear limits.
  const reverse=fieldRating(f)
  let phase='加速'
  if(terminal){
    const side=prograde(ap,w,up,tangent,d<.15*goal)
    const blend=clamp((.85-d/goal)/.68,0,1)
    accel.copy(side).multiplyScalar(circular*blend)
    phase='入轨'
  }else if(coast)phase='滑行'
  else if(gap*along>0)phase='制动'
  // Polar-coordinate equations in physical (non-rotating) relative velocity:
  // cancel the centripetal term in dr'/dt and angular momentum coupling
  // in the two transverse axes. Actual actuators meter and pay for the burn.
  accel.sub(tangent).multiplyScalar(terminal?.93:.28)
    .addScaledVector(tangent,radial/R).clampLength(0,trimAcceleration)
  if(coast&&tangent.length()<2)accel.setScalar(0)
  if(!coast)accel.addScaledVector(up,clamp(along+correction,-reverse,reverse))
  // Do not fly past a late handover in a single accelerated display frame.
  // This is an optimistic axial stop; keep braking even when no safe stop
  // remains rather than handing the pilot a coasting ship on impact course.
  let limit=d<80?1:d<3000?4:16
  if(here&&radial<-2000){
    const stopping=f.heavy?stopBurn(f,'z',radial,reverse).along:radial*radial/(2*reverse)
    if(gap<stopping-2*radial){
      limit=gap<stopping?1:4
      phase='紧急制动'
    }
  }
  return {aim,accel,phase,limit}
}

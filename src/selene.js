import {Quaternion,Vector3} from 'three'
import {luna,lunarPose} from './lunar.js'
import {earthMoon} from './solar.js'
import {worlds,portalRadius} from './system.js'

const V=(...a)=>new Vector3(...a),earth=worlds.earth
export const gateSite={id:'selene',name:'SELENE',alias:'月轨星门',code:'LGA-01',kind:'月轨星门',
  lunarGate:true,altitude:480000,span:6500,opening:2400,depth:360,eye:[.18,.51,1]}
export const radioRange=30000,switchTime=4.8
const radius=luna.radius+gateSite.altitude,rate=Math.sqrt(luna.gm/radius**3)
const initial=lunarPose(0).q
const axis=V(1,0,0).applyQuaternion(initial)

// A circular lunar orbit, expressed in the same rotating Earth frame as
// earthMoon(). +Y is the local vertical and +Z is prograde.
export function seleneState(t){
  const {p,v}=earthMoon(t)
  const q=new Quaternion().setFromAxisAngle(earth.axis,-earth.rate*t)
  const omega=axis.clone().applyQuaternion(q).multiplyScalar(rate).sub(earth.omega)
  q.multiply(new Quaternion().setFromAxisAngle(axis,t*rate)).multiply(initial)
  const arm=V(0,radius,0).applyQuaternion(q)
  p.add(arm)
  v.add(V().crossVectors(omega,arm))
  return {p,v,q,omega}
}
export function seleneNear(f,range=radioRange){
  if(f.body!=='earth'||f.arrival||f.preview)return null
  // Broad phase avoids evaluating the satellite ephemeris in low Earth orbit.
  if(Math.abs(f.p.clone().add(earth.radial).length()-luna.distance)>radius+range)return null
  const state=seleneState(f.orbitTime)
  if(f.p.distanceToSquared(state.p)>range*range)return null
  return state
}

// Planetary probes occupy the local centreline. A separate, parallel
// lane for SELENE traffic preserves momentum and clears the largest hull.
export function seleneExit(w,clearance=81){
  const p=w.exit.clone()
  p.x+=Math.min(155,portalRadius*w.scale-Math.max(81,clearance)-4)
  return p
}

export const linkProgress=f=>f.seleneNext?Math.min(1,(f.orbitTime-f.seleneStart)/switchTime):-1
export const remoteAddress=f=>linkProgress(f)>=.5?f.seleneNext:f.seleneLink
export function tuneGate(f,id){
  if(f.seleneNext||!Object.hasOwn(worlds,id)||id==='earth'||id===f.seleneLink||
    f.result||f.job||f.unattended||!seleneNear(f))return false
  f.started=true
  f.seleneStart=f.orbitTime
  f.seleneNext=id
  f.fastPrep=false
  if(f.autopilot)f.autopilot.warp=f.autopilot.rate=1
  return true
}

// Clip a swept hull against an annular slab in gate coordinates. Find
// the earliest radial crossing even for a sideways impact within one tick.
function rim(a,d,pad){
  const half=gateSite.depth+pad,inner=gateSite.opening-pad,outer=gateSite.span/2+pad
  let lo=0,hi=1
  if(Math.abs(d.z)<1e-10){
    if(Math.abs(a.z)>half)return
  }else{
    const s=(-half-a.z)/d.z,t=(half-a.z)/d.z
    lo=Math.max(0,Math.min(s,t))
    hi=Math.min(1,Math.max(s,t))
    if(lo>hi)return
  }
  const point=a.clone().addScaledVector(d,lo)
  const radial=Math.hypot(point.x,point.y)
  if(radial>=inner&&radial<=outer)return {fraction:lo,normal:V(0,0,-Math.sign(d.z)||1)}
  const lensq=d.x*d.x+d.y*d.y
  if(lensq<1e-15)return
  const inside=radial<inner,r=inside?inner:outer
  const b=point.x*d.x+point.y*d.y
  const disc=b*b-lensq*(radial*radial-r*r)
  if(disc<0)return
  const dt=(-b+(inside?1:-1)*Math.sqrt(disc))/lensq
  if(dt<0||dt>hi-lo)return
  point.addScaledVector(d,dt).z=0
  return {fraction:lo+dt,normal:point.normalize().multiplyScalar(inside?-1:1)}
}

export function sweepSelene(f,prior,dt,acceleration){
  const travel=prior.distanceTo(f.p)
  const end=seleneNear(f,Math.max(40000,4000+travel+dt*5e5))
  if(!end)return
  const start=seleneState(f.orbitTime-dt)
  const a=prior.clone().sub(start.p).applyQuaternion(start.q.clone().invert())
  const b=f.p.clone().sub(end.p).applyQuaternion(end.q.clone().invert())
  const delta=b.clone().sub(a)
  const impact=rim(a,delta,f.clearance)
  const crossing=delta.z!==0&&(a.z<0&&b.z>=0||a.z>0&&b.z<=0)
  const k=crossing?-a.z/delta.z:Infinity
  const free=gateSite.opening-f.clearance
  if(!f.seleneNext&&k<(impact?.fraction??Infinity)&&
    Math.hypot(a.x+k*delta.x,a.y+k*delta.y)<free){
    return {pass:seleneState(f.orbitTime-dt*(1-k)),fraction:k}
  }
  if(impact){
    const {fraction,normal}=impact
    const {q,p,v,omega}=seleneState(f.orbitTime-dt*(1-fraction))
    const arm=prior.clone().lerp(f.p,fraction).sub(p)
    const velocity=f.v.clone().sub(v).sub(V().crossVectors(omega,arm))
    if(acceleration)velocity.addScaledVector(acceleration,dt*(fraction-1))
    return {impact:{kind:'gateImpact',id:'selene',normal:normal.applyQuaternion(q),velocity,fraction,otherMass:Infinity}}
  }
  if(f.seleneNext||!delta.z)return
  const eta=-b.z*dt/delta.z
  if(eta>0&&eta<.72&&Math.hypot(b.x+eta*delta.x/dt,b.y+eta*delta.y/dt)<free)
    return {field:1-eta/.72}
}

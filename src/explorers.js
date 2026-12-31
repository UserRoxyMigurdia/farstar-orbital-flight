import {Vector3} from 'three'
import {sunDirection,AU} from './solar.js'
import {pole,localRate} from './blackhole.js'
const V=(...v)=>new Vector3(...v)

// SI design estimates for the two conventional ships. Moments are per kg,
// thrust limits are for one axis. Solar pressure is independent of the RCS.
export const explorers={
  sail:{
    dry:7150,fuel:3150,exhaust:4340,forward:84000,reverse:52000,lateral:25000,
    moments:V(42,42,13),openMoments:V(117,117,163),arms:V(14,14,5.1),
    rates:V(.42,.42,.58),jets:V(18500,18500,28000),
    dock:25,nose:23,extent:23,view:161,yaw:.935
  },
  torch:{
    dry:56000,fuel:24000,exhaust:7800,forward:368000,reverse:214000,lateral:124000,
    moments:V(1090,1090,75),arms:V(39,39,9),
    rates:V(.21,.21,.43),jets:V(245000,245000,102000),
    dock:55,nose:52,extent:53,view:145,yaw:1.05
  }
}

export function newSail(stowed){
  return {open:!stowed,spread:stowed?0:1,pressure:0}
}
export function sailMoments(spread){
  const {moments,openMoments}=explorers.sail
  return moments.clone().lerp(openMoments,spread**2)
}
export function reef(f,dt){
  const rig=f.rig,previous=rig.spread
  const next=previous+(rig.open?1:-1)*dt/8
  rig.spread=next<1e-12?0:next>1-1e-12?1:next
  if(!f.started||previous===rig.spread)return
  // Moving the booms changes inertia. Preserve inertial angular momentum
  // before the independent rate damper (if engaged) fires its jets.
  const frame=f.deep?pole.clone().multiplyScalar(localRate):f.world.omega.clone()
  frame.applyQuaternion(f.q.clone().invert())
  f.spin.add(frame).multiply(sailMoments(previous)).divide(sailMoments(rig.spread)).sub(frame)
}
// Approximate the four diamond membranes as a two-sided mirror with
// 4,420 m² projected area. Include planetary umbra and inverse-square flux.
export function sunlight(f,acceleration,mass){
  const rig=f.rig
  rig.pressure=0
  if(f.deep||!rig.spread)return
  let toward,au
  if(f.solar){
    toward=f.p.clone().normalize().negate()
    au=f.p.length()/AU
  }else{
    toward=sunDirection(f.body,f.orbitTime)
    au=f.world.au
    const radius=f.p.clone().add(f.world.radial)
    const axial=radius.dot(toward)
    if(axial<0&&radius.lengthSq()-axial*axial<(f.world.eq*1000)**2)return
  }
  const normal=V(0,0,1).applyQuaternion(f.q),cos=normal.dot(toward)
  rig.pressure=9.08e-6*4420*(cos*rig.spread/au)**2/mass
  acceleration.addScaledVector(normal,-Math.sign(cos)*rig.pressure)
}

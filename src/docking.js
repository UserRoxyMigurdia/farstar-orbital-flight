import {Vector3,Quaternion} from 'three'
import {elevator,facilityState} from './earthworks.js'
import {engine,fireJets} from './thrusters.js'

export const approachRadius=2000,lockOffset=4,axisLimit=12,matchTolerance=.005
const V=(...args)=>new Vector3(...args)
const corridorCos=Math.cos(axisLimit*Math.PI/180)

// Positions along the transfer bridge are in the co-rotating port frame.
// Each ship meets the lock at its nose, with a small stand-off for the seal.
export const sealDepth=f=>Math.max(f.dockMin,f.variant?.hover?0:f.contactRadius)+1
export function elevatorTarget(f,side,distance=sealDepth(f)){
  const {p,v,q,omega}=facilityState('shuangque',f.orbitTime)
  const arm=V(0,elevator.dockY,side*(elevator.dockZ+distance)).applyQuaternion(q)
  p.add(arm)
  v.add(V().crossVectors(omega,arm))
  if(side<0)q.multiply(halfTurn)
  return {p,v,q,omega}
}
const halfTurn=new Quaternion(0,1,0,0)
export function supportElevator(f){
  if(!f.moored)return
  const {p,v,q,omega}=elevatorTarget(f,f.moored.side)
  f.p.copy(p);f.v.copy(v);f.q.copy(q)
  f.spin.copy(omega).applyQuaternion(q.invert())
  f.syncAngles()
  f.power=0;f.burn.setScalar(0)
}
export function departElevator(f){
  if(!f.moored||f.unattended||f.autopilot)return false
  supportElevator(f)
  // Pneumatic push-off imparts a small positive separation velocity.
  f.v.add(V(0,0,2).applyQuaternion(f.q))
  f.moored=null
  f.notify('双阙　已脱锁　反推离港')
  return true
}

export function canMatch(f){
  return !f.unattended&&f.body==='earth'&&f.mark==='port'&&!f.arrival&&!f.result&&
    !f.cruise&&!f.helm.preparing&&f.p.lengthSq()<=approachRadius**2
}

// The port is stationary at the origin of the rotating Earth frame. Estimate
// the Z travel of three simultaneous, independently limited braking burns.
// The estimate only chooses when to start braking. Never steer at the port.
export function stopDepth(f){
  const spec=engine(f),gain=f.helm.gain
  const mass=f.mass,inv=f.q.clone().invert()
  const v=f.v.clone().applyQuaternion(inv)
  const travel=V(v.x*Math.abs(v.x)/spec.lateral,v.y*Math.abs(v.y)/spec.lateral,
    v.z*Math.abs(v.z)/(v.z<0?spec.reverse:spec.forward))
  return -travel.applyQuaternion(f.q).z*mass/(2*gain)
}

// The pilot always owns attitude and has immediate priority on translation.
// Cancel velocity, never positional error. A ship that misses the corridor
// must still be translated back by hand. Stop using jets on target change.
export function dockThrust(f,keys,dt,gravity,a){
  const braking=f.dockMode==='brake'
  f.dockMode=''
  if(!canMatch(f)||f.power>0||!f.fuel)return
  const spec=engine(f),gain=f.helm.gain
  const mass=f.mass,inv=f.q.clone().invert()
  const {p,v}=f,r=Math.hypot(p.x,p.y)
  if(p.z>0&&r<=180){
    const center=(f.dockMin+f.dockMax)/2
    const due=v.z<0&&p.z+v.z*dt<=center+stopDepth(f)
    if(braking||p.z<=f.dockMax||due)f.dockMode='brake'
    else if(r<=lockOffset&&Math.hypot(v.x,v.y)<1&&V(0,0,1).applyQuaternion(inv).z>=corridorCos){
      // An already lined-up approach can coast longitudinally without
      // accumulating sideways velocity from Coriolis / tidal acceleration.
      f.dockMode='lateral'
    }
  }
  if(keys.has('Space')&&!f.matching)f.dockMode='match'
  if(!f.dockMode)return

  // Pay for every correction, including station keeping. Account for the
  // ship's current attitude, gravity and solar pressure. Saturate each jet
  // independently; an approach can still be too fast or fuel-limited.
  const force=v.clone().multiplyScalar(-1/dt).sub(gravity).sub(a)
  if(f.dockMode==='lateral')force.z=0
  force.applyQuaternion(inv).multiplyScalar(mass)
  const side=spec.lateral*gain
  force.x=Math.max(-side,Math.min(side,force.x))
  force.y=Math.max(-side,Math.min(side,force.y))
  force.z=Math.max(-spec.forward*gain,Math.min(spec.reverse*gain,force.z))
  a.add(fireJets(f,force,dt).applyQuaternion(f.q))
}

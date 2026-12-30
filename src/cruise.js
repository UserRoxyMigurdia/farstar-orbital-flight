import {Vector3} from 'three'
import {worlds} from './system.js'

// The field drive is fictional. It acts on the entire craft like a uniform
// external field. SI seconds, positions and the orbital equations never change.
export const fieldAcceleration=16000,fieldCapacity=4e6
export const cruiseLimit=350e6
const saturn=worlds.saturn
const V=(...a)=>new Vector3(...a)
export const division={inner:117630e3,outer:122000e3,radius:119900e3}
export function polarAxis(w,t){
  // Row 2 of the same inertial-to-equatorial transform used in the sky.
  const a=w.frame.elements
  return V(a[1],a[4],a[7]).applyAxisAngle(w.axis,-w.rate*t)
}
export function ringTarget(t){
  return saturn.radial.clone().projectOnPlane(polarAxis(saturn,t))
    .setLength(division.radius).sub(saturn.radial)
}
export function ringState(f){
  const normal=polarAxis(saturn,f.orbitTime)
  const position=saturn.radial.clone().add(f.p)
  const height=position.dot(normal)
  const radius=position.clone().projectOnPlane(normal).length()
  const inertial=V().crossVectors(saturn.omega,position).add(f.v)
  const vertical=normal.dot(inertial)
  const eta=-height/vertical
  const intercept=eta>0&&Number.isFinite(eta)?position.addScaledVector(inertial,eta).length():null
  return {height,radius,vertical,eta,intercept}
}
export function inGap(r){
  return (r>=division.inner&&r<=division.outer)||Math.abs(r-133590e3)<155e3||Math.abs(r-136505e3)<30e3
}

// Swept plane intersection: even a fast transit can cross the entire ring
// thickness between two physics ticks. Never count a flyby above the rings.
export function ringCrossing(f,prior,dt){
  const t=f.orbitTime
  const a=prior.clone().add(saturn.radial),b=f.p.clone().add(saturn.radial)
  const h0=a.dot(polarAxis(saturn,t-dt)),h1=b.dot(polarAxis(saturn,t))
  if(!(h0>0&&h1<=0||h0<0&&h1>=0))return
  const part=h0/(h0-h1)
  const r=a.lerp(b,part).length()
  if(r<74520e3||r>136820e3)return
  // Crossing a mathematical plane records a pass. Only swept collisions
  // with the actual 3D distribution can destroy a vessel.
  const name=inGap(r)?(r<=division.outer?'卡西尼缝':r<135e6?'恩克缝':'基勒缝'):
    r<92e6?'C 环':r<division.inner?'B 环':'A 环'
  const elapsed=Math.max(0,f.time-f.exited-(1-part)*dt)
  if(!f.ringPass)f.ringPass={elapsed,radius:r,speed:f.speed,iceSpeed:f.relative.length(),name}
  f.notify('穿越'+name+'　'+elapsed.toFixed(1)+' s　·　半径 '+Math.round(r/1000)+' km')
}

export function drive(f,dx,dy,dz,fine,boost,dt){
  const gain=fine?.01:boost?1.25:1
  const local=V(dx*.34,dy*.34,dz).multiplyScalar(gain)
  const load=local.length()
  const impulse=Math.min(f.charge,load*fieldAcceleration*dt)
  f.charge-=impulse
  if(load>0)local.multiplyScalar(impulse/(load*fieldAcceleration*dt))
  f.burn.copy(local).multiplyScalar(2.6)
  f.power=f.burn.length()
  return local.multiplyScalar(fieldAcceleration).applyQuaternion(f.q)
}

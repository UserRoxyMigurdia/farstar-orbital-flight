import {Vector3,Quaternion,Matrix4,MathUtils} from 'three'
import {worlds,planetList} from './system.js'
import {polarAxis} from './cruise.js'

const V=(...a)=>new Vector3(...a),Q=()=>new Quaternion()
const origin=V(),north=V(0,1,0)
const day=86400,rad=Math.PI/180

// SI, Sun-centred, +Y ecliptic north, prograde from +X towards -Z.
// Nominal solar radius, JPL DE440 GM and exact astronomical unit.
// https://ssd.jpl.nasa.gov/astro_par.html
export const AU=149597870700
export const sunWorld={
  id:'sun',index:0,name:'太阳系',eq:695700,polar:695700,mu:1.3271244004127942e20,
  rate:0,omega:V(),radial:V(),axis:north,up:north,scale:1,tint:0xfff2d4
}

// Inclination, ascending node and starting mean longitude (degrees), rounded
// from JPL's J2000 table. The game uses circular orbits at system.js radii,
// not a calendar ephemeris. No scaled distances or accelerated clock.
// https://ssd.jpl.nasa.gov/planets/approx_pos.html
const planes=[
  [7.005,48.331,252.250],[3.395,76.680,181.979],[0,0,100.465],
  [1.850,49.560,-4.553],[1.304,100.474,34.396],[2.486,113.662,49.954],
  [.773,74.017,313.238],[1.770,131.784,-55.120]
]
const orbits=new Map()
for(const [i,w] of planetList.entries()){
  const [inc,node,lon]=planes[i].map(a=>a*rad)
  const radius=w.au*AU,phase=lon-node
  const rate=Math.sqrt(sunWorld.mu/radius**3)
  const x=V(1,0,0).applyAxisAngle(north,node)
  const z=V(0,Math.sin(inc),-Math.cos(inc)).applyAxisAngle(north,node)
  const toSun=x.clone().multiplyScalar(-Math.cos(phase)).addScaledVector(z,-Math.sin(phase))
  const basis=Q().setFromUnitVectors(w.sun,toSun)
  const sphere=radius*(w.mu/sunWorld.mu)**.4
  orbits.set(w.id,{w,x,z,phase,radius,rate,basis,sphere})
}

export function sphereRadius(id){return orbits.get(id)?.sphere??Infinity}
export function planetState(id,t){
  if(id==='sun')return {p:V(),v:V()}
  const {x,z,radius,rate,phase}=orbits.get(id)
  const a=phase+rate*t,c=Math.cos(a),s=Math.sin(a)
  const p=x.clone().multiplyScalar(c).addScaledVector(z,s).multiplyScalar(radius)
  const v=z.clone().multiplyScalar(c).addScaledVector(x,-s).multiplyScalar(radius*rate)
  return {p,v}
}
export function frameRotation(id,t){
  if(id==='sun')return Q()
  const {w,basis}=orbits.get(id)
  return Q().setFromAxisAngle(w.axis,w.rate*t).premultiply(basis)
}
export function sunDirection(id,t){
  return planetState(id,t).p.normalize().negate().applyQuaternion(frameRotation(id,t).invert())
}

// State conversions include the velocity of the rotating axes. Angular
// velocity is expressed in hull axes on both sides of a frame change.
export function shipState(f){
  const {body:id,orbitTime:t}=f
  const {p,v}=planetState(id,t)
  const frame=frameRotation(id,t)
  const w=id==='sun'?sunWorld:worlds[id]
  const r=f.p.clone().add(w.radial)
  const velocity=V().crossVectors(w.omega,r).add(f.v)
  const spin=w.omega.clone().applyQuaternion(f.q.clone().invert()).add(f.spin)
  return {p:p.add(r.applyQuaternion(frame)),v:v.add(velocity.applyQuaternion(frame)),
    q:f.q.clone().premultiply(frame),spin}
}

function localState(id,t,state){
  const w=worlds[id],center=planetState(id,t)
  const inv=frameRotation(id,t).invert()
  const r=state.p.clone().sub(center.p).applyQuaternion(inv)
  const v=state.v.clone().sub(center.v).applyQuaternion(inv).sub(V().crossVectors(w.omega,r))
  const q=state.q.clone().premultiply(inv)
  const spin=state.spin.clone().sub(w.omega.clone().applyQuaternion(q.clone().invert()))
  return {p:r.sub(w.radial),v,q,spin}
}

function changeFrame(f,id,state){
  f.body=id
  for(const k of ['p','v','q','spin'])f[k].copy(state[k])
  f.syncAngles?.()
  return id
}
export function leaveOrbit(f){
  if(!orbits.has(f.body)||f.arrival||f.result)return null
  const {w,sphere}=orbits.get(f.body)
  if(f.p.clone().add(w.radial).lengthSq()<=sphere*sphere)return null
  return changeFrame(f,'sun',shipState(f))
}

// Absolute target and its derivative in the current coordinate system.
export function targetState(f,id){
  const t=f.orbitTime
  const target=planetState(id,t)
  if(f.body==='sun')return target
  const w=worlds[f.body],home=planetState(w.id,t)
  const inv=frameRotation(w.id,t).invert()
  const r=target.p.sub(home.p).applyQuaternion(inv)
  const v=target.v.sub(home.v).applyQuaternion(inv).sub(V().crossVectors(w.omega,r))
  return {p:r.sub(w.radial),v}
}

// For speed/braking use physical velocity difference, independent of
// which axes are rotating. Avoid subtracting large apparent angular rates.
export function targetMotion(f,id){
  const t=f.orbitTime
  const target=planetState(id,t)
  if(f.body==='sun')return {p:target.p,relative:f.v.clone().sub(target.v)}
  const w=worlds[f.body],home=planetState(w.id,t)
  const inv=frameRotation(w.id,t).invert()
  const p=target.p.sub(home.p).applyQuaternion(inv).sub(w.radial)
  const relative=home.v.sub(target.v).applyQuaternion(inv).add(f.v)
    .add(V().crossVectors(w.omega,f.p.clone().add(w.radial)))
  return {p,relative}
}

// Pilot starts in a circular orbit looking inward, with +Y prograde.
// The initial condition is never reapplied during flight.
export function highOrbit(id,t,radius=430e6){
  const w=worlds[id]
  const r=w.up.clone().multiplyScalar(radius)
  const prograde=V().crossVectors(w.axis,w.up).normalize()
  const v=prograde.clone().multiplyScalar(Math.sqrt(w.mu/radius)).sub(V().crossVectors(w.omega,r))
  const q=Q().setFromRotationMatrix(new Matrix4().lookAt(r,origin,prograde))
  const spin=w.omega.clone().negate().applyQuaternion(q.clone().invert())
  return {p:r.sub(w.radial),v,q,spin}
}

function attract(out,r,mu,minimum){
  return out.addScaledVector(r,-mu/Math.max(minimum,r.length())**3)
}
export function solarGravity(p,t){
  const a=attract(V(),p,sunWorld.mu,sunWorld.eq*1000)
  for(const w of planetList){
    const planet=planetState(w.id,t).p
    // Sun-relative acceleration includes the indirect term on the origin.
    attract(a,p.clone().sub(planet),w.mu,w.eq*1000)
    attract(a,planet,w.mu,1)
  }
  return a
}

// The caller advances orbitTime first, as in the local Flight integrator.
// Kick at the midpoint of the two inertial drifts. At 120 Hz even a light
// ray travels < 2.5e6 m per tick, well inside the smallest entry shell.
export function solarStep(f,thrust,dt){
  const start=f.p.clone()
  f.p.addScaledVector(f.v,dt*.5)
  const a=solarGravity(f.p,f.orbitTime-dt*.5).add(thrust)
  f.v.addScaledVector(a,dt)
  f.p.addScaledVector(f.v,dt*.5)
  f.maxSpeed=Math.max(f.maxSpeed||0,f.v.length())
  if(surfaceHit(f,start,dt))return null
  for(const {w,sphere} of orbits.values()){
    // Hysteresis prevents chatter when coasting along a change of frame.
    const center=planetState(w.id,f.orbitTime).p
    if(f.p.distanceToSquared(center)<(.99*sphere)**2)
      return changeFrame(f,w.id,localState(w.id,f.orbitTime,f))
  }
  return null
}

// Satellite GM in km³/s² from https://ssd.jpl.nasa.gov/sats/phys_par/
// Existing satellite radii, phases and inclinations match system.js artwork.
const satelliteGM={earth:4902.800118,mars:.0007087,jupiter:5959.91547,
  saturn:8978.13710,uranus:226.9,neptune:1428.49546}
const moons=new Map()
for(const w of planetList){
  if(!satelliteGM[w.id])continue
  const gm=satelliteGM[w.id]*1e9
  const m=w.moon
  const tr=w.frame.clone().transpose()
  const distance=m?m.a*w.eq*1000:384400e3
  const radius=m?m.radius*w.eq*1000:1737.4e3
  const x=m?m.from.clone().applyMatrix3(tr):V(.298,.019,-1).normalize()
  const y=m?m.along.clone().applyMatrix3(tr):V().crossVectors(north,x).normalize()
  const speed=m?m.speed:Math.sqrt((w.mu+gm)/distance**3)
  const hill=distance*Math.cbrt(gm/(3*w.mu))
  moons.set(w.id,{w,gm,x,y,distance,radius,speed,phase:m?.phase||0,hill})
}

export function moonState(id,t){
  const m=moons.get(id)
  if(!m)return null
  const {w,x,y,distance,radius,speed,phase}=m
  const theta=phase+t*speed,c=Math.cos(theta),s=Math.sin(theta)
  const p=x.clone().multiplyScalar(c).addScaledVector(y,s)
    .multiplyScalar(distance).applyAxisAngle(w.axis,-w.rate*t)
  const v=y.clone().multiplyScalar(c).addScaledVector(x,-s)
    .multiplyScalar(distance*speed).applyAxisAngle(w.axis,-w.rate*t)
    .sub(V().crossVectors(w.omega,p))
  return {p:p.sub(w.radial),v,radius}
}
export const earthMoon=t=>moonState('earth',t)
export function moonOrbit(id){return moons.get(id)}

// Local perturbation inside the moon's Hill sphere, tapered at the edge.
// Outside the encounter use the original primary-centred survey dynamics.
export function moonGravity(p,w,t){
  const m=moons.get(w.id)
  if(!m)return V()
  const r=p.clone().add(w.radial)
  if(Math.abs(r.length()-m.distance)>m.hill)return V()
  const center=moonState(w.id,t).p
  const d=p.clone().sub(center)
  const strength=1-MathUtils.smoothstep(d.length(),m.hill*.75,m.hill)
  const a=attract(V(),d,m.gm,m.radius)
  return attract(a,center.add(w.radial),m.gm,1).multiplyScalar(strength)
}

// Earliest intersection on a segment, expressed as a fraction of the step.
// Scale the quadratic root to avoid cancellation just above the surface.
function firstHit(a,b,radius){
  const offset=a.lengthSq()-radius**2
  if(offset<=0)return 0
  const d=b.clone().sub(a)
  const toward=-a.dot(d)
  if(toward<=0)return null
  const discriminant=toward*toward-offset*d.lengthSq()
  if(discriminant<0)return null
  const fraction=offset/(toward+Math.sqrt(discriminant))
  return fraction<=1?fraction:null
}

function collide(f,p,normal,velocity,result){
  f.p.copy(p)
  f.result=result
  f.impact={normal:normal.normalize(),velocity,kind:result}
  return true
}
export function surfaceHit(f,prior,dt){
  if(f.body==='hole')return false
  const solar=f.body==='sun'
  const w=solar?sunWorld:worlds[f.body],radius=w.eq*1000
  const b=f.p.clone().add(w.radial)
  if(b.length()>radius+f.p.distanceTo(prior)+1)return false
  const a=prior.clone().add(w.radial).applyAxisAngle(w.axis,-w.rate*dt)
  const pole=solar?north:polarAxis(w,f.orbitTime)
  const flatten=w.eq/w.polar
  const stretch=p=>p.clone().addScaledVector(pole,p.dot(pole)*(flatten-1))
  const u=firstHit(stretch(a),stretch(b),radius)
  if(u===null)return false
  const r=a.lerp(b,u)
  const normal=r.clone().addScaledVector(pole,r.dot(pole)*(flatten**2-1))
  const velocity=f.v.clone().add(V().crossVectors(w.omega,r))
  if(!solar)velocity.addScaledVector(V().crossVectors(pole,r),-2*Math.PI/(day*w.day))
  return collide(f,r.sub(w.radial),normal,velocity,'surfaceImpact')
}
export function moonCollisions(f,prior,dt){
  if(!moons.has(f.body))return false
  const {w,distance,radius}=moons.get(f.body)
  const b=f.p.clone().add(w.radial)
  if(Math.abs(b.length()-distance)>radius+prior.distanceTo(f.p)+1)return false
  const moon=moonState(w.id,f.orbitTime)
  const before=moonState(w.id,f.orbitTime-dt)
  const a=prior.clone().sub(before.p).applyAxisAngle(w.axis,-w.rate*dt)
  const end=f.p.clone().sub(moon.p)
  const u=firstHit(a,end,radius)
  if(u===null)return false
  const normal=a.lerp(end,u)
  const velocity=f.v.clone().sub(moon.v).add(V().crossVectors(w.omega,normal))
  return collide(f,moon.p.add(normal),normal,velocity,'moonImpact')
}

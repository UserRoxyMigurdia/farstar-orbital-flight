// Schwarzschild areal coordinates. R is in horizon radii, not GM/c².
// Coordinate time is used for disk rotation. Navigation and the local Hill
// equations use proper seconds on the reference geodesic through the gate.
import {Vector3,Matrix4} from 'three'
const V=(...args)=>new Vector3(...args)
export const c=299792458,horizon=9e9,holeOrbit=6.8
export const diskInner=3,diskOuter=5.82
const D=1-1/holeOrbit,C=1-1.5/holeOrbit
export const lapse=Math.sqrt(C)
export const localRate=c/(horizon*Math.sqrt(2*holeOrbit**3))
export const properRate=localRate/lapse
export const period=2*Math.PI/properRate
export const beta=1/Math.sqrt(2*(holeOrbit-1))
export const gamma=1/Math.sqrt(1-beta**2)
export const radial=V(.346,.062,.936).normalize()
export const pole=V(-.10,1,0).projectOnPlane(radial).normalize()
export const prograde=V().crossVectors(pole,radial).normalize()
const inclination=.195
export const diskPole=pole.clone().multiplyScalar(Math.cos(inclination))
  .addScaledVector(radial,Math.sin(inclination))
// The shadow's edge is a cone in the local static frame, aberrated into
// the comoving observer frame. This is also the sight line of the telescope.
const sine=1.5*Math.sqrt(3*D)/holeOrbit
const cosine=Math.sqrt(1-sine*sine)
const centre=radial.clone().negate().addScaledVector(prograde,cosine*gamma*beta)
export const shadowRadius=Math.asin(sine/centre.length())
export const shadow=centre.normalize()
export const phaseAt=t=>(t%period)/period*2*Math.PI
export const orbitMatrix=(t,out=new Matrix4())=>out.makeRotationAxis(pole,phaseAt(t))
export const diskAt=(t,out=V())=>out.copy(diskPole).applyAxisAngle(pole,-phaseAt(t))
export const degreesAt=t=>phaseAt(t)*180/Math.PI
export const phaseLabel=t=>(Math.round(degreesAt(t)*10)%3600/10).toFixed(1).padStart(5,'0')+'°'
// Linear geodesic deviation in the corotating tetrad, zero spin limit.
// Gammie (2004), eqs. 35–39. The origin has no absolute gravitational
// acceleration in this frame. Valid only for small offsets, |v| << c.
const shear=3*localRate**2*D/C
const vertical=localRate**2/C
export function tides(p,v){
  return V().crossVectors(pole,v).multiplyScalar(-2*localRate)
    .addScaledVector(radial,shear*p.dot(radial))
    .addScaledVector(pole,-vertical*p.dot(pole))
}

import {Vector3,Matrix4,Quaternion} from 'three'
import {worlds} from './system.js'
import {division,polarAxis,inGap} from './cruise.js'

const w=worlds.saturn
const V=(...args)=>new Vector3(...args)
const circular=r=>Math.sqrt(w.mu/r)

// Rotating gate frame, SI throughout. Relative velocity is with respect to
// nearby orbiting material, which moves quite fast even in a "stationary" gap.
export function ringMotion(f){
  const r=f.p.clone().add(w.radial)
  const normal=polarAxis(w,f.orbitTime)
  const radial=r.clone().projectOnPlane(normal)
  const radius=radial.length()
  radial.normalize()
  const along=V().crossVectors(normal,radial)
  const relative=V().crossVectors(w.omega,r).add(f.v).addScaledVector(along,-circular(Math.max(1,radius)))
  return {normal,radial,along,relative,radius,height:r.dot(normal)}
}

// A co-orbital initial condition, not a control loop. All subsequent motion,
// including vertical oscillation under Saturn's gravity, is integrated by Flight.
export function ringOrbit(t=0,radius=division.radius,height=42,drift=8){
  const normal=polarAxis(w,t)
  const speed=circular(radius)
  const radial=w.radial.clone().projectOnPlane(polarAxis(w,0)).normalize()
    .applyAxisAngle(polarAxis(w,0),speed/radius*t).applyAxisAngle(w.axis,-w.rate*t)
  const along=V().crossVectors(normal,radial)
  const r=radial.clone().multiplyScalar(radius).addScaledVector(normal,height)
  const p=r.clone().sub(w.radial)
  const v=along.clone().multiplyScalar(speed+drift).sub(V().crossVectors(w.omega,r))
  const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(radial,normal,along.clone().negate()))
  return {p,v,q,normal,radial,along}
}

const turn=2*Math.PI
const step=64 // metres, both across and along an annulus
const inner=74520e3,outer=136820e3
const maxRock=7,maxHeight=15
const hash=x=>{
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}
const random=x=>hash(x)/4294967296

// Render and physics both visit this population. The cells tile the entire
// orbit. Integer azimuth counts give each cell a permanent address across the
// longitude seam. Heights are small inclinations, not camera-facing quads.
// No coordinates of order 10^8 metres are passed to the GPU.
export function scanIce(p,t,reach,visit){
  const position=p.clone().add(w.radial)
  const normal=polarAxis(w,t)
  const height=position.dot(normal)
  if(Math.abs(height)>reach+maxHeight)return
  const radial=position.clone().addScaledVector(normal,-height)
  const radius=radial.length()
  if(radius<inner-reach||radius>outer+reach)return
  radial.normalize()
  const along=V().crossVectors(normal,radial)
  const fixed=radial.clone().applyAxisAngle(w.axis,w.rate*t).applyMatrix3(w.frame)
  const phi=Math.atan2(-fixed.z,fixed.x)
  const first=Math.floor(Math.max(inner,radius-reach)/step)
  const last=Math.floor(Math.min(outer,radius+reach)/step)
  for(let row=first;row<=last;row++){
    const rc=(row+.5)*step
    const cells=Math.round(turn*rc/step)
    const arc=turn/cells
    const n=circular(rc)/rc
    const center=(phi-n*t)/arc
    // dΩ/dr = -1.5Ω/r. Include neighbours that have sheared into the
    // search circle. Each particle follows its own radius, not the cell's.
    const span=Math.ceil(reach/(rc*arc)+.76*Math.abs(n*t))+1
    const rowHash=hash(row)
    const count=inGap(rc)?10:29
    const start=Math.floor(center)-span
    const end=Math.floor(center)+span
    for(let col=start;col<=end;col++){
      const address=((col%cells)+cells)%cells
      const key=hash(rowHash^Math.imul(address,0x9e3779b1))
      for(let j=0;j<count;j++){
        const id=hash(key+Math.imul(j,0x85ebca6b))
        const r=(row+random(id+1))*step
        const dr=r-radius
        if(Math.abs(dr)>reach||r<inner||r>outer)continue
        // In a gap most of the ice is concentrated into fine filaments.
        // Low-density lanes alternate with streaks of co-orbiting fragments.
        if(inGap(r)){
          const x=r-division.radius
          const filaments=Math.abs(Math.sin(x*.0176+.45*Math.sin(x*.0059)))
          if(random(id+2)>(filaments-.32)*1.38)continue
        }
        const rate=circular(r)/r
        const a=(col+random(id+3)-center)*arc+(rate-n)*t
        const z=r*Math.sin(a)
        if(Math.abs(z)>reach)continue
        const x=dr-2*r*Math.sin(a*.5)**2
        const y=maxHeight*random(id+4)**1.45*Math.sin(rate*t+turn*random(id+5))-height
        if(x*x+y*y+z*z>reach*reach)continue
        const scale=random(id+6)
        const size=.22+3.4*scale**3+3.34*scale**30
        if(visit(
          radial.x*x+normal.x*y+along.x*z,
          radial.y*x+normal.y*y+along.y*z,
          radial.z*x+normal.z*y+along.z*z,
          size,id))return true
      }
    }
  }
}

// Sweep a capsule approximated by three overlapping lobes. Clip to the thin
// orbital slab first: a field-drive transit may travel kilometres per step,
// and a slow craft can still meet ice moving at many km/s in the gate frame.
export function iceImpact(f,prior,dt){
  if(f.body!=='saturn')return false
  const t=f.orbitTime
  const a=prior.clone().add(w.radial),b=f.p.clone().add(w.radial)
  const ha=a.dot(polarAxis(w,t-dt)),hb=b.dot(polarAxis(w,t))
  const limit=maxRock+maxHeight+13
  if(Math.min(ha,hb)>limit||Math.max(ha,hb)<-limit)return false
  let enter=0,leave=1
  if(ha!==hb){
    const lo=(-limit-ha)/(hb-ha),hi=(limit-ha)/(hb-ha)
    enter=Math.max(0,Math.min(lo,hi))
    leave=Math.min(1,Math.max(lo,hi))
  }
  const middle=prior.clone().lerp(f.p,(enter+leave)/2)
  const {along,radius}=ringMotion({p:middle,orbitTime:t-dt*(1-(enter+leave)/2),v:f.v})
  if(radius<inner-limit-prior.distanceTo(f.p)||radius>outer+limit+prior.distanceTo(f.p))return false
  const velocity=along.multiplyScalar(circular(radius)).sub(V().crossVectors(w.omega,middle.clone().add(w.radial)))
  const path=f.p.clone().sub(prior).addScaledVector(velocity,-dt).multiplyScalar(leave-enter)
  const parts=Math.max(1,Math.ceil(path.length()/step))
  path.divideScalar(parts)
  const len2=path.lengthSq()
  const axis=V(0,0,5).applyQuaternion(f.q)
  const point=V()
  function hit(x,y,z,size){
    for(let i=-1;i<=1;i++){
      const X=x+i*axis.x,Y=y+i*axis.y,Z=z+i*axis.z
      const u=len2?Math.max(-.5,Math.min(.5,(X*path.x+Y*path.y+Z*path.z)/len2)):0
      if((X-u*path.x)**2+(Y-u*path.y)**2+(Z-u*path.z)**2<=(size+5.8)**2)return true
    }
  }
  for(let i=0;i<parts;i++){
    const u=enter+(leave-enter)*(i+.5)/parts
    point.copy(prior).lerp(f.p,u)
    if(scanIce(point,t-dt*(1-u),Math.sqrt(len2)*.5+maxRock+11,hit))return true
  }
  return false
}

// Visual warning only. Use the same three hull sections and ice IDs as
// iceImpact, linearised over the next few seconds in the co-orbiting frame.
export function iceWarning(f){
  const {height,relative}=ringMotion(f)
  const speed=relative.length()
  if(speed<.05||speed>1000||Math.abs(height)>300)return null
  const reach=Math.min(300,5*speed)
  if(Math.abs(height)>reach+34)return null
  const axis=V(0,0,5).applyQuaternion(f.q)
  const unit=relative.divideScalar(speed)
  let nearest=Infinity
  scanIce(f.p,f.orbitTime,reach+19,(x,y,z,size)=>{
    for(let i=-1;i<=1;i++){
      const X=x+i*axis.x,Y=y+i*axis.y,Z=z+i*axis.z
      const projection=unit.x*X+unit.y*Y+unit.z*Z
      if(projection<=0)continue
      const delta=(5.8+size)**2+projection**2-X*X-Y*Y-Z*Z
      if(delta>=0)nearest=Math.min(nearest,projection-Math.sqrt(delta))
    }
  })
  return nearest<=reach?Math.max(0,nearest/speed):null
}

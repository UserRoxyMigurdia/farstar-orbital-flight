import {Vector3,Matrix4,Quaternion} from 'three'
import {prototypes} from './prototypes.js'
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

// The YX-12 needs separate coverage for its pressure nose, radiator fins,
// field assemblies and rear engine cluster. Offsets are along hull +Z, in m.
const standard={extent:10.8,lobes:[[-5,5.8],[0,5.8],[5,5.8]]}
const heavy={extent:27,lobes:[[-20.5,6.5],[-15,6.5],[-9,6.5],[-2,10.1],
  [3.5,10.1],[9,10.1],[14,10.1],[20.5,6.5]]}
const torch={extent:54,lobes:[[-44,10],[-32,8],[-22,5.5],[-13,5.5],[-4,5.5],[5,5.5],
  [15,12],[25,13],[36,11],[45,8]]}
const sail={extent:57,lobes:[[-18,5],[-10,4.5],[0,6.5],[9,4.5],[17,5]]}
const shapes={heavy,torch,sail,...prototypes}
const envelope=f=>shapes[f.hull]||standard

// Positions in the actual hull frame, including the retractable off-axis
// spars. Prepare once per scan, then sweep those same spheres for every rock.
function sections(f,shape){
  if(shape.sections)return shape.sections.map(([x,y,z,r])=>[V(x,y,z).applyQuaternion(f.q),r])
  const samples=shape.lobes.map(([z,r])=>[V(0,0,z).applyQuaternion(f.q),r])
  function add(count,a,y,z,r,side=0){
    for(let i=0;i<count;i++){
      const t=a+2*Math.PI*i/count
      const p=V(y*Math.sin(t)+side*Math.cos(t),y*Math.cos(t)-side*Math.sin(t),z)
      samples.push([p.applyQuaternion(f.q),r])
    }
  }
  if(shape===torch){
    add(3,.5,15.7,35,5.3)
    add(8,0,10.2,-44,4)
  }else if(shape===sail&&f.rig?.spread){
    const scale=.1+.9*f.rig.spread,a=Math.PI/4+.08
    for(let r=10;r<54;r+=8)add(4,a,r*scale,r*.16,4.8*scale)
    for(const k of [-1,1]){
      add(4,a,34*scale,k>0?-5:0,6.2*scale,k*17*scale)
      add(4,a,29*scale,k>0?-4:0,6.2*scale,k*8*scale)
    }
  }
  return samples
}

// First root of |x + u path|² = radius² on the closed segment. Use the
// conjugate root near touching to avoid subtracting two similar numbers.
function contactFraction(x,y,z,path,radius){
  const c=x*x+y*y+z*z-radius*radius
  if(c<=0)return 0
  const b=x*path.x+y*path.y+z*path.z
  if(b>=0)return Infinity
  const d=b*b-c*path.lengthSq()
  if(d<0)return Infinity
  return c/(Math.sqrt(d)-b)
}

// Clip to the thin slab first, then visit the subsegments in chronological
// order. Resolve the earliest swept contact in a subsegment, independent of
// scan order, even when both simulation samples lie well outside the ice.
export function iceImpact(f,prior,dt){
  if(f.body!=='saturn'||dt<=0)return false
  const shape=envelope(f)
  const t=f.orbitTime
  const a=prior.clone().add(w.radial),b=f.p.clone().add(w.radial)
  const ha=a.dot(polarAxis(w,t-dt)),hb=b.dot(polarAxis(w,t))
  const limit=maxRock+maxHeight+shape.extent
  if(Math.min(ha,hb)>limit||Math.max(ha,hb)<-limit)return false
  let enter=0,leave=1
  if(ha!==hb){
    const lo=(-limit-ha)/(hb-ha),hi=(limit-ha)/(hb-ha)
    enter=Math.max(0,Math.min(lo,hi))
    leave=Math.min(1,Math.max(lo,hi))
  }
  const middle=prior.clone().lerp(f.p,(enter+leave)/2)
  const motion=ringMotion({p:middle,orbitTime:t-dt*(1-(enter+leave)/2),v:f.v})
  const transit=f.p.distanceTo(prior)
  if(motion.radius<inner-limit-transit||motion.radius>outer+limit+transit)return false
  const ship=f.p.clone().sub(prior).divideScalar(dt)
  const distance=motion.relative.add(ship).sub(f.v).length()*dt*(leave-enter)
  const parts=Math.max(1,Math.ceil(distance/step))
  const span=(leave-enter)/parts
  const axis=V(0,0,1).applyQuaternion(f.q)
  const lobes=sections(f,shape)
  const point=V(),center=V(),relative=V(),path=V()
  const limitScan=distance*.5/parts+maxRock+shape.extent+.1
  let start,when,pole,best=Infinity
  function hit(x,y,z,size,id){
    // The ice block follows its own orbital radius and vertical oscillation.
    // Evaluate both derivatives at this segment midpoint in the gate frame.
    center.copy(point).add(w.radial)
    center.x+=x;center.y+=y;center.z+=z
    const r=Math.sqrt(center.lengthSq()-center.dot(pole)**2)
    const rate=circular(r)/r
    const vertical=maxHeight*random(id+4)**1.45*rate*Math.cos(rate*when+turn*random(id+5))
    relative.copy(pole).multiplyScalar(rate).sub(w.omega).cross(center)
      .addScaledVector(pole,vertical).negate().add(ship)
    path.copy(relative).multiplyScalar(dt*span)
    for(const [offset,radius] of lobes){
      const X=offset.x-x-.5*path.x
      const Y=offset.y-y-.5*path.y
      const Z=offset.z-z-.5*path.z
      const u=contactFraction(X,Y,Z,path,radius+size)
      if(u>1||u>=best)continue
      best=u
      const normal=V(X,Y,Z).addScaledVector(path,u)
      if(normal.lengthSq()<1e-14)normal.copy(relative).negate()
      if(!normal.lengthSq())normal.copy(axis)
      normal.normalize()
      const contact=offset.clone().addScaledVector(normal,-radius)
      f.impact={kind:'iceImpact',iceId:id,radius:size,normal,contact,
        fraction:start+span*u,velocity:relative.clone(),otherMass:910*4*Math.PI*size**3/3}
    }
  }
  for(let i=0;i<parts;i++){
    start=enter+span*i
    const u=start+span*.5
    when=t-dt*(1-u)
    pole=polarAxis(w,when)
    point.copy(prior).lerp(f.p,u)
    scanIce(point,when,limitScan,hit)
    if(best!==Infinity){
      // Anchor the replay at the contact, not kilometres beyond the ring.
      const remaining=dt*(1-f.impact.fraction)
      f.p.lerp(prior,1-f.impact.fraction)
      f.orbitTime-=remaining
      if(Number.isFinite(f.time))f.time-=remaining
      return true
    }
  }
  return false
}

// Visual warning only. Use the same hull sections as the collision sweep,
// linearised over the next few seconds in the local co-orbiting frame.
export function iceWarning(f){
  const {height,relative}=ringMotion(f)
  const speed=relative.length()
  if(speed<.05||speed>1000||Math.abs(height)>350)return null
  const shape=envelope(f)
  const reach=Math.min(300,5*speed)
  if(Math.abs(height)>reach+shape.extent+maxHeight+maxRock)return null
  const lobes=sections(f,shape)
  const path=relative.multiplyScalar(reach/speed)
  let nearest=Infinity
  scanIce(f.p,f.orbitTime,reach+shape.extent+maxRock,(x,y,z,size)=>{
    for(const [offset,radius] of lobes){
      const u=contactFraction(offset.x-x,offset.y-y,offset.z-z,path,radius+size)
      nearest=Math.min(nearest,u)
    }
  })
  return nearest<=1?nearest*reach/speed:null
}

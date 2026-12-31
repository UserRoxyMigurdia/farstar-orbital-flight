import {gateSite,seleneState} from './selene.js'
import {luna,lunarPose} from './lunar.js'
import {yardBounds,yardRovers} from './lunar-layout.js'
import {halfWidth,halfLength,roverHeight} from './rover-spec.js'
import {berthBounds,hullBoxes} from './lunar-berths.js'
import {Euler,Matrix4,Quaternion,Vector3} from 'three'
import {worlds} from './system.js'
import {earthMoon,frameRotation,targetMotion} from './solar.js'

const V=(...args)=>new Vector3(...args),Q=()=>new Quaternion()
const earth=worlds.earth,ground=earth.eq*1000
const basis=(x,y)=>Q().setFromRotationMatrix(new Matrix4().makeBasis(x,y,V().crossVectors(x,y)))

// Match the meridian and sidereal rotation in sky.js. The surface-to-space
// transform is the inverse of the shader's lookup, including the sign of spin.
const pole=V(0,1,0).applyQuaternion(Q().setFromEuler(new Euler(.6,.15,.25,'YXZ')).invert())
const spin=-.00007292
const equator=earth.up.clone().projectOnPlane(pole).normalize().applyAxisAngle(pole,-.86)
const radius=Math.cbrt(earth.mu/(spin*spin))
export const elevator={
  radius,anchorY:ground-radius,tipY:100e6-radius,cableX:3200*24/124,
  cableRadius:8,tipRadius:240,anchorRadius:150,dockY:52,dockZ:260
}

// Initial separation in metres along the orbit, across the plane and
// radially. Inclination provides cross-track separation without hovering.
function lowOrbit(along,across,height=0,track=false){
  const r=earth.distance+height
  const forward=V().crossVectors(earth.axis,earth.up)
  const axis=earth.axis.clone().applyAxisAngle(forward,across/r)
  const up=V().crossVectors(forward,axis).applyAxisAngle(axis,along/r)
  const x=track?V().crossVectors(axis,up):axis.clone().negate().applyAxisAngle(up,-1.2)
  return {axis,rate:Math.sqrt(earth.mu/r**3),radial:up.clone().multiplyScalar(r),orientation:basis(x,up)}
}
const geo={axis:pole,rate:spin,radial:equator.clone().multiplyScalar(radius),
  orientation:basis(V().crossVectors(equator,pole),equator)}
export const facilities=[
  {id:'shuangque',code:'A01-2',name:'双阙',kind:'太空电梯',span:3200,orbit:geo,eye:[.45,.51,1]},
  {id:'dieya',code:'A02-5',name:'叠崖',kind:'太空城市',span:2500,orbit:lowOrbit(21000,-7200),eye:[-.63,.37,1]},
  {id:'yangang',code:'A02-6',name:'Kivi',alias:'岩港',kind:'太空城市',span:3500,orbit:lowOrbit(-70000,22000,18000),eye:[-.54,.29,1]},
  {id:'chawan',code:'A03-3',name:'Ría',alias:'岔湾',kind:'环地长城',span:8000,orbit:lowOrbit(145000,31000,38000,true),eye:[.71,.92,-1]},
  {id:'qianfan',code:'A04-3',name:'千帆',kind:'月面超级船厂',span:42000,lunar:true,eye:[.19,.245,1]}
]
const index=new Map(facilities.map(site=>[site.id,site]))
export const facility=id=>id==='selene'?gateSite:index.get(id)

// A separate optically tracked body. Its centre is not the shipyard's
// surface beacon and it must never enter mesh or structure collision lists.
export const moonTarget={id:'moon',code:'LUNA',name:'月球',span:2*luna.radius}
export const earthTargets=[...facilities,moonTarget,gateSite]
export const earthTarget=id=>id==='moon'?moonTarget:facility(id)
const targetState=(id,t)=>id==='moon'?earthMoon(t):facilityState(id,t)

function state(site,t){
  if(site.lunarGate)return seleneState(t)
  if(site.lunar)return lunarPose(t)
  const {axis,rate,radial,orientation}=site.orbit
  const frame=Q().setFromAxisAngle(earth.axis,-earth.rate*t)
  const delta=Q().setFromAxisAngle(axis,rate*t).premultiply(frame)
  const omega=axis.clone().applyQuaternion(frame).multiplyScalar(rate).sub(earth.omega)
  const p=radial.clone().applyQuaternion(delta)
  const v=V().crossVectors(omega,p)
  return {p:p.sub(earth.radial),v,q:delta.multiply(orientation),omega}
}
export function facilityState(id,t){
  return state(facility(id),t)
}

// Optional fly-by. Cancel the rotating frame's velocity across the initial
// standoff to match the physical velocity of the target centre at release.
export function facilityApproach(id,t){
  if(id==='moon'){
    // Start above the rim, looking across the basin towards the shipyard.
    // Only this optional launch preset supplies a pose. Normal Moon
    // tracking and autopilot never change the player's position.
    const {p,v,q,omega}=lunarPose(t)
    const offset=V(-38200,10800,-69800)
    const view=Q().setFromRotationMatrix(new Matrix4().lookAt(offset,V(),V(0,1,0))).premultiply(q)
    offset.applyQuaternion(q)
    return {p:p.add(offset),v:v.add(V().crossVectors(omega,offset)),q:view}
  }
  const site=facility(id),{p,v,q}=state(site,t)
  const offset=V(...site.eye).setLength(site.lunar?6100:site.lunarGate?11000:site.span*1.65)
  const view=Q().setFromRotationMatrix(new Matrix4().lookAt(offset,V(),V(0,1,0))).premultiply(q)
  offset.applyQuaternion(q)
  return {p:p.add(offset),v:v.sub(V().crossVectors(earth.omega,offset)),q:view}
}

// As in targetMotion(), relative means inertial ship minus target velocity,
// expressed on the pilot's current axes. p is in those axes' rotating frame.
export function facilityMotion(f,id){
  const t=f.orbitTime,{p,v}=targetState(id,t)
  if(f.body==='earth'){
    const relative=f.v.clone().sub(v).add(V().crossVectors(earth.omega,f.p.clone().sub(p)))
    return {p,relative}
  }
  const home=targetMotion(f,'earth')
  const rotate=frameRotation(f.body,t).invert().multiply(frameRotation('earth',t))
  p.add(earth.radial)
  v.add(V().crossVectors(earth.omega,p))
  home.p.add(p.applyQuaternion(rotate))
  home.relative.sub(v.applyQuaternion(rotate))
  return home
}

export function facilityVisible(f,id,offset=null,position=null){
  if(f.body==='hole')return false
  const r=(position?.clone()||targetState(id,f.orbitTime).p).add(earth.radial)
  const eye=f.body==='earth'?f.p.clone().add(earth.radial):targetMotion(f,'earth').p.negate()
  if(offset)eye.add(offset)
  if(f.body!=='earth')eye.applyQuaternion(frameRotation(f.body,f.orbitTime)).applyQuaternion(frameRotation('earth',f.orbitTime).invert())
  if(id==='selene'){
    const from=r.clone().sub(earth.radial).sub(earthMoon(f.orbitTime).p)
    const ray=eye.clone().sub(r)
    const k=Math.max(0,Math.min(1,-from.dot(ray)/(ray.lengthSq()||1)))
    if(from.addScaledVector(ray,k).lengthSq()<luna.radius**2)return false
  }
  if(id==='qianfan'){
    const {center}=lunarPose(f.orbitTime)
    if(eye.clone().sub(r).dot(r.clone().sub(earth.radial).sub(center)) < -luna.radius*2400)return false
  }
  const line=eye.sub(r)
  const t=Math.max(0,Math.min(1,-r.dot(line)/(line.lengthSq()||1)))
  return r.addScaledVector(line,t).lengthSq()>=ground*ground
}

// A few structural volumes in the builders' own coordinates. Use the same
// bounding-box centring and uniform span scale as the rendered meshes, without
// building any scene geometry in the simulation worker.
const hulls=new Map()
function hull(id,length,cx=0,cy=0,cz=0){
  const scale=facility(id).span/length,parts=[]
  hulls.set(id,parts)
  return (x,y,z,w,h,d)=>parts.push({
    center:V(x-cx,y-cy,z-cz).multiplyScalar(scale),half:V(w,h,d).multiplyScalar(scale*.5)
  })
}
const tower=hull('shuangque',124)
const city=hull('dieya',147.065,1,6.4675,-1.069)
const rock=hull('yangang',126.952,2.589,4.9675)
const fork=hull('chawan',136.017,5.009,12.077)
hulls.set('qianfan',[...yardBounds,...berthBounds].map(({x,z,halfX,halfZ,height,base=0,hull})=>({
  hull,center:V(x,(base+height)/2,z),half:V(halfX,(height-base)/2,halfZ)
})))
// Parked vehicles can leave the charger. Use their current footprint
// instead of leaving an invisible collision box in the empty stall.
function vehicles(f){
  return (f.parkedRovers??yardRovers).map(({x,y,z,yaw})=>{
    const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
    return {center:V(x,y+roverHeight/2,z),half:V(halfWidth*c+halfLength*s,roverHeight/2,halfLength*c+halfWidth*s)}
  })
}
// A long hull can pass above a rover, or lift off with one parked beside
// its foot. Only refine broad contacts, reusing the parked fleet's boxes.
function vehicleHit(cars,f,orientation,a,b,pad){
  const broad=sweep(cars,a,b,pad)
  const boxes=hullBoxes[f.hull]
  if(!broad||!boxes)return broad
  const q=orientation.clone().invert().multiply(f.q)
  const rotation=new Matrix4().makeRotationFromQuaternion(q)
  rotation.elements=rotation.elements.map(Math.abs)
  const expanded=[]
  for(const {offset,extent} of boxes){
    const centre=offset.clone().applyQuaternion(q),size=extent.clone().applyMatrix4(rotation)
    for(const {center,half} of cars)expanded.push({center:center.clone().sub(centre),half:half.clone().add(size)})
  }
  return sweep(expanded,a,b,0)
}
tower(0,2,0,46,8,11)
city(0,0,0,18,105,14)
rock(0,0,0,75,34,54)
rock(-7,45,-1,53,2,18)
fork(-10,1,0,24,9,24)
fork(-14,12,0,9,24,16)
fork(22,-1,0,57,4,7)
for(const s of [-1,1]){
  tower(s*24,s*7,0,15,69,14)
  tower(0,s*14,0,43,3,4)
  tower(s*24,0,0,5.2,124,5.2)
  city(s*11.5,-3,-14,17,83,1)
  rock(0,20*s,0,83,18,57)
  rock(0,31*s,0,54,15,37)
  rock(46*s,-1,0,25,15,17)
  rock(8*s,0,35*s,9,8,24)
  fork(-32,0,18*s,34,8,11)
  for(const k of [-1,1]){
    tower(s*42,s*7+k*12,0,6,20,12)
    fork(-32+k*10,0,32*s,17,5,21)
  }
  for(let x=-62;x<64;x+=7){
    const mid=x+3.5,t=Math.max(0,mid+18)/80
    fork(mid,3-mid*mid*.0019,s*(4.9+32*t*t),7,6,7+5*t)
  }
  fork(64,-4,s*38,10,8,11)
}
for(const [x,y,w,d] of [[-15,-41,14,17],[19,-33,22,25],[-23,-19,30,28],[19,-11,22,21],
  [-20.5,4,25,25],[24,14,32,30],[-18,27,20,20],[17,36,18,21]])city(x,y,0,w,12,d)


// The lower tethers converge at the ground anchor. Store the tiny dx/dy
// slope rather than widening their volumes across the whole 35,000 km run.
const lift=hulls.get('shuangque')
const {anchorY,tipY,tipRadius,anchorRadius,cableX,cableRadius}=elevator
const portY=facility('shuangque').span/2
// The three B-series stops cantilever off the ascending strand. Route
// the struts outside the 92 m wide car, with the buildings clear of both
// descending and ascending lanes. No additional docking targets.
export const tetherStops=[
  {code:'B02-2',name:'三岬',height:400e3,half:[71.3,48.5,66.8]},
  {code:'B03-3',name:'折枝',height:2e6,half:[61.9,69,61]},
  {code:'B04-3',name:'栖桥',height:10e6,half:[49.4,57,67.3]}
].map(stop=>({...stop,x:cableX*stop.height/(-portY-anchorY),z:-178}))
for(const {x,height,z,half} of tetherStops){
  const y=anchorY+height
  lift.push({center:V(x,y,z),half:V(...half)})
  lift.push({center:V(x+60,y,-74),half:V(5,5,87)})
  lift.push({center:V(x+30,y,12),half:V(35,5,5)})
  lift.push({center:V(x+30,y,-149),half:V(35,5,5)})
}
// Central pressure hub and opposed transfer collars.
lift.push({center:V(26,52,0),half:V(168,168,181)})
lift.push({center:V(0,elevator.dockY,0),half:V(18,18,elevator.dockZ)})
lift.push({center:V(0,anchorY,0),half:V().setScalar(anchorRadius)})
for(const x of [-cableX,cableX]){
  lift.push({center:V(x,tipY,0),half:V().setScalar(tipRadius)})
  lift.push({center:V(x,tipY+tipRadius*1.31,0),half:V(tipRadius,112,40)})
  const lower=(-portY-anchorY)/2,upper=(tipY-portY)/2
  lift.push({center:V(x/2,anchorY+lower,0),half:V(cableRadius,lower,cableRadius),slope:x/(2*lower)})
  lift.push({center:V(x,portY+upper,0),half:V(cableRadius,upper,cableRadius)})
}

// Slab intersection, expanded by the spacecraft clearance radius. Return the
// earliest contact (even if both samples are far outside the structure).
function sweep(parts,start,end,pad,candidates,flown){
  let first=null
  const delta=end.clone().sub(start),a=V(),d=V()
  next:for(const part of parts){
    if(part.hull&&part.hull===flown)continue
    const {center,half,slope}=part
    a.subVectors(start,center)
    d.copy(delta)
    if(slope){a.x-=slope*a.y;d.x-=slope*d.y}
    let enter=0,exit=first?.fraction??1,face
    for(const k of ['x','y','z']){
      const r=half[k]+pad
      if(Math.abs(d[k])<1e-10){
        if(Math.abs(a[k])>r)continue next
        continue
      }
      const t0=(-r-a[k])/d[k],t1=(r-a[k])/d[k]
      const near=Math.min(t0,t1)
      if(near>=enter){enter=near;face=k}
      exit=Math.min(exit,Math.max(t0,t1))
      if(enter>exit)continue next
    }
    if(candidates){candidates.push(part);continue}
    const normal=V()
    if(face)normal[face]=-Math.sign(d[face])
    else normal.copy(delta).negate().normalize()
    if(!normal.lengthSq())normal.set(0,0,1)
    first={fraction:enter,normal}
  }
  return first
}

export function hitFacility(f,prior,dt){
  if(f.body!=='earth')return null
  const t=f.orbitTime,pad=f.contactRadius??8,travel=f.p.distanceTo(prior)
  const r=f.p.clone().add(earth.radial)
  let first=null
  for(const site of facilities){
    const geoPort=site.orbit===geo
    const reach=site.span+travel+pad
    if(site.lunar){
      if(Math.abs(r.length()-luna.distance)>luna.radius+reach)continue
    }else if(!geoPort&&Math.abs(r.length()-site.orbit.radial.length())>reach)continue
    const end=state(site,t)
    if(!geoPort&&end.p.distanceTo(f.p)>reach+end.v.length()*dt)continue
    const b=f.p.clone().sub(end.p).applyQuaternion(end.q.clone().invert())
    if(geoPort&&Math.hypot(b.x,b.z)>reach+r.length()*(earth.rate-spin)*dt)continue
    const start=state(site,t-dt)
    const a=prior.clone().sub(start.p).applyQuaternion(start.q.clone().invert())
    const candidates=f.variant?.hover?[]:null
    let hit=sweep(hulls.get(site.id),a,b,pad,candidates,f.hull)
    if(site.lunar){
      const cars=vehicles(f)
      if(candidates)sweep(cars,a,b,pad,candidates)
      else{
        const carHit=vehicleHit(cars,f,end.q,a,b,pad)
        if(carHit&&(!hit||carHit.fraction<hit.fraction))hit=carHit
      }
    }
    if(candidates?.length){
      // The whole-hull radius of a tall parked ship overlaps even the
      // rovers beside the pad. Refine broad hits with the actual sections.
      const q=end.q.clone().invert().multiply(f.q)
      const point=V(),from=V(),to=V()
      for(const [x,y,z,r] of f.variant.sections){
        point.set(x,y,z).applyQuaternion(q)
        const section=sweep(candidates,from.addVectors(a,point),to.addVectors(b,point),r)
        if(section&&(!hit||section.fraction<hit.fraction))hit=section
      }
    }
    if(!hit||first&&hit.fraction>=first.fraction)continue
    const {fraction,normal}=hit
    const contact=state(site,t-dt*(1-fraction))
    normal.applyQuaternion(contact.q)
    const arm=prior.clone().lerp(f.p,fraction).sub(contact.p)
    const velocity=f.v.clone().sub(contact.v).sub(V().crossVectors(contact.omega,arm))
    first={id:site.id,kind:'facilityImpact',normal,velocity,fraction,otherMass:Infinity}
  }
  return first
}

// Eight-second lookahead for accelerated preparation. Predict in the local
// frame of the hardware, allowing for gravity and turning of the axes. This
// also checks the cable at the pilot's altitude, millions of metres from GEO.
export function facilityHazard(f,seconds=8){
  if(f.body!=='earth')return null
  for(const site of facilities){
    const {p,v,q,omega}=state(site,f.orbitTime)
    const arm=f.p.clone().sub(p)
    const relative=f.v.clone().sub(v).sub(V().crossVectors(omega,arm))
    const travel=relative.length()*seconds
    const pad=(f.contactRadius??8)+250+seconds*(5*seconds+Math.abs(site.orbit?.rate??luna.speed)*travel)
    if(site.orbit!==geo&&arm.length()>site.span+travel+pad)continue
    const start=arm.applyQuaternion(q.invert())
    if(site.orbit===geo&&Math.hypot(start.x,start.z)>site.span+travel+pad)continue
    const end=relative.applyQuaternion(q).multiplyScalar(seconds).add(start)
    if(sweep(hulls.get(site.id),start,end,pad,null,f.hull)||
      site.lunar&&sweep(vehicles(f),start,end,pad))return site
  }
  return null
}

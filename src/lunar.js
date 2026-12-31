import {Matrix4,Quaternion,Vector3} from 'three'
import {earthMoon,moonOrbit,sunDirection} from './solar.js'
import {worlds} from './system.js'
import {fade,lunarRelief,peakLimit} from './lunar-relief.js'
import {apronRadius,yardRadius,yardGround} from './lunar-layout.js'

const V=(...a)=>new Vector3(...a),Q=()=>new Quaternion()
const cross=(a,b)=>V().crossVectors(a,b)
const earth=worlds.earth
export const luna=moonOrbit('earth')
const axis=cross(luna.x,luna.y).normalize()
// Synchronous rotation. The equatorial near side looks towards Earth.
// Offset the site towards the sunlit limb at the starting epoch.
const inward=luna.x.clone().negate()
const east=sunDirection('earth',0).projectOnPlane(inward).normalize()
const up=inward.clone().multiplyScalar(Math.cos(.96)).addScaledVector(east,Math.sin(.96))
const back=east.projectOnPlane(up).normalize().applyAxisAngle(up,.53)
const basis=Q().setFromRotationMatrix(new Matrix4().makeBasis(cross(up,back),up,back))
export function lunarRotation(t){
  const frame=Q().setFromAxisAngle(earth.axis,-earth.rate*t)
  return frame.multiply(Q().setFromAxisAngle(axis,luna.speed*t)).multiply(basis)
}
export function lunarPose(t){
  const {p:center,v:velocity}=earthMoon(t)
  const q=lunarRotation(t)
  const omega=axis.clone().applyAxisAngle(earth.axis,-earth.rate*t).multiplyScalar(luna.speed).sub(earth.omega)
  const offset=V(0,luna.radius,0).applyQuaternion(q)
  const p=center.clone().add(offset),v=velocity.clone().add(cross(omega,offset))
  return {center,velocity,p,v,q,omega}
}

// Coordinates here are relative to the centre of the Moon, in metres.
// Use the actual graded triangles at Qianfan. The last kilometre of its
// shelf blends into radial heights, exactly as the visible regolith does.
export function terrainClearance(x,y,z){
  const r=Math.sqrt(x*x+y*y+z*z),d2=x*x+z*z
  const apron=y>0&&d2<yardRadius**2
  const mix=apron?fade(yardRadius-1100,yardRadius,Math.sqrt(d2)):1
  const graded=apron?y-luna.radius-yardGround(x,z):0
  if(mix===0)return graded
  const scale=luna.radius/(r||1)
  const polar=r-luna.radius-lunarRelief(x*scale,y*scale,z*scale)
  return graded+(polar-graded)*mix
}

export function cameraClearance(s,offset){
  const eye=offset.clone().applyQuaternion(s.pose.q.clone().invert()).add(s.local)
  return terrainClearance(eye.x,eye.y+luna.radius,eye.z)
}

// Clearance to the extended skids, in metres, along the ship's local Y.
const heights={heavy:12.3,tower:71,cargo:14.9,halo:36.5,torch:20,sail:8.1,keel:8,falcon:3,transport:4}
export const skidHeight=f=>heights[f.hull]??6
export function lunarState(f,t=f.orbitTime,pose=lunarPose(t)){
  const {center,velocity,q,omega,p}=pose
  const arm=f.p.clone().sub(center)
  const up=arm.clone().normalize()
  const local=f.p.clone().sub(p).applyQuaternion(q.clone().invert())
  const range=Math.hypot(local.x,local.z)
  const near=range<yardRadius&&local.y>-luna.radius
  const altitude=terrainClearance(local.x,local.y+luna.radius,local.z)
  const v=f.v.clone().sub(velocity).sub(cross(omega,arm))
  const vertical=v.dot(up),slide=Math.sqrt(Math.max(0,v.lengthSq()-vertical*vertical))
  const level=V(0,1,0).applyQuaternion(f.q).dot(up)
  return {pose,local,up,v,altitude,vertical,slide,level,height:altitude-skidHeight(f),pad:near&&range<apronRadius}
}
export function nearMoon(f,margin=200000){
  if(f.body!=='earth')return false
  const r=f.p.clone().add(earth.radial)
  return Math.abs(r.length()-luna.distance)<luna.radius+margin&&
    f.p.distanceToSquared(earthMoon(f.orbitTime).p)<(luna.radius+margin)**2
}

export function support(f){
  const {offset,orientation}=f.landed
  const {center,velocity,q,omega}=lunarPose(f.orbitTime)
  const arm=offset.clone().applyQuaternion(q)
  f.p.copy(arm).add(center)
  f.v.copy(velocity).add(cross(omega,arm))
  f.q.copy(q).multiply(orientation)
  f.spin.copy(omega).applyQuaternion(f.q.clone().invert())
  f.syncAngles()
  f.burn.setScalar(0)
  f.power=f.helm.acceleration=0
}

// March in the body frame. A fast grazing path may cross a rim and return
// to clear space between physics ticks without ever reaching mean radius.
function firstContact(from,to,skid){
  const d=to.clone().sub(from),length=d.length()
  if(!length)return null
  d.divideScalar(length)
  const t=Math.max(0,Math.min(length,-from.dot(d)))
  if(from.clone().addScaledVector(d,t).length()>luna.radius+peakLimit+skid)return null
  const gap=u=>terrainClearance(from.x+d.x*u,from.y+d.y*u,from.z+d.z*u)-skid
  let lo=0,hi=0
  while(true){
    const h=gap(hi)
    if(h<=0){
      for(let i=0;i<22&&hi-lo>.001;i++){
        const mid=(lo+hi)/2
        if(gap(mid)>0)lo=mid
        else hi=mid
      }
      return from.addScaledVector(d,hi)
    }
    if(hi>=length)return null
    lo=hi
    hi=Math.min(length,hi+Math.max(1,h*.44))
  }
}

const gradeLimit=.93
function surfaceNormal(f,offset){
  // A footpad-sized baseline rejects a steep wall even if descent speed
  // relative to the local vertical is small.
  const {x,y,z}=offset,b=Math.max(2,skidHeight(f)*.48)
  return V(
    terrainClearance(x+b,y,z)-terrainClearance(x-b,y,z),
    terrainClearance(x,y+b,z)-terrainClearance(x,y-b,z),
    terrainClearance(x,y,z+b)-terrainClearance(x,y,z-b)
  ).normalize()
}

export function steepGround(f,s){
  const point=s.local.clone()
  point.y+=luna.radius
  point.setLength(point.length()-s.height)
  return surfaceNormal(f,point).dot(point.normalize())<gradeLimit
}

export function touchMoon(f,prior,dt){
  if(!nearMoon(f,f.p.distanceTo(prior)+peakLimit+400))return false
  const s=lunarState(f),{up,v,pose}=s
  const len=v.length()*dt
  if(s.height>0&&(len<1||s.height>len*2))return false
  const inverse=pose.q.clone().invert()
  const offset=s.local.clone()
  offset.y+=luna.radius
  if(len>=1){
    const prev=lunarPose(f.orbitTime-dt)
    const start=prior.clone().sub(prev.center).applyQuaternion(prev.q.invert())
    const contact=firstContact(start,offset,skidHeight(f))
    if(!contact&&s.height>0)return false
    if(contact){
      offset.copy(contact)
      f.p.copy(contact).applyQuaternion(pose.q).add(pose.center)
      up.copy(contact).normalize().applyQuaternion(pose.q)
    }
  }
  const normal=surfaceNormal(f,offset).applyQuaternion(pose.q)
  if(s.vertical < -4||s.slide>3||s.level<.94||f.rig?.spread>.02||f.spin.length()>.28||len>=1||normal.dot(up)<gradeLimit){
    f.impact={kind:'moonImpact',normal,velocity:v,otherMass:Infinity}
    f.result='moonImpact'
    return true
  }
  f.cancelAutopilot()
  f.cancelAlign()
  if(f.heavy&&(f.cruise||f.helm.preparing))f.helm.disarm(f)
  f.cruise=f.fastPrep=false
  f.helm.clear()
  // The undercarriage absorbs the small impulse, then static contact
  // follows the rotating surface. The ship still advances in orbit time.
  const localUp=offset.clone().normalize()
  for(let i=0;i<3;i++){
    const h=terrainClearance(offset.x,offset.y,offset.z)-skidHeight(f)
    if(Math.abs(h)<1e-6)break
    offset.addScaledVector(localUp,-h)
  }
  const level=Q().setFromUnitVectors(V(0,1,0).applyQuaternion(f.q),normal)
  f.landed={offset,orientation:inverse.multiply(level).multiply(f.q),pad:s.pad}
  support(f)
  f.notify(s.pad?'已降落千帆　停机坪锁定':'月面着陆　发动机关闭')
  return false
}

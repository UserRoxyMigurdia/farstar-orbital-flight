import {tides} from './blackhole.js'
import {Vector3, Quaternion, Euler} from 'three'
import {Logbook} from './research.js'
import {receive,notice} from './instruments.js'
import {Survey,sites} from './survey.js'
import {worlds,isOuterPort,hitsOutrigger} from './system.js'
const V=(...args)=>new Vector3(...args)
export const earthRadius=6371000, mu=3.986004418e14, radius=earthRadius+420000
export const up=V(.245,.962,.039).normalize(), radial=up.clone().multiplyScalar(radius)
const tangent=V(0,0,-1).projectOnPlane(up).normalize()
export const rate=Math.sqrt(mu/(radius**3))
export const axis=V().crossVectors(up,tangent).normalize(), omega=axis.clone().multiplyScalar(rate)
const dryMass=10600, initialFuel=2400, exhaustSpeed=4340
const normAngle=v=>Math.atan2(Math.sin(v),Math.cos(v))
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export const gateCenter=V(-551,-18,584)
// The local gate plane, including its physical collision surface.
export const gateAxis=V(-.054,.24,1).normalize()
export const zero=V(),exitAxis=V(0,0,1)
export const portalRadius=114
export const passageSeconds=5.8
export const earthExit=gateCenter.clone().setLength(gateCenter.length()-225)
export const stationFrame={depth:442,roll:-.232,tilt:.421}
// State is in the rotating frame of the station's circular reference orbit.
// Exact central-gravity difference, centrifugal and Coriolis terms, in SI units.
function drift(p,v,world){
  const {radial,omega,rate,mu}=world
  const r=p.clone().add(radial)
  return r.multiplyScalar(-mu/r.length()**3).addScaledVector(radial,rate*rate)
    .addScaledVector(V().crossVectors(omega,v),-2)
    .sub(V().crossVectors(omega,V().crossVectors(omega,p)))
}
export const stepSize=1/120
// Conservative collision volumes expanded to allow for the spacecraft's wingspan.
function stationImpact(p,t){
  if(p.z>14 || p.z< -840)return false
  const c=Math.cos(.213),s=Math.sin(.213)
  const x=Math.abs(c*p.x-s*p.y),y=Math.abs(s*p.x+c*p.y)
  const r=Math.hypot(x,y)
  if(r<16 && p.z<=4&&p.z>-75)return true
  if(r<25 && p.z< -43 && p.z>-468)return true
  if(y<13&&x<133&&Math.abs(p.z+86)<14)return true
  if(x>58&&x<137&&y<57&&Math.abs(p.z+86-(s*p.x+c*p.y)*.212)<9)return true
  const {depth,roll,tilt}=stationFrame
  const X=p.x*Math.cos(roll)+p.y*Math.sin(roll)
  const Y=-p.x*Math.sin(roll)+p.y*Math.cos(roll)
  const Z=p.z+depth
  const h=Y*Math.cos(tilt)+Z*Math.sin(tilt)
  const longitudinal=Z*Math.cos(tilt)-Y*Math.sin(tilt)
  const rho=Math.hypot(X,longitudinal)
  if(rho<58&&Math.abs(h)<229)return true
  if(rho<76&&(Math.abs(h-41)<32||Math.abs(h+60)<32))return true
  if(rho<31&&Math.abs(h)<340)return true
  if(rho<93&&Math.abs(h-177)<21)return true
  // Fixed photovoltaic wings and lower heat exchangers, in hub coordinates.
  if(Math.abs(longitudinal)<14){
    if(Math.abs(X)<215&&Math.abs(h-225)<14)return true
    if(Math.abs(X)>75&&Math.abs(X)<219&&Math.abs(h-225)<85)return true
  }
  if(Math.abs(longitudinal)<14&&Math.abs(X)<128&&Math.abs(h+212)<40)return true
  if(Math.abs(rho-333)<35&&Math.abs(h-41)<31)return true
  if(Math.abs(rho-254)<33&&Math.abs(h+60)<30)return true
  const bearing=Math.atan2(longitudinal,X)
  const spoke=spin=>rho*Math.abs(Math.sin(4*(bearing+spin)))<68
  if(rho<345&&Math.abs(h-41)<18&&spoke(.018*t))return true
  if(rho<261&&Math.abs(h+60)<18&&spoke(-.022*t+.24))return true
  return false
}
export class Flight{
  constructor(book=new Logbook()){this.book=book;this.reset()}
  reset(){
    this.p=V(0,0,1500)
    this.v=V()
    this.roll=this.yaw=this.pitch=this.aimYaw=this.aimPitch=this.aimRoll=0
    this.q=new Quaternion()
    this.fuel=initialFuel
    this.time=0
    this.orbitTime=0
    this.started=false
    this.result=''
    this.power=0
    this.burn=V()
    this.spin=V()
    this.maxSpeed=0
    this.body='earth'
    this.destination='hole'
    this.visited=new Set([this.body])
    this.mark='gate'
    this.link=0
    this.firstFix=null
    this.transits=0
    this.departure=null
    this.arrival=0
    this.field=0
    this.survey=new Survey()
    this.message=''
    this.messageUntil=0
    this.sortie=new Set()
  }
  notify(message){
    this.message=message
    this.messageUntil=this.orbitTime+6
  }
  record(id,detail){
    this.book.add(id,this.time,detail)
    this.sortie.add(id)
    this.notify(notice(id))
  }
  get deep(){return this.body==='hole'}
  get planetary(){return isOuterPort(this.body)}
  get world(){return worlds[this.body]}
  get gate(){return this.deep?zero:this.planetary?this.world.gate:gateCenter}
  get normal(){return this.body==='earth'?gateAxis:exitAxis}
  get aperture(){return portalRadius*this.world.scale}
  get passageTime(){return this.arrival>0?(1-this.arrival)*passageSeconds:(this.field-1)*.72}
  get target(){
    switch(this.mark){
      case 'gate':return this.gate
      case 'probe':return this.world.site
      case 'relay':return sites[1]
      case 'axis':return sites[2]
      case 'wreck':return sites[3]
      default:return zero
    }
  }
  get distance(){return this.p.distanceTo(this.target)}
  get deltaV(){return exhaustSpeed*Math.log1p(this.fuel/dryMass)}
  get fuelPercent(){return 100*this.fuel/initialFuel}
  get speed(){return this.v.length()}
  get altitude(){return this.deep?null:this.p.clone().add(this.world.radial).length()/1000-this.world.eq}
  get closing(){return (this.target.dot(this.v)-this.p.dot(this.v))/Math.max(.001,this.distance)}
  get localSpeed(){return this.v.clone().applyQuaternion(this.q.clone().invert())}
  get stopDistance(){
    // Estimate for a full S firing with prograde aligned to the nose.
    const z=Math.max(0,-this.localSpeed.z)
    return z*z*(dryMass+this.fuel)/130000
  }
  get orbitalSpeed(){return this.deep?null:V().crossVectors(this.world.omega,this.p.clone().add(this.world.radial)).add(this.v).length()/1000}
  get intercept(){
    const normal=this.normal,offset=this.p.clone().sub(this.gate)
    const t=-offset.dot(normal)/this.v.dot(normal)
    if(!Number.isFinite(t)||t<=0)return null
    const radius=offset.addScaledVector(this.v,t).length()
    return {t,radius,clear:radius<this.aperture-11}
  }
  setRoute(id){
    if(!Object.hasOwn(worlds,id)||id===this.body||this.arrival||this.result)return false
    this.destination=id
    return this.designate('gate')
  }
  designate(mark){
    if(this.arrival||this.result)return false
    const options=this.deep?['gate','relay','axis','wreck']:this.planetary?['gate','probe']:['gate','probe','port']
    if(!options.includes(mark))return false
    if(this.mark!==mark){
      this.mark=mark
      this.link=0
      this.survey.sample=null
    }
    return true
  }
  steer(x,y,roll=0){
    if(this.arrival||this.result)return
    this.aimYaw=normAngle(this.aimYaw-x)
    this.aimPitch=clamp(this.aimPitch+y,-1.56,1.56)
    this.aimRoll=normAngle(this.aimRoll+roll)
    this.started=true
  }
  undock(){
    if(this.result!=='docked')return false
    this.result=''
    this.fuel=initialFuel
    this.v.setScalar(0)
    this.mark='gate'
    this.link=0
    this.notify('天枢　·　补给完成　请用反推离开对接口')
    return true
  }
  cross(){
    const inverse=this.q.clone().invert()
    const frame=normal=>new Quaternion().setFromUnitVectors(exitAxis,normal)
    const entry=frame(this.normal)
    const rear=this.v.dot(this.normal)>0
    this.departure={
      body:this.body,
      center:this.gate.clone().sub(this.p).applyQuaternion(inverse),
      motion:this.v.clone().applyQuaternion(inverse),
      rotation:inverse.multiply(entry.clone())
    }
    this.body=this.destination
    this.destination=this.body==='earth'?'hole':'earth'
    this.visited.add(this.body)
    this.mark=this.deep?'relay':this.planetary?'probe':'port'
    this.firstFix=null
    this.link=0
    this.survey.sample=null
    this.transits++
    this.arrival=1
    this.field=0
    this.messageUntil=0
    if(this.deep)this.p.set(0,0,-233)
    else this.p.copy(this.planetary?this.world.exit:earthExit)
    // Rigid rotation between aperture frames. Crossing from the far side
    // reverses the frame, never the pilot's drift relative to the hull.
    const transform=frame(this.normal)
    if(rear)transform.multiply(new Quaternion().setFromAxisAngle(V(0,1,0),Math.PI))
    transform.multiply(entry.invert())
    this.v.applyQuaternion(transform)
    this.q.premultiply(transform)
    const a=new Euler().setFromQuaternion(this.q,'YXZ')
    this.yaw=this.aimYaw=a.y
    this.pitch=this.aimPitch=a.x
    this.roll=this.aimRoll=a.z
    this.spin.setScalar(0)
    this.burn.setScalar(0);this.power=0
  }
  advance(keys,dt=stepSize){
    if(this.result)return
    this.orbitTime+=dt
    if(!this.started)return
    this.time+=dt
    if(this.arrival){
      // Traversal is spent inside the tunnel. No blind burns or collisions.
      this.arrival=Math.max(0,this.arrival-dt/passageSeconds)
      return
    }
    const k=code=>keys.has(code)?1:0
    const dx=k('KeyD')-k('KeyA'), dy=k('KeyE')-k('KeyQ'), dz=k('KeyS')-k('KeyW')
    const turn=k('ArrowRight')-k('ArrowLeft'),rise=k('ArrowUp')-k('ArrowDown'),bank=k('Comma')-k('Period')
    const fine=k('KeyZ')!==0,boost=!fine&&(k('ShiftLeft')||k('ShiftRight'))
    const throttle=fine?.15:1
    if(turn||rise||bank)this.steer(turn*.96*dt*throttle,rise*.8*dt*throttle,bank*.88*dt*throttle)
    // Damped attitude response to pilot commands only. No target information
    // is used for attitude, translational thrust, or time progression.
    const track=(i,err,limit)=>{
      this.spin[i]+=clamp(64*err-16*this.spin[i],-9,9)*dt
      this.spin[i]=clamp(this.spin[i],-limit,limit)
      return this.spin[i]*dt
    }
    this.yaw=normAngle(this.yaw+track('y',normAngle(this.aimYaw-this.yaw),1.4))
    this.pitch+=track('x',this.aimPitch-this.pitch,1.15)
    this.roll=normAngle(this.roll+track('z',normAngle(this.aimRoll-this.roll),1.7))
    this.q.setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ'))
    const acceleration=this.deep?tides:drift
    const gravity=acceleration(this.p,this.v,this.world)
    const mass=dryMass+this.fuel
    const lateral=boost?78000:44000
    const jet=dz>0?(boost?108000:65000):(boost?169000:91000)
    const local=V(dx*lateral,dy*lateral,dz*jet).multiplyScalar(throttle)
    const force=local.clone().applyQuaternion(this.q)
    const flow=local.manhattanLength()
    const scale=flow>0?Math.min(1,this.fuel*exhaustSpeed/(flow*dt)):1
    force.multiplyScalar(scale)
    const spent=scale*flow*dt/exhaustSpeed
    this.fuel=Math.max(0,this.fuel-spent)
    this.burn.copy(local).multiplyScalar(scale/91000)
    this.power=force.length()/91000
    const a=force.multiplyScalar(1/(mass-spent*.5))
    const first=gravity.add(a)
    const midP=this.p.clone().addScaledVector(this.v,dt*.5)
    const midV=this.v.clone().addScaledVector(first,dt*.5)
    const axial=this.p.clone().sub(this.gate).dot(this.normal)
    this.p.addScaledVector(midV,dt)
    this.v.addScaledVector(acceleration(midP,midV,this.world).add(a),dt)
    this.maxSpeed=Math.max(this.maxSpeed,this.speed)
    const delta=this.p.clone().sub(this.gate),z=delta.dot(this.normal)
    const rho=delta.addScaledVector(this.normal,-z).length()
    // Predict the intersection so flying alongside the frame or holding
    // position near it cannot trigger the optical passage.
    const axialSpeed=this.v.dot(this.normal)
    const eta=-z/axialSpeed
    const lead=.72
    const bound=this.aperture-11
    const hit=eta>0&&eta<lead&&delta.addScaledVector(this.v,eta).addScaledVector(this.normal,z).length()<bound
    this.field=hit?1-eta/lead:0
    if(rho<bound&&((axial>0&&z<=0)||(axial<0&&z>=0))){
      this.cross();return
    }
    receive(this,dt,keys.has('Space'))
    const contact=this.deep?this.survey.impact(this.p):this.p.distanceTo(this.world.site)<this.world.span*.5+8
    if(contact)this.result='contactImpact'
    else if(this.planetary&&Math.abs(z)<35&&rho>135*this.world.scale&&rho<240*this.world.scale&&hitsOutrigger(this.body,this.p.clone().sub(this.gate)))this.result='gateImpact'
    else if(Math.abs(z)<22*this.world.scale && rho>=bound && rho<155*this.world.scale)this.result='gateImpact'
    else if(this.body==='earth'&&(this.p.length()<12 || stationImpact(this.p,this.orbitTime)))this.result='impact'
    else if(this.fuel<.001)this.result='fuel'
    else if(this.p.length()>12000)this.result='away'
    if(this.result){this.burn.setScalar(0);this.power=0;this.spin.setScalar(0)}
  }
}

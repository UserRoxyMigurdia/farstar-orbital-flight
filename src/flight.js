import {Vector3, Quaternion, Euler} from 'three'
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
// Both ends of the gate co-orbit with their local reference frames. Near the
// massive companion the vehicle is in free fall. Only differential gravity
// affects its local motion. The optical model uses the same orbital radius.
export const holeOrbit=15.6
const schwarzschildRadius=3.0e11
const localRate=299792458/(schwarzschildRadius*Math.sqrt(2*holeOrbit**3))
const deepRadial=V(.17,-.009,1).normalize(),deepOmega=V(0,1,0).projectOnPlane(deepRadial).normalize().multiplyScalar(localRate)
function tides(p,v){
  return p.clone().multiplyScalar(-1).addScaledVector(deepRadial,3*p.dot(deepRadial)).multiplyScalar(localRate**2)
    .addScaledVector(V().crossVectors(deepOmega,v),-2)
    .sub(V().crossVectors(deepOmega,V().crossVectors(deepOmega,p)))
}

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
  constructor(){ this.reset() }
  reset(){
    this.p=V(0,0,1500)
    this.v=V()
    this.roll=.143
    this.q=new Quaternion().setFromAxisAngle(V(0,0,1),this.roll)
    this.yaw=this.pitch=this.aimYaw=this.aimPitch=0
    this.fuel=initialFuel
    this.time=0
    this.orbitTime=0
    this.auto=this.started=false
    this.result=''
    this.power=0
    this.burn=V()
    this.spin=V()
    this.maxSpeed=0
    this.assisted=false
    this.body='earth'
    this.destination='hole'
    this.visited=new Set([this.body])
    this.logs=new Set()
    this.link=0
    this.trackingProbe=false
    this.observing=false
    this.approach=null
    this.transits=0
    this.departure=null
    this.jumping=false
    this.lowEnergy=false
    this.stage=null
    this.arrival=0
    this.field=0
    this.survey=new Survey()
  }
  get deep(){return this.body==='hole'}
  get planetary(){return isOuterPort(this.body)}
  get world(){return worlds[this.body]}
  get gate(){return this.deep?zero:this.planetary?this.world.gate:gateCenter}
  get normal(){return this.body==='earth'?gateAxis:exitAxis}
  get aperture(){return portalRadius*this.world.scale}
  get gateDistance(){return this.p.distanceTo(this.gate)}
  // The optical traversal is continuous across the change of reference frame.
  get passageTime(){
    return this.arrival>0?(1-this.arrival)*passageSeconds:(this.field-1)*.72
  }
  get trackingGate(){return this.jumping||(this.deep&&!this.survey.id)}
  get target(){
    if(this.trackingGate)return this.gate
    if(this.deep)return this.survey.object
    return this.trackingProbe?this.world.site:zero
  }
  get timeScale(){
    if(this.jumping)return this.planetary||this.lowEnergy?5:3.5
    if(this.auto&&this.trackingProbe)return this.distance>90?6:2
    return this.survey.id&&this.auto?2.5:this.survey.scale
  }
  get distance(){return this.p.distanceTo(this.target)}
  get fuelPercent(){return 100*this.fuel/initialFuel}
  get speed(){return this.v.length()}
  get altitude(){return this.deep?null:this.p.clone().add(this.world.radial).length()/1000-this.world.eq}
  get closing(){return (this.target.dot(this.v)-this.p.dot(this.v))/Math.max(.001,this.distance)}
  get brakeAccel(){return 130000/(dryMass+this.fuel)}
  get safeDistance(){return Math.max(0,this.closing)**2/(2*this.brakeAccel)}
  get orbitalSpeed(){return this.deep?null:V().crossVectors(this.world.omega,this.p.clone().add(this.world.radial)).add(this.v).length()/1000}
  setRoute(id){
    if(!Object.hasOwn(worlds,id)||id===this.body||this.arrival||this.result||this.jumping)return false
    this.destination=id
    return true
  }
  steer(x,y){
    this.aimYaw=normAngle(this.aimYaw-x)
    this.aimPitch=clamp(this.aimPitch+y,-1.55,1.55)
    this.started=true
    this.disengage()
  }
  disengage(){
    this.auto=this.jumping=false
    this.lowEnergy=false
    this.stage=null
    this.approach=null
    this.observing=false
    this.survey.cancel()
  }
  visitProbe(){
    if(this.deep||this.arrival||this.jumping||this.result)return
    const stop=this.trackingProbe&&(this.auto||this.observing)
    this.disengage()
    this.trackingProbe=true
    if(stop)return
    // Stop on the near side, never cut through an array to reach a fixed mark.
    const {site,standoff}=this.world
    const approach=this.p.clone().sub(site).normalize()
    this.approach=site.clone().addScaledVector(approach,standoff)
    this.started=this.auto=this.assisted=true
  }
  inspect(id){
    if(!this.deep||this.jumping||this.arrival||this.result||!sites[id])return
    const s=this.survey
    if(id===s.id&&s.hold&&id!==3){
      if(s.until>6&&s.phase>4)s.wait=!s.wait
      return
    }
    this.disengage()
    s.id=id
    s.plan(this,s.point)
    this.started=this.auto=this.assisted=true
  }
  engage(){
    if(this.deep){this.jump();return}
    if(this.planetary){this.visitProbe();return}
    this.started=true
    const was=this.auto&&!this.jumping&&!this.trackingProbe
    this.disengage()
    this.trackingProbe=false
    this.auto=!was
    this.assisted ||= this.auto
  }
  jump(){
    if(this.arrival||this.result)return
    if(this.jumping){this.disengage();return}
    this.disengage()
    this.trackingProbe=this.planetary
    // A departure from the Earth observation satellite needs a dogleg around
    // the gate hardware. Limit the intermediate burn before the second turn.
    this.lowEnergy=this.body==='earth'&&this.p.distanceTo(this.world.site)<180
    this.survey.clear()
    this.started=this.auto=this.jumping=this.assisted=true
    const local=this.p.clone().sub(this.gate),normal=this.normal
    const side=local.dot(normal)
    if(Math.abs(side)<local.length()*.78 || local.length()<90){
      this.stage=this.gate.clone().addScaledVector(normal,side<0?-285:285)
    }
    if(this.deep&&this.p.z< -430)this.survey.plan(this,this.stage||this.gate)
    if(this.planetary&&this.p.z<0&&this.p.clone().projectOnPlane(exitAxis).length()<this.world.span+24){
      this.stage=V(74,45,70)
    }
  }
  cross(){
    const speed=Math.min(16,this.speed)
    // A trailing camera is still on the approach side when the vehicle's
    // centre crosses. Transport the old rim in ship coordinates until it clears.
    const inverse=this.q.clone().invert()
    this.departure={
      body:this.body,
      center:this.gate.clone().sub(this.p).applyQuaternion(inverse),
      motion:this.v.clone().applyQuaternion(inverse).multiplyScalar(this.timeScale),
      rotation:inverse.multiply(new Quaternion().setFromUnitVectors(exitAxis,this.normal))
    }
    this.body=this.destination
    this.destination=this.body==='earth'?'hole':'earth'
    this.visited.add(this.body)
    this.trackingProbe=this.planetary
    this.link=0
    this.disengage()
    this.survey.clear()
    this.transits++
    this.arrival=1
    this.field=0
    // The gate matches the departure and arrival orbital velocities.
    if(this.deep)this.p.set(0,0,-233)
    else if(this.planetary)this.p.copy(this.world.exit)
    // Emerge on the station side with the exit behind us, clear of the coils.
    else this.p.copy(earthExit)
    // Planetary gates inject into a slow local inspection orbit rather
    // than putting an unattended spacecraft on a fast collision course.
    this.v.copy(this.deep?V(0,0,-1):this.p.clone().normalize().negate()).multiplyScalar(this.planetary?Math.min(speed,.48):speed)
    this.yaw=this.aimYaw=Math.atan2(-this.v.x,-this.v.z)
    this.pitch=this.aimPitch=Math.asin(this.v.y/Math.max(.001,speed))
    // Bank is relative to the ship. Retain it when transporting the flight frame.
    this.spin.setScalar(0)
    this.q.setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ'))
    this.burn.setScalar(0);this.power=0
  }
  advance(keys,dt=stepSize){
    if(this.result)return
    this.orbitTime+=dt
    if(!this.started)return
    this.arrival=Math.max(0,this.arrival-dt/passageSeconds)
    const k=code=>keys.has(code)?1:0
    const dx=k('KeyD')-k('KeyA'), dy=k('KeyE')-k('KeyQ'), dz=k('KeyS')-k('KeyW')
    const turn=k('ArrowRight')-k('ArrowLeft'), rise=k('ArrowUp')-k('ArrowDown')
    const fine=k('KeyZ')!==0, boost=!fine&&(k('ShiftLeft')||k('ShiftRight'))
    const throttle=fine?.15:1
    if(dx||dy||dz||turn||rise||k('Space')) this.disengage()
    if(this.stage&&this.p.distanceTo(this.stage)<18&&this.speed<12)this.stage=null
    const s=this.survey
    if(s.via.length&&this.p.distanceTo(s.via[0])<3&&this.speed<5)s.via.shift()
    const offset=this.p.clone().sub(s.via[0]||this.stage||s.point||this.approach||this.target)
    const d=offset.length()
    if(this.auto){
      const aim=this.approach?this.world.site.clone().sub(this.p).normalize():s.id?s.look(this.p):offset.clone().normalize().negate()
      this.aimYaw=Math.atan2(-aim.x,-aim.z)
      this.aimPitch=Math.asin(clamp(aim.y,-.999,.999))
      if(s.id&&!s.via.length&&d<.08&&this.speed<.1){
        this.auto=false
        s.hold=true
      }
      if(this.approach&&d<.09&&this.speed<.14){
        this.auto=false
        this.observing=true
      }
    }else if(turn||rise)this.steer(turn*.96*dt*throttle,rise*.8*dt*throttle)
    // Damped attitude controller (RCS). Translational inertia has no passive drag.
    const track=(i,err,limit)=>{
      this.spin[i]+=clamp(42*err-12*this.spin[i],-6,6)*dt
      this.spin[i]=clamp(this.spin[i],-limit,limit)
      return this.spin[i]*dt
    }
    this.yaw=normAngle(this.yaw+track('y',normAngle(this.aimYaw-this.yaw),1.4))
    this.pitch+=track('x',this.aimPitch-this.pitch,1.15)
    this.roll+=track('z',this.spin.y*.22-this.roll,1.7)
    this.q.setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ'))
    const acceleration=this.deep?tides:drift
    const gravity=acceleration(this.p,this.v,this.world)
    const force=V()
    const mass=dryMass+this.fuel
    const controlled=this.auto||s.hold||this.observing||k('Space')
    if(controlled){
      const target=V()
      if(this.auto){
        // Begin braking with margin for controller response. Approach the capture point slowly.
        const gap=Math.max(0,d-9)
        const desired=this.approach?Math.min(15,Math.sqrt(d*8.4),d*.93):
          s.id||s.via.length?Math.min(58,Math.sqrt(d*9),d*1.04):
          this.planetary?this.stage?Math.min(20,Math.sqrt(d*8),d*.66):21:
          this.lowEnergy?this.stage?Math.min(33,Math.sqrt(d*8),d*.53):27:
          this.stage?Math.min(100,Math.sqrt(d*10),d*.49):
          this.jumping?Math.min(124,Math.sqrt(32**2+10*d)):Math.min(86,Math.sqrt(gap*11),gap*.113)
        target.copy(offset).multiplyScalar(-desired/Math.max(.1,d))
      }
      force.copy(target).sub(this.v).multiplyScalar(this.auto?2.6:1/dt).sub(gravity)
        .multiplyScalar(mass).clampLength(0,this.auto?104000:130000)
    }else{
      // The orthogonal thruster banks can fire at the same time. Translation
      // commands are in the ship frame and never follow the viewing camera.
      const lateral=boost?78000:44000
      const axial=dz>0?(boost?108000:65000):(boost?169000:91000)
      force.set(dx*lateral,dy*lateral,dz*axial).multiplyScalar(throttle)
      force.applyQuaternion(this.q)
    }
    // Account for each firing bank, including combined translations, instead
    // of treating diagonal burns as one steerable nozzle.
    const local=force.clone().applyQuaternion(this.q.clone().invert())
    const flow=controlled?force.length():local.manhattanLength()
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
    this.time+=dt
    this.maxSpeed=Math.max(this.maxSpeed,this.speed)
    const delta=this.p.clone().sub(this.gate),z=delta.dot(this.normal)
    const rho=delta.addScaledVector(this.normal,-z).length()
    // Predict the intersection so flying alongside the frame or holding
    // position near it cannot trigger the optical passage.
    const axialSpeed=this.v.dot(this.normal)
    const eta=-z/axialSpeed
    const lead=this.jumping?this.timeScale*.72:.72
    const bound=this.aperture-11
    const hit=eta>0&&eta<lead&&delta.addScaledVector(this.v,eta).addScaledVector(this.normal,z).length()<bound
    this.field=hit?1-eta/lead:0
    if(rho<bound&&((axial>0&&z<=0)||(axial<0&&z>=0))){
      this.cross();return
    }
    if(this.deep&&!this.arrival)s.tick(this,dt)
    if(!this.deep&&!this.arrival&&!this.logs.has(this.body)){
      const rel=this.world.site.clone().sub(this.p)
      const locked=rel.length()<this.world.standoff+6&&this.speed<.65&&
        rel.normalize().dot(V(0,0,-1).applyQuaternion(this.q))>.952
      this.link=locked?Math.min(1,this.link+dt/3):0
      if(this.link>=1)this.logs.add(this.body)
    }
    const contact=this.deep?s.impact(this.p):this.p.distanceTo(this.world.site)<this.world.span*.5+8
    if(contact)this.result='contactImpact'
    else if(this.planetary&&Math.abs(z)<35&&rho>135*this.world.scale&&rho<240*this.world.scale&&hitsOutrigger(this.body,this.p.clone().sub(this.gate)))this.result='gateImpact'
    else if(Math.abs(z)<22*this.world.scale && rho>=bound && rho<155*this.world.scale)this.result='gateImpact'
    else if(this.body==='earth'&&this.p.length()<=30 && this.speed<=3)this.result='docked'
    else if(this.body==='earth'&&(this.p.length()<12 || stationImpact(this.p,this.orbitTime)))this.result='impact'
    else if(this.fuel<.001)this.result='fuel'
    else if(!this.deep&&this.p.length()>12000)this.result='away'
    if(this.result){this.burn.setScalar(0);this.power=0;this.disengage()}
  }
}

import {advanceSwitch} from './gate-switch.js'
import {sweepSelene,linkProgress,seleneExit} from './selene.js'
import {touchMoon,support,nearMoon,luna,skidHeight} from './lunar.js'
import {earthTarget,facility,facilityMotion,facilityApproach,hitFacility} from './earthworks.js'
import {fieldStep} from './contracts.js'
import {rescueStep,towStep} from './rescue.js'
import {fieldCapacity,ringCrossing,ringTarget} from './cruise.js'
import {Titan,reserve,propellant} from './titan.js'
import {engine,heavyEngine} from './thrusters.js'
import {sunWorld,highOrbit,solarStep,leaveOrbit,targetMotion,moonGravity,moonCollisions,surfaceHit} from './solar.js'
import {prototypes} from './prototypes.js'
import {explorers,newSail,reef,sunlight} from './explorers.js'
import {Helm,automaticThrust} from './helm.js'
import {engage,release,guidance,manualInput} from './autopilot.js'
import {harbor,fleet} from './harbor.js'
import {iceImpact,ringMotion,ringOrbit} from './ring-space.js'
import {airForces,airSteps,atmospheres,prepareEntry} from './atmosphere.js'
import {canMatch,dockThrust,supportElevator} from './docking.js'
import {canVelocityMatch,relativeVelocity,matchRequest,stopMatch,translationInput} from './velocity-match.js'
import {tides} from './blackhole.js'
import {Vector3, Quaternion, Euler, Matrix4} from 'three'
import {Logbook} from './research.js'
import {receive,notice,aimVector} from './instruments.js'
import {Survey,sites,beam} from './survey.js'
import {worlds,isOuterPort,hitsOutrigger,portalRadius} from './system.js'
const V=(...args)=>new Vector3(...args)
const noCommands=new Set()
export const earthRadius=6371000, mu=3.986004418e14, radius=earthRadius+420000
export const up=V(.245,.962,.039).normalize(), radial=up.clone().multiplyScalar(radius)
const tangent=V(0,0,-1).projectOnPlane(up).normalize()
export const rate=Math.sqrt(mu/(radius**3))
export const axis=V().crossVectors(up,tangent).normalize(), omega=axis.clone().multiplyScalar(rate)
const initialFuel=3600
const normAngle=v=>Math.atan2(Math.sin(v),Math.cos(v))
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
// The local gate plane, including its physical collision surface.
export const gateAxis=V(-.054,.24,1).normalize()
// Shift the larger frame along its own plane. The original Earth return
// lane stays inside the enlarged opening, clear of Tianshu's approach.
const earthLane=V(-551,-18,584)
export const gateCenter=earthLane.clone().addScaledVector(V(1,0,.054),-141)
export const zero=V(),exitAxis=V(0,0,1)
export {portalRadius}
export const passageSeconds=5.8
export const earthExit=earthLane.clone().setLength(earthLane.length()-225)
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
  constructor(book=new Logbook(),hull='keel'){this.book=book;this.hull=hull;this.reset()}
  reset(){
    this.fastPrep=false
    this.velocityMatch=this.matchDrive=false
    this.aligning=false
    this.autopilot=null
    this.moored=null
    this.landed=null
    this.parkedRovers=null
    this.capturing=false
    this.job=null
    this.impact=null
    this.wreckTime=0
    this.course='earth'
    this.far=false
    this.entryTrial=''
    this.facilityTrial=''
    this.cameraRate=1
    this.air=null
    this.repair()
    this.helm=this.heavy?new Titan():new Helm()
    this.rig=this.sail?newSail(false):null
    this.low=this.lowLink=false
    this.berth=null
    this.cruise=this.extended=this.trial=false
    this.charge=this.capacity
    this.ringPass=null
    this.exited=0
    this.p=V(0,0,1500)
    this.v=V()
    this.roll=this.yaw=this.pitch=this.aimYaw=this.aimPitch=this.aimRoll=0
    this.q=new Quaternion()
    this.fuel=this.tank
    this.time=0
    this.orbitTime=0
    this.started=false
    this.unattended=false
    this.result=''
    this.power=0
    this.burn=V()
    this.spin=V()
    this.maxSpeed=0
    this.body='earth'
    this.destination='hole'
    this.seleneLink='hole'
    this.seleneNext=''
    this.seleneStart=0
    this.gateSwitch=null
    this.visited=new Set([this.body])
    this.mark='gate'
    this.dockMode=''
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
  repair(){
    this.heat=this.fatigue=this.shedMass=0
    this.shed=[]
  }
  get dryMass(){return engine(this).dry-this.shedMass}
  get mass(){return this.dryMass+this.fuel}
  notify(message){
    this.message=message
    this.messageUntil=this.orbitTime+6
  }
  record(id,detail){
    this.book.add(id,this.time,detail)
    this.sortie.add(id)
    this.notify(notice(id))
  }
  get callsign(){return fleet[this.hull].id}
  get keel(){return this.hull==='keel'}
  get variant(){return prototypes[this.hull]}
  get heavy(){return this.hull==='heavy'||!!this.variant}
  get fieldBurn(){return this.heavy&&this.cruise&&this.power>0}
  get sail(){return this.hull==='sail'}
  get explorer(){return explorers[this.hull]}
  get modern(){return this.keel||this.heavy||!!this.explorer}
  get tank(){return this.variant?.fuel??(this.heavy?propellant:this.explorer?.fuel??initialFuel)}
  get canMatch(){return canMatch(this)}
  get canVelocityMatch(){return canVelocityMatch(this)}
  get matching(){return this.velocityMatch||this.dockMode==='brake'}
  get dockMin(){return this.variant?.dock??this.explorer?.dock??(this.heavy?27:12)}
  get dockMax(){return this.dockMin+(this.heavy?19:18)}
  get clearance(){return this.sail?Math.max(23,56*(.1+.9*this.rig.spread)):this.variant?.extent??(this.heavy?28:this.explorer?.extent??11)}
  get surveyOffset(){return this.explorer||this.variant?Math.ceil(this.clearance-8):0}
  get contactRadius(){return this.explorer||this.variant?this.clearance:this.heavy?27:8}
  get capacity(){return this.heavy?reserve:fieldCapacity}
  get solar(){return this.body==='sun'}
  get courseWorld(){return this.course==='sun'?sunWorld:worlds[this.course]}
  get fast(){return this.keel||this.heavy||this.hull==='falcon'}
  get location(){
    if(this.moored)return '双阙换乘港'
    if(this.landed)return this.landed.pad?'千帆船厂':'月球表面'
    if(nearMoon(this))return '月球近地'
    return this.solar?'日心空间':this.world.name+'轨道'
  }
  get inHangar(){return this.body==='earth'&&(!this.started&&!this.trial||this.result==='docked')}
  get canSwap(){
    return this.inHangar||!!(this.landed?.pad&&!this.autopilot&&!this.result&&!this.job&&
      !this.helm.preparing&&!this.helm.recovery&&!this.cruise)
  }
  startMoon(){
    this.reset()
    this.started=this.extended=true
    this.mark='selene'
    this.parkAtYard(null,true)
  }
  parkAtYard(stand,launch){
    // Attach to the rotating surface just as after touchdown. Ship height
    // is measured from its own datum, including hovering hulls and folded rigs.
    const {x=0,z=0,yaw=0}=stand??{}
    this.extended=true
    if(this.sail)this.rig=newSail(true)
    this.landed={pad:true,launch,offset:V(x,luna.radius+skidHeight(this),z),
      orientation:new Quaternion().setFromAxisAngle(V(0,1,0),yaw)}
    support(this)
  }
  selectHull(hull,stand){
    if(!this.canSwap||!Object.hasOwn(fleet,hull)||stand&&stand.hull!==hull)return false
    this.cancelAlign()
    stopMatch(this)
    this.hull=hull
    this.repair()
    this.dockMode=''
    this.rig=this.sail?newSail(this.result==='docked'):null
    if(this.result==='docked')this.p.z=clamp(this.p.z,this.dockMin,this.dockMax)
    this.helm=this.heavy?new Titan():new Helm()
    this.fuel=this.tank;this.charge=this.capacity
    this.spin.setScalar(0)
    this.cruise=this.extended=false
    this.burn.setScalar(0)
    this.power=0
    if(this.landed)this.parkAtYard(stand,this.landed.launch)
    return true
  }
  get port(){
    if(this.berth?.t!==this.orbitTime)this.berth={...harbor(this.orbitTime),t:this.orbitTime}
    return this.berth
  }
  get deep(){return this.body==='hole'}
  get planetary(){return !this.solar&&isOuterPort(this.body)}
  get world(){return this.solar?sunWorld:worlds[this.body]}
  get gate(){return this.solar?zero:this.low?this.port.p:this.deep?zero:this.planetary?this.world.gate:gateCenter}
  get normal(){return this.low?this.port.normal:this.body==='earth'?gateAxis:exitAxis}
  // Sample along long hulls and across the extended sail spars. The
  // station volumes already include a margin around each structure.
  touchesStation(){
    if(this.p.lengthSq()>950**2)return false
    if(this.p.lengthSq()<144||stationImpact(this.p,this.orbitTime))return true
    if(!this.heavy&&!this.explorer)return false
    const hit=(x,y,z)=>stationImpact(V(x,y,z).applyQuaternion(this.q).add(this.p),this.orbitTime)
    if(this.variant){
      // The station's fixed margin no longer covers the distance from
      // the first section centre to the nose of a scaled-up hull.
      if(this.variant.hover&&hit(0,0,-this.variant.nose))return true
      return this.variant.sections.some(([x,y,z])=>hit(x,y,z))
    }
    if(this.sail){
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+Math.PI/4+.08
        for(let r=14;r<=55*(.1+.9*this.rig.spread);r+=10){
          if(hit(r*Math.sin(a),r*Math.cos(a),r*.16))return true
        }
      }
    }
    const stations=this.hull==='torch'?[-49,-37,-25,-12,12,24,36,47]:this.sail?[-19,-10,10,18]:[-21,-10,10,21]
    return stations.some(z=>hit(0,0,z))
  }
  get aperture(){return this.solar?0:portalRadius*this.world.scale}
  get passageTime(){return this.arrival>0?(1-this.arrival)*passageSeconds:(this.field-1)*.72}
  get target(){
    if(earthTarget(this.mark))return facilityMotion(this,this.mark).p
    switch(this.mark){
      case 'world':return targetMotion(this,this.course).p
      case 'ring':{
        if(!this.besideIce)return ringTarget(this.orbitTime)
        const {height,normal}=ringMotion(this)
        return this.p.clone().addScaledVector(normal,-height)
      }
      case 'pod':return this.job.pod
      case 'gate':return this.gate
      case 'probe':return this.world.site
      case 'relay':return sites[1]
      case 'axis':return this.surveyOffset?sites[2].clone().addScaledVector(beam,this.surveyOffset):sites[2]
      case 'wreck':return sites[3]
      default:return zero
    }
  }
  get distance(){return this.p.distanceTo(this.target)}
  get deltaV(){
    if(this.cruise)return this.charge
    const spec=engine(this)
    return (spec.exhaust??heavyEngine.exhaust)*Math.log1p(this.fuel/this.dryMass)
  }
  get fuelPercent(){return 100*this.fuel/this.tank}
  get speed(){return this.v.length()}
  get altitude(){return this.deep?null:this.p.clone().add(this.world.radial).length()/1000-this.world.eq}
  get besideIce(){
    if(this.body!=='saturn'||this.mark!=='ring')return false
    const area=ringMotion(this)
    return (this.low||Math.abs(area.height)<15000)&&area.radius>74520e3&&area.radius<136820e3
  }
  get relative(){return relativeVelocity(this)}
  get closing(){return this.target.clone().sub(this.p).dot(this.relative)/Math.max(.001,this.distance)}
  get localSpeed(){return this.relative.clone().applyQuaternion(this.q.clone().invert())}
  get stopDistance(){
    // Estimate for a full S firing with prograde aligned to the nose.
    const z=Math.max(0,-this.localSpeed.z)
    if(this.heavy)return this.helm.stop(this,-z).along
    return z*z/(2*this.helm.retro(this))
  }
  get orbitalSpeed(){return this.deep?null:V().crossVectors(this.world.omega,this.p.clone().add(this.world.radial)).add(this.v).length()/1000}
  get intercept(){
    const normal=this.normal,offset=this.p.clone().sub(this.gate)
    const velocity=this.low?this.v.clone().sub(this.port.v):this.v
    const t=-offset.dot(normal)/velocity.dot(normal)
    if(!Number.isFinite(t)||t<=0)return null
    const radius=offset.addScaledVector(velocity,t).length()
    return {t,radius,clear:radius<this.aperture-this.clearance}
  }
  leaveSeat(){
    if(!this.heavy&&!this.landed||this.result||this.arrival||this.unattended||this.job)return false
    this.cancelAutopilot()
    this.cancelAlign()
    stopMatch(this)
    this.unattended=true
    // Opening the hatch on the launch stand must not consume the preflight
    // hull selection. A moving orbital trial, on the other hand, coasts now.
    if(this.trial||this.speed||this.spin.lengthSq())this.started=true
    if(this.heavy)this.helm.disarm(this)
    else this.cruise=false
    this.helm.clear()
    this.dockMode=''
    this.burn.setScalar(0);this.power=0
    return true
  }
  takeSeat(){
    this.cancelAlign()
    this.unattended=false
    this.helm.clear()
  }
  toggleDrive(){
    if(this.unattended||this.arrival||this.result||this.moored&&!this.autopilot)return false
    if(this.sail){
      this.rig.open=!this.rig.open
      this.notify(this.rig.open?'展开光帆　·　注意周边净空':'收回光帆　·　帆杆缩回')
      return true
    }
    if(!this.fast||this.deep)return false
    if(this.heavy)return this.helm.request(this)
    this.cruise=!this.cruise
    if(this.cruise)this.extended=true
    this.notify(this.cruise?'场推进　·　小心高速接近':'常规推进　·　交会模式')
    return true
  }
  // A high-gate departure or a low-altitude practice state. Only the
  // initial conditions are preset. No guidance after release.
  startTrial(low=false){
    if(!this.fast&&!low)return false
    this.reset()
    this.body='saturn'
    this.destination='earth'
    this.visited.add('saturn')
    this.p.copy(this.world.exit)
    this.mark='ring'
    this.extended=this.trial=true
    if(low){
      if(this.sail)this.rig=newSail(true)
      const orbit=ringOrbit(0,undefined,this.variant?.ice)
      this.low=true
      this.p.copy(orbit.p)
      this.v.copy(orbit.v)
      this.q.copy(orbit.q)
      this.syncAngles()
      return
    }
    this.cruise=!this.heavy
    this.yaw=this.aimYaw=this.keel?.21831349:.2185
    this.pitch=this.aimPitch=this.keel?-.82813797:-.8283
    this.roll=this.aimRoll=this.keel?2.976534:2.47
    this.q.setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ'))
    this.v.set(0,0,-24).applyQuaternion(this.q)
  }
  startEntry(id){
    if(!Object.hasOwn(atmospheres,id))return false
    this.reset()
    this.body=this.course=this.entryTrial=id
    this.trial=this.extended=this.started=true
    this.destination=id==='earth'?'hole':'earth'
    this.mark='world'
    this.visited.add(id)
    if(this.sail)this.rig=newSail(true)
    prepareEntry(this)
    return true
  }
  // A separate launch preset like ring practice. Marking a facility in
  // flight never changes this ship's pose, epoch or velocity.
  startFacility(id){
    if(!earthTarget(id)||this.job||(!this.inHangar&&this.facilityTrial!==id))return false
    this.reset()
    const state=facilityApproach(id,this.orbitTime)
    this.p.copy(state.p);this.v.copy(state.v);this.q.copy(state.q)
    this.syncAngles()
    this.facilityTrial=id
    this.mark=id==='moon'?'qianfan':id
    this.trial=this.extended=true
    return true
  }
  startFar(){
    if(!this.heavy)return false
    this.reset()
    this.far=this.trial=true
    this.mark='world'
    const state=highOrbit('earth',this.orbitTime,430e6)
    this.p.copy(state.p);this.v.copy(state.v);this.q.copy(state.q)
    this.spin.copy(state.spin)
    this.syncAngles()
    return true
  }
  setCourse(id){
    if(this.job||this.deep||this.arrival||this.result||id==='hole'||(id!=='sun'&&!Object.hasOwn(worlds,id)))return false
    if(this.course!==id){this.cancelAutopilot();this.cancelAlign();stopMatch(this)}
    this.course=id
    return this.designate('world')
  }
  changedFrame(){
    this.gateSwitch=null
    if(!this.trackingMoon)this.cancelAlign()
    this.low=this.lowLink=false
    this.field=this.link=0
    this.firstFix=this.survey.sample=null
    if(!earthTarget(this.mark)){
      if(this.mark!=='world')stopMatch(this)
      this.mark='world'
    }
    this.visited.add(this.body)
    this.destination=this.body==='earth'?'hole':'earth'
    this.notify(this.solar?'进入日心空间　N 选择行星':this.world.name+'引力区　G 标记本地星门')
  }
  setRoute(id,low=false){
    if(this.solar||this.job)return false
    if(!Object.hasOwn(worlds,id)||id===this.body||this.arrival||this.result)return false
    if(this.destination!==id||this.lowLink!==(id==='saturn'&&low)){this.cancelAutopilot();this.cancelAlign()}
    this.destination=id
    this.lowLink=id==='saturn'&&low
    return this.designate('gate')
  }
  designate(mark,follow=false){
    if(this.job||this.arrival||this.result)return false
    const options=this.deep?['gate','relay','axis','wreck']:this.planetary?['gate','probe']:['gate','probe','port']
    if(this.body==='saturn'&&(this.fast||this.low))options.push('ring')
    if(!this.deep)options.push('world')
    if(!this.deep&&earthTarget(mark))this.course='earth'
    else if((this.solar&&mark!=='world')||!options.includes(mark))return false
    if(this.mark!==mark){
      this.cancelAutopilot()
      this.cancelAlign()
      stopMatch(this)
      this.mark=mark
      this.dockMode=''
      this.link=0
      this.survey.sample=null
    }
    if(follow&&!this.aligning&&this.canAlign)return this.toggleAlign()
    return true
  }
  get trackingMoon(){
    return this.aligning&&(this.mark==='moon'||this.mark==='qianfan'||this.mark==='selene')
  }
  toggleAutopilot(){
    return this.autopilot?this.cancelAutopilot('巡航解除　手动驾驶'):engage(this)
  }
  cancelAutopilot(message){return release(this,message)}
  get canAlign(){
    return !this.moored&&!this.landed&&!this.result&&!this.arrival&&!this.unattended&&aimVector(this).lengthSq()>1e-6
  }
  cancelAlign(){
    if(!this.aligning)return
    this.aligning=false
    if(!this.modern){
      this.aimYaw=this.yaw
      this.aimPitch=this.pitch
    }
  }
  toggleAlign(){
    this.cancelAutopilot()
    if(this.aligning){
      this.cancelAlign()
      this.notify('对齐解除　手动转向')
      return true
    }
    if(!this.canAlign)return false
    this.fastPrep=false
    this.started=this.aligning=true
    this.helm.pending.x=this.helm.pending.y=0
    this.notify(this.velocityMatch?'舰首对齐　保持速度匹配':this.mark==='moon'?'LUNA　实时跟踪月心　推力手动':'舰首对齐　推力仍需手动控制')
    return true
  }
  steer(x,y,roll=0){
    if(this.unattended||this.arrival||this.result||this.moored)return
    if(x||y||roll)this.cancelAutopilot('手动接管')
    if(x||y)this.cancelAlign()
    if(this.modern){this.helm.steer(x,y,roll,this.fieldBurn);this.started=true;return}
    this.aimYaw=normAngle(this.aimYaw-x)
    this.aimPitch=clamp(this.aimPitch+y,-1.56,1.56)
    this.aimRoll=normAngle(this.aimRoll+roll)
    this.started=true
  }
  undock(){
    if(this.result!=='docked')return false
    this.cancelAlign()
    this.result=''
    this.repair()
    this.fuel=this.tank
    this.charge=this.capacity
    if(this.heavy){this.helm=new Titan();this.cruise=false}
    this.v.setScalar(0)
    this.spin.setScalar(0)
    this.helm.clear()
    this.mark='gate'
    this.dockMode=''
    this.link=0
    this.notify('天枢　·　补给完成　请用反推离开对接口')
    return true
  }
  cross(lunarGate=null){
    stopMatch(this)
    this.gateSwitch=null
    this.cancelAutopilot()
    this.cancelAlign()
    if(this.job?.index===0)this.job.speed=this.speed
    const inverse=this.q.clone().invert()
    const frame=normal=>new Quaternion().setFromUnitVectors(exitAxis,normal)
    const entry=lunarGate?lunarGate.q.clone():this.low?this.port.q.clone():frame(this.normal)
    if(lunarGate){
      this.destination=this.seleneLink
      this.lowLink=false
      this.v.sub(lunarGate.v).sub(V().crossVectors(lunarGate.omega,this.p.clone().sub(lunarGate.p)))
    }else if(this.low)this.v.sub(this.port.v)
    const rear=this.v.dot(lunarGate?V(0,0,1).applyQuaternion(entry):this.normal)>0
    this.departure={
      body:this.body,selene:!!lunarGate,orientation:this.q.clone(),
      center:(lunarGate?.p??this.gate).clone().sub(this.p).applyQuaternion(inverse),
      motion:this.v.clone().applyQuaternion(inverse),
      rotation:inverse.multiply(entry.clone())
    }
    this.low=this.lowLink
    this.lowLink=false
    this.extended=this.low||(this.extended&&this.destination!=='hole')
    if(this.heavy)this.helm.disarm(this)
    this.cruise=this.far=false
    this.trial=!!this.job
    this.entryTrial=this.facilityTrial=''
    this.air=null
    this.ringPass=null
    this.body=this.destination
    this.destination=this.body==='earth'?'hole':'earth'
    this.visited.add(this.body)
    this.mark=this.low?'ring':this.deep?'relay':this.planetary?'probe':'port'
    this.firstFix=null
    this.link=0
    this.survey.sample=null
    this.transits++
    this.dockMode=''
    this.arrival=1
    this.field=0
    this.messageUntil=0
    if(this.deep)this.p.set(0,0,-233)
    else if(this.low)this.p.copy(this.port.exit)
    else if(lunarGate)this.p.copy(seleneExit(this.world,this.clearance))
    else this.p.copy(this.planetary?this.world.exit:earthExit)
    // Rigid rotation between aperture frames. Crossing from the far side
    // reverses the frame, never the pilot's drift relative to the hull.
    const transform=this.low?this.port.q.clone():frame(this.normal)
    if(rear)transform.multiply(new Quaternion().setFromAxisAngle(V(0,1,0),Math.PI))
    transform.multiply(entry.invert())
    this.v.applyQuaternion(transform)
    this.q.premultiply(transform)
    if(this.low){
      this.departure.localVelocity=this.v.clone().applyQuaternion(this.port.q.clone().invert())
      this.departure.localQ=this.port.q.clone().invert().multiply(this.q)
      this.v.add(this.port.velocity)
    }
    this.syncAngles()
    if(!this.modern)this.spin.setScalar(0)
    this.helm.clear()
    this.burn.setScalar(0);this.power=0
  }
  syncAngles(){
    const a=new Euler().setFromQuaternion(this.q,'YXZ')
    this.yaw=this.aimYaw=a.y
    this.pitch=this.aimPitch=a.x
    this.roll=this.aimRoll=a.z
  }
  advance(keys,dt=stepSize){
    if(this.result)return
    if(this.autopilot&&manualInput(keys))this.cancelAutopilot('手动接管')
    if(this.velocityMatch&&(!this.canVelocityMatch||translationInput(this,keys)))stopMatch(this,'速度匹配解除')
    if(this.unattended)keys=noCommands
    if(this.trial&&!this.started){
      advanceSwitch(this,dt)
      if(this.sail)reef(this,dt)
      return
    }
    // Substep close to structures so a fast ship cannot tunnel through a
    // gate rim, satellite or docking port. Free cruise still runs at 120 Hz.
    const travel=(this.low?this.v.distanceTo(this.port.v):this.speed)*dt
    if(!this.solar&&!this.arrival&&travel>5.01&&(this.p.length()<1800+travel||this.low&&this.p.distanceTo(this.gate)<240*this.world.scale+travel)){
      const count=Math.ceil(travel/4)
      for(let i=0;i<count&&!this.result;i++)this.advance(keys,dt/count)
      return
    }
    if(!this.arrival&&travel>1000){
      const count=airSteps(this,travel)
      if(count>1){
        for(let i=0;i<count&&!this.result;i++)this.advance(keys,dt/count)
        return
      }
    }
    advanceSwitch(this,dt)
    const lastPort=this.low&&!this.arrival?this.port:null
    // Compare the two positions at one epoch. At the synchronous port a
    // single tick of rotation of the local frame spans hundreds of metres.
    const k=code=>keys.has(code)?1:0
    if(this.aligning&&(k('ArrowLeft')||k('ArrowRight')||k('ArrowUp')||k('ArrowDown')))this.cancelAlign()
    const order=this.autopilot?guidance(this,dt):this.velocityMatch?{accel:matchRequest(this,dt,drift)}:null
    const aim=order?.aim??(this.aligning?aimVector(this):null)
    // Preserve the commanded axis for the YX-12 flight director before the
    // helm transforms it to body axes. It may differ from the target sight.
    if(this.autopilot&&this.hull==='heavy'){
      if(aim)(this.autopilot.commandAxis??=V()).copy(aim)
      else this.autopilot.commandAxis=null
    }
    this.orbitTime+=dt
    if(this.seleneNext&&linkProgress(this)>=1-1e-9){
      this.seleneLink=this.seleneNext
      this.seleneNext=''
      this.notify('SELENE　通道就绪　/　'+worlds[this.seleneLink].name)
    }
    if(this.sail&&!this.arrival)reef(this,dt)
    if(!this.started)return
    this.time+=dt
    if(this.heavy&&this.helm.recovery)this.helm.drain(dt)
    if(this.arrival||this.deep||this.solar){
      if(this.heat>0)this.heat*=Math.exp(-dt/65)
    }
    if(this.arrival){
      // Traversal is spent inside the tunnel. No blind burns or collisions.
      this.arrival=Math.max(0,this.arrival-dt/passageSeconds)
      if(this.low){
        const port=this.port
        this.p.copy(port.exit)
        this.v.copy(this.departure.localVelocity).applyQuaternion(port.q).add(port.velocity)
        this.q.copy(port.q).multiply(this.departure.localQ)
        this.syncAngles()
      }
      if(!this.arrival)this.exited=this.time
      return
    }
    if(this.moored){
      if(this.heavy&&this.helm.preparing)this.helm.advance(this,noCommands,dt)
      supportElevator(this)
      return
    }
    if(this.landed){
      const lift=this.heavy?k('ShiftLeft')||k('ShiftRight')||k('KeyU'):k('KeyE')
      const launch=order?.accel.lengthSq()>0||!this.autopilot&&lift
      if(!launch){
        if(this.heavy&&this.helm.preparing)this.helm.advance(this,noCommands,dt)
        support(this)
        return
      }
    }
    // During the final few seconds of field braking the pilot may keep
    // holding descent. Don't let the main engines fight the parking field.
    const a=this.capturing?V():this.modern?this.helm.advance(this,keys,dt,aim,order?.accel):this.legacy(k,dt,aim,order?.accel)
    if(this.landed){
      // Support reaction holds the hull until the lift jets actually
      // overcome surface gravity. Do not reset the valves during spool-up.
      if(a.dot(V(0,1,0).applyQuaternion(this.q))<=1.63){
        support(this)
        return
      }
      this.landed=null
    }
    if(this.sail)sunlight(this,a,this.mass)
    if(this.result)return this.finish()
    if(this.solar){
      if(solarStep(this,a,dt))this.changedFrame()
      this.maxSpeed=Math.max(this.maxSpeed,this.speed)
      if(this.fuel<.001&&!this.result)this.result='fuel'
      if(this.result)this.finish()
      return
    }
    if(!this.deep)airForces(this,a,dt)
    if(this.result)return this.finish()
    const acceleration=this.deep?tides:drift
    const gravity=acceleration(this.p,this.v,this.world)
    if(!this.deep)gravity.add(moonGravity(this.p,this.world,this.orbitTime-dt))
    if(!this.velocityMatch&&(!this.autopilot||this.autopilot.locking)&&(this.mark==='port'||this.dockMode))dockThrust(this,dt,gravity,a)
    if(this.job?.pod&&this.job.contract?.kind!=='scan'){
      const {pod,drift:velocity,wreck,wreckV}=this.job
      if(wreck){
        const accel=drift(wreck,wreckV,this.world).add(moonGravity(wreck,this.world,this.orbitTime-dt))
        wreck.addScaledVector(wreckV,dt).addScaledVector(accel,.5*dt*dt)
        wreckV.addScaledVector(accel,dt)
      }
      const background=this.deep?null:drift(pod,velocity,this.world).add(moonGravity(pod,this.world,this.orbitTime-dt))
      towStep(this,a,dt,keys.has(this.heavy?'Enter':'Space'),background)
    }
    return this.integrate(keys,dt,acceleration,gravity,a,lastPort)
  }
  legacy(k,dt,aim,request){
    const dx=k('KeyD')-k('KeyA'), dy=k('KeyE')-k('KeyQ'), dz=k('KeyS')-k('KeyW')
    const turn=k('ArrowRight')-k('ArrowLeft'),rise=k('ArrowUp')-k('ArrowDown'),bank=k('Comma')-k('Period')
    const fine=k('KeyZ')!==0,boost=!fine&&(k('ShiftLeft')||k('ShiftRight'))
    const throttle=fine?.15:1
    if(turn||rise||bank)this.steer(turn*.96*dt*throttle,rise*.8*dt*throttle,bank*.88*dt*throttle)
    // Legacy hulls track Euler setpoints. Keep their existing gimbal rates
    // and leave the pilot's bank angle untouched.
    if(aim){
      const r=aim
      if(this.trackingMoon){
        // The Euler controller below has 16/64 s of lag on a moving
        // setpoint. Supply its first-order lead in these rotating axes.
        const rate=this.relative.negate().sub(V().crossVectors(this.world.omega,r))
        r.addScaledVector(rate,.25)
      }
      const horizontal=Math.hypot(r.x,r.z)
      if(this.autopilot?.landingUp){
        const level=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(zero,aim,this.autopilot.landingUp))
        this.aimRoll=new Euler().setFromQuaternion(level,'YXZ').z
      }
      if(horizontal>1e-9)this.aimYaw=Math.atan2(-r.x,-r.z)
      this.aimPitch=Math.atan2(r.y,horizontal)
    }
    const track=(i,err,limit)=>{
      this.spin[i]+=clamp(64*err-16*this.spin[i],-9,9)*dt
      this.spin[i]=clamp(this.spin[i],-limit,limit)
      return this.spin[i]*dt
    }
    this.yaw=normAngle(this.yaw+track('y',normAngle(this.aimYaw-this.yaw),1.4))
    this.pitch+=track('x',this.aimPitch-this.pitch,1.15)
    this.roll=normAngle(this.roll+track('z',normAngle(this.aimRoll-this.roll),1.7))
    this.q.setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ'))
    if(request)return automaticThrust(this,request,dt)
    return this.helm.translate(this,dx,dy,dz,fine,boost,dt)
  }
  integrate(keys,dt,acceleration,gravity,a,lastPort){
    const first=gravity.add(a)
    const midP=this.p.clone().addScaledVector(this.v,dt*.5)
    const midV=this.v.clone().addScaledVector(first,dt*.5)
    const axial=this.p.clone().sub(lastPort?.p||this.gate).dot(lastPort?.normal||this.normal)
    const prior=this.p.clone()
    this.p.addScaledVector(midV,dt)
    const midA=acceleration(midP,midV,this.world).add(a)
    if(!this.deep)midA.add(moonGravity(midP,this.world,this.orbitTime-.5*dt))
    this.v.addScaledVector(midA,dt)
    this.maxSpeed=Math.max(this.maxSpeed,this.speed)
    const delta=this.p.clone().sub(this.gate),z=delta.dot(this.normal)
    const rho=delta.addScaledVector(this.normal,-z).length()
    // Predict the intersection so flying alongside the frame or holding
    // position near it cannot trigger the optical passage.
    const gateSpeed=this.low?this.v.clone().sub(this.port.v):this.v
    const axialSpeed=gateSpeed.dot(this.normal)
    const eta=-z/axialSpeed
    const lead=.72
    const bound=this.aperture-this.clearance
    const hit=eta>0&&eta<lead&&delta.addScaledVector(gateSpeed,eta).addScaledVector(this.normal,z).length()<bound
    this.field=!this.gateSwitch&&hit?1-eta/lead:0
    if(!this.gateSwitch&&rho<bound&&((axial>0&&z<=0)||(axial<0&&z>=0))){
      if(this.job&&(this.job.index!==0||this.transits)){
        this.result='jobLost'
        return this.finish()
      }
      this.cross();return
    }
    if(this.body==='saturn'){
      if(iceImpact(this,prior,dt))this.result='iceImpact'
      else ringCrossing(this,prior,dt)
    }
    if(!this.deep&&!this.result&&surfaceHit(this,prior,dt))return this.finish()
    if(this.body!=='earth'&&!this.deep&&!this.result&&moonCollisions(this,prior,dt))return this.finish()
    if(this.body==='earth'&&!this.result){
      const event=sweepSelene(this,prior,dt,midA)
      if(event?.field)this.field=event.field
      if(event?.pass){
        if(this.job){this.result='jobLost';return this.finish()}
        // The gate and the hull must be sampled at the same instant.
        // At lunar distances the rotating frame alone adds ~490 m/s².
        this.p.lerpVectors(prior,this.p,event.fraction)
        this.v.addScaledVector(midA,dt*(event.fraction-1))
        this.cross(event.pass)
        return
      }
      if(event?.impact){
        this.p.lerpVectors(prior,this.p,event.impact.fraction)
        this.impact=event.impact
        this.result='gateImpact'
        return this.finish()
      }
      const hit=hitFacility(this,prior,dt)
      if(hit){
        this.p.lerpVectors(prior,this.p,hit.fraction)
        this.result=hit.kind
        this.impact=hit
        return this.finish()
      }
    }
    if(this.body==='earth'&&!this.result&&touchMoon(this,prior,dt))return this.finish()
    if(this.landed)return
    if(!this.result&&!this.job)receive(this,dt,this.autopilot?.locking||keys.has(this.heavy?'Enter':'Space'))
    if(this.result)return this.finish()
    let contact=this.deep?this.survey.impact(this.p,this.surveyOffset+15):
      this.p.distanceTo(this.world.site)<this.world.span*.5+this.contactRadius
    if(contact&&!this.deep&&this.variant?.hover){
      // In a narrow gate a tall fin can pass beside the centreline probe.
      const site=this.world.site.clone().sub(this.p).applyQuaternion(this.q.clone().invert())
      contact=this.variant.sections.some(([x,y,z,r])=>site.distanceToSquared(V(x,y,z))<(this.world.span*.5+r)**2)
    }
    if(contact){
      this.result='contactImpact'
      const target=this.deep?(this.p.distanceTo(sites[1])<this.p.distanceTo(sites[3])?sites[1]:sites[3]):this.world.site
      this.impact={kind:this.result,velocity:this.v.clone(),normal:this.p.clone().sub(target).normalize(),otherMass:16000}
    }
    else if(this.planetary&&Math.abs(z)<13*this.world.scale+7&&rho>135*this.world.scale&&rho<240*this.world.scale&&hitsOutrigger(this.body,this.low?this.p.clone().sub(this.gate).applyQuaternion(this.port.q.clone().invert()):this.p.clone().sub(this.gate)))this.result='gateImpact'
    else if(Math.abs(z)<22*this.world.scale && rho>=bound && rho<155*this.world.scale)this.result='gateImpact'
    else if(this.body==='earth'&&this.touchesStation())this.result='impact'
    else if(this.fuel<.001)this.result='fuel'
    else if(this.deep&&this.p.length()>12000)this.result='away'
    if(!this.result&&this.job){
      if(this.job.contract)fieldStep(this,keys,dt)
      else rescueStep(this,keys,dt)
    }
    if(this.result)this.finish()
    else if(!this.deep&&leaveOrbit(this))this.changedFrame()
  }
  finish(){
    stopMatch(this)
    if(this.result==='docked'&&this.autopilot)this.notify('已抵达天枢　对接锁定')
    this.cancelAutopilot()
    this.cancelAlign()
    this.dockMode=''
    if(!this.impact&&(this.result==='impact'||this.result.endsWith('Impact'))){
      const velocity=this.result==='iceImpact'?ringMotion(this).relative:
        this.result==='gateImpact'&&this.low?this.v.clone().sub(this.port.v):this.v.clone()
      const normal=velocity.clone().negate().normalize()
      if(!normal.lengthSq())normal.set(0,0,1)
      const otherMass=this.result==='contactImpact'?16000:this.result==='iceImpact'?18000:Infinity
      this.impact={kind:this.result,velocity,normal,otherMass}
    }
    if(this.impact){
      this.impact.spin=this.spin.clone()
      if(!this.deep)this.impact.spin.add(this.world.omega.clone().applyQuaternion(this.q.clone().invert()))
    }
    this.burn.setScalar(0);this.power=0;this.spin.setScalar(0)
    this.helm.clear()
  }
}

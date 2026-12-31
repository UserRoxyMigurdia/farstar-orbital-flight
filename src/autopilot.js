import {luna,lunarState,nearMoon} from './lunar.js'
import {descent,climb,lunarApproach} from './lunar-pilot.js'
import {Vector3} from 'three'
import {engine} from './thrusters.js'
import {preparation,countdown} from './titan.js'
import {moonGravity} from './solar.js'
import {facilities,facility,facilityMotion,facilityState} from './earthworks.js'
import {worldGuidance} from './auto-world.js'
import {approachSpeed,cruiseCeiling,fieldRating} from './auto-profile.js'
import {ringMotion} from './ring-space.js'
import {division} from './cruise.js'
import {aimVector,instrument} from './instruments.js'
import {tides} from './blackhole.js'
import {beam,relay,wreck} from './survey.js'

const V=(...xyz)=>new Vector3(...xyz)
const flightKeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyK','KeyU','KeyZ',
  'ShiftLeft','ShiftRight','ControlLeft','ControlRight','Comma','Period','Space','Enter',
  'ArrowLeft','ArrowUp','ArrowRight','ArrowDown'])
export function manualInput(keys){
  for(const key of keys)if(flightKeys.has(key))return true
  return false
}

function idleDrive(f){
  if(f.heavy)f.helm.disarm(f)
  else f.cruise=false
}
export function release(f,message){
  const ap=f.autopilot
  if(!ap)return false
  f.autopilot=null
  f.helm.clear()
  if(!f.modern)f.syncAngles()
  f.burn.setScalar(0)
  f.power=0
  if(ap.prepared&&f.helm.preparing)idleDrive(f)
  if(message)f.notify(message)
  return true
}

// Include the whole unpowered interval in the clearance check. At only
// 12–14 km altitude, even a stationary ship can hit the Moon during prep.
// Estimate the closest point of the coast in the local vertical plane.
function needsLunarLift(f){
  if(!nearMoon(f,600000))return false
  const {pose,vertical,slide}=lunarState(f)
  const radius=f.p.distanceTo(pose.center),h=radius-luna.radius
  if(h<12000)return true
  if(!f.heavy||f.cruise)return false
  const delay=Math.max(0,preparation+countdown+f.helm.recovery-f.helm.elapsed)
  const fall=Math.max(0,1.64-slide*slide/radius)
  return h+Math.min(0,vertical)*delay-.5*fall*delay**2<8000
}

function leavesStationPlane(f){
  return (f.mark==='qianfan'||f.mark==='selene'||f.mark==='dieya'||f.mark==='chawan')&&
    f.p.length()<2100&&f.p.z>300&&Math.abs(f.p.dot(f.world.up))<1200
}

// For local transfers compare the two feasible drives before requesting
// pressure prep. Each leg accelerates and brakes, with a coast only when
// the available impulse is too small for a full triangular speed profile.
function fasterWithField(f,site,range){
  if(!site||site.lunar||site.lunarGate||!f.fast||f.cruise||f.charge<100)return false
  const spec=engine(f),legs=[Math.max(0,range-site.span*1.14)]
  if(leavesStationPlane(f))legs.push(2700)
  const duration=(inverse,cap)=>legs.reduce((sum,d)=>{
    if(!d)return sum
    const peak=Math.min(cap,Math.sqrt(2*d/inverse))
    return sum+d/peak+peak*inverse/2
  },0)
  const ready=f.heavy?Math.max(0,preparation+countdown+f.helm.recovery-f.helm.elapsed):0
  const jets=duration(f.mass*(1/spec.forward+1/(.82*spec.reverse)),f.deltaV*.36)
  const field=duration(2/fieldRating(f),f.charge*.46/legs.length)
  // A cold field approach also needs time for the lateral valves to trim.
  return ready+field+(f.heavy?8:0)<jets
}

export function engage(f){
  const refuse=message=>{f.notify(message);return false}
  if(f.result||f.arrival||f.unattended)return false
  if(f.job)return refuse('任务区内请手动驾驶')
  if(f.air)return refuse('大气层内无法巡航')
  if(f.fuelPercent<1)return refuse('姿控推进剂不足')
  // A course to the Moon ends at a real landing pad, never at its centre.
  const moon=f.mark==='moon'
  const site=facility(moon?'qianfan':f.mark)
  const range=moon?facilityMotion(f,site.id).p.distanceTo(f.p):f.distance
  if(site?.lunar&&f.landed?.pad)return refuse('已经停靠千帆　上升键起飞')
  // Far outside the station's orbit, the speed in its rotating frame can
  // be hundreds of km/s. Capture the primary first, then rendezvous.
  const homeTransfer=f.body==='earth'&&['gate','port','probe'].includes(f.mark)&&range>85e6
  const lunar=site?.lunar||site?.lunarGate
  const transfer=homeTransfer||f.mark==='world'||!!site&&(f.body!=='earth'||!lunar&&range>85e6)
  const depart=(!site?.lunar||range>12500||!!f.landed)&&needsLunarLift(f)
  const needField=transfer||depart||!f.deep&&(range>52000||fasterWithField(f,site,range)||f.relative.length()>f.deltaV*.45||
    f.fast&&f.fuelPercent<46&&range>5000)
  if(needField&&!f.fast)return refuse('远航需要场驱飞船')
  if(needField&&f.charge<100)return refuse('场驱余量不足')
  if(moon)f.designate('qianfan')
  if(f.sail)f.rig.open=false
  f.cancelAlign()
  f.fastPrep=false
  f.dockMode=''
  f.started=true
  f.helm.clear()
  f.autopilot={phase:'规划航线',warp:1,rate:1,limit:16,transfer,homeTransfer,prepared:false,
    escape:!lunar&&nearMoon(f,500000),
    climb:depart,waiting:!!(needField&&f.helm.recovery),mark:f.mark,course:f.course,destination:f.destination}
  // Near a station, the immediate risk is drifting into the station or
  // gate while planning a much longer leg. Use its own rotating frame,
  // not the distant destination's orbital velocity, to arrest that drift.
  if(!f.low&&!f.solar&&f.p.length()<5000&&f.speed>1.5)
    f.autopilot.holdStation=true
  if(needField&&!f.cruise&&!f.helm.preparing&&!f.autopilot.waiting){
    f.autopilot.prepared=true
    if(!f.toggleDrive()){
      release(f,'主驱未能启动')
      return false
    }
  }
  f.notify('自动巡航　操纵飞船可接管')
  return true
}

export function guidance(f,dt){
  const ap=f.autopilot
  if(f.air||f.unattended||f.job||f.arrival||f.mark!==ap.mark||f.course!==ap.course||
      f.destination!==ap.destination&&!ap.transfer||f.fuelPercent<.3||f.cruise&&f.charge<1){
    release(f,f.air?'已进入大气　请接管':f.fuelPercent<.3||f.cruise&&f.charge<1?'推进余量不足　请接管':'巡航解除')
    return
  }
  if(ap.holdStation){
    const {v,bias}=fixed(f,f.p)
    if(v.length()>.1){
      const order=matchVelocity(f,v,bias)
      ap.phase=order.phase
      ap.limit=order.limit
      return f.helm.preparing?trackTarget(f,order):order
    }
    ap.holdStation=false
    ap.limit=16
  }
  if(ap.waiting){
    if(f.helm.recovery){
      ap.phase='回收缓冲液'
      return trackTarget(f,ap.climb&&!f.landed?climb(f,ap):{accel:V()})
    }
    ap.waiting=false
    ap.prepared=true
    if(!f.toggleDrive()){release(f,'主驱未能启动');return}
  }
  if(f.sail&&f.rig.spread){
    ap.phase='收帆'
    return {aim:V(0,0,-1).applyQuaternion(f.q),accel:V()}
  }
  let order
  if(ap.climb)order=climb(f,ap)
  if(!order&&ap.escape){
    const arc=lunarApproach(f,ap,f.target)
    if(arc)order=localGuidance(f,ap,{...inertial(f,arc.point,arc.relative),stop:0})
    else ap.escape=false
  }
  if(!order&&ap.transfer){
    order=worldGuidance(f,ap,dt)
    if(order.done&&f.mark!=='world'){
      ap.transfer=false
      ap.destination=f.destination
      order=null
    }
  }
  order??=localGuidance(f,ap)
  if(order.error||order.done){
    if(order.done&&(f.cruise||f.helm.preparing))idleDrive(f)
    release(f,order.error||order.done)
    return
  }
  ap.phase=f.helm.preparing?(f.helm.elapsed<preparation?'抗压准备':'主驱倒数'):order.phase
  ap.limit=order.limit??16
  if(f.helm.preparing)trackTarget(f,order)
  if(!order.accel?.toArray().every(Number.isFinite)||!order.aim?.toArray().every(Number.isFinite)){
    release(f,'航向不可用　请接管')
    return
  }
  return order
}

// During fill and countdown face the live sight used by the HUD, even if
// the first burn will have to go around the station or the planet. Keep
// braking and lunar support thrust in the guidance frame. The helm still
// slews with finite torque, and the route aligns to its first leg at ignition.
function trackTarget(f,order){
  const sight=aimVector(f)
  if(sight.lengthSq()>1e-6)order.aim=sight
  else order.aim??=V(0,0,-1).applyQuaternion(f.q)
  return order
}

// The relative velocity used below is the derivative of the range vector
// in the chosen guidance frame. Compensate for background forces only by
// requesting real jet thrust. Never write position or velocity here.
function gravity(f,r){
  return r.clone().multiplyScalar(-f.world.mu/r.length()**3)
}
function fixed(f,point,velocity=V()){
  const delta=point.clone().sub(f.p)
  const v=f.v.clone().sub(velocity)
  if(f.deep)return {delta,v,bias:tides(f.p,f.v).negate()}
  const w=f.world,omega=w.omega
  const r=f.p.clone().add(w.radial)
  const bias=gravity(f,r).negate().add(V().crossVectors(omega,r).cross(omega).negate())
    .addScaledVector(V().crossVectors(omega,f.v),2)
  return {delta,v,bias}
}
function inertial(f,p,v,targetAcceleration){
  const r=f.p.clone().add(f.world.radial)
  const bias=(targetAcceleration??gravity(f,p.clone().add(f.world.radial))).sub(gravity(f,r))
    .sub(moonGravity(f.p,f.world,f.orbitTime))
  return {delta:p.clone().sub(f.p),v,bias}
}

function clearanceGoal(f,point){
  if(f.deep)return fixed(f,point)
  const {omega,radial}=f.world
  const arm=point.clone().add(radial)
  const relative=f.v.clone().add(V().crossVectors(omega,f.p.clone().sub(point)))
  return inertial(f,point,relative,V().crossVectors(omega,V().crossVectors(omega,arm)))
}

// Brake in all three axes before asking for a new heading. Keeping the
// present attitude avoids spinning the valves through their dead zones.
// Only the actuators may change the velocity, even under time compression.
function matchVelocity(f,v,bias){
  const aim=V(0,0,-1).applyQuaternion(f.q)
  const accel=v.clone().multiplyScalar(-3).add(bias)
  return {aim,accel,phase:'相对制动',limit:16}
}

// Approach a safe height over the gap, tracking the nearest azimuth instead
// of chasing a point that has moved around Saturn during the transfer.
function ringGoal(f){
  const {normal,radial,along,height}=ringMotion(f)
  const r=division.radius,offset=Math.max(110,f.clearance+60)
  const point=radial.multiplyScalar(r).addScaledVector(normal,height<0?-offset:offset)
  const v=V().crossVectors(f.world.omega,f.p.clone().add(f.world.radial)).add(f.v)
    .addScaledVector(along,-Math.sqrt(f.world.mu/r))
  return inertial(f,point.sub(f.world.radial),v)
}

// Stand off in the gate's prograde (+Z) corridor. It orbits the Moon, so
// the point 8 km ahead has a different velocity from the gate centre.
// From the back, clear the rim laterally before entering that corridor.
function gateGoal(f,ap,site){
  const {p,v,q,omega}=facilityState(site.id,f.orbitTime)
  const local=f.p.clone().sub(p).applyQuaternion(q.clone().invert())
  // Choose the side corridor before accelerating. A 15 km sidestep in
  // the last 250 km can exceed the cold transverse coils' authority.
  if(!ap.gateLeg&&local.z<3000){
    ap.gateLeg=V(local.x,local.y,0)
    if(ap.gateLeg.lengthSq()<1)ap.gateLeg.y=1
    ap.gateLeg.setLength(15000).z=5000
  }
  if(ap.gateLeg&&local.distanceTo(ap.gateLeg)<200){
    ap.gateLeg=null
    ap.oriented=false
    ap.settling=undefined
  }
  const arm=(ap.gateLeg?.clone()??V(0,0,8000)).applyQuaternion(q)
  const point=p.clone().add(arm)
  const arc=lunarApproach(f,ap,point)
  if(arc)return {...inertial(f,arc.point,arc.relative),stop:0}
  const relative=f.v.clone().sub(v).sub(V().crossVectors(omega,arm))
    .add(V().crossVectors(f.world.omega,f.p.clone().sub(point)))
  const goal=inertial(f,point,relative)
  goal.bias.add(moonGravity(point,f.world,f.orbitTime))
  return {...goal,stop:0,name:site.name,face:p.sub(f.p)}
}

function destination(f,ap){
  const site=facility(f.mark)
  if(site?.lunarGate)return gateGoal(f,ap,site)
  if(site?.lunar){
    const {point,relative}=lunarApproach(f,ap)
    return {...inertial(f,point,relative),stop:0,name:'千帆'}
  }
  if(site){
    const {p,relative}=facilityMotion(f,site.id)
    return {...inertial(f,p,relative),stop:site.span*1.14,name:site.name}
  }
  if(f.mark==='ring')return {...ringGoal(f),stop:0,name:'卡西尼缝'}
  if(f.mark==='gate'){
    const normal=f.normal
    const point=f.gate
    const approach=f.p.clone().sub(point)
    ap.side??=Math.sign(approach.dot(normal))||1
    const axial=approach.dot(normal)*ap.side
    const radial=approach.addScaledVector(normal,-axial*ap.side).length()
    // Capture the entry corridor before committing to a transit.
    if(ap.lineup===undefined)ap.lineup=radial>f.aperture*.48&&axial<radial*.88
    const stage=point.clone().addScaledVector(normal,ap.side*f.aperture*1.65)
    if(ap.lineup&&f.p.distanceTo(stage)<18)ap.lineup=false
    const goal=fixed(f,ap.lineup?stage:point,f.low?f.port.v:undefined)
    return {...goal,stop:0,pass:!ap.lineup,name:'星门'}
  }
  if(f.mark==='port'){
    const center=(f.dockMin+f.dockMax)/2
    ap.front??=Math.hypot(f.p.x,f.p.y)>100||f.p.z<center
    if(ap.front&&f.p.distanceTo(V(0,0,390))<12&&(!f.cruise||f.speed<.5)){
      ap.front=false
      ap.oriented=false
    }
    const point=V(0,0,ap.front?390:center)
    return {...(ap.front&&f.cruise?clearanceGoal(f,point):fixed(f,point)),stop:0,name:'天枢'}
  }
  const a=instrument(f)
  return {...fixed(f,f.target),stop:f.mark==='axis'?0:(a.min+a.max)/2,
    name:f.mark==='probe'?f.world.satellite:f.mark==='relay'?'中继台':f.mark==='axis'?'测点':'远星 04'}
}

// Replan a clearance point when a short, straight leg would intersect
// the station, the back of a gate, or a neighbouring facility.
function diversion(f,ap,delta){
  if(!f.deep&&f.body!=='earth'||ap.transfer)return
  if(ap.via){
    if(f.p.distanceTo(ap.via)>Math.max(12,ap.viaRadius))return ap.via
    // Clear residual drift before a tight turn beside station hardware.
    if(f.cruise&&ap.via.length()<2000&&f.speed>1)return ap.via
    ap.via=null
    ap.oriented=false
    ap.settling=undefined
    ap.checked=0
  }
  // A turn around the station can otherwise cut through the gate rim
  // or the survey satellite. Leave the busy plane first.
  if(leavesStationPlane(f)){
    ap.viaRadius=65
    return ap.via=f.p.clone().addScaledVector(f.world.up,f.p.dot(f.world.up)<-100?-2700:2700)
  }
  if(f.time<ap.checked)return
  ap.checked=f.time+.25
  const path=delta.clone().normalize(),range=delta.length()
  let nearest=Infinity,point
  if(f.deep){
    if(f.mark!=='relay')avoid(relay,f.surveyOffset+23)
    if(f.mark!=='wreck')avoid(wreck,f.surveyOffset+23)
    if(point)return ap.via=point
    return
  }
  const home=f.world.radial,position=f.p.clone().add(home),radius=position.length()
  const behind=-position.dot(path)
  const horizon=position.clone().addScaledVector(path,Math.max(0,Math.min(range,behind)))
  // Reserve room for target drift during alignment. Once on the direct
  // segment, a small change in the projected tangent must not trigger a
  // last-moment turn at peak thrust.
  const guard=ap.oriented?185000:250000
  if(horizon.length()<f.world.eq*1000+guard&&range>100000){
    // Follow the near limb in short chords, never a chord through Earth.
    const up=position.normalize()
    const tangent=path.clone().projectOnPlane(up)
    if(tangent.length()<1e-5)tangent.crossVectors(f.world.axis,up)
    const angle=.35
    // End the segment slowly enough to turn under RCS before the next
    // burn. Cutting this corner at transfer speed can intersect the air.
    ap.viaRadius=1500
    return ap.via=up.multiplyScalar(Math.cos(angle)).addScaledVector(tangent.normalize(),Math.sin(angle))
      .multiplyScalar(Math.max(f.world.distance,Math.min(radius,f.world.distance+250000))).sub(home)
  }
  // Scan the whole low-orbit chord before ignition. At field speed a
  // 320 km look-ahead can leave under two seconds for a lateral diversion.
  function avoid(center,buffer){
    const r=center.clone().sub(f.p)
    const along=r.dot(path)
    if(along<=0||along>=Math.min(range,nearest))return
    const side=path.clone().multiplyScalar(along).sub(r)
    if(side.length()>buffer)return
    if(side.length()<1)side.set(0,1,0).projectOnPlane(path)
    nearest=along
    point=center.clone().add(side.setLength(buffer*1.58))
    ap.viaRadius=Math.min(100,buffer*.11)
  }
  if(f.mark!=='port'||ap.front&&f.p.z<0)avoid(V(0,0,-387),530+f.clearance)
  if(f.mark!=='gate')avoid(f.gate,330+f.clearance)
  if(f.mark!=='probe')avoid(f.world.site,74+f.clearance)
  for(const {id,span} of facilities){
    if(f.mark!==id&&id!=='shuangque'&&id!=='qianfan')avoid(facilityState(id,f.orbitTime).p,span*.8+f.clearance)
  }
  if(point)return ap.via=point
}

function localGuidance(f,ap,lunarLeg){
  if(f.mark==='qianfan'&&nearMoon(f,40000)){
    const s=lunarState(f)
    if(ap.final||s.local.length()<12500&&s.v.length()<35&&!f.helm.preparing){
      ap.final=true
      return descent(f,ap,s)
    }
  }
  const goal=lunarLeg??destination(f,ap)
  const waypoint=ap.lunarArc&&f.p.length()>85e6?null:diversion(f,ap,goal.delta)
  // Aim for the rotating clearance point with physical relative velocity.
  // Trying to hold a straight line in rotating coordinates would demand
  // 2ωv of transverse acceleration throughout a high-speed chord.
  const {delta,v,bias}=waypoint?clearanceGoal(f,waypoint):goal
  const r=delta.length(),stop=waypoint?0:goal.stop
  const distance=r-stop,pass=!waypoint&&goal.pass
  const midcourse=waypoint||ap.lineup||ap.front||ap.lunarArc||ap.gateLeg
  const port=f.mark==='port'&&!midcourse
  const alignAxis=f.mark==='axis'&&r<3
  const dir=delta.clone().normalize()
  let aim=port?V(0,0,-1):alignAxis?beam.clone():dir.clone()
  if(pass&&r<20)aim=f.normal.clone().multiplyScalar(-ap.side)
  if(r<.15&&!port&&!alignAxis)aim=V(0,0,-1).applyQuaternion(f.q)
  if(!midcourse&&goal.face&&r<300)aim=goal.face
  const nose=V(0,0,-1).applyQuaternion(f.q)
  const angle=nose.angleTo(aim)
  const tolerance=port?.02:facility(f.mark)||f.mark==='ring'?.1:.04
  const arrived=Math.abs(distance)<(port?.08:1)&&v.length()<tolerance
  if(!pass&&!midcourse&&arrived&&(angle<.035||f.mark==='ring')){
    return {done:'已抵达'+goal.name+(port?'　按住锁紧':'　转手动驾驶')}
  }
  // Beyond the station, coast during pressure preparation. Point at the
  // destination without spending conventional fuel chasing an orbital speed.
  if(f.helm.preparing)return {aim,accel:V(),phase:'抗压准备',limit:16}
  if(f.cruise&&!midcourse&&f.fuelPercent>20&&r<Math.max(2500,stop+900)&&v.length()<1&&
      f.mark!=='ring'&&f.mark!=='qianfan')idleDrive(f)
  const spec=engine(f),speed=v.length(),closing=v.dot(dir)
  const field=f.cruise
  if(ap.maxSpeed===undefined||ap.field!==field||ap.settling===undefined){
    ap.field=field
    if(field&&f.charge<speed+1&&!pass)return {error:'场驱余量不足　无法减速交会'}
    ap.maxSpeed=field?cruiseCeiling(f,speed,closing*Math.sign(distance)):f.deltaV*.36
  }
  const span=Math.abs(distance)
  // Allow for attitude changes and cold lateral valves. Leave extra coast
  // distance before meeting the braking parabola. Shorter legs approach
  // exponentially to avoid chatter and overshooting a moving target.
  const brake=spec.reverse/f.mass*.82
  const lag=1.45
  const reserve=brake*lag
  // Give cold lateral coils time to divert around station hardware.
  // Taper back to precise terminal control in the last kilometre.
  const station=waypoint?waypoint.length()<2000:f.mark==='port'||f.mark==='gate'||f.mark==='probe'
  const fieldLag=station?1.3+5*span/(span+1200)*350000/(span+350000):1.3
  const envelope=field?approachSpeed(f,distance,closing,fieldLag):
    (2*brake*span)/(Math.sqrt(reserve**2+2*brake*span)+reserve)
  const wanted=Math.min(ap.maxSpeed,span*.58,envelope)
  // Check once per leg so an offset approach cannot cycle between braking
  // and thrust. Keep useful inbound velocity on an already safe intercept.
  if(ap.settling===undefined){
    const lateral=Math.sqrt(Math.max(0,speed*speed-closing*closing))
    // With transverse coils still cold, even a small cross-track velocity
    // can turn the sight faster than a hull under full axial thrust.
    const driftLimit=field&&f.heavy?Math.max(100,span/12000):Math.max(3,wanted*.085)
    ap.settling=f.mark!=='ring'&&speed>2&&(
      closing < -Math.max(1,wanted*.04)||lateral>driftLimit||
      speed>Math.max(5,wanted*1.25))
  }
  if(ap.settling){
    if(speed>.1)return matchVelocity(f,v,bias)
    ap.settling=false
    // The previous inbound speed was spent matching the new leg.
    if(field)ap.maxSpeed=cruiseCeiling(f,speed,0)
  }
  const transit=pass?Math.max(6.5,wanted):wanted*Math.sign(distance)
  const commanded=dir.clone().multiplyScalar(transit)
  if(pass&&r<20)commanded.copy(aim).multiplyScalar(6.5).addScaledVector(delta.clone().projectOnPlane(aim),1.5)
  if(!midcourse&&f.mark==='shuangque'&&r<100000){
    // A near-axial arrival from the Moon may intersect a lift ribbon
    // before reaching the normal stand-off distance. Approach from the
    // nearer side of the plane of the two cables.
    const {q}=facilityState(f.mark,f.orbitTime)
    const across=V(0,0,1).applyQuaternion(q)
    const z=-delta.dot(across)
    if(Math.abs(z)<1100){
      ap.side??=Math.sign(z)||1
      commanded.addScaledVector(across,ap.side*Math.min(80,(1100-Math.abs(z))*.38))
    }
  }
  const error=commanded.sub(v)
  const limit=span<20?1:span<140?4:16
  const accelLimit=field?fieldRating(f):spec.forward/f.mass
  const accel=error.multiplyScalar(2.45).clampLength(0,accelLimit).add(bias)
  const braking=closing>transit+.1||speed>Math.abs(transit)+1
  let phase=waypoint?'绕行':ap.lunarArc?'绕月':ap.front||ap.lineup||ap.gateLeg?'进场':pass&&r<100?'穿门':span<65?'交会':
    braking?'制动':accel.length()<.1?'滑行':'推进'
  if(!ap.oriented){
    if(angle<(field?.004:.04)&&f.spin.length()<(field?.02:.065)||Math.abs(closing)>Math.max(1.5,wanted*.5))ap.oriented=true
    else{
      phase='对齐'
      // Continue holding a settled approach as the hull slews. A lateral
      // drift during a long turn can move the entry corridor behind us.
      if(speed<1)accel.copy(bias).addScaledVector(v,-2.45)
      else accel.setScalar(0)
    }
  }
  return {aim,accel,phase,limit}
}

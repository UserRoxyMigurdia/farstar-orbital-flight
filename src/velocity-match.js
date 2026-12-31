import {Vector3} from 'three'
import {earthTarget,facilityMotion} from './earthworks.js'
import {moonGravity,solarGravity,targetMotion} from './solar.js'
import {ringMotion} from './ring-space.js'
import {harbor} from './harbor.js'
import {tides} from './blackhole.js'

// Use the instrument's reference on both the current and predicted states.
// In particular, a lunar target can be stationary relative to the pilot
// while both cross hundreds of kilometres per second in station coordinates.
export function relativeVelocity(f,state=f){
  if(f.moored&&f.mark===f.moored.id)return new Vector3()
  if(earthTarget(f.mark))return facilityMotion(state,f.mark).relative
  if(f.mark==='pod')return state.v.clone().sub(f.job.drift)
  if(f.mark==='world')return targetMotion(state,f.course).relative
  if(f.besideIce)return ringMotion(state).relative
  if(!f.low||f.mark==='probe')return state.v
  if(f.mark==='gate')return state.v.clone().sub((state===f?f.port:harbor(state.orbitTime)).v)
  return ringMotion(state).relative
}

export function canVelocityMatch(f){
  return !f.arrival&&!f.result&&!f.air&&!f.unattended&&!f.landed&&!f.capturing&&!f.moored&&
    !(f.mark==='pod'&&f.job?.phase===2)&&f.fuel>.001
}

// Rotation, sampling, locking and taking a line all remain available.
export function translationInput(f,keys){
  for(const key of keys){
    if(key==='KeyW'||key==='KeyS'||key==='KeyA'||key==='KeyD')return true
    if(f.heavy?key==='ShiftLeft'||key==='ShiftRight'||key==='ControlLeft'||key==='ControlRight'||
      key==='KeyU'||key==='KeyK':key==='KeyQ'||key==='KeyE')return true
  }
  return false
}

export function stopMatch(f,message){
  if(!f.velocityMatch)return false
  f.velocityMatch=false
  if(f.matchDrive&&f.helm.preparing)f.helm.disarm(f)
  f.matchDrive=false
  f.helm.holds?.setScalar(0)
  f.power=f.helm.acceleration=0;f.burn.setScalar(0)
  if(message)f.notify(message)
  return true
}

export function setMatch(f,enabled){
  if(!enabled)return stopMatch(f,'已解除速度匹配')
  if(f.velocityMatch)return true
  if(!canVelocityMatch(f)){
    f.notify(f.air?'大气层内无法匹配速度':f.landed||f.moored?'离港后可匹配速度':'当前无法匹配速度')
    return false
  }
  const speed=f.relative.length(),field=speed>f.deltaV
  if(field&&(f.cruise||!f.fast||f.deep||speed>f.charge)){
    f.notify('推进余量不足　无法匹配速度')
    return false
  }
  // Keep cruise's pressure cycle only when the stop actually requires
  // field thrust. At low speed use the jets straight away.
  f.matchDrive=field
  if(field&&f.autopilot)f.autopilot.prepared=false
  f.cancelAutopilot()
  f.fastPrep=false
  f.dockMode=''
  f.started=f.velocityMatch=true
  f.notify('自动匹配相对速度　再次按空格解除')
  return true
}

// Estimate next tick's residual velocity without a burn. Target ephemerides
// and free fall are evaluated at the same epoch as the actual integrator.
// Request only acceleration: the helm meters real valves, fuel, charge and
// shear limits. There is no teleport, forced orientation or position servo.
export function matchRequest(f,dt,drift){
  if(f.matchDrive&&!f.cruise){
    if(!f.helm.recovery&&!f.helm.preparing)f.toggleDrive()
    if(!f.cruise)return new Vector3()
  }
  if(f.cruise&&f.charge<=0){
    stopMatch(f,'场驱余量耗尽　速度匹配解除')
    return
  }
  const gravity=(p,v)=>f.solar?solarGravity(p,f.orbitTime):f.deep?tides(p,v):
    drift(p,v,f.world).add(moonGravity(p,f.world,f.orbitTime))
  const a=gravity(f.p,f.v)
  const next={body:f.body,orbitTime:f.orbitTime+dt,
    p:f.p.clone().addScaledVector(f.v,dt).addScaledVector(a,.5*dt*dt),
    v:f.v.clone().addScaledVector(a,dt)}
  const residual=relativeVelocity(f,next)
  if(f.mark==='pod'&&f.job.contract?.kind!=='scan')
    residual.addScaledVector(gravity(f.job.pod,f.job.drift),-dt)
  return residual.multiplyScalar(-1/dt)
}

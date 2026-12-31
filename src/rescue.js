import {Vector3} from 'three'
import {shadow,tides} from './blackhole.js'
import {ringMotion,ringOrbit} from './ring-space.js'

const V=(...args)=>new Vector3(...args)
export const legs=[
  {name:'穿门急送',place:'地球 → 土星',goal:32,skill:'稳速过门',tip:'以 22–42 m/s 穿门',
    call:'白鹭号失联。把应急中继送到土星，接通近环搜救队。',done:'中继上线。白鹭号的最后一段录音，卡在土星环的冰粒回波里。'},
  {name:'贴环搜索',place:'土星 · 卡西尼缝',goal:24,skill:'连续收听',tip:'一次连续收满 6 秒',
    call:'冰粒之间有一段微弱的呼救。下到接收高度，收齐录音后拉起。',done:'“这里是白鹭。我们搭救生舱穿了门，主电源没了，能看到黑洞……”'},
  {name:'黑洞接应',place:'黑洞 · 外侧轨道',goal:38,skill:'柔性接索',tip:'接索 ≤ 2 m/s，全程不断索',
    call:'救生舱正在漂移。靠近后反推减速，再投出回收索。',done:'“收到，绞盘在动了。两个人都在。谢谢你们来接我们。”'}
]
export const podMass=3200,podRadius=3.6,reach=150,lockSpeed=6
// A line is paid out from the capture frame. Leave room to brake and
// reel in even on a hull whose frame is beyond the original 150 m reach.
export const lineReach=berth=>Math.max(reach,Math.ceil(berth+46))
const scanSeconds=6,captureSeconds=2
const reelRate=7,fastReelRate=19
const nose=V(0,0,-1)

export function launchRescue(f,index){
  if(!Number.isInteger(index)||!legs[index])return false
  f.reset()
  // Stage only initial conditions. The regular engines, attitude control,
  // collision surfaces and rotating-frame integrator own the entire flight.
  f.trial=true
  const j=f.job={index,phase:0,progress:0,skill:false,streak:0,breaks:0}
  if(index===0){
    f.destination='saturn'
    f.p.copy(f.gate).addScaledVector(f.normal,510)
    f.q.setFromUnitVectors(nose,f.normal.clone().negate())
  }else if(index===1){
    f.body='saturn';f.destination='earth'
    f.low=true
    f.mark='ring'
    // Even the widest hull can sample without entering the solid ice.
    j.floor=Math.max(48,Math.ceil(f.clearance)+26)
    j.ceiling=j.floor+40
    j.exit=j.ceiling+28
    const orbit=ringOrbit(0,undefined,j.exit+7,22)
    f.p.copy(orbit.p);f.v.copy(orbit.v);f.q.copy(orbit.q)
  }else{
    f.body='hole';f.destination='earth'
    f.mark='pod'
    f.p.set(-29,47,-456)
    f.q.setFromUnitVectors(nose,shadow)
    j.pod=V(57,6,-322).applyQuaternion(f.q).add(f.p)
    j.drift=V(-.7,.08,-1.2)
    f.v.copy(j.drift).addScaledVector(shadow,11)
    j.berth=f.contactRadius+podRadius+19
    j.reach=lineReach(j.berth)
  }
  f.visited.add(f.body)
  f.syncAngles()
  return true
}

export function recoveryState(f){
  const {pod,drift}=f.job
  const r=pod.clone().sub(f.p),v=f.v.clone().sub(drift)
  const distance=r.length(),speed=v.length(),closing=v.dot(r)/Math.max(.001,distance)
  return {distance,speed,closing,ready:distance<=(f.job.reach??reach)&&speed<=lockSpeed}
}

// Gravity acts on each body separately. A taut cable only pulls along
// its axis. Apply equal and opposite impulses and cap the winch tension.
export function towStep(f,a,dt,held=false,gravity){
  const j=f.job
  const acceleration=gravity??tides(j.pod,j.drift)
  if(j.phase===2){
    const line=j.pod.clone().sub(f.p),distance=line.length()
    line.divideScalar(Math.max(.001,distance))
    const rate=j.drift.clone().sub(f.v).dot(line)
    // Releasing the launch control arms the high gear. A pilot holding
    // through capture cannot accidentally accelerate the winch.
    if(!held)j.released=true
    j.fastReel=held&&j.released&&!j.cradle&&j.length>j.berth
    const rateLimit=j.fastReel?fastReelRate:reelRate
    j.length=Math.max(j.berth,j.length-rateLimit*dt)
    const stretch=distance-j.length
    const tension=stretch>0?Math.max(0,stretch*4600+rate*3100):0
    // Once the pod reaches the capture frame, its dampers can resist
    // compression too. Resolve the residual relative motion before success.
    if(distance<j.berth+8)j.cradle=true
    if(tension>110000||distance>(j.reach??reach)+24){
      j.phase=0;j.progress=0;j.breaks++
      j.cradle=j.skill=false
      f.notify('回收索脱扣　重新接近后投索')
    }else if(j.cradle){
      const reaction=j.drift.clone().sub(f.v).multiplyScalar(1.92)
        .addScaledVector(line,distance-j.berth).multiplyScalar(podMass).clampLength(0,25000)
      a.addScaledVector(reaction,1/f.mass)
      acceleration.addScaledVector(reaction,-1/podMass)
    }else{
      const pull=Math.min(48000,tension)
      a.addScaledVector(line,pull/f.mass)
      acceleration.addScaledVector(line,-pull/podMass)
    }
  }
  j.pod.addScaledVector(j.drift,dt).addScaledVector(acceleration,.5*dt*dt)
  j.drift.addScaledVector(acceleration,dt)
}

function secure(f){
  f.result='jobDone'
  f.job.progress=1
}
export function capsule(f,keys,dt){
  const j=f.job
  const {speed,distance,ready}=recoveryState(f)
  if(distance<=f.contactRadius+podRadius){
    f.result='podImpact'
    f.impact={kind:f.result,velocity:f.v.clone().sub(j.drift),normal:f.p.clone().sub(j.pod).normalize(),otherMass:podMass}
    return
  }
  if(j.phase===2){
    j.progress=Math.max(0,Math.min(1,(j.start-distance)/Math.max(1,j.start-j.berth)))
    if(j.cradle&&Math.abs(distance-j.berth)<=2&&speed<=1.4)secure(f)
    return
  }
  j.phase=ready?1:0
  if(ready&&keys.has(f.heavy?'Enter':'Space')){
    j.progress=Math.min(1,j.progress+dt/captureSeconds)
    if(j.progress>=1-1e-8){
      j.phase=2
      j.speed=speed
      j.skill=speed<=2&&!j.breaks
      j.released=j.fastReel=false
      j.start=j.length=distance
      j.attached=f.time
      j.progress=0
    }
  }else j.progress=0
}

// Called only after the regular physical collision checks. All timers use
// integrated seconds, independent of view, frame rate and UI visibility.
export function rescueStep(f,keys,dt){
  const j=f.job
  if(j.index===0){
    if(f.transits>1||f.body!==(f.transits?'saturn':'earth')||f.p.length()>5200)f.result='jobLost'
    else if(!f.transits){
      // Leave some dead band between the burn and coast cues so a tiny
      // orbital drift doesn't repeatedly ask the pilot to tap the engine.
      // Closing on the centre falls to zero on an off-centre crossing.
      // Measure motion through the plane, including a rear approach.
      j.coast=Math.abs(f.v.dot(f.normal))>=(j.coast?22:29)
      j.progress=Math.min(1,Math.max(0,1-f.distance/510))
    }
    else{
      if(!j.phase){
        j.phase=1;j.progress=0
        j.skill=j.speed>=22&&j.speed<=42
      }
      j.progress=f.speed<=12?Math.min(1,j.progress+dt/2.5):0
      if(j.progress>=1-1e-8)secure(f)
    }
  }else if(j.index===1){
    if(f.body!=='saturn'||!f.low){f.result='jobLost';return}
    const {height}=ringMotion(f)
    if(Math.abs(height)>2000){f.result='jobLost';return}
    if(j.phase===2){
      if(height>=j.exit)secure(f)
    }else if(height>=j.floor&&height<=j.ceiling){
      j.phase=1
      j.streak+=dt
      j.progress=Math.min(1,j.progress+dt/scanSeconds)
      if(j.progress>=1-1e-8){
        j.phase=2
        j.skill=j.streak>=scanSeconds-1e-8
      }
    }else j.streak=0
  }else if(!f.deep||f.p.distanceTo(j.pod)>2400)f.result='jobLost'
  else capsule(f,keys,dt)
}

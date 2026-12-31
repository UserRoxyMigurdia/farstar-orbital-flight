import {Vector3} from 'three'
import {Helm} from './helm.js'
import {command,stopBurn,fieldThrust,sideThrust} from './thrust-profile.js'
import {heavyEngine,fireJets,trimGain} from './thrusters.js'

export {fieldThrust}
export const preparation=120, countdown=30, reserve=56e6, recoveryTime=30
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export const {dry,exhaust}=heavyEngine,propellant=33000
const crossRatio=sideThrust/fieldThrust
const phases=[
  [20,'全员入舱','约束带与舱盖闭锁'],
  [70,'缓冲液充填','浸液舱排气 · 逐舱均压'],
  [100,'循环建立','全员呼吸回路与生命遥测'],
  [preparation,'补偿场校准','核对首尾场差 · 主驱闭锁']
]
const V=(...v)=>new Vector3(...v)
const held=k=>k.has('KeyW')||k.has('KeyS')||k.has('KeyA')||k.has('KeyD')||
  k.has('ControlLeft')||k.has('ControlRight')||k.has('ShiftLeft')||k.has('ShiftRight')||k.has('KeyK')||k.has('KeyU')

function estimate(f,axis,velocity,mass,first){
  const spec=f.variant??heavyEngine
  const rating=f.cruise?fieldThrust*(axis==='z'?1:crossRatio):
    axis==='z'?(velocity>0?spec.forward:spec.reverse):spec.lateral
  return stopBurn(f,axis,velocity,rating*f.helm.throttle(f),mass,exhaust,first)
}

// Independent, read-only dead reckoning for the pilot's stop display.
// Zero one ship-relative component at a time. Other components coast during
// that burn. Hold attitude, selected thrust and target velocity constant.
// No target tracking or autopilot commands are sent back to the controller.
export function brakingPlan(f,relative=f.localSpeed){
  const v=relative.clone(),drift=V(),steps=[]
  const throttle=f.helm.throttle(f)
  let mass=f.mass,seconds=0,required=0
  const lateral=Math.abs(v.x)>=Math.abs(v.y)?['x','y']:['y','x']
  for(const axis of ['z',...lateral]){
    const speed=Math.abs(v[axis])
    if(speed<.005){v[axis]=0;continue}
    const positive=v[axis]>0
    const key=axis==='z'?(positive?'W':'S'):axis==='x'?(positive?'A':'D'):(positive?'Ctrl':'Shift')
    required+=speed
    if(required>f.deltaV)return {steps,short:true,distance:null,seconds:null,throttle}
    const {duration,along,spent}=estimate(f,axis,v[axis],mass,!steps.length)
    mass-=spent
    drift[axis]+=positive?along:-along
    v[axis]=0
    drift.addScaledVector(v,duration)
    seconds+=duration
    steps.push({key,duration})
  }
  return {steps,short:false,distance:drift.length(),seconds,throttle}
}

// Fictional protection: immersion limits local pressure gradients. The
// field must accelerate the whole crew and hull, not merely the engine.
export class Titan extends Helm{
  constructor(){
    super()
    this.elapsed=0
    this.preparing=false
    this.recovery=0
    this.returnLevel=0
    this.interlock=false
    this.fine=false
    this.stress=0
    this.damage=0
    this.holds=V()
  }
  clear(){
    super.clear()
    this.holds.setScalar(0)
  }
  stop(f,z=f.localSpeed.z){
    return estimate(f,'z',Math.min(0,z),f.mass,true)
  }
  get progress(){return Math.min(1,this.elapsed/preparation)}
  get remaining(){return Math.max(0,(this.elapsed<preparation?preparation:preparation+countdown)-this.elapsed)}
  // Use the simulation clock for both the warning envelope and digits.
  // Round up after discarding the sub-tick drift from the 120 Hz sum.
  get timerSeconds(){return Math.ceil((this.recovery||this.remaining)-1e-7)}
  get finalSeconds(){return this.preparing&&this.elapsed>=preparation?this.timerSeconds:0}
  get pressureLevel(){return this.recovery?this.fluid:this.finalSeconds?this.remaining/countdown:this.progress}
  get phase(){return phases.find(([end])=>this.elapsed<end)||[preparation+countdown,'场驱倒计时','松开推力键 · 等待解锁']}
  // Reservoir and seat latch live on the ship. Cutting the drive with X,
  // crossing a gate or re-opening the walk view cannot skip the return cycle.
  get fluid(){
    if(this.recovery)return this.returnLevel*smooth((this.recovery-2)/(recoveryTime-2))
    return smooth((this.elapsed-20)/50)
  }
  get seal(){return this.recovery?smooth(this.recovery/2):smooth((this.elapsed-2)/13)}
  drain(dt){
    this.recovery=this.recovery-dt<1e-8?0:this.recovery-dt
    if(!this.recovery)this.returnLevel=0
  }
  disarm(f){
    if(!this.recovery&&(f.cruise||this.fluid>0)){
      this.returnLevel=f.cruise?1:this.fluid
      this.recovery=recoveryTime
    }
    this.holds.setScalar(0)
    this.preparing=this.interlock=f.cruise=false
    this.elapsed=0
    this.pending.setScalar(0)
  }
  request(f){
    if(f.unattended)return false
    if(this.recovery){f.notify('缓冲液回收中　常规推进可用');return false}
    if(this.preparing||f.cruise){
      const active=f.cruise
      this.disarm(f)
      f.notify(this.recovery?'主驱断电　回收缓冲液 00:30':active?'主驱断电　保持惯性滑行':'准备中止　乘员舱复位')
    }else{
      if(f.charge<=0){f.notify('场驱储备耗尽');return false}
      f.started=this.preparing=true
      this.elapsed=0
      f.notify('全员抗压准备　X 中止')
    }
    return true
  }
  // Relative mouse input must not queue seconds of yaw on a slow hull.
  // Reversing direction cancels unserved hand motion, never angular momentum.
  steer(x,y,roll=0,firing=false){
    const request=V(y,-x,roll)
    const cap=firing?.009:.061
    for(const axis of ['x','y','z']){
      if(this.pending[axis]*request[axis]<0)this.pending[axis]=0
    }
    this.pending.add(request).clampScalar(-cap,cap)
  }
  retro(f){
    return this.throttle(f)*(f.cruise?fieldThrust:(f.variant?.reverse??heavyEngine.reverse)/f.mass)
  }
  throttle(f){
    return this.gain*(this.fine?(f.cruise?.01:trimGain):1)
  }
  // Range to an altitude shell along the current hull axis after a burn.
  // Include transverse coast while reversing. No gravity, steering or
  // change in thrust during the estimate. Never feed it back to the helm.
  margin(f,radius){
    const v=f.localSpeed
    if(!f.cruise||v.z>=0||-v.z>f.charge)return null
    const {duration:t,along}=this.stop(f,v.z)
    const r=f.target.clone().sub(f.p).applyQuaternion(f.q.clone().invert())
    const across=(r.x-v.x*t)**2+(r.y-v.y*t)**2
    if(across>=radius**2||r.z>=0)return null
    return -r.z-Math.sqrt(radius**2-across)-along
  }
  advance(f,keys,dt,aim,request){
    const k=code=>Number(keys.has(code))
    if(this.preparing){
      this.elapsed+=dt
      if(Math.abs(this.elapsed-preparation)<1e-8)this.elapsed=preparation
      if(this.elapsed>=preparation+countdown-1e-8){
        this.elapsed=preparation+countdown
        this.preparing=false
        f.cruise=true
        this.holds.setScalar(0)
        this.interlock=held(keys)
        this.pending.setScalar(0)
        f.notify(this.interlock?'主驱闭锁　先松开推力键':f.autopilot?'主驱就绪　自动巡航':f.velocityMatch?'主驱就绪　自动匹配速度':'主驱就绪　手动点火')
      }
    }
    if(!held(keys))this.interlock=false
    this.fine=!!k('KeyZ')
    const pitch=k('ArrowUp')-k('ArrowDown')
    const yaw=k('ArrowLeft')-k('ArrowRight')
    const roll=Number(keys.has('KeyQ')||keys.has('Comma'))-Number(keys.has('KeyE')||keys.has('Period'))
    // Opposed commands or a release close just that axis's valve.
    const manual=this.interlock?0:1
    const up=k('ShiftLeft')||k('ShiftRight')||k('KeyU')
    const down=k('ControlLeft')||k('ControlRight')||k('KeyK')
    const spec=f.variant??heavyEngine
    const sticks=V(k('KeyD')-k('KeyA'),up-down,k('KeyS')-k('KeyW'))
    // During cruise a lateral correction alone can exceed 400 m/s².
    // The shear limiter below meters the axial component as the hull
    // turns; a trim within the side coils' rating need not lock the RCS.
    const trim=f.autopilot?sideThrust:400
    const firing=f.cruise&&f.charge>0&&!!manual&&(request?request.lengthSq()>trim*trim:!!sticks.lengthSq())
    this.orient(f,V(pitch,yaw,roll),this.fine,dt,firing,aim)
    if(request){
      sticks.copy(request).applyQuaternion(f.q.clone().invert())
      const side=f.cruise?fieldThrust*crossRatio:spec.lateral/f.mass
      sticks.x/=side;sticks.y/=side
      sticks.z/=f.cruise?fieldThrust:(sticks.z>0?spec.reverse:spec.forward)/f.mass
    }
    if(f.cruise&&(request||aim)){
      // While heading guidance is shedding a high coasting spin, limit
      // instantaneous ignition to the shear budget. An unassisted pilot
      // retains full control, including the ability to overload the hull.
      const omega=f.world.omega.clone().applyQuaternion(f.q.clone().invert()).add(f.spin)
      const transverse=Math.hypot(sticks.x,sticks.y)
      const lateral=Math.min(1,transverse)
      if(request&&transverse>1){sticks.x/=transverse;sticks.y/=transverse}
      const axial=(.92-.66*lateral*lateral)/(.54+(omega.x**2+omega.y**2)/.041**2)
      sticks.z=Math.max(-axial,Math.min(axial,sticks.z))
    }
    // Automated valves can meter a partial burn but never exceed the same
    // time-dependent rating as the pilot.
    const valve=axis=>{
      const demand=sticks[axis]*manual
      const open=command(f,axis,Math.sign(demand),dt)
      return Math.abs(demand)<Math.abs(open)?demand:open
    }
    const x=valve('x'),y=valve('y'),z=valve('z')
    const gain=request?1:this.throttle(f)
    let a
    if(f.cruise){
      const thrust=V(x*crossRatio,y*crossRatio,z).multiplyScalar(gain)
      if(thrust.lengthSq()>1)thrust.normalize()
      const dv=Math.min(f.charge,thrust.length()*fieldThrust*dt)
      f.charge-=dv
      a=thrust.setLength(dv/dt)
      f.burn.copy(a).multiplyScalar(2.6/fieldThrust)
    }else{
      const {lateral,reverse,forward}=spec
      const force=V(x*lateral,y*lateral,z*(z>0?reverse:forward)).multiplyScalar(gain)
      a=fireJets(f,force,dt)
    }
    f.power=f.burn.length()
    this.acceleration=a.length()
    // Load comes from rotating an energised axial field and from uneven
    // transverse thrust, never absolute speed in a chosen frame. Axial
    // braking with a stable attitude is safe, including through v=0.
    const angular=f.cruise?f.world.omega.clone().applyQuaternion(f.q.clone().invert()).add(f.spin):f.spin
    const turn=Math.hypot(angular.x,angular.y)
    const axial=Math.abs(a.z)/fieldThrust
    const shear=Math.hypot(a.x,a.y)/fieldThrust
    this.stress=f.cruise?.54*axial+axial*(turn/.041)**2+.66*(shear/crossRatio)**2:
      Math.max(0,(f.spin.length()-.45)*1.5)
    this.damage=Math.min(1,Math.max(0,this.damage+dt*(this.stress>1?(this.stress-1)*.85:-.035)))
    if(this.damage>=1){
      f.result='breakup'
      f.impact={kind:f.result,velocity:V(),normal:V(0,0,1).applyQuaternion(f.q)}
    }
    return a.applyQuaternion(f.q)
  }
}

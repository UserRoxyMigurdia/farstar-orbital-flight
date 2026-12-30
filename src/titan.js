import {Vector3} from 'three'
import {Helm} from './helm.js'

export const preparation=120, countdown=10, fieldThrust=80000, reserve=28e6
export const dry=105000, propellant=22000, exhaust=6200
const phases=[
  [20,'全员入舱','约束带与舱盖闭锁'],
  [70,'缓冲液充填','浸液舱排气 · 逐舱均压'],
  [100,'循环建立','全员呼吸回路与生命遥测'],
  [120,'补偿场校准','核对首尾场差 · 主驱闭锁']
]
const V=(...v)=>new Vector3(...v)
const held=k=>k.has('KeyW')||k.has('KeyS')||k.has('KeyQ')||k.has('KeyE')||
  k.has('ControlLeft')||k.has('ControlRight')||k.has('ShiftLeft')||k.has('ShiftRight')||k.has('KeyK')||k.has('KeyU')

// Fictional protection: immersion limits local pressure gradients. The
// field must accelerate the whole crew and hull, not merely the engine.
export class Titan extends Helm{
  constructor(){
    super()
    this.elapsed=0
    this.preparing=false
    this.interlock=false
    this.fine=false
    this.stress=0
    this.damage=0
  }
  get progress(){return Math.min(1,this.elapsed/preparation)}
  get remaining(){return Math.max(0,(this.elapsed<preparation?preparation:preparation+countdown)-this.elapsed)}
  get phase(){return phases.find(([end])=>this.elapsed<end)||[130,'高速倒数','松开推力键 · 等待解锁']}
  disarm(f){
    this.preparing=this.interlock=f.cruise=false
    this.elapsed=0
    this.pending.setScalar(0)
  }
  request(f){
    if(this.preparing||f.cruise){
      const active=f.cruise
      this.disarm(f)
      f.notify(active?'主驱断电　保持惯性滑行':'准备中止　乘员舱复位')
    }else{
      if(f.charge<=0){f.notify('场驱储备耗尽');return false}
      f.started=this.preparing=true
      this.elapsed=0
      f.notify('全员抗压准备　X 中止')
    }
    return true
  }
  retro(f){
    return this.throttle(f)*(f.cruise?fieldThrust:(f.variant?.reverse??810000)/((f.variant?.dry??dry)+f.fuel))
  }
  throttle(f){
    return this.gain*(this.fine?(f.cruise?.01:.12):1)
  }
  // Range to an altitude shell along the current hull axis after a burn.
  // Include transverse coast while reversing. No gravity, steering or
  // change in thrust during the estimate. Never feed it back to the helm.
  margin(f,radius){
    const v=f.localSpeed
    if(!f.cruise||v.z>=0||-v.z>f.charge)return null
    const a=this.retro(f),t=-v.z/a
    const r=f.target.clone().sub(f.p).applyQuaternion(f.q.clone().invert())
    const across=(r.x-v.x*t)**2+(r.y-v.y*t)**2
    if(across>=radius**2||r.z>=0)return null
    return -r.z-Math.sqrt(radius**2-across)-.5*a*t*t
  }
  advance(f,keys,dt){
    const k=code=>Number(keys.has(code))
    if(this.preparing){
      this.elapsed+=dt
      if(Math.abs(this.elapsed-preparation)<1e-8)this.elapsed=preparation
      if(this.elapsed>=preparation+countdown-1e-8){
        this.elapsed=preparation+countdown
        this.preparing=false
        f.cruise=true
        this.interlock=held(keys)
        this.pending.setScalar(0)
        f.notify(this.interlock?'主驱闭锁　先松开推力键':'主驱就绪　手动点火')
      }
    }
    if(!held(keys))this.interlock=false
    this.fine=!!k('KeyZ')
    const pitch=k('ArrowUp')-k('ArrowDown')
    const yaw=Number(keys.has('KeyA')||keys.has('ArrowLeft'))-Number(keys.has('KeyD')||keys.has('ArrowRight'))
    const roll=k('Comma')-k('Period')
    this.orient(f,V(pitch,yaw,roll),this.fine,dt)
    const x=k('KeyE')-k('KeyQ'),z=k('KeyS')-k('KeyW')
    const y=Number(!!(k('ShiftLeft')||k('ShiftRight')||k('KeyU')))-Number(!!(k('ControlLeft')||k('ControlRight')||k('KeyK')))
    const gain=this.throttle(f)
    let a
    if(f.cruise){
      const thrust=V(x*.055,y*.055,z).multiplyScalar(this.interlock?0:gain)
      if(thrust.lengthSq()>1)thrust.normalize()
      const dv=Math.min(f.charge,thrust.length()*fieldThrust*dt)
      f.charge-=dv
      a=thrust.setLength(dv/dt)
      f.burn.copy(a).multiplyScalar(2.6/fieldThrust)
    }else{
      const {lateral=312000,reverse=810000,forward=1140000,dry:base=dry}=f.variant??{}
      const force=V(x*lateral,y*lateral,z*(z>0?reverse:forward)).multiplyScalar(gain)
      const cost=force.manhattanLength()*dt/exhaust
      if(cost>f.fuel)force.multiplyScalar(f.fuel/cost)
      const spent=Math.min(f.fuel,cost)
      f.fuel-=spent
      f.burn.copy(force).divideScalar(forward)
      a=force.divideScalar(base+f.fuel+.5*spent)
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
    this.stress=f.cruise?.54*axial+axial*(turn/.041)**2+.66*(shear/.055)**2:
      Math.max(0,(f.spin.length()-.45)*1.5)
    this.damage=Math.min(1,Math.max(0,this.damage+dt*(this.stress>1?(this.stress-1)*.85:-.035)))
    if(this.damage>=1){
      f.result='breakup'
      f.impact={kind:f.result,velocity:V(),normal:V(0,0,1).applyQuaternion(f.q)}
    }
    return a.applyQuaternion(f.q)
  }
}

import {Euler,Quaternion,Vector3} from 'three'
import {sailMoments} from './explorers.js'
import {drive,fieldAcceleration} from './cruise.js'
import {localRate,pole} from './blackhole.js'

const gains=[.001,.01,.05,.25,.5,1]
const limit=(x,a)=>Math.max(-a,Math.min(a,x))
const V=(...args)=>new Vector3(...args)
const dryMass=10600,exhaust=4340
const axes=['x','y','z']
const holeSpin=pole.clone().multiplyScalar(localRate)
// Specific principal moments (m²) for a long spine with mass concentrated
// around the centre and a heavy annular coil. RCS arm lengths are in metres.
const inertia=V(32,32,9),arm=V(7.5,7.5,4.2),jets=V(64000,64000,47000)
const rates=V(.54,.54,.82)
const heavyMoments=V(179,179,32),heavyArms=V(21,21,8)
const heavyRates=V(.31,.31,.46),flightRates=V(.049,.049,.081)
const heavyJets=V(328000,328000,170000)
const zAxis=V(0,0,1)

function turn(w,dt){
  const n=w.length()
  if(!n)return new Quaternion()
  const s=Math.sin(.5*n*dt)/n
  return new Quaternion(w.x*s,w.y*s,w.z*s,Math.cos(.5*n*dt))
}

// Exact free precession of an axially symmetric rigid body. Split each
// actuator impulse evenly around this drift. Keep angular momentum in the
// inertial frame even though the game's attitude gauges use a rotating one.
function rotate(f,kick,omega,frame,dt,moments){
  omega.addScaledVector(kick,.5)
  f.q.premultiply(turn(frame,-dt))
  if(moments.x===moments.y){
    const spinFactor=moments.z/moments.x
    const twist=omega.z*(1-spinFactor)*dt
    const precession=V(omega.x,omega.y,spinFactor*omega.z)
    f.q.multiply(turn(precession,dt)).multiply(new Quaternion().setFromAxisAngle(zAxis,twist))
    f.spin.copy(omega).applyAxisAngle(zAxis,-twist)
  }else{
    // Asymmetric hulls have three different moments. Solve Euler's midpoint
    // drift and transport angular momentum by the inverse body rotation.
    const momentum=omega.clone().multiply(moments),mid=momentum.clone(),w=V()
    for(let i=0;i<4;i++){
      w.copy(mid).divide(moments)
      mid.cross(w).multiplyScalar(dt*.5).add(momentum)
    }
    w.copy(mid).divide(moments).multiplyScalar(dt*.5)
    const rotation=new Quaternion(w.x,w.y,w.z,1).normalize()
    f.q.multiply(rotation)
    f.spin.copy(momentum).applyQuaternion(rotation.invert()).divide(moments)
  }
  f.q.normalize()
  f.spin.addScaledVector(kick,.5).sub(frame.clone().applyQuaternion(f.q.clone().invert()))
  const a=new Euler().setFromQuaternion(f.q,'YXZ')
  f.pitch=a.x;f.yaw=a.y;f.roll=a.z
}

export class Helm{
  constructor(){
    this.damped=true
    this.index=gains.length-1
    this.torque=V()
    this.pending=V()
    this.acceleration=0
  }
  get gain(){return gains[this.index]}
  step(delta){
    this.index=Math.max(0,Math.min(gains.length-1,this.index+Math.sign(delta)))
    return this.gain
  }
  clear(){
    this.torque.setScalar(0)
    this.pending.setScalar(0)
    this.acceleration=0
  }
  toggle(){
    this.pending.setScalar(0)
    this.damped=!this.damped
    return this.damped
  }
  steer(x,y,roll=0){
    // Relative hand motion. In free mode it is an angular impulse.
    this.pending.add(V(y,-x,roll)).clampScalar(-Math.PI,Math.PI)
  }
  retro(f){
    if(f.explorer)return this.gain*f.explorer.reverse/(f.explorer.dry+f.fuel)
    return this.gain*(f.cruise?fieldAcceleration:65000/(dryMass+f.fuel))
  }
  orient(f,command,fine,dt){
    const frame=f.deep?holeSpin:f.world.omega
    const orbital=frame.clone().applyQuaternion(f.q.clone().invert())
    const omega=orbital.clone().add(f.spin)
    const heavy=f.heavy,slow=heavy&&f.cruise
    const ship=f.variant??f.explorer
    const mass=(ship?.dry??(heavy?105000:dryMass))+f.fuel
    const moments=f.sail?sailMoments(f.rig.spread):ship?.moments??(heavy?heavyMoments:inertia)
    const arms=ship?.arms??(heavy?heavyArms:arm)
    const authority=(ship?.jets??(heavy?heavyJets:jets)).clone().multiply(arms).divide(moments).divideScalar(mass)
    const limits=slow?flightRates:ship?.rates??(heavy?heavyRates:rates)
    if(slow)authority.multiplyScalar(.13)
    const inertial=f.mark==='world'||heavy&&(f.cruise||this.preparing)
    const kick=V()
    // A rate damper counters gyroscopic coupling within available torque.
    // No orientation, flight path or target position is captured.
    const bias=V().crossVectors(omega,omega.clone().multiply(moments)).divide(moments)
    if(!inertial)bias.sub(V().crossVectors(f.spin,orbital))
    for(const axis of axes){
      const a=authority[axis],w=(inertial?omega:f.spin)[axis],stick=command[axis]
      const left=this.pending[axis]
      if(this.damped){
        let target=stick*limits[axis]*(fine?.07:1)
        if(stick)this.pending[axis]=0
        else if(left){
          // Convert drag distance into a rate pulse with a finite slew rate.
          target=Math.sign(left)*Math.min(limits[axis],Math.sqrt(1.6*a*Math.abs(left)),Math.abs(left)*14)
        }
        kick[axis]=limit(target-w+bias[axis]*dt,a*dt)
        if(!stick&&left){
          const next=left-(w+.5*(kick[axis]-bias[axis]*dt))*dt
          this.pending[axis]=Math.abs(next)<1e-7?0:next
        }
      }else{
        const impulse=limit(left,a*dt)
        this.pending[axis]-=impulse
        kick[axis]=limit(stick*a*dt*(fine?.07:1)+impulse,a*dt)
        // Inhibit further spin-up past the RCS operating range. Existing
        // angular momentum can only be removed by an opposing impulse.
        if(Math.abs(w)>(slow?.097:1.5)&&w*kick[axis]>0)kick[axis]=0
      }
    }
    const cost=kick.clone().multiply(moments).divide(arms).manhattanLength()*mass/(heavy?6200:ship?.exhaust??exhaust)
    if(cost>f.fuel)kick.multiplyScalar(f.fuel/cost)
    f.fuel=Math.max(0,f.fuel-cost)
    this.torque.copy(kick).divide(authority).divideScalar(dt)
    rotate(f,kick,omega,frame,dt,moments)
  }
  advance(f,keys,dt){
    const axis=(pos,neg)=>Number(keys.has(pos))-Number(keys.has(neg))
    const fine=keys.has('KeyZ'),boost=!fine&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))
    this.orient(f,V(axis('ArrowUp','ArrowDown'),axis('ArrowLeft','ArrowRight'),axis('Comma','Period')),fine,dt)
    const x=axis('KeyD','KeyA'),y=axis('KeyE','KeyQ'),z=axis('KeyS','KeyW')
    const g=this.gain
    if(f.cruise){
      const a=drive(f,x*g,y*g,z*g,fine,boost,dt)
      this.acceleration=a.length()
      return a
    }
    const ship=f.explorer
    const mass=(ship?.dry??dryMass)+f.fuel
    const lateral=(ship?.lateral??22000)*(boost?2:1)
    const axial=z>0?(ship?.reverse??65000)*(boost?108/65:1):(ship?.forward??91000)*(boost?169/91:1)
    const force=V(x*lateral,y*lateral,z*axial).multiplyScalar(g*(fine?.15:1))
    const cost=force.manhattanLength()*dt/(ship?.exhaust??exhaust)
    if(cost>f.fuel)force.multiplyScalar(f.fuel/cost)
    const spent=Math.min(f.fuel,cost)
    f.fuel-=spent
    f.burn.copy(force).divideScalar(ship?.forward??91000)
    f.power=f.burn.length()
    force.divideScalar(mass-.5*spent)
    this.acceleration=force.length()
    return force.applyQuaternion(f.q)
  }
}

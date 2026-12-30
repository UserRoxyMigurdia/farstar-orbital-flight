import {Euler,Quaternion,Vector3} from 'three'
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
const ratio=inertia.z/inertia.x
const rates=V(.54,.54,.82)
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
function rotate(f,kick,omega,frame,dt){
  omega.addScaledVector(kick,.5)
  const twist=omega.z*(1-ratio)*dt
  const precession=V(omega.x,omega.y,ratio*omega.z)
  f.q.premultiply(turn(frame,-dt)).multiply(turn(precession,dt))
    .multiply(new Quaternion().setFromAxisAngle(zAxis,twist)).normalize()
  f.spin.copy(omega).applyAxisAngle(zAxis,-twist).addScaledVector(kick,.5)
    .sub(frame.clone().applyQuaternion(f.q.clone().invert()))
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
    return this.gain*(f.cruise?fieldAcceleration:65000/(dryMass+f.fuel))
  }
  orient(f,command,fine,dt){
    const frame=f.deep?holeSpin:f.world.omega
    const orbital=frame.clone().applyQuaternion(f.q.clone().invert())
    const omega=orbital.clone().add(f.spin)
    const mass=dryMass+f.fuel
    const authority=jets.clone().multiply(arm).divide(inertia).divideScalar(mass)
    const kick=V()
    // A rate damper counters gyroscopic coupling within available torque.
    // No orientation, flight path or target position is captured.
    const bias=V(-omega.y,omega.x,0).multiplyScalar((1-ratio)*omega.z)
      .sub(V().crossVectors(f.spin,orbital))
    for(const axis of axes){
      const a=authority[axis],w=f.spin[axis],stick=command[axis]
      const left=this.pending[axis]
      if(this.damped){
        let target=stick*rates[axis]*(fine?.07:1)
        if(stick)this.pending[axis]=0
        else if(left){
          // Convert drag distance into a rate pulse with a finite slew rate.
          target=Math.sign(left)*Math.min(rates[axis],Math.sqrt(1.6*a*Math.abs(left)),Math.abs(left)*14)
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
        if(Math.abs(w)>1.5&&w*kick[axis]>0)kick[axis]=0
      }
    }
    const cost=kick.clone().multiply(inertia).divide(arm).manhattanLength()*mass/exhaust
    if(cost>f.fuel)kick.multiplyScalar(f.fuel/cost)
    f.fuel=Math.max(0,f.fuel-cost)
    this.torque.copy(kick).divide(authority).divideScalar(dt)
    rotate(f,kick,omega,frame,dt)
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
    const mass=dryMass+f.fuel
    const lateral=boost?44000:22000
    const axial=z>0?(boost?108000:65000):(boost?169000:91000)
    const force=V(x*lateral,y*lateral,z*axial).multiplyScalar(g*(fine?.15:1))
    const cost=force.manhattanLength()*dt/exhaust
    if(cost>f.fuel)force.multiplyScalar(f.fuel/cost)
    const spent=Math.min(f.fuel,cost)
    f.fuel-=spent
    f.burn.copy(force).divideScalar(91000)
    f.power=f.burn.length()
    force.divideScalar(mass-.5*spent)
    this.acceleration=force.length()
    return force.applyQuaternion(f.q)
  }
}

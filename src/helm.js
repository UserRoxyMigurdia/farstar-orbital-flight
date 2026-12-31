import {Euler,Quaternion,Vector3} from 'three'
import {nearMoon} from './lunar.js'
import {sailMoments} from './explorers.js'
import {engine,fireJets,keelEngine,heavyEngine,trimGain} from './thrusters.js'
import {drive,fieldAcceleration} from './cruise.js'
import {localRate,pole} from './blackhole.js'

const gains=[.001,.01,.05,.25,.5,1]
const limit=(x,a)=>Math.max(-a,Math.min(a,x))
const V=(...args)=>new Vector3(...args)
const {exhaust}=keelEngine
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

// The shortest rotation of the nose (-Z) onto the line of sight, in
// ship axes. Leave roll to the pilot. Exactly aft has no unique turn axis.
function headingError(f,aim){
  const r=aim.applyQuaternion(f.q.clone().invert())
  const side=Math.hypot(r.x,r.y)
  if(side<1e-12*r.length()||!side)return V(0,r.z>0?Math.PI:0,0)
  return V(r.y,-r.x,0).multiplyScalar(Math.atan2(side,-r.z)/side)
}

// Allow braking distance and settle proportionally near the requested angle.
function slew(angle,rate,a,gain){
  return Math.sign(angle)*Math.min(rate,Math.sqrt(1.6*a*Math.abs(angle)),Math.abs(angle)*gain)
}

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

// The light hulls use the same finite jets or charge-limited drive as
// manual control. Requests are expressed on the current reference axes.
// Fold-out landing jets supplement both science hulls on the Moon.
// They use the same propellant and follow the same throttle limit.
function liftRating(f,spec){
  return f.explorer&&nearMoon(f,20000)?Math.max(spec.lateral,5*(spec.dry+spec.fuel)):spec.lateral
}
export function automaticThrust(f,request,dt){
  const local=request.clone().applyQuaternion(f.q.clone().invert())
  if(f.cruise){
    const side=fieldAcceleration*.34
    return drive(f,limit(local.x/side,1),limit(local.y/side,1),limit(local.z/fieldAcceleration,1),false,false,dt)
  }
  const spec=engine(f)
  local.multiplyScalar(f.mass)
  local.x=limit(local.x,spec.lateral)
  local.y=limit(local.y,liftRating(f,spec))
  local.z=Math.min(spec.reverse,Math.max(-spec.forward,local.z))
  return fireJets(f,local,dt).applyQuaternion(f.q)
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
    return this.gain*(f.cruise?fieldAcceleration:engine(f).reverse/f.mass)
  }
  orient(f,command,fine,dt,firing=false,aim=null){
    const frame=f.deep?holeSpin:f.world.omega
    const orbital=frame.clone().applyQuaternion(f.q.clone().invert())
    const omega=orbital.clone().add(f.spin)
    const heavy=f.heavy
    const ship=f.variant??f.explorer
    const mass=f.mass
    const moments=f.sail?sailMoments(f.rig.spread):ship?.moments??(heavy?heavyMoments:inertia)
    const arms=ship?.arms??(heavy?heavyArms:arm)
    const authority=(ship?.jets??(heavy?heavyJets:jets)).clone().multiply(arms).divide(moments).divideScalar(mass)
    if(f.unattended){
      // No rate damping or RCS fuel while nobody is at the controls.
      this.torque.setScalar(0)
      rotate(f,this.torque,omega,frame,dt,moments)
      return
    }
    const limits=firing?flightRates:ship?.rates??(heavy?heavyRates:rates)
    // Track the motion of the line of sight as well as its current error.
    // f.relative is inertial ship-minus-target, in the rotating world axes.
    const follow=aim&&f.trackingMoon?V().crossVectors(f.relative,aim)
      .divideScalar(Math.max(1,aim.lengthSq())).applyQuaternion(f.q.clone().invert()):null
    const error=aim?headingError(f,aim):null
    const vertical=f.autopilot?.landingUp
    if(vertical&&error){
      const up=vertical.clone().applyQuaternion(f.q.clone().invert())
      error.z=Math.atan2(-up.x,up.y)
    }
    const inertial=f.trackingMoon||f.mark==='world'||heavy&&(f.cruise||this.preparing)
    const kick=V()
    // A rate damper counters gyroscopic coupling within available torque.
    const bias=V().crossVectors(omega,omega.clone().multiply(moments)).divide(moments)
    if(!inertial)bias.sub(V().crossVectors(f.spin,orbital))
    for(const axis of axes){
      const w=(inertial?omega:f.spin)[axis],stick=command[axis]
      const tracking=error&&(axis!=='z'||vertical)
      // On ignition, retain full braking torque to shed a coasting turn.
      // Accelerating the rotation under power still uses the reduced RCS.
      if(firing&&!((this.damped||tracking)&&Math.abs(w)>limits[axis]))authority[axis]*=.13
      const a=authority[axis]
      const left=this.pending[axis]
      if(this.damped||tracking){
        let target=stick*limits[axis]*(fine?.07:1)
        if(tracking){
          // In a coast the computer knows the remaining angle and can
          // brake the turn before reaching it. Allow a faster slew than
          // hand steering, still with the same jets, inertia and fuel.
          // Keep the full-burn shear limit on both axes under power.
          const rate=firing?.018:f.autopilot&&axis!=='z'?Math.min(.78,limits[axis]*1.8):limits[axis]
          target=limit(slew(error[axis],rate,a,8)+(follow?.[axis]??0),rate)
        }
        else if(stick)this.pending[axis]=0
        else if(left){
          // Convert drag distance into a rate pulse with a finite slew rate.
          target=slew(left,limits[axis],a,14)
        }
        kick[axis]=limit(target-w+bias[axis]*dt,a*dt)
        if(!tracking&&!stick&&left){
          const next=left-(w+.5*(kick[axis]-bias[axis]*dt))*dt
          this.pending[axis]=Math.abs(next)<1e-7?0:next
        }
      }else{
        const impulse=limit(left,a*dt)
        this.pending[axis]-=impulse
        kick[axis]=limit(stick*a*dt*(fine?.07:1)+impulse,a*dt)
        // Inhibit further spin-up past the RCS operating range. Existing
        // angular momentum can only be removed by an opposing impulse.
        if(Math.abs(w)>(firing?.097:1.5)&&w*kick[axis]>0)kick[axis]=0
      }
    }
    const cost=kick.clone().multiply(moments).divide(arms).manhattanLength()*mass/(heavy?heavyEngine.exhaust:ship?.exhaust??exhaust)
    if(cost>f.fuel)kick.multiplyScalar(f.fuel/cost)
    f.fuel=Math.max(0,f.fuel-cost)
    this.torque.copy(kick).divide(authority).divideScalar(dt)
    rotate(f,kick,omega,frame,dt,moments)
  }
  advance(f,keys,dt,aim,request){
    const axis=(pos,neg)=>Number(keys.has(pos))-Number(keys.has(neg))
    const fine=keys.has('KeyZ'),boost=!fine&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))
    this.orient(f,V(axis('ArrowUp','ArrowDown'),axis('ArrowLeft','ArrowRight'),axis('Comma','Period')),fine,dt,false,aim)
    if(request)return automaticThrust(f,request,dt)
    const x=axis('KeyD','KeyA'),y=axis('KeyE','KeyQ'),z=axis('KeyS','KeyW')
    return this.translate(f,x,y,z,fine,boost,dt)
  }
  translate(f,x,y,z,fine,boost,dt){
    const g=this.gain
    if(f.cruise){
      const a=drive(f,x*g,y*g,z*g,fine,boost,dt)
      this.acceleration=a.length()
      return a
    }
    const ship=engine(f)
    const lateral=ship.lateral*(boost?(f.modern?2:78/44):1)
    const axial=z>0?ship.reverse*(boost?108/65:1):ship.forward*(boost?169/91:1)
    const force=V(x*lateral,y*Math.max(lateral,liftRating(f,ship)),z*axial).multiplyScalar(g*(fine?trimGain:1))
    return fireJets(f,force,dt).applyQuaternion(f.q)
  }
}

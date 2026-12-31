import {Vector3} from 'three'
import {command,fieldThrust,riseTime,continuousTime} from './thrust-profile.js'
import {engine,heavyEngine} from './thrusters.js'
import {fieldAcceleration} from './cruise.js'

// Last S ignition that can bring the inward radial speed to zero outside
// the shell. Assume a fixed inertial nose, current limiter and no other
// jets. Circularisation is a separate, manual transverse burn.
export function brakeWindow(f,goal,samples,{propagate,altitude,gravity,shell}){
  const axis=new Vector3(0,0,1).applyQuaternion(f.q)
  const start=samples[0],up=start.r.clone().normalize()
  if(f.helm.interlock||f.helm.preparing)return {status:'locked'}
  if(axis.dot(up)<.25)return {status:'attitude'}
  const spec=engine(f),rise=riseTime(f)
  const gain=f.heavy?f.helm.throttle(f):f.helm.gain
  const jet=spec.reverse*gain,exhaust=spec.exhaust??heavyEngine.exhaust
  const drive=gain*(f.heavy?fieldThrust:fieldAcceleration)
  const now=f.heavy?Math.max(0,f.helm.holds.z):0
  const radial=s=>s.r.dot(s.v)/s.r.length()
  const initial=-radial(start)
  if(initial>f.deltaV&&initial>start.v.length()*.98&&f.deltaV<.1*initial)
    return {status:'reserve'}
  function coast(t){
    let lo=0,hi=samples.length-1
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(samples[mid].t<t)lo=mid
      else hi=mid
    }
    return propagate(samples[lo],t-samples[lo].t,gravity)
  }
  function burn(wait,hot){
    let s=wait?coast(wait):start
    let fuel=f.fuel,charge=f.charge
    const mock={cruise:f.cruise,hull:f.hull,helm:{holds:{z:hot?now:0}}}
    for(let i=0;i<200;i++){
      const inward=-radial(s),distance=s.r.length()
      if(inward<=0)return {status:'safe',hold:s.t-wait}
      if((f.cruise?charge:fuel)<=1e-8)return {status:'reserve'}
      const peak=f.cruise?drive:jet/(f.dryMass+fuel)
      let dt=Math.min(.06*distance/s.v.length(),.05*Math.sqrt(distance**3/f.world.mu),
        Math.max(.06,.22*inward/peak))
      if(mock.helm.holds.z<rise)dt=Math.min(dt,rise/80)
      // Resolve the early coil boost before widening prediction steps.
      // The input impulse is exact, but its position moment is sampled.
      if(f.heavy&&f.cruise&&mock.helm.holds.z<continuousTime)dt=Math.min(dt,.1+.02*mock.helm.holds.z)
      const throttle=f.heavy?command(mock,'z',1,dt):1
      let acceleration
      if(f.cruise){
        const use=Math.min(charge,drive*throttle*dt)
        charge-=use
        acceleration=use/dt
      }else{
        const use=Math.min(fuel,jet*throttle*dt/exhaust)
        acceleration=use*exhaust/dt/(f.dryMass+fuel-use*.5)
        fuel-=use
      }
      const thrust=axis.clone().multiplyScalar(acceleration)
      const next=propagate(s,dt,gravity,thrust)
      const outward=radial(next)
      if(outward>=0){
        const closest=propagate(s,dt*inward/(inward+outward),gravity,thrust)
        return {status:altitude(closest.r)>=shell?'safe':'late',hold:closest.t-wait}
      }
      if(altitude(next.r)<shell)return {status:'late'}
      s=next
    }
    return {status:'uncertain'}
  }
  const immediate=burn(0,true)
  if(immediate.status!=='safe')return immediate
  if(now>0)return {...immediate,status:'burning'}
  let lo=0,hi=goal.t,hold=immediate.hold
  for(let i=0;i<28&&hi-lo>.0001;i++){
    const wait=(lo+hi)*.5,attempt=burn(wait,false)
    if(attempt.status==='safe'){lo=wait;hold=attempt.hold}
    else hi=wait
  }
  return {status:'window',wait:lo,hold}
}

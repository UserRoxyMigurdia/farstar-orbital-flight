import {Vector3, Euler} from 'three'
import {atmospheres,surfaceRadius} from './atmosphere.js'
import {polarAxis} from './cruise.js'
import {frameRotation,moonGravity,moonOrbit,moonState,planetState,solarGravity,sphereRadius} from './solar.js'
import {planetList} from './system.js'
import {peakLimit} from './lunar-relief.js'
import {lunarRotation,terrainClearance,skidHeight} from './lunar.js'
import {brakeWindow} from './brake-window.js'

const V=(...args)=>new Vector3(...args)
const tau=2*Math.PI,deg=360/tau
const clamp=x=>Math.min(1,Math.max(-1,x))
const earthFrame=new Euler(.6,.15,.25,'YXZ')

// Freeze the orientation of the local reference frame at the sampling
// instant. All forecast vectors are relative to the primary, in SI units.
// In particular, a ship at rest at the station is already orbiting.
export function orbitState(f){
  const w=f.world
  const r=f.p.clone().add(w.radial)
  const v=V().crossVectors(w.omega,r).add(f.v)
  const distance=r.length(),up=r.clone().normalize()
  const radial=v.dot(up),across=v.clone().addScaledVector(up,-radial)
  const tangent=across.length()
  const side=tangent>1e-6?across.normalize():V().crossVectors(w.axis,up).normalize()
  if(!side.lengthSq())side.set(1,0,0).projectOnPlane(up).normalize()
  const h=V().crossVectors(r,v)
  const eccentric=V().crossVectors(v,h).divideScalar(w.mu).sub(up)
  const e=eccentric.length(),energy=v.lengthSq()*.5-w.mu/distance
  const escape=energy>=0
  const major=escape?null:-w.mu/(2*energy)
  const pe=h.lengthSq()/(w.mu*(1+e))
  const ap=escape?null:major*(1+e)
  const period=escape?null:tau*Math.sqrt(major**3/w.mu)
  const circular=Math.sqrt(w.mu/distance)
  return {w,r,v,up,side,radial,tangent,circular,e,eccentric,h,escape,energy,pe,ap,period}
}

// Incoming and outgoing two-body asymptotes in the moving planet frame.
// This is the ideal flyby gain at infinity, not an extra force on the ship.
function assist(o,epoch){
  const {w,e,eccentric,energy,h}=o
  if(w.id==='sun'||e<=1||energy<=0)return null
  const frame=frameRotation(w.id,epoch)
  const planet=planetState(w.id,epoch).v
  const speed=Math.sqrt(2*energy),p=eccentric.clone().normalize().applyQuaternion(frame)
  const q=V().crossVectors(h,eccentric).normalize().applyQuaternion(frame)
  const middle=planet.addScaledVector(q,speed*Math.sqrt(1-1/(e*e)))
  const incoming=middle.clone().addScaledVector(p,speed/e).length()
  const outgoing=middle.addScaledVector(p,-speed/e).length()
  return {deflection:2*Math.asin(1/e)*deg,gain:outgoing-incoming}
}

// Advance a test particle. The spacecraft itself is always advanced by
// Flight.advance. A bounded fourth-order predictor is cheap at orbit scale.
export function propagate(s,dt,gravity,burn){
  const {r,v,t}=s,k=dt*.5
  function force(p,time){
    const a=gravity(p,time)
    return burn?a.add(burn):a
  }
  const a=force(r,t)
  const b=force(r.clone().addScaledVector(v,k),t+k)
  const c=force(r.clone().addScaledVector(v,k).addScaledVector(a,k*k),t+k)
  const d=force(r.clone().addScaledVector(v,dt).addScaledVector(b,dt*k),t+dt)
  return {r:r.clone().addScaledVector(v,dt).addScaledVector(a,dt*dt/6)
    .addScaledVector(b,dt*dt/6).addScaledVector(c,dt*dt/6),
    v:v.clone().addScaledVector(a,dt/6).addScaledVector(b,dt/3)
    .addScaledVector(c,dt/3).addScaledVector(d,dt/6),t:t+dt}
}

function crossing(a,b,test,gravity){
  let lo=0,hi=b.t-a.t
  for(let j=0;j<28;j++){
    const time=(lo+hi)/2
    if(test(propagate(a,time,gravity)))hi=time
    else lo=time
  }
  return propagate(a,hi,gravity)
}

function coordinates(w,s,epoch){
  const dir=s.r.clone().normalize()
  if(w.id==='earth'){
    dir.applyAxisAngle(w.axis,w.rate*epoch).applyEuler(earthFrame)
      .applyAxisAngle(V(0,1,0),.00007292*(epoch+s.t))
  }else{
    dir.applyAxisAngle(w.axis,w.rate*epoch).applyMatrix3(w.frame)
    dir.applyAxisAngle(V(0,1,0),-tau*(w.longitude+(epoch+s.t)/(86400*w.day)))
  }
  return {lat:Math.asin(clamp(dir.y))*deg,lon:Math.atan2(dir.z,dir.x)*deg}
}

function field(o,epoch){
  const {w}=o,moon=moonOrbit(w.id)
  const solar=w.id==='sun'
  const pole=solar?w.axis:polarAxis(w,epoch)
  const altitude=r=>r.length()-1000*surfaceRadius(w,r.clone().normalize(),pole)
  const gravity=(r,t)=>{
    if(solar)return solarGravity(r,epoch+t)
    const radius=r.length()
    const a=r.clone().multiplyScalar(-w.mu/Math.max(w.polar*900,radius)**3)
    if(moon&&Math.abs(radius-moon.distance)<moon.hill){
      const local=r.clone().applyAxisAngle(w.axis,-w.rate*t).sub(w.radial)
      a.add(moonGravity(local,w,epoch+t).applyAxisAngle(w.axis,w.rate*t))
    }
    return a
  }
  // Slow down near a moving patch boundary or moon. A high speed transit
  // must not pass completely through an encounter between plot samples.
  const moonAt=t=>moonState(w.id,epoch+t).p.add(w.radial).applyAxisAngle(w.axis,w.rate*t)
  // Resolve the same relief as the landing gear in the Moon's rotating
  // frame. The integration is in the inertial frame at the plot epoch.
  const moonHeight=s=>{
    const arm=s.r.clone().sub(moonAt(s.t))
    const height=arm.length()-moon.radius
    if(w.id!=='earth'||height>peakLimit+100)return height
    arm.applyAxisAngle(w.axis,-w.rate*s.t).applyQuaternion(lunarRotation(epoch+s.t).invert())
    return terrainClearance(arm.x,arm.y,arm.z)
  }
  function step(s){
    const d=s.r.length(),speed=s.v.length()
    let dt=.048*d/Math.max(speed,Math.sqrt(w.mu/d))
    if(moon&&Math.abs(d-moon.distance)<moon.hill*2+d*.06){
      const range=moonAt(s.t).distanceTo(s.r)
      const rate=speed+moon.speed*moon.distance
      dt=Math.min(dt,.15*range/rate)
      if(w.id==='earth'&&range<moon.radius*1.25){
        const gap=range-moon.radius-peakLimit
        dt=Math.min(dt,Math.max(480,.65*gap)/rate)
      }
    }
    if(solar)for(const planet of planetList){
      const centre=planetState(planet.id,epoch+s.t)
      const range=centre.p.distanceTo(s.r)
      dt=Math.min(dt,.18*range/(speed+centre.v.length()))
    }
    return dt
  }
  return {altitude,gravity,step,moon,moonHeight}
}

export function trajectory(f){
  if(f.deep||f.arrival||f.result)return null
  const epoch=f.orbitTime,o=orbitState(f)
  const {r,v,w,up,side,radial,tangent,circular,e,pe,ap,period,escape}=o
  const ctx=field(o,epoch)
  const {altitude,gravity,moon,moonHeight}=ctx
  // A ballistic forecast ignores active braking at the hover datum.
  const gear=w.id==='earth'?(f.variant?.keel??skidHeight(f)):0
  const radius=w.eq*1000,top=(atmospheres[w.id]?.top??0)*1000
  const targetOrbit=f.far&&w.id==='earth'&&r.length()>radius+420000
  const shell=targetOrbit?420000:top
  const clearance=targetOrbit?r=>r.length()-radius:altitude
  const soi=sphereRadius(w.id)
  const horizon=Math.min(period??Infinity,(f.solar?3652:730)*86400)
  const point=s=>({x:s.r.dot(side),y:s.r.dot(up),t:s.t})
  const start={r,v,t:0}
  const height=altitude(r),samples=[start]
  const correction=side.clone().multiplyScalar(circular).sub(v)
  const data={id:w.id,epoch,pe:pe-radius,ap:ap===null?null:ap-radius,period,escape,
    correction:correction.toArray(),delta:correction.length(),
    radial,tangent,circular,radius,top,shell,height,e,inside:height<top,
    points:[point(start)],assist:null,events:{}}
  const events=data.events
  let goal
  function event(key,s,extra){
    const mark={...point(s),...extra}
    events[key]=mark
    return mark
  }
  function segment(a,b){
    const before=altitude(a.r),after=altitude(b.r)
    const intersect=h=>crossing(a,b,s=>altitude(s.r)<=h,gravity)
    if(!goal&&clearance(a.r)>shell&&clearance(b.r)<=shell)
      goal=crossing(a,b,s=>clearance(s.r)<=shell,gravity)
    if(top&&!events.entry&&before>=top&&after<top){
      const contact=intersect(top)
      event('entry',contact,coordinates(w,contact,epoch))
      data.points.push(point(contact))
    }
    if(after<=0){
      const hit=intersect(0)
      event('surface',hit,f.solar?{}:coordinates(w,hit,epoch))
      return hit
    }
    if(moon&&Math.abs(b.r.length()-moon.distance)<=moon.radius+peakLimit+gear){
      const inside=s=>moonHeight(s)<=gear
      if(inside(b)){
        const hit=crossing(a,b,inside,gravity)
        event('moon',hit)
        return hit
      }
    }
    if(!f.solar&&b.r.length()>=soi){
      const exit=crossing(a,b,s=>s.r.length()>=soi,gravity)
      event('exit',exit)
      return exit
    }
    if(f.solar)for(const planet of planetList){
      const inside=s=>s.r.distanceTo(planetState(planet.id,epoch+s.t).p)<.99*sphereRadius(planet.id)
      if(inside(b)){
        const handoff=crossing(a,b,inside,gravity)
        event('encounter',handoff,{name:planet.name})
        return handoff
      }
    }
    return null
  }
  let a=start
  for(let i=0;i<480&&a.t<horizon&&altitude(a.r)>0;i++){
    const dt=Math.min(ctx.step(a),horizon-a.t)
    const b=propagate(a,dt,gravity)
    const inward=a.r.dot(a.v)<0,stillInward=b.r.dot(b.v)<0
    // Split at the true turning point to retain even grazing entries.
    let hit
    if(inward!==stillInward&&e>1e-6){
      const turn=crossing(a,b,s=>(s.r.dot(s.v)<0)===stillInward,gravity)
      hit=segment(a,turn)
      if(!hit){
        const key=inward?'peri':'apo'
        if(!events[key])event(key,turn)
        data.points.push(point(turn))
        samples.push(turn)
        hit=segment(turn,b)
      }
    }else hit=segment(a,b)
    a=hit||b
    samples.push(a)
    data.points.push(point(a))
    if(hit)break
  }
  if(escape&&!events.entry&&!events.surface&&!events.moon&&!data.inside&&radial<0&&events.peri)
    data.assist=assist(o,epoch)
  if(goal&&clearance(r)>shell&&radial<0&&!f.air&&!f.matching)
    data.brake=brakeWindow(f,goal,samples,{...ctx,altitude:clearance,shell,propagate})
  data.duration=a.t
  return data
}

import {Vector3,Matrix4} from 'three'
import {polarAxis} from './cruise.js'
import {engine} from './thrusters.js'

// Log-density knots [km, kg/m³] for gameplay. Giants use the 1-bar
// ellipsoid. Reference densities, scale heights and convective heating
// law: https://ntrs.nasa.gov/citations/20090041828 (Tables 1–2, Fig. 1).
// Upper atmosphere fits, heating coefficients and material limits are
// approximate. Trial states specify altitude, airspeed and descent angle.
export const atmospheres={
  venus:{name:'金星',sky:0xf2af60,plasma:0xff933c,k:1.92e-4,trial:[132,7830,19],
    layers:[[0,65],[50,1.55],[70,.084],[85,.004],[100,9e-5],[120,5e-7],[140,5e-9],[184,1e-11]]},
  earth:{name:'地球',sky:0x509fff,plasma:0xff7134,k:1.74e-4,trial:[108,7740,22],
    layers:[[0,1.225],[25,.040],[50,.00103],[70,8.28e-5],[90,3.42e-6],[100,5.6e-7],[120,2.2e-8],[150,2e-9],[175,6e-10]]},
  mars:{name:'火星',sky:0xdf7547,plasma:0xff7042,k:1.9e-4,trial:[83,8730,16],
    layers:[[0,.020],[30,.0012],[55,6.5e-5],[80,2.2e-6],[100,1.6e-7],[120,1e-8],[146,9e-11]]},
  jupiter:{name:'木星',sky:0xe6ad87,plasma:0xffad76,k:6.5e-5,trial:[445,15100,31],
    layers:[[0,.16],[120,.0019],[300,1.3e-6],[490,2e-9],[780,1e-11]]},
  saturn:{name:'土星',sky:0xf6ce88,plasma:0xffb563,k:6.5e-5,trial:[555,11650,47],
    layers:[[0,.19],[230,.0036],[520,8e-6],[880,1.1e-8],[1340,2e-11]]},
  uranus:{name:'天王星',sky:0x6dd9da,plasma:0x83eaff,k:7.6e-5,trial:[325,11400,33],
    layers:[[0,.42],[120,.0048],[290,3.1e-6],[490,2.6e-9],[680,8e-12]]},
  neptune:{name:'海王星',sky:0x467cca,plasma:0x8fbaff,k:7.8e-5,trial:[310,12200,30],
    layers:[[0,.45],[90,.0046],[212,4e-6],[380,1.5e-9],[520,3e-12]]}
}
for(const profile of Object.values(atmospheres))profile.top=profile.layers.at(-1)[0]
const V=(...v)=>new Vector3(...v)
const clamp=x=>Math.max(0,Math.min(1,x))
const day=86400

// Axial and broadside areas (m²), nose radius (m), cyclic load scale
// (kPa) and effective heat capacity with sacrificial insulation (MJ/m²).
const hulls={
  heavy:[168,645,4.6,32,42],tower:[240,1240,3.5,21,34.8],
  cargo:[480,1110,5.8,30,39],halo:[610,1040,2.9,16,32.4],
  keel:[62,142,2.3,24,33.6],falcon:[40,101,1.6,21,28.8],
  transport:[27,80,1.5,20,26.4],torch:[65,477,2.1,13,26.4],sail:[60,234,2,14,27.6]
}

export function density(profile,km){
  const knots=profile.layers
  if(km>=profile.top)return 0
  if(km<=0)return knots[0][1]
  for(let i=1;i<knots.length;i++){
    const [z,b]=knots[i]
    if(km>z)continue
    const [h,a]=knots[i-1]
    return a*Math.pow(b/a,(km-h)/(z-h))*clamp((profile.top-km)/8)
  }
}

export function surfaceRadius(w,radial,pole){
  return w.eq/Math.sqrt(1+((w.eq/w.polar)**2-1)*radial.dot(pole)**2)
}
// Gas co-rotates with the planet, not the circular survey orbit. The
// signed sidereal day also accounts for the retrograde planets.
function flow(w,pole,r){
  return V().crossVectors(pole,r).multiplyScalar(2*Math.PI/(day*w.day)).sub(V().crossVectors(w.omega,r))
}

export function prepareEntry(f){
  const w=f.world,profile=atmospheres[w.id]
  const [alt,speed,angle]=profile.trial
  const pole=polarAxis(w,0)
  const east=V().crossVectors(pole,w.sun).normalize()
  const radial=w.sun.clone().multiplyScalar(.48).addScaledVector(east,.86).addScaledVector(pole,.15).normalize()
  const r=radial.clone().multiplyScalar(1000*(surfaceRadius(w,radial,pole)+alt))
  const up=r.clone().addScaledVector(pole,r.dot(pole)*((w.eq/w.polar)**2-1)).normalize()
  const heading=V().crossVectors(pole,up).normalize()
  const path=heading.multiplyScalar(Math.cos(angle*Math.PI/180)).addScaledVector(up,-Math.sin(angle*Math.PI/180))
  f.p.copy(r).sub(w.radial)
  f.v.copy(path).multiplyScalar(speed).add(flow(w,pole,r))
  f.q.setFromRotationMatrix(new Matrix4().lookAt(V(),path,up))
  f.syncAngles()
  if(f.modern)f.spin.copy(w.omega).negate().applyQuaternion(f.q.clone().invert())
}

// Limit the distance sampled inside a density scale height, even when a
// field-drive trajectory crosses an entire atmosphere in one 120 Hz tick.
export function airSteps(f,travel){
  const air=atmospheres[f.body]
  if(!air||travel<=1000)return 1
  const w=f.world
  if(f.p.clone().add(w.radial).length()>(w.eq+air.top)*1000+travel)return 1
  return Math.ceil(travel/(w.index<5?1000:3000))
}

// Structural joints fail in order of reserve strength. Each release
// removes part of the original dry mass and projected drag area. Its
// momentum leaves with it at the same translational speed at separation.
const joints=[
  [.028,.005],[.061,.009],[.116,.013],[.193,.019],
  [.31,.022],[.46,.028],[.635,.036],[.82,.048]
]
function release(f){
  const air=f.air
  while(f.shed.length<joints.length&&air.load>=joints[f.shed.length][0]){
    const mass=engine(f).dry*joints[f.shed.length][1]
    const spin=f.world.omega.clone().applyQuaternion(f.q.clone().invert()).add(f.spin)
    f.shed.push({time:f.time,pressure:air.pressure,speed:air.speed,direction:air.direction,
      q:f.q.clone(),spin,drag:air.drag,glow:air.glow,mass})
    f.shedMass+=mass
  }
}

// Evaluate the material response without modifying the ship. The entry
// clock and the integrator sample the same forces at different densities.
function loads(f,profile,rho,speed,direction,dt){
  const pressure=.5*rho*speed**2
  const facing=Math.abs(V(0,0,1).applyQuaternion(f.q).dot(direction))
  const side=Math.sqrt(Math.max(0,1-facing*facing))
  const [axial,broad,nose,rating,capacity]=hulls[f.hull]
  const scale=f.variant?.scale??1
  const sail=f.sail?f.rig.spread**2:0
  const lost=f.shedMass/engine(f).dry
  const area=Math.hypot((axial+4420*sail)*facing,broad*side)*scale**2*(1-1.52*lost)
  const drag=Math.min(speed/dt,pressure*area*(.83+.49*side)/f.mass)
  // Convective heating through an ablative layer, capped by kinetic
  // energy available from the intercepted flow. The skin can cool.
  const flux=Math.min(.24*rho,profile.k*Math.sqrt(rho/(nose*scale)))*speed**3
  const heating=flux*(1+.48*side+2*sail)/(capacity*1e6)
  const heat=f.heat*Math.exp(-dt/65)+heating*dt
  // A short load pulse can exceed ultimate strength. Sustained loads
  // also fatigue the mountings as the supporting frame heats up.
  // Approximate cyclic loading by integrating excess specific force.
  const leverage=1+side*1.6+18*sail
  const limit=rating*1000
  const excess=Math.max(0,pressure*leverage-.55*limit)/Math.max(.001,pressure)
  // Split fatigue between axial loads and bending at spoke/fin roots.
  // Only the bending contribution grows with the longer moment arm.
  const cycling=excess*drag*(1+scale)/2*(1+.85*Math.min(1,heat))/(8000*Math.sqrt(rating/32))
  return {pressure,drag,flux,heating,heat,cycling,stress:pressure*leverage/(limit*44)}
}

export function airForces(f,a,dt){
  const profile=atmospheres[f.body],w=f.world
  const r=f.p.clone().add(w.radial)
  if(!profile||r.lengthSq()>((w.eq+profile.top)*1000)**2){
    if(f.air)f.air=null
    if(f.heat>0)f.heat*=Math.exp(-dt/65)
    return
  }
  const pole=polarAxis(w,f.orbitTime-dt)
  const radius=r.length()/1000
  const height=radius-surfaceRadius(w,r.clone().normalize(),pole)
  if(height<0||height>=profile.top){
    f.air=null
    f.heat*=Math.exp(-dt/65)
    return
  }
  const rho=density(profile,height)
  const up=r.clone().addScaledVector(pole,r.dot(pole)*((w.eq/w.polar)**2-1)).normalize()
  const relative=f.v.clone().sub(flow(w,pole,r))
  const speed=relative.length(),direction=relative.clone().normalize()
  const rates=loads(f,profile,rho,speed,direction,dt)
  const {pressure,drag,flux,heating,cycling}=rates
  f.heat=rates.heat
  f.fatigue+=cycling*dt
  a.addScaledVector(direction,-drag)
  const stress=Math.max(rates.stress,f.fatigue)
  // On giant planets the 1-bar datum is not solid ground. Unpressurised
  // cavities and vacuum-rated radiators fail under sustained external
  // pressure before reaching that datum, even on a near-stationary descent.
  const compression=w.index>=5?Math.exp(-height/([27,59.5,27.7,20][w.index-5]))/.6:0
  const load=Math.max(stress,f.heat,compression)
  const glow=clamp(Math.log1p(flux/3900)/5.1)*clamp((speed-900)/2000)
  const buffet=clamp(.27*glow+.82*Math.sqrt(pressure/(pressure+55000)))
  f.air={height,rho,up,pole,direction,speed,pressure,flux,stress,compression,drag,glow,buffet,
    descent:-relative.dot(up),load,profile,heating,cycling}
  release(f)
  if(load<1)return
  f.result='entryBreakup'
  f.impact={kind:f.result,normal:direction.clone().negate(),velocity:relative,
    cause:compression===load?'外压超限':f.fatigue===load?'结构疲劳':stress>=f.heat?'动压超限':'热防护失效',height,speed,pressure}
}

// One simulation clock for every camera. Limit the rate of vertical
// travel and material failure per real second without changing velocity.
// Use the current state rather than last tick's telemetry, which may
// still say vacuum after a crossing or a high-speed grazing approach.
export function observationRate(f,step){
  const profile=atmospheres[f.body]
  if(!profile||f.arrival||f.result||!f.started)return 1
  const w=f.world,r=f.p.clone().add(w.radial),radius=r.length()/1000
  if(radius>w.eq+profile.top+f.speed*step/1000)return 1
  const pole=polarAxis(w,f.orbitTime)
  const relative=f.v.clone().sub(flow(w,pole,r))
  const speed=relative.length()

  // Differentiate altitude above the oblate reference ellipsoid. At
  // high latitudes a radially outbound course can still dive into air.
  const unit=r.normalize(),z=unit.dot(pole),e=(w.eq/w.polar)**2-1
  const surface=surfaceRadius(w,unit,pole),height=radius-surface
  const radial=relative.dot(unit)
  const descent=-radial-(surface/radius)*e*z*(relative.dot(pole)-z*radial)/(1+e*z*z)
  // Spend the vacuum part of a crossing tick at full speed. The last
  // term allows for thrust and gravity over the upcoming step.
  const inward=Math.max(0,descent+50000*step)
  const clearance=(height-profile.top)*1000
  if(clearance>=inward*step)return 1
  const coast=clearance>0?clearance/inward:0
  const limit=w.index<5?14000:36000
  const dt=Math.min(step-coast,limit*step/Math.max(1,inward))
  const start=Math.min(height,profile.top)
  const direction=relative.normalize()
  const now=loads(f,profile,density(profile,start),speed,direction,dt)
  const end=loads(f,profile,density(profile,start-inward*dt/1000),speed,direction,dt)
  // Bound the pressure jump as well as the accumulated heat and fatigue.
  // Look ahead through the step: on a skim the first visible density may
  // already be enough to tear off several joints at full simulation rate.
  const peak=Math.max(now.stress,f.heat,f.fatigue)
  const growth=Math.max(end.stress-peak,end.heating*dt,end.cycling*dt)
  // Tighten the limit progressively at field-drive speeds. Ordinary
  // approaches and all standard entry runs stay on the real-time clock.
  const budget=(.18+.12*clamp((17500-speed)/3000))*step
  const fraction=growth>budget?budget/growth:1
  return Math.min(1,(coast+dt*fraction)/step)
}

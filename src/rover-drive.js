import {axle,track,tread,halfLength,halfWidth,roverHeight,wheelRadius} from './rover-spec.js'

// Qianfan tangent frame in metres. Local -Z is the nose, +X is starboard.
// The two end axles steer in opposition about the fixed centre axle.
const gravity=1.62
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const wheels=[axle,0,-axle].flatMap(f=>[[-track,f],[track,f]])

// Fit the support plane to the six contacts. Residuals become individual
// suspension travel, rather than pitching the whole cab over a single bump.
function settle(car,ground){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const h=car.suspension??=new Array(6)
  let along=0,across=0
  for(let i=0;i<6;i++){
    const [r,f]=wheels[i]
    h[i]=ground(car.x+c*r-s*f,car.z-s*r-c*f)-car.y
    along+=f*h[i]
    across+=r*h[i]
  }
  along/=4*axle*axle
  across/=6*track*track
  car.pitch=Math.atan(along)
  car.roll=Math.atan(across*Math.cos(car.pitch))
  for(let i=0;i<6;i++){
    const [r,f]=wheels[i]
    h[i]=clamp(h[i]-along*f-across*r,-.23,.23)
  }
}

// The long centre capsule covers the hull. Smaller corner probes catch
// wheels sweeping sideways when turning past a post or another rover.
const span=halfLength-halfWidth,corner=.47
const probes=[[0,0,halfWidth],[0,span,halfWidth],[0,-span,halfWidth]]
for(const side of [-1,1])for(const end of [-1,1])
  probes.push([side*(halfWidth-corner),end*(halfLength-corner),corner])

// Match the Ackermann knuckles in runningGear. The outermost tread corner
// can reach 22 cm past the sill at full lock, even when steering at rest.
function tyresClear(steer,x,z,c,s,ground,blocked){
  const tangent=Math.tan(steer)
  for(const side of [-1,1]){
    const across=1+side*track*tangent/axle
    const length=Math.hypot(across,tangent)
    const cos=across/length,sin=tangent/length
    const reach=track+tread*cos+wheelRadius*Math.abs(sin)
    if(reach<=halfWidth)continue
    // Mirror the contact along the hull for the counter-steering rear axle.
    const r=side*(reach-tread)
    const f=axle+side*tread*sin-Math.sign(side*sin)*wheelRadius*cos
    for(const end of [-1,1]){
      const px=x+c*r-s*f*end,pz=z-s*r-c*f*end
      if(blocked(px,pz,ground(px,pz),tread,2*wheelRadius))return false
    }
  }
  return true
}

function advance(car,distance,turn,ground,blocked){
  const heading=car.yaw+turn*.5,run=distance*Math.cos(car.pitch)
  const x=car.x-Math.sin(heading)*run,z=car.z-Math.cos(heading)*run
  const y=ground(x,z)
  const c0=Math.cos(car.yaw),s0=Math.sin(car.yaw)
  const yaw=car.yaw+turn,c=Math.cos(yaw),s=Math.sin(yaw)
  if(!tyresClear(car.steer,x,z,c,s,ground,blocked))return false
  for(const [r,f,radius] of probes){
    const px=x+c*r-s*f,pz=z-s*r-c*f,base=(r||f)?ground(px,pz):y
    if(!Number.isFinite(base)||blocked(px,pz,base,radius,roverHeight))return false
    // Stop at a ledge as the end axle approaches, before the hull centre
    // reaches it. Probe travel includes the extra sweep during a turn.
    const ox=car.x+c0*r-s0*f,oz=car.z-s0*r-c0*f
    const previous=(r||f)?ground(ox,oz):car.y
    if(Math.abs(base-previous)>.82*Math.hypot(px-ox,pz-oz)+.0001)return false
  }
  car.x=x;car.y=y;car.z=z;car.yaw=yaw
  car.distance+=distance
  settle(car,ground)
  return true
}

// Called by the EVA fixed step (<= 1/60 s, at most 30 cm per step).
export function driveRover(car,throttle,steering,brake,dt,ground,blocked){
  if(!car.suspension){
    car.y=ground(car.x,car.z)
    settle(car,ground)
  }
  throttle=clamp(throttle,-1,1)
  steering=clamp(steering,-1,1)
  const v=car.speed
  car.brake=brake||v*throttle<0
  // Lateral and longitudinal forces share the available tyre grip.
  // Reduce the lock at speed and reserve more traction during braking.
  const grip=.96*gravity*Math.cos(car.pitch)*Math.cos(car.roll)
  const lock=Math.min(.56,Math.atan2(axle*grip*(car.brake?.6:.84),v*v))
  const target=steering*lock
  const steer=clamp(target+(car.steer-target)*Math.exp(-dt*8),-lock,lock)
  if(tyresClear(steer,car.x,car.z,Math.cos(car.yaw),Math.sin(car.yaw),ground,blocked))
    car.steer=steer
  else if(Math.abs(steer)<Math.abs(car.steer))car.steer=0
  if(!v&&(!throttle||brake))return
  const curvature=Math.tan(car.steer)/axle
  const traction=Math.sqrt(Math.max(0,grip*grip-(v*v*curvature)**2))
  const motor=car.brake?0:clamp(throttle*(throttle>0?1.46:1.14),-traction,traction)
  const free=v+(motor-gravity*Math.sin(car.pitch))*dt
  const resistance=car.brake?traction:.11+.016*Math.abs(v)
  car.speed=clamp(Math.sign(free)*Math.max(0,Math.abs(free)-resistance*dt),-6,18)
  // A direction change first comes to a full stop. Space holds there.
  if(car.brake&&v*car.speed<=0)car.speed=0
  const ds=(v+car.speed)*dt*.5,turn=ds*curvature
  if(!ds)return
  if(advance(car,ds,turn,ground,blocked))return
  // Allow a straight retreat even when the turning arc clips a wall.
  if(Math.abs(turn)>1e-8&&advance(car,ds,0,ground,blocked))return
  // Close the final gap to within a millimetre before cutting power.
  // Otherwise holding the throttle on impact produces a second lurch.
  for(let d=ds*.5;Math.abs(d)>.0005;d*=.5)advance(car,d,0,ground,blocked)
  car.speed=0
  car.brake=true
}

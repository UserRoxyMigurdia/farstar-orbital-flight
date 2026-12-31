import {advanceGait} from './suit-gait.js'
import {elevator,tetherStops} from './earthworks.js'

// The car brakes at both terminals. Denser air limits travel speed near
// sea level. Compress only elapsed time, never the height or orbit radius.
export const travel=-elevator.anchorY
// Passengers walk on the transverse bridge. The two freight holds extend
// another 58 m beyond its pressure windows and use separate loading doors.
export const car={width:92,front:-6,back:5,door:2.35,holdEnd:-64}
// Symmetric fit-out. The walk envelope and the model share their positions.
export const fittings=[
  {kind:'water',x:13,z:-.55,w:2,d:2,action:'接水'},
  {kind:'meal',x:16.7,z:-.55,w:5,d:2,action:'取餐'},
  {kind:'table',x:22.75,z:-.55,w:3.2,d:2.4},
  {kind:'table',x:27.25,z:-.55,w:3.2,d:2.4},
  {kind:'bunk',x:32.6,z:-.55,w:2.7,d:2.6,action:'休息'},
  {kind:'bunk',x:35.4,z:-.55,w:2.7,d:2.6,action:'休息'},
  {kind:'wash',x:40.4,z:-.55,w:2.6,d:3,action:'使用卫生间'},
  {kind:'wash',x:43.1,z:-.55,w:2.6,d:3,action:'使用卫生间'}
]
export function nearbyService(x,z){
  return fittings.find(b=>b.action&&Math.abs(Math.abs(x)-b.x)<=b.w/2+.1&&
    z>=b.z+b.d/2&&z<=3.25)
}
// Each load has a unique location. Leaving it behind at one terminal
// prevents the operator from recalling it at the other end of the line.
export function freightManifest(){
  return {ship:{name:'ITA 公务机 YX-08',at:'onboard',cover:0},
    cargo:{name:'40 个货柜',at:'onboard',cover:0}}
}
export function beginTransfer(item,station){
  if(!station||!item||(item.at!=='onboard'&&item.at!==station))return null
  return {item,at:item.at==='onboard'?station:'onboard',t:0}
}
export function moveLoad(transfer,dt){
  transfer.t+=dt
  const {item,t,at}=transfer
  item.cover=clamp(Math.min(t,3-t),0,1)
  if(t>=1.5)item.at=at
  return t>=3
}
export const terminal={port:[17,33],base:[62,147]}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const samples=4096
const timetable=[[0,0,0,0]]
function limits(h){
  const d=Math.min(h,travel-h)
  const speed=Math.min(400,Math.sqrt(3.6*d),Math.sqrt(48**2+2.4*Math.max(0,h-600)))
  return [speed,Math.min(3500,1+Math.sqrt(d/130)+d/1630+Math.min(9,d/90)*Math.min(1,h/1e6)*Math.sqrt(d/18))]
}
// Resolve both braking ramps and the short flybys even on a long frame.
// Only compress the playback clock. Position, velocity and simulated
// elapsed time continue to agree on ascent and descent.
const heights=Array.from({length:samples},(_,i)=>travel*Math.sin((i+1)*Math.PI/(2*samples))**2)
for(const stop of tetherStops){
  for(let j=-40;j<=40;j++)heights.push(stop.height+j*20)
}
for(const h of heights.sort((a,b)=>a-b)){
  const [t,orbit,prev,v]=timetable.at(-1)
  const [next]=limits(h),[,warp]=limits((h+prev)/2)
  const dt=2*(h-prev)/(v+next)
  const distance=Math.min(...tetherStops.map(stop=>Math.abs((h+prev)/2-stop.height)))
  const edge=clamp((800-distance)/400,0,1)
  const realTime=edge*edge*(3-2*edge)
  timetable.push([t+dt*(realTime+(1-realTime)/warp),orbit+dt,h,next])
}
export const [rideTime,passageSeconds]=timetable.at(-1)
export function itinerary(elapsed,down){
  const clock=clamp(down?rideTime-elapsed:elapsed,0,rideTime)
  let a=0,b=timetable.length-1
  while(b-a>1){
    const mid=(a+b)>>1
    if(timetable[mid][0]<=clock)a=mid
    else b=mid
  }
  const [t,s,h,v]=timetable[a],[end,last,top,speed]=timetable[b]
  const u=(clock-t)/(end-t)
  const seconds=s+(last-s)*u
  // Integrate the interpolated speed, so the lift actually rolls to a
  // stop instead of crossing the final interval at a constant velocity.
  const height=h+(top-h)*u-.5*(speed-v)*(last-s)*u*(1-u)
  return {height,speed:v+(speed-v)*u,seconds:down?passageSeconds-seconds:seconds}
}

// Both stations share the same threshold. Give the pilot room to back
// through the opening while keeping solid bulkheads on either side.
export function walkable(x,z,station,blocking,r=.34){
  const a=Math.abs(x)
  if(blocking?.allows)return blocking.allows(x,z,r)
  if(z<car.front+r)return false
  if(!station&&z>car.back-r-.16)return false
  if(Math.abs(z-car.back)<r+.18&&a>car.door-r)return false
  if(z<car.back){
    if(a>car.width/2-r-.22)return false
    // Each guideway has a sealed sleeve between the two observation decks.
    if(a>4.74-r&&a<8.45+r&&z<1.34+r)return false
    if(a>4.55-r&&a<5.36+r&&z>4.58-r)return false
    if(a>8&&z<car.front+r+.28)return false
    return !fittings.some(b=>Math.abs(a-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)
  }
  const [edge,end]=terminal[station]
  return a<=edge-r&&z<=end-r&&
    !blocking.some(([cx,cz,dx,dz])=>Math.abs(x-cx)<dx+r&&Math.abs(z-cz)<dz+r)
}

export function walk(p,dx,dz,dt,room,obstacles,run){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  const v=(run?6.6:2.45)/Math.max(1,Math.hypot(dx,dz))
  const steps=Math.max(1,Math.ceil(dt*6.6/.16))
  const vx=(c*dx+s*dz)*v/steps,vz=(-s*dx+c*dz)*v/steps
  const x=p.x,z=p.z
  for(let i=0;i<steps;i++){
    if(walkable(p.x+vx*dt,p.z,room,obstacles))p.x+=vx*dt
    if(walkable(p.x,p.z+vz*dt,room,obstacles))p.z+=vz*dt
  }
  const moved=Math.hypot(p.x-x,p.z-z)
  if(moved>.0001){
    const delta=Math.atan2(p.x-x,p.z-z)-p.facing
    p.facing+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-14*dt))
  }
  p.distance+=moved
  advanceGait(p,moved,dt)
}

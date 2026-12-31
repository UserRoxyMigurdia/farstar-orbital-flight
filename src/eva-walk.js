import {Vector3,Quaternion,MathUtils} from 'three'
import {luna,terrainClearance,skidHeight} from './lunar.js'
import {yardBounds,stationBounds,stationHull} from './lunar-layout.js'
import {terminalFixtures} from './terminal-access.js'
import {apronVisit} from './apron-visit.js'
import {berthBounds,hullBoxes} from './lunar-berths.js'
import {legs} from './landing-gear.js'
import {fieldFloor} from './eva-gravity.js'
import {lunarRocks} from './lunar-rocks.js'

const {clamp,damp,lerp}=MathUtils
const ease=u=>MathUtils.smoothstep(u,0,1)
const V=(...a)=>new Vector3(...a)
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const gravity=1.62
// Seconds of full flow in the regulated suit accumulator. Limit the
// ascent burn per hop so a long press still leaves a braking reserve.
const capacity=3,boostTime=1.2,jetAccel=5.5,descentSpeed=1.45
const up=V(0,1,0)

// The tangent frame is attached to the landing site, not to the moving
// Earth frame. Local +Y is the lunar vertical even on a tilted landing.
export function moonWalk(f,site){
  const {orientation,offset}=f.landed
  const nearby=berthBounds.filter(b=>b.hull!==f.hull)
  const fixtures=[...stationBounds,...terminalFixtures,...nearby]
  const obstacles=[...yardBounds.filter(b=>!stationHull.includes(b)),...terminalFixtures,...nearby]
  const centre=offset.clone(),vertical=centre.clone().normalize()
  const toMoon=new Quaternion().setFromUnitVectors(up.clone().applyQuaternion(orientation),vertical).multiply(orientation)
  const frame=orientation.clone().invert().multiply(toMoon),fromShip=frame.clone().invert()
  const sample=V(),body=V(),h=skidHeight(f)
  function ground(x,z){
    const bottom=-h-(x*x+z*z)/(2*luna.radius)
    sample.set(x,bottom,z).applyQuaternion(toMoon).add(centre)
    let y=bottom-terrainClearance(sample.x,sample.y,sample.z)
    if(Math.abs(y-bottom)>.004){
      sample.set(x,y,z).applyQuaternion(toMoon).add(centre)
      y-=terrainClearance(sample.x,sample.y,sample.z)
    }
    return y
  }
  // The projected return circle and the suit share one terrain intersection.
  const field=!!site.field
  const floor=Math.min(site.top,fieldFloor(f,site.x,site.z)+.07)
  const home=V(site.x,floor,site.z).applyQuaternion(fromShip)
  const rocks=lunarRocks(f.landed,frame,home)
  const door=field?home:V(site.x+3.28,floor,site.z).applyQuaternion(fromShip)
  const [root,station,span]=field?[]:legs[f.hull]
  const footRadius=4.4*clamp(.029*h,.12,.68)
  const positions=[]
  if(!field)for(const sx of [-1,1])for(const sz of [-1,1]){
    positions.push(V(span*sx,-h,station*sz*1.3).applyQuaternion(fromShip))
  }
  // Only the low radiator / lower rim can be reached in a jetpack hop.
  const hull=field?f.variant.sections.map(([x,y,z,r])=>({
    centre:V(x,y,z).applyQuaternion(fromShip),r
  })).filter(({centre,r})=>centre.y-r<32-h):[]
  const p={outside:true,frame,site,rocks,base:floor,height:site.top,x:0,z:0,floor:0,
    vx:0,vy:0,vz:0,distance:0,stride:0,pace:.73,gait:0,land:0,airborne:false,slopeX:0,slopeZ:0,
    pressure:1,thrust:0,braking:false,jetDust:[],jetX:0,jetZ:0,
    clock:0,yaw:1.17,pitch:-.13,facing:Math.PI/2,eye:V(),visible:true,first:false,
    stage:'lower',travel:0,range:0,bearing:0,foot:0,prints:[],jog:false}
  // A smoothstep path starts and ends at rest. Peak acceleration = 6d / T².
  const duration=field?Math.sqrt(6*(site.top-floor)/6.7):clamp((site.top-floor)/2.6,2.4,10)
  let stickX=0,stickY=0,returnFrom
  const held=new Set()
  function clear(){held.clear();stickX=stickY=0}
  const visit=apronVisit(f,p,toMoon,blocked,clear)
  function stick(x,y){
    const length=Math.max(1,Math.hypot(x,y))
    stickX=x/length;stickY=y/length
  }
  function look(dx,dy){
    if(p.car){
      if(dx||dy)visit.look(dx,dy)
      return
    }
    if(p.stage!=='walk')return
    p.yaw-=dx
    p.pitch=clamp(p.pitch-dy,-1.21,1.15)
  }
  function equipment(x,z,y,r,height){
    if(field){
      for(const {centre:c,r:radius} of hull){
        const dy=c.y-clamp(c.y,y,y+height)
        if((x-c.x)**2+(z-c.z)**2+dy*dy<(radius+r)**2)return true
      }
      return false
    }
    body.set(x,y,z).applyQuaternion(frame)
    if(height>2)for(const {offset:o,extent:e} of hullBoxes[f.hull]){
      if(Math.abs(body.x-o.x)<e.x+r&&Math.abs(body.z-o.z)<e.z+r&&
        body.y<o.y+e.y&&body.y+height>o.y-e.y)return true
    }
    const a=body.x-site.x,b=Math.abs(body.z-site.z)
    // Lift rails and pad feet. The open end of the lift faces starboard.
    if(a<1.08+r&&a> -1.23-r&&b<1+r)return true
    for(const foot of positions)if(y<foot.y+footRadius*.36&&(x-foot.x)**2+(z-foot.z)**2<(footRadius+r)**2)return true
    const depth=Math.abs(body.z),side=Math.abs(body.x)
    const t=clamp((body.y+h+1)/(h*.91),0,1)
    if(Math.hypot(side-lerp(span,root,t),depth-station*lerp(1.3,1,t))<r+.74)return true
    return !f.heavy&&side<2+r&&depth<6+r
  }
  function blocked(x,z,y,r,height=0){
    if(rocks.blocked(x,y,z,r)||equipment(x,z,y,r,height))return true
    sample.set(x,y,z).applyQuaternion(toMoon).add(centre)
    if(sample.y<0)return false
    const level=sample.y-luna.radius
    if(visit.solid(sample.x,sample.z,level,r,height))return true
    if(Math.abs(sample.x)>22000||Math.abs(sample.z)>22000)return false
    for(const part of obstacles){
      if(Math.abs(sample.x-part.x)>part.halfX+r||Math.abs(sample.z-part.z)>part.halfZ+r)continue
      if(level+(height||r)>part.base+.0001&&level<part.height-.0001)return true
    }
    return false
  }
  // Unlike the orbital dry docks, these roofs fit inside a single
  // jetpack hop. Resolve vertical contact on both sides of the canopy.
  let roof=Infinity
  function underfoot(y){
    roof=Infinity
    for(const {centre:c,r} of hull){
      const chord=(r+.36)**2-(p.x-c.x)**2-(p.z-c.z)**2
      if(chord>0&&p.floor<c.y)roof=Math.min(roof,c.y-Math.sqrt(chord)-1.92)
    }
    sample.set(p.x,p.floor,p.z).applyQuaternion(toMoon).add(centre)
    if(sample.y<0)return y
    const level=sample.y-luna.radius
    y=Math.max(y,p.floor+visit.roof(sample.x,sample.z,level)-level)
    if(Math.abs(sample.x)>330||Math.abs(sample.z)>330)return y
    for(const b of fixtures){
      if(Math.abs(sample.x-b.x)>b.halfX+.36||Math.abs(sample.z-b.z)>b.halfZ+.36)continue
      if(level>=b.height-.0001)y=Math.max(y,p.floor+b.height-level)
      else if(level+1.92<=b.base+.0001)roof=Math.min(roof,p.floor+b.base-level-1.92)
    }
    return y
  }
  function stamp(impact=false){
    const side=(++p.foot%2?1:-1)*.115
    const x=p.x+Math.cos(p.facing)*side,z=p.z-Math.sin(p.facing)*side
    p.prints.push({x,z,y:ground(x,z),slopeX:p.slopeX,slopeZ:p.slopeZ,angle:p.facing,t:p.clock,impact})
    if(p.prints.length>110)p.prints.shift()
  }
  let pulse=0,boost=0
  function jump(){
    if(p.stage!=='walk'||p.land>.35||p.inLock||p.inHall)return
    if(p.airborne){
      if(p.vy<0)p.braking=true
      return
    }
    pulse=.4;boost=boostTime;p.braking=false
    p.vy=2.08
    p.airborne=true
    stamp(true)
  }
  function fire(dt,dx,dz){
    // No restart on holding through the apex. Re-arm on a fresh press
    // during descent, with a regulator to prevent climbing on final.
    let burn=held.has('Space')||held.has('JetTouch')?dt:Math.min(dt,pulse)
    pulse=Math.max(0,pulse-dt)
    const vector=.44/Math.max(1,Math.hypot(dx,dz))
    dx*=vector;dz*=vector
    const lift=jetAccel*Math.sqrt(1-dx*dx-dz*dz)
    if(p.braking)burn=Math.min(burn,Math.max(0,(gravity*dt-p.vy-descentSpeed)/lift))
    else burn=Math.min(burn,boost)
    burn=Math.min(burn,p.pressure*capacity)
    if(!p.braking)boost-=burn
    p.thrust=burn/dt
    p.pressure=Math.max(0,p.pressure-burn/capacity)
    p.jetX=dx;p.jetZ=dz
    p.vx+=jetAccel*dx*burn
    p.vz+=jetAccel*dz*burn
    return lift*p.thrust-gravity
  }
  function board(){
    if(p.stage!=='walk'||p.airborne)return false
    if(!p.canBoard){
      p.yaw+=p.bearing
      p.pitch=-.12
      return false
    }
    clear()
    returnFrom={x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch,facing:p.facing}
    p.stage='board';p.travel=0
    p.vx=p.vz=p.vy=0
    return true
  }
  function transfer(t,boarding){
    const end=duration+1.4
    const u=ease((t-.7)/duration)
    p.height=lerp(site.top,floor,boarding?1-u:u)
    const below=site.top-p.height,above=p.height-floor
    // Open the two leaves before passing the threshold. A returning
    // walker is drawn from anywhere in the circle onto the field axis.
    p.open=ease((boarding?end-t:t)/.7)*(1-ease((below-3)/5))
    p.suspension=ease(below/1.6)*ease(above/2.8)
    const centre=body.set(site.x,p.height,site.z).applyQuaternion(fromShip)
    const align=boarding?ease(t/1.65):1
    p.x=boarding?lerp(returnFrom.x,centre.x,align):centre.x
    p.z=boarding?lerp(returnFrom.z,centre.z,align):centre.z
    p.floor=centre.y
    if(align<1)p.floor=lerp(ground(p.x,p.z)+above,centre.y,align)
    else if(!boarding)p.floor-=.07*ease((t-.7-duration)/.7)
    p.land=boarding?0:.32*Math.sin(Math.PI*ease((t-.7-duration)/.7))
    p.stride=0
    const yaw=.85,pitch=lerp(.94,(boarding?.66:-.56)*ease(above/11)-.1,ease((below-2)/24))
    p.facing=boarding?returnFrom.facing+turn(returnFrom.facing,yaw+Math.PI)*align:yaw+Math.PI
    p.yaw=boarding?returnFrom.yaw+turn(returnFrom.yaw,yaw)*align:yaw
    p.pitch=boarding?lerp(returnFrom.pitch,pitch,align):pitch
    if(p.first)p.pitch=boarding?lerp(returnFrom.pitch,lerp(-1.2,1.2,ease((below-1)/7)),align):lerp(-.1,-1.22,ease(above/12))
    if(t>=end){
      p.stage=boarding?'inside':'walk'
      p.travel=0
    }
  }
  function ride(dt){
    p.travel+=dt
    const t=p.travel,boarding=p.stage==='board'
    if(field)return transfer(t,boarding)
    const time=boarding?1.9:1.6
    const lift=ease((t-(boarding?time:.7))/duration)
    p.height=lerp(site.top,floor,boarding?1-lift:lift)
    const walk=boarding?1-ease(t/time):ease((t-.7-duration)/time)
    const target=boarding?returnFrom:door
    const car=body.set(site.x,p.height,site.z).applyQuaternion(fromShip)
    const x=lerp(car.x,target.x,walk),z=lerp(car.z,target.z,walk)
    p.stride=Math.sin(Math.PI*walk)
    if(walk>0||p.stride>0)p.distance+=Math.hypot(p.x-x,p.z-z)
    p.x=x;p.z=z
    p.floor=walk>0?lerp(car.y,ground(x,z),ease(walk*2)):car.y
    p.facing=boarding?returnFrom.facing+turn(returnFrom.facing,-Math.PI/2)*ease(t/.4):Math.PI/2
    p.yaw=boarding?returnFrom.yaw+turn(returnFrom.yaw,1.14)*ease(t/time):lerp(1.14,.85,walk)
    p.pitch=lerp(-.14,boarding?returnFrom.pitch:-.07,walk)
    if(t>=.7+duration+time){
      p.stage=boarding?'inside':'walk'
      p.travel=0
    }
  }
  function move(dt){
    const axis=(a,b)=>Number(held.has(a))-Number(held.has(b))
    look(axis('ArrowRight','ArrowLeft')*dt*1.9,axis('ArrowDown','ArrowUp')*dt*1.36)
    const forward=axis('KeyW','KeyS')-stickY,side=axis('KeyD','KeyA')+stickX
    if(p.car){
      visit.drive(dt,forward,-side,held.has('Space')||held.has('JetTouch'))
      return
    }
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    const fast=held.has('ShiftLeft')||held.has('ShiftRight')||p.jog
    const speed=(fast?3.35:1.68)/Math.max(1,Math.hypot(side,forward))
    const dx=side*c-forward*s,dz=-forward*c-side*s
    let acceleration=0
    if(p.airborne)acceleration=fire(dt,dx,dz)
    else{
      p.pressure=Math.min(1,p.pressure+dt/5)
      const response=fast?2.5:4.1
      p.vx=damp(p.vx,dx*speed,response,dt)
      p.vz=damp(p.vz,dz*speed,response,dt)
    }
    let y=ground(p.x,p.z),moved=0
    const oldX=p.x,oldZ=p.z
    for(const axis of ['x','z']){
      const key=axis==='x'?'vx':'vz'
      const d=p[key]*dt
      if(Math.abs(d)<.000001)continue
      const x=p.x+(axis==='x'?d:0),z=p.z+(axis==='z'?d:0)
      const next=ground(x,z)
      if(next-y>Math.abs(d)*.88+.0001&&(!p.airborne||next>p.floor)||
          blocked(x,z,Math.max(next,p.floor),.36,1.92)){
        p[key]=0
        continue
      }
      p[axis]+=d;y=next
    }
    p.land=Math.max(0,p.land-dt*3.3)
    p.slopeX=(ground(p.x+.18,p.z)-ground(p.x-.18,p.z))/.36
    p.slopeZ=(ground(p.x,p.z+.18)-ground(p.x,p.z-.18))/.36
    y=underfoot(y)
    if(!p.airborne&&p.floor-y>.25){
      p.airborne=true
      p.vy=boost=pulse=0
    }
    if(p.airborne){
      p.floor+=p.vy*dt+.5*acceleration*dt*dt
      p.vy+=acceleration*dt
      if(p.floor>roof){
        p.floor=roof
        p.vy=boost=pulse=0
      }
      if(p.thrust>0&&p.floor-y<1.6&&p.clock-(p.jetDust.at(-1)?.t??-1)>.065){
        p.jetDust.push({x:p.x,z:p.z,y,t:p.clock,slopeX:p.slopeX,slopeZ:p.slopeZ,
          force:p.thrust*(1-Math.max(0,p.floor-y)/1.6)})
        if(p.jetDust.length>24)p.jetDust.shift()
      }
      if(p.floor<=y&&p.vy<0){
        p.land=Math.min(1,-p.vy/2.08)
        p.airborne=false;p.vy=0;p.floor=y;p.thrust=0;p.braking=false
        stamp(true)
        p.gait=p.foot
      }
    }else{
      p.floor=y
      moved=Math.hypot(p.x-oldX,p.z-oldZ)
      p.distance+=moved
      // Let the boots stay planted for the same distance at either speed.
      // On a faster traverse, spend more of the cycle between contacts.
      const jog=clamp((moved/dt-1.68)/(3.35-1.68),0,1)
      p.pace=lerp(.73,1.58,jog)
      p.gait+=moved/p.pace
      if(p.gait>=p.foot+1)stamp()
    }
    if(moved>.00001||p.thrust&&Math.hypot(p.vx,p.vz)>.1)
      p.facing+=turn(p.facing,Math.atan2(p.vx,p.vz))*(1-Math.exp(-dt*10))
    p.stride=damp(p.stride,Math.min(1,moved/dt/1.6),9,dt)
  }
  let extension=1
  function camera(dt){
    if(p.car){visit.camera();return}
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),a=p.airborne?0:p.stride
    const eye=p.floor+1.64+.021*a*Math.sin(p.gait*2*Math.PI)-.079*p.land
    p.visible=!p.first
    if(p.first){
      p.eye.set(p.x,eye,p.z)
      return
    }
    const close=p.stage==='walk',arm=close?4.3:4.94
    const reach=arm*Math.cos(p.pitch+.12)
    const bias=.54*clamp((p.aspect??1.65)*1.3-.5,0,1)
    const ax=reach*s-bias*c,az=reach*c+bias*s
    const dy=.35-arm*Math.sin(p.pitch+.12)
    let k=1
    if(close){
      for(let i=1;i<=16;i++){
        const r=i/16,x=p.x+ax*r,z=p.z+az*r
        if(eye+dy*r<ground(x,z)+.22||blocked(x,z,eye+dy*r,.13)){
          k=(i-1)/16
          break
        }
      }
    }
    extension=close?Math.min(k,damp(extension,k,12,dt)):1
    p.eye.set(p.x+ax*extension,eye+dy*extension,p.z+az*extension)
    if(extension<.21)p.visible=false
  }
  function update(dt){
    const elapsed=dt
    // Substep collision and the ballistic arc even on slow rendering frames.
    while(dt>1e-8){
      const d=Math.min(1/60,dt)
      p.clock+=d
      if(p.stage==='walk'||p.car){
        visit.access(d)
        move(d)
      }else if(p.stage!=='inside')ride(d)
      dt-=d
    }
    p.groundHeight=p.car?p.floor:underfoot(ground(p.x,p.z))
    rocks.update(p.x,p.groundHeight,p.z)
    p.range=Math.hypot(p.x-home.x,p.z-home.z)
    // Aim at the open side so the rails cannot trap a returning walker.
    p.bearing=turn(p.yaw,Math.atan2(p.x-door.x,p.z-door.z))
    visit.locate()
    body.set(p.x,p.floor,p.z).applyQuaternion(frame)
    p.canBoard=p.stage==='walk'&&!p.airborne&&(field?p.range<=site.radius:
      p.range<=4.25&&body.x>=site.x+1.1)
    camera(elapsed)
  }
  ride(0)
  update(0)
  function beginBoarding(berth,previous){
    // Keep the suit on the same patch of ground as its reference ship changes.
    const start=berth.point.clone().sub(centre).applyQuaternion(toMoon.clone().invert())
    p.stage='walk';p.first=previous.first
    p.x=start.x;p.z=start.z;p.floor=ground(p.x,p.z);p.height=floor
    p.yaw=previous.yaw+berth.delta;p.facing=previous.facing+berth.delta;p.pitch=previous.pitch
    update(0)
    return board()
  }
  function vehicle(){
    const changed=p.car?visit.leave():visit.enter()
    if(changed)update(0)
    return changed
  }
  return {pose:p,held,stick,look,update,clear,jump,board,ground,beginBoarding,
    vehicle,aim:visit.aim,parking:visit.parking}
}

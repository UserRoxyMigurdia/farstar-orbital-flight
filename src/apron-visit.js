import {Euler,MathUtils,Quaternion,Vector3} from 'three'
import {luna} from './lunar.js'
import {stationLock,yardGround,yardRovers,apronRadius} from './lunar-layout.js'
import {cycleLock,doorBlocked} from './terminal-access.js'
import {roverEye,roverGap,roverHeight,axle,track} from './rover-spec.js'
import {driveRover} from './rover-drive.js'

const {damp,clamp}=MathUtils
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const parked=car=>{
  const {id,x,y,z,yaw,pitch,roll,distance}=car
  return {id,x,y,z,yaw,pitch,roll,distance,speed:0,steer:0,brake:false}
}
const threshold={x:stationLock.x,z:stationLock.z+1.4}
const dropOff={x:stationLock.x,z:stationLock.z+8}

// The camera and suit live in the ship's local tangent frame. Keep the
// vehicles and lock in yard metres even when boarding a different ship.
export function apronVisit(f,p,toMoon,blocked,clear){
  const cars=(f.parkedRovers??yardRovers).map(parked)
  p.tracks=[]
  const apron=p.apron={cars,outer:0,inner:0,pressure:0}
  const centre=f.landed.offset.clone()
  const inverse=toMoon.clone().invert(),v=new Vector3(),at=new Vector3()
  const front=new Vector3(0,0,1).applyQuaternion(toMoon)
  const basis=Math.atan2(front.x,front.z)
  const rotation=new Quaternion(),view=new Quaternion(),angles=new Euler(0,0,0,'YXZ')
  const local=(x,y,z)=>v.set(x,y+luna.radius,z).sub(centre).applyQuaternion(inverse)
  function position(){
    at.set(p.x,p.floor,p.z).applyQuaternion(toMoon).add(centre)
    at.y-=luna.radius
    return at
  }
  function solid(x,z,y,r,height){
    if(doorBlocked(apron,x,z,y,r,!p.car&&height>0))return true
    for(const car of cars){
      if(car===p.car||y>=car.y+roverHeight-.0001||y+height<car.y-.05)continue
      if(roverGap(car,x,z)<r)return true
    }
    return false
  }
  function roof(x,z,level){
    for(const car of cars){
      if(level>=car.y+roverHeight-.0001&&roverGap(car,x,z)<.36)return car.y+roverHeight
    }
    return -Infinity
  }
  function obstructed(x,z,y,r,height){
    const a=local(x,y,z)
    return blocked(a.x,a.z,a.y,r,height)
  }
  let lastCar,side,pan=0,elevation=0,lookTime=0
  function access(dt){
    position()
    cycleLock(apron,p,at,dt)
  }
  function locate(){
    access(0)
    p.nearCar=null
    p.waypoint=null
    if(p.stage!=='walk'&&!p.car||p.inLock||p.inHall||Math.abs(at.y)>50000)return
    let nearest,gap=Infinity
    for(const car of cars){
      const d=roverGap(car,at.x,at.z)
      if(d<gap){gap=d;nearest=car}
    }
    if(!p.car&&!p.airborne&&gap<1.85&&Math.abs(nearest.y-at.y)<.7){
      // Check the reach to the sill so a wall cannot be crossed by boarding.
      const dx=nearest.x-at.x,dz=nearest.z-at.z,d=Math.max(1,Math.hypot(dx,dz))
      let clear=true
      for(let step=.12;step<gap-.08;step+=.15){
        if(obstructed(at.x+dx*step/d,at.z+dz*step/d,at.y+.3,.08,1)){clear=false;break}
      }
      if(clear)p.nearCar=nearest
    }
    const gateRange=Math.hypot(at.x-threshold.x,at.z-threshold.z)
    if(!p.car&&Math.min(gateRange,gap)>26000)return
    if(p.car&&p.returnRoute){
      p.waypoint={label:'返回飞船',range:p.range,turn:p.bearing}
      return
    }
    const gate=p.car||p.nearCar||nearest===lastCar&&gap<12||gateRange<gap
    const target=gate?(p.car?dropOff:threshold):nearest
    const dx=at.x-target.x,dz=at.z-target.z
    p.waypoint={label:gate?'A-03  基地':'LRV '+target.id+'  月球车',range:Math.hypot(dx,dz),
      turn:angle(Math.atan2(dx,dz)-basis-p.yaw)}
  }
  function aim(){
    if(p.car){
      p.returnRoute=!p.returnRoute
      return
    }
    if(!p.waypoint||p.stage!=='walk')return
    p.yaw+=p.waypoint.turn
    p.pitch=-.095
  }
  function enter(){
    const car=p.nearCar
    if(!car||p.airborne||p.stage!=='walk')return false
    clear()
    side=(at.x-car.x)*Math.cos(car.yaw)-(at.z-car.z)*Math.sin(car.yaw)<0?-1:1
    lastCar=car
    car.driving=true
    p.stage='drive';p.car=car;p.nearCar=null
    p.returnRoute=Math.hypot(car.x-dropOff.x,car.z-dropOff.z)<20
    p.vx=p.vy=p.vz=p.stride=p.land=p.thrust=0
    p.jog=p.visible=p.canBoard=false
    p.notice=''
    pan=elevation=lookTime=carry=0
    follow()
    return true
  }
  function leave(){
    const car=p.car
    if(!car)return false
    if(Math.abs(car.speed)>.22){
      p.notice='请先刹停';p.holdUntil=p.clock+1.8
      return false
    }
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
    // Test the preferred sill, then the opposite side and the rear step.
    // A wall or a second rover must not strand the suit inside either one.
    for(const [u,w] of [[side*2.45,-.8],[-side*2.45,-.8],[side*2.4,1.2],[-side*2.4,1.2],[0,3.85]]){
      const x=car.x+c*u+s*w,z=car.z-s*u+c*w,y=yardGround(x,z)
      if(Math.abs(y-car.y)>.86||obstructed(x,z,y,.43,1.96))continue
      const a=local(x,y,z)
      p.x=a.x;p.z=a.z;p.floor=a.y
      p.stage='walk';p.car=null;p.driveView=null;p.notice=''
      p.pitch=-.13;p.facing=p.yaw+Math.PI
      Object.assign(car,parked(car),{driving:false,first:false})
      clear()
      locate()
      if(p.waypoint?.range<30)aim()
      return true
    }
    p.notice='下车口被挡，请移车';p.holdUntil=p.clock+2
    return false
  }
  function look(dx,dy){
    pan=clamp(pan-dx,-Math.PI,Math.PI)
    elevation=clamp(elevation-dy,-.65,.62)
    lookTime=p.clock+1.45
  }
  function follow(){
    const car=p.car,a=local(car.x,car.y,car.z)
    p.x=a.x;p.z=a.z;p.floor=a.y
    car.clock=p.clock
    p.yaw=car.yaw-basis+pan
  }
  // Stamp the trailing axle by distance, independent of frame rate. Only
  // loose soil holds imprints. The paved apron stays clear of dust.
  let carry=0
  function tread(car,ds){
    if(!ds)return
    carry+=Math.abs(ds)
    if(carry<.61)return
    carry-=.61
    if(car.x*car.x+car.z*car.z<(apronRadius+3)**2)return
    const dir=Math.sign(ds),c=Math.cos(car.yaw),s=Math.sin(car.yaw)
    const aft=(axle+carry)*dir
    for(const side of [-1,1]){
      const x=car.x+s*aft+side*c*track,z=car.z+c*aft-side*s*track
      const a=local(x,yardGround(x,z),z)
      p.tracks.push({x:a.x,y:a.y,z:a.z,t:p.clock,yaw:car.yaw-basis,
        pitch:car.pitch,roll:car.roll,side,dir,speed:Math.abs(car.speed)})
    }
    if(p.tracks.length>400)p.tracks.splice(0,2)
  }
  function drive(dt,forward,left,brake){
    const car=p.car,previous=car.distance
    driveRover(car,forward,left,brake,dt,yardGround,obstructed)
    tread(car,car.distance-previous)
    if(p.clock>lookTime&&Math.abs(car.speed)>.35){
      pan=damp(pan,0,4,dt);elevation=damp(elevation,0,4,dt)
    }
    if(p.clock>p.holdUntil)p.notice=''
    p.pressure=Math.min(1,p.pressure+dt/5)
    follow()
  }
  // Sweep a short boom, falling back to the driver's eye if there is no
  // room for a chase camera (for example under the service canopy).
  function camera(){
    const car=p.car
    let inside=p.first
    if(!inside){
      p.pitch=-.275+elevation+car.pitch*.45
      const a=10.6*Math.cos(p.pitch),x=a*Math.sin(p.yaw),z=a*Math.cos(p.yaw)
      const y=-10.6*Math.sin(p.pitch)
      let k=1
      for(let j=1;j<=24;j++){
        const u=j/24
        if(blocked(p.x+x*u,p.z+z*u,p.floor+2.12+y*u,.18,0)){k=(j-1)/24;break}
      }
      inside=k<.4
      if(!inside){
        p.driveView=null
        p.eye.set(p.x+x*k,p.floor+2.12+y*k,p.z+z*k)
      }
    }
    car.first=inside
    if(!inside)return
    rotation.setFromEuler(angles.set(car.pitch,car.yaw,car.roll))
    p.eye.fromArray(roverEye).applyQuaternion(rotation).applyQuaternion(inverse)
    p.eye.x+=p.x;p.eye.y+=p.floor;p.eye.z+=p.z
    p.pitch=-.13+elevation
    p.driveView=view.setFromEuler(angles.set(p.pitch,clamp(pan,-1.44,1.44),0))
      .premultiply(rotation).premultiply(inverse)
  }
  return {solid,roof,access,locate,enter,leave,look,drive,camera,aim,parking:()=>cars.map(parked)}
}

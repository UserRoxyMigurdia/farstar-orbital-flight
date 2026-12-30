import {Vector3,MathUtils} from 'three'

const {clamp,damp}=MathUtils
export const stepLength=.66
export const deck={floor:-1.23,roof:4.07,front:.8,bay:2.88,count:5,side:4.4}
deck.aft=deck.front+deck.bay*deck.count
deck.upper=1.44
deck.ladderZ=deck.front+3.5*deck.bay
deck.cross=deck.aft-1.82
const lerp=MathUtils.lerp
const ease=n=>MathUtils.smoothstep(n,0,1)
const angleTo=(from,to,k)=>from+k*Math.atan2(Math.sin(to-from),Math.cos(to-from))

// Clearance in front of the cabinets, seats, operator and window rails.
// Bounds are in ship metres. Keep the same footprint for the walker and
// for the trailing camera, with a different margin for each.
const obstacles=[]
for(let i=0;i<deck.count;i++)for(const s of [-1,1]){
  const z=deck.front+i*deck.bay
  const x=[3.31,s>0?2.27:2.31,3.31,2.47,3.065][i]
  obstacles.push({s,x,lo:z,hi:z+deck.bay})
}
function fits(x,z,r){
  return z>=deck.front+.38+r&&z<=deck.aft-.51-r&&
    obstacles.every(b=>z<=b.lo-r||z>=b.hi+r||x*b.s<=b.x-r)
}
// Run the camera arm through the same side bays the player can enter.
function cameraTravel(nx,nz,dx,dz){
  let t=1
  if(dz>0)t=Math.min(t,(deck.aft-.65-nz)/dz)
  if(dz<0)t=Math.min(t,(deck.front+.52-nz)/dz)
  for(const b of obstacles){
    const outside=nx*b.s>b.x-.14
    if(outside&&dz>0&&nz<=b.lo-.14)t=Math.min(t,(b.lo-.14-nz)/dz)
    if(outside&&dz<0&&nz>=b.hi+.14)t=Math.min(t,(b.hi+.14-nz)/dz)
    if(dx*b.s<=0||outside)continue
    const edge=(b.x-.14-nx*b.s)/(dx*b.s)
    if(edge>=t)continue
    const z=nz+edge*dz
    if(z>=b.lo-.14&&z<=b.hi+.14)t=edge
    else if(dz>0&&z<b.lo-.14)t=Math.min(t,(b.lo-.14-nz)/dz)
    else if(dz<0&&z>b.hi+.14)t=Math.min(t,(b.hi+.14-nz)/dz)
  }
  return t
}
// The aft crosswalk connects the side galleries. Reserve the full width
// of a pressure suit between the service cabinets and the inside rail.
function upstairs(x,z){
  const width=Math.abs(x)
  return z>deck.front+.78&&z<deck.cross+.439&&width<3.752&&
    (width>3.244||z>deck.cross-.439)
}
function upperArm(x,z,ax,az){
  let fraction=1
  if(ax!==0)fraction=Math.min(fraction,(Math.sign(ax)*3.977-x)/ax)
  if(az!==0)fraction=Math.min(fraction,((az>0?deck.cross+.68:deck.front+.52)-z)/az)
  // Keep the camera clear of overhead ribs when orbiting over the rail.
  for(let j=1;j<deck.count;j++){
    const rib=deck.front+deck.bay*j
    for(const side of [-1,1]){
      const from=(side*1.62-x)/(ax||1e-9),to=(side*2.974-x)/(ax||1e-9)
      const a=(rib-.245-z)/(az||1e-9),b=(rib+.245-z)/(az||1e-9)
      const lo=Math.max(0,Math.min(from,to),Math.min(a,b))
      if(lo<Math.min(fraction,Math.max(from,to),Math.max(a,b)))fraction=lo
    }
  }
  return fraction
}
export function walker(){
  const held=new Set()
  const pose={eye:new Vector3()}
  let stickX=0,stickY=0
  function reset(){
    clear()
    Object.assign(pose,{x:-.72,z:4.49,yaw:Math.PI,pitch:-.093,facing:0,first:false,arm:1,
      distance:0,stride:0,clock:0,vx:0,vz:0,floor:deck.floor,upper:false,
      climb:null,grip:0,rung:0})
    update(0)
  }
  function clear(){held.clear();stickX=stickY=0}
  function stick(x,y){
    const r=Math.max(1,Math.hypot(x,y))
    stickX=x/r;stickY=y/r
  }
  function look(dx,dy){
    if(pose.climb)return
    pose.yaw-=dx
    pose.pitch=clamp(pose.pitch-dy,-1.16,1.15)
  }
  function ladderDistance(){
    return Math.hypot(Math.abs(pose.x)-(pose.upper?3.48:2.085),pose.z-deck.ladderZ)
  }
  function climb(){
    const p=pose
    if(p.climb||ladderDistance()>(p.upper?1.15:1.62))return false
    p.climb={down:p.upper,s:Math.sign(p.x),x:p.x,z:p.z,facing:p.facing,yaw:p.yaw,pitch:p.pitch,t:0}
    p.vx=p.vz=p.stride=0
    clear()
    return true
  }
  function traverse(dt){
    const p=pose,c=p.climb
    c.t+=dt
    const align=ease(c.t/1.04),land=ease((c.t-4.46)/.95)
    const lift=clamp((c.t-1.04)/3.42,0,1)
    const up=c.down?1-lift:lift
    const approach=c.down?ease((c.t-.52)/.52):align
    p.x=lerp(lerp(c.x,c.s*2.095,approach),c.s*3.49,c.down?0:land)
    p.z=lerp(c.z,deck.ladderZ,c.down?ease(c.t/.52):align)
    p.floor=lerp(deck.floor,deck.upper,up)
    p.rung=up*9
    p.grip=ease((c.t-.51)/.53)*(1-ease((c.t-4.46)/.57))
    p.stride=(1-p.grip)*Math.max(Math.sin(align*Math.PI),Math.sin(land*Math.PI))
    const heading=c.s*Math.PI/2
    p.facing=angleTo(angleTo(c.facing,heading,align),c.down?-heading:Math.PI,land)
    p.yaw=angleTo(angleTo(c.yaw,-heading,align),c.down?heading:0,land)
    p.pitch=lerp(lerp(c.pitch,c.down?-.25:.06,align),-.14,land)
    if(c.t>=5.41){
      p.upper=!c.down;p.climb=null;p.grip=p.stride=0
      p.arm=1
    }
  }
  function update(dt){
    const p=pose
    p.clock+=dt
    if(p.climb){
      const oldX=p.x,oldZ=p.z
      traverse(dt)
      p.distance+=Math.hypot(p.x-oldX,p.z-oldZ)
      if(p.climb){
        const {s}=p.climb
        p.visible=!p.first
        if(p.first)p.eye.set(p.x,p.floor+1.64,p.z)
        else{
          // The normal shoulder camera would sweep through the lip of
          // the catwalk. Watch the ascent from the open central aisle.
          p.eye.set(-s*1.39,p.floor+1.67,deck.ladderZ-1.18)
          const dx=p.x-p.eye.x,dz=p.z-p.eye.z
          p.yaw=Math.atan2(-dx,-dz)
          p.pitch=Math.atan2(-.69,Math.hypot(dx,dz))
        }
        return
      }
    }
    const axis=(pos,neg)=>Number(held.has(pos))-Number(held.has(neg))
    look(axis('ArrowRight','ArrowLeft')*dt*1.62,axis('ArrowDown','ArrowUp')*dt*1.15)
    const f=axis('KeyW','KeyS')-stickY,r=axis('KeyD','KeyA')+stickX
    const v=1.48/Math.max(1,Math.hypot(f,r))
    const x=-Math.sin(p.yaw),z=-Math.cos(p.yaw)
    p.vx=damp(p.vx,(x*f-z*r)*v,13,dt)
    p.vz=damp(p.vz,(z*f+x*r)*v,13,dt)
    const tx=p.x+dt*p.vx,tz=p.z+dt*p.vz
    const allowed=p.upper?upstairs:fits
    const nx=allowed(tx,p.z,.36)?tx:p.x
    const nz=allowed(nx,tz,.36)?tz:p.z
    const dx=nx-p.x,dz=nz-p.z,moved=Math.hypot(dx,dz)
    p.distance+=moved
    p.stride=damp(p.stride,dt?Math.min(1,moved/dt/1.06):0,14,dt)
    if(moved>.0001){
      const angle=Math.atan2(dx,dz)-p.facing
      p.facing+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*15))
    }
    p.x=nx;p.z=nz
    const bob=Math.sin(p.distance*9.55)*p.stride
    const eyeHeight=p.floor+1.64
    if(p.first){
      p.eye.set(p.x,eyeHeight+.019*bob,p.z)
      p.visible=false
    }else{
      const radius=3.15*Math.cos(p.pitch+.093)
      const offset=(p.upper?.153:.57)*clamp((p.aspect??1.6)*1.2-.47,0,1)
      const ax=-x*radius+z*offset,az=-z*radius-x*offset
      const travel=(p.upper?upperArm:cameraTravel)(nx,nz,ax,az)
      p.arm=Math.min(travel,damp(p.arm,travel,14,dt))
      const arm=p.arm*radius
      const y=eyeHeight+.243+.009*bob-arm*Math.tan(p.pitch+.093)
      const ex=nx+ax*p.arm
      const ceiling=p.upper?3.31:deck.roof-.94-2.16*MathUtils.smoothstep(Math.abs(ex),1.98,2.63)
      p.eye.set(ex,clamp(y,p.floor+(p.upper?1.1:.32),ceiling),nz+az*p.arm)
      p.visible=arm>.72
    }
  }
  reset()
  return {pose,held,reset,clear,look,stick,update,climb,ladderDistance}
}

export function deckWalk(close,audio,flight){
  const by=id=>document.getElementById(id)
  const w=walker(),ui=by('walk'),pad=by('walkPad'),knob=pad.firstElementChild
  const ladder=by('walkLadder'),guide=by('walkGuide'),back=by('walkBack')
  const cycle=by('walkRecovery'),level=by('returnTrack').firstElementChild
  const write=(el,value)=>{if(el.textContent!==value)el.textContent=value}
  let drag=null,finger=null,waiting=false
  function clear(){
    w.clear();drag=finger=null
    knob.style.transform=''
  }
  function camera(){
    by('walkView').textContent=w.pose.first?'跟随视角':'第一人称'
  }
  function swap(){w.pose.first=!w.pose.first;camera()}
  function ascend(){
    if(waiting||!w.climb())return
    clear()
    audio.click(410,.09)
  }
  function open(time){
    w.reset();camera()
    ui.classList.remove('clean')
    ui.hidden=false
    waiting=!!flight.helm.recovery
    update(0,time)
  }
  function exit(){
    clear()
    ui.hidden=true
    close()
  }
  function down(e){
    if(e.code==='Tab'||e.target.tagName==='BUTTON'&&['Space','Enter'].includes(e.code))return
    e.preventDefault()
    if(e.repeat||waiting&&!['Escape','F4'].includes(e.code))return
    switch(e.code){
      case 'Escape':case 'F4':exit();break
      case 'KeyH':ui.classList.toggle('clean');break
      case 'KeyC':swap();break
      case 'KeyE':ascend();break
      default:w.held.add(e.code)
    }
  }
  // Mobile browsers can suppress the synthetic click following a two-finger
  // gesture. Handle a direct tap even while the other thumb holds the pad.
  for(const [id,action] of [['walkView',swap],['walkBack',exit],['walkLadder',ascend]]){
    const button=by(id)
    button.addEventListener('touchstart',e=>{
      e.preventDefault()
      action()
    },{passive:false})
    button.addEventListener('click',action)
  }
  function padMove(e){
    const rect=pad.getBoundingClientRect(),radius=rect.width*.36
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
    const k=radius/Math.max(radius,Math.hypot(x,y))
    knob.style.transform='translate('+x*k+'px,'+y*k+'px)'
    w.stick(x/radius,y/radius)
  }
  ui.addEventListener('pointerdown',e=>{
    if(waiting||e.button!==0||e.target.closest('button'))return
    e.preventDefault()
    if(pad.contains(e.target)&&finger===null){
      finger=e.pointerId
      padMove(e)
    }else if(!drag)drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    ui.setPointerCapture(e.pointerId)
  })
  ui.addEventListener('pointermove',e=>{
    if(finger===e.pointerId)padMove(e)
    if(drag?.id!==e.pointerId)return
    const k=e.pointerType==='touch'?.008:.0048
    w.look((e.clientX-drag.x)*k,(e.clientY-drag.y)*k)
    drag.x=e.clientX;drag.y=e.clientY
  })
  ui.addEventListener('lostpointercapture',e=>{
    if(finger===e.pointerId){finger=null;knob.style.transform='';w.stick(0,0)}
    if(drag?.id===e.pointerId)drag=null
  })
  function update(dt,time){
    const {helm,air,speed,arrival}=flight,p=w.pose
    const pending=helm.recovery>0
    write(by('walkState'),arrival?'穿越星门':air?air.profile.name+'入气　'+air.height.toFixed(1)+' km':
      flight.started?'惯性滑行':'出航待命')
    write(by('walkTime'),'MET '+time)
    write(by('walkSpeed'),speed<1000?speed.toFixed(2)+' m/s':(speed/1000).toFixed(2)+' km/s')
    ui.classList.toggle('unsafe',!!air)
    ui.classList.toggle('recovering',pending)
    cycle.hidden=!pending
    by('walkView').hidden=pending
    if(pending){
      write(by('walkShip'),flight.callsign+'　/　驾驶位')
      write(by('returnPhase'),helm.recovery>2?'缓冲液回收':'约束锁释放')
      write(by('returnTime'),'00:'+String(Math.ceil(helm.recovery-1e-7)).padStart(2,'0'))
      level.style.transform='scaleX('+helm.fluid+')'
      write(back,'取消离座')
      return
    }
    if(waiting){clear();waiting=false;audio.latch()}
    write(back,'返回驾驶')
    const step=Math.floor(p.distance/stepLength),rung=Math.floor(p.rung)
    p.aspect=innerWidth/innerHeight
    w.update(dt)
    if(!document.hidden&&document.hasFocus()){
      if(p.climb&&Math.floor(p.rung)!==rung)audio.footfall(rung+1)
      else if(!p.climb&&p.distance>=(step+1)*stepLength)audio.footfall(step+1)
    }
    write(by('walkShip'),flight.callsign+'　/　'+(p.climb?'检修梯':p.upper?'02 检修廊':'01 主甲板'))
    const distance=w.ladderDistance()
    ladder.hidden=!!p.climb||distance>(p.upper?1.15:1.62)
    guide.hidden=!ladder.hidden
    write(guide,p.climb?(p.climb.down?'下降至主甲板':'攀升至检修廊'):
      (p.upper?'下层':'上层')+'检修梯　'+distance.toFixed(1)+' m')
    write(ladder,p.upper?'↓　返回主甲板':'↑　登上检修廊')
  }
  return {open,exit,down,up:key=>w.held.delete(key),clear,pose:w.pose,update}
}

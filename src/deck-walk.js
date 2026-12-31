import {advanceGait,gaitBob} from './suit-gait.js'
import {layoutOf,stepDeck} from './deck-layout.js'
import {nearbyBerth} from './lunar-berths.js'
import {fleet} from './harbor.js'
import {moonWalk} from './eva-walk.js'
import {liftSite} from './eva-lift.js'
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
export {fits as deckClearance}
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
export function walker(hull='heavy'){
  const layout=layoutOf(hull)
  const held=new Set()
  const pose={eye:new Vector3()}
  let stickX=0,stickY=0
  function reset(){
    clear()
    Object.assign(pose,{x:layout?0:-.72,z:layout?2.35:4.49,yaw:Math.PI,pitch:-.093,facing:0,first:!!layout,arm:1,
      level:0,jog:false,frame:null,
      gait:0,pace:stepLength,runBlend:0,walkSpeed:0,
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
    if(hull==='halo')return Infinity
    return Math.hypot(Math.abs(pose.x)-(pose.upper?3.48:2.085),pose.z-deck.ladderZ)
  }
  function climb(){
    const p=pose
    if(p.climb||ladderDistance()>(p.upper?1.15:1.62))return false
    p.climb={down:p.upper,s:Math.sign(p.x),x:p.x,z:p.z,facing:p.facing,yaw:p.yaw,pitch:p.pitch,t:0}
    p.vx=p.vz=p.stride=p.runBlend=p.walkSpeed=0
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
      p.upper=!c.down;p.level=Number(p.upper);p.climb=null;p.grip=p.stride=0
      p.arm=1
    }
  }
  function deckEye(p,x,z,bob,dt){
    let ex=p.x,ez=p.z,h=1.64+.019*bob
    p.visible=false
    if(!p.first){
      const radius=2.84*Math.cos(p.pitch+.093)
      const ax=-x*radius+z*.28,az=-z*radius-x*.28
      let travel=0
      for(let j=1;j<=24;j++){
        const u=j/24,a=p.x+ax*u,b=p.z+az*u
        if(!layout.allows(a,b,.17,p.level)||layout.cross(a,b,p.level))break
        travel=u
      }
      p.arm=Math.min(travel,damp(p.arm,travel,14,dt))
      if(p.arm*radius>.72){
        p.visible=true
        ex+=ax*p.arm;ez+=az*p.arm
        h=clamp(1.87-p.arm*radius*Math.tan(p.pitch+.093),.42,layout.ceiling(ex,ez,p.level))
      }
    }
    const {position,quaternion}=layout.map(ex,ez,h,p.level)
    p.eye.copy(position)
    p.frame=quaternion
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
    const running=p.jog||held.has('ShiftLeft')||held.has('ShiftRight')
    const v=(layout?(running?5.8:2.25):1.48)/Math.max(1,Math.hypot(f,r))
    const x=-Math.sin(p.yaw),z=-Math.cos(p.yaw)
    p.vx=damp(p.vx,(x*f-z*r)*v,13,dt)
    p.vz=damp(p.vz,(z*f+x*r)*v,13,dt)
    let dx=dt*p.vx,dz=dt*p.vz
    if(layout){
      const step=stepDeck(p,layout,dx,dz)
      dx=step.dx;dz=step.dz
    }else{
      const allowed=p.upper?upstairs:fits
      if(!allowed(p.x+dx,p.z,.36))dx=0
      p.x+=dx
      if(!allowed(p.x,p.z+dz,.36))dz=0
      p.z+=dz
    }
    const moved=Math.hypot(dx,dz)
    p.distance+=moved
    advanceGait(p,moved,dt)
    if(moved>.0001){
      const angle=Math.atan2(dx,dz)-p.facing
      p.facing+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*15))
    }
    const {x:nx,z:nz}=p
    const bob=gaitBob(p)
    if(layout)return deckEye(p,x,z,bob,dt)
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
  return {pose,layout,held,reset,clear,look,stick,update,climb,ladderDistance}
}

export function deckWalk(close,audio,flight,pauseEVA,changeShip,parkRovers){
  const by=id=>document.getElementById(id)
  const touch=matchMedia('(pointer:coarse)').matches
  let cabin=walker()
  let w=cabin,requestEVA=false,returnDeck=false
  const ui=by('walk'),pad=by('walkPad'),knob=pad.firstElementChild
  const ladder=by('walkLadder'),guide=by('walkGuide'),back=by('walkBack')
  const cycle=by('walkRecovery'),level=by('returnTrack').firstElementChild
  const write=(el,value)=>{if(el.textContent!==value)el.textContent=value}
  const help=by('walkHelp'),cabinHelp=help.textContent,hatch=by('walkHatch'),actions=by('evaActions')
  const jet=by('walkJet'),gauge=jet.querySelector('b'),trigger=by('walkJump')
  const route=by('walkRoute'),run=by('walkRun')
  const evaHelp='W A S D　行走　　Shift　快走　　空格　助跳 · 长按喷射 · 下落减速　　E　上下车 / 回舱　　C　视角　　H　隐藏　　P　暂停'
  const driveHelp='W / S　前进 / 倒车　　A / D　转向　　空格　刹车　　G　切换目的地　　E　停车后下车　　C　视角　　拖动　环顾　　H　隐藏　　P　暂停'
  const hallHelp='W A S D　行走　　Shift　快走　　靠近气闸自动均压　　C　视角　　H　隐藏　　P　暂停'
  const paused=()=>!by('evaPause').hidden
  let drag=null,finger=null,jetFinger=null,waiting=false
  function clear(){
    w.clear();drag=finger=jetFinger=null
    knob.style.transform=''
  }
  function camera(){
    by('walkView').textContent=w.pose.first?'跟随视角':'第一人称'
  }
  function swap(){w.pose.first=!w.pose.first;camera()}
  function enterMoon(){
    if(!flight.landed||waiting||w.pose.outside||w.pose.climb||w.pose.level)return
    clear()
    w=moonWalk(flight,liftSite(flight))
    requestEVA=false
    ui.classList.add('surface')
    trigger.hidden=false
    hatch.hidden=true
    ui.setAttribute('aria-label','月面行走')
    by('walkRun').setAttribute('aria-pressed','false')
    help.textContent=evaHelp
    camera()
    audio.latch()
  }
  function cabinUI(){
    ui.classList.remove('surface','riding','driving')
    route.hidden=true
    run.hidden=false
    actions.hidden=!cabin.layout
    jet.hidden=trigger.hidden=true
    by('walkRun').setAttribute('aria-pressed','false')
    ui.setAttribute('aria-label','指挥舱漫游')
    by('evaPause').hidden=true
    back.title='返回驾驶 (F4 / Esc)'
    help.textContent=cabin.layout?cabinHelp.replace('行走','行走　　Shift　快走').replace('E　攀梯',flight.hull==='halo'?'磁靴　自动贴合':'E　攀梯'):cabinHelp
    camera()
  }
  function atHatch(p){
    if(p.level||p.climb)return false
    if(!cabin.layout)return p.z>deck.aft-2.6&&Math.abs(p.x)<1.65
    const [x,z]=cabin.layout.hatch
    return Math.hypot(x-p.x,z-p.z)<1.52
  }
  function ascend(){
    if(waiting||paused())return
    if(w.pose.outside){
      if(w.pose.car||w.pose.nearCar&&!w.pose.canBoard){
        if(!w.vehicle())return
        clear()
        if(!w.pose.car)parkRovers?.(w.parking())
        run.setAttribute('aria-pressed','false')
        audio.latch()
        return
      }
      const previous=w.pose,berth=flight.canSwap&&nearbyBerth(flight,previous)
      if(berth&&!berth.ready){
        previous.yaw=berth.aim
        previous.pitch=-.17
        return
      }
      if(berth&&changeShip(berth)){
        clear()
        cabin=walker(flight.hull)
        w=moonWalk(flight,liftSite(flight))
        returnDeck=false
        w.beginBoarding(berth,previous)
        by('walkRun').setAttribute('aria-pressed','false')
        camera()
        audio.latch()
        return
      }
      if(w.board())audio.latch()
      return
    }
    if(flight.landed&&atHatch(w.pose)){
      enterMoon()
      return
    }
    if(!w.climb())return
    clear()
    audio.click(410,.09)
  }
  function open(time,outside=false){
    w=cabin=walker(flight.hull)
    requestEVA=outside
    returnDeck=!outside
    cabinUI()
    ui.classList.remove('clean')
    ui.hidden=false
    waiting=!!flight.helm.recovery
    update(0,time)
  }
  function exit(){
    clear()
    requestEVA=false
    ui.hidden=true
    w=cabin
    cabinUI()
    close()
  }
  function goBack(){
    if(w.pose.outside)ascend()
    else exit()
  }
  function suspend(){
    if(!w.pose.outside||paused())return
    clear()
    by('evaPause').hidden=false
    pauseEVA(true)
  }
  function resume(){
    if(!paused())return
    by('evaPause').hidden=true
    pauseEVA(false)
  }
  function toggleRun(){
    if(w.pose.car||!w.pose.outside&&!cabin.layout)return
    w.pose.jog=!w.pose.jog
    by('walkRun').setAttribute('aria-pressed',String(w.pose.jog))
  }
  function down(e){
    if(e.code==='Tab'||e.target.tagName==='BUTTON'&&['Space','Enter'].includes(e.code))return
    e.preventDefault()
    if(paused()){
      if(!e.repeat&&['Escape','KeyP'].includes(e.code))resume()
      return
    }
    if(e.repeat||waiting&&!['Escape','F4'].includes(e.code))return
    switch(e.code){
      case 'Escape':case 'F4':goBack();break
      case 'KeyB':w.pose.outside?ascend():enterMoon();break
      case 'Space':w.held.add('Space');w.jump?.();break
      case 'KeyP':suspend();break
      case 'KeyH':ui.classList.toggle('clean');break
      case 'KeyC':swap();break
      case 'KeyG':w.aim?.();break
      case 'KeyE':ascend();break
      default:w.held.add(e.code)
    }
  }
  // Keep a separate captured pointer so the other thumb can vector the jet.
  trigger.addEventListener('pointerdown',e=>{
    if(paused()||jetFinger!==null||e.button!==0)return
    e.preventDefault()
    jetFinger=e.pointerId
    trigger.setPointerCapture(jetFinger)
    w.held.add('JetTouch')
    w.jump?.()
  })
  trigger.addEventListener('lostpointercapture',e=>{
    if(e.pointerId!==jetFinger)return
    jetFinger=null
    w.held.delete('JetTouch')
  })
  trigger.addEventListener('click',e=>{if(!e.detail&&!paused())w.jump?.()})
  // Mobile browsers can suppress the synthetic click following a two-finger
  // gesture. Handle a direct tap even while the other thumb holds the pad.
  for(const [id,action] of [['walkView',swap],['walkBack',goBack],['walkLadder',ascend],
    ['walkHatch',enterMoon],['walkRun',toggleRun],['walkRoute',()=>w.aim?.()],['resumeEVA',resume]]){
    const button=by(id)
    button.addEventListener('touchstart',e=>{
      e.preventDefault()
      action()
    },{passive:false})
    button.addEventListener('click',()=>{button.blur();action()})
  }
  function padMove(e){
    const rect=pad.getBoundingClientRect(),radius=rect.width*.36
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
    const k=radius/Math.max(radius,Math.hypot(x,y))
    knob.style.transform='translate('+x*k+'px,'+y*k+'px)'
    w.stick(x/radius,y/radius)
  }
  ui.addEventListener('pointerdown',e=>{
    if(waiting||paused()||e.button!==0||e.target.closest('button'))return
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
  function directions(p){
    const target=p.waypoint
    route.hidden=!target||p.airborne||!!p.lockStatus
    if(route.hidden)return
    const a=target.turn
    const arrow=Math.abs(a)<.11?'↑':Math.abs(a)>2.85?'↓':a>0?'←':'→'
    const range=target.range<1000?Math.round(target.range)+' m':(target.range/1000).toFixed(1)+' km'
    const hint=touch?p.car?'切换  ':'朝向  ':'G  '
    const arrived=p.car&&!p.returnRoute&&target.range<6
    write(route,hint+(arrived?'A-03　已到下客区':arrow+'  '+target.label+'  '+range))
    route.title=p.car?'切换飞船 / A-03 目的地 (G)':'转向月球车或基地入口 (G)'
  }
  function driving(p){
    const car=p.car,v=Math.abs(car.speed)
    const stop=v*v/3.1,goal=p.waypoint
    const approach=goal&&Math.abs(goal.turn)<.2&&car.speed>2&&goal.range<stop+5
    const warn=p.notice||approach&&!car.brake
    write(by('walkShip'),'QF  /  LRV '+car.id)
    write(by('walkState'),v<.03?'驻车':car.brake?'制动':car.speed<0?'倒车':'行驶')
    write(by('walkSpeed'),(v*3.6).toFixed(1)+' km/h')
    write(trigger,'按住刹车')
    trigger.setAttribute('aria-pressed',String(car.brake))
    write(back,'下车')
    back.title='停稳后下车 (E)'
    const stopped=v<=.22&&!p.notice
    ladder.hidden=!stopped;guide.hidden=stopped
    write(ladder,'下车')
    guide.classList.toggle('alert',!!warn)
    write(guide,p.notice||(warn?'接近目标　请刹车':'制动距离约 '+Math.ceil(stop)+' m'))
  }
  function outdoors(dt,time){
    const p=w.pose,before=p.stage,foot=p.foot
    const {outer,inner}=p.apron
    p.aspect=innerWidth/innerHeight
    if(!paused())w.update(dt)
    if(p.stage==='inside'){
      audio.latch()
      if(!returnDeck){exit();return}
      clear()
      w=cabin
      w.reset()
      const [x,z]=cabin.layout?.hatch??[0,deck.aft-1.37]
      Object.assign(w.pose,{x,z,yaw:0,facing:Math.PI})
      cabinUI()
      update(0,time)
      return
    }
    if(p.stage!==before||outer&&!p.apron.outer||inner&&!p.apron.inner)audio.latch()
    const indoors=p.inHall||p.inLock
    if(p.foot!==foot&&!document.hidden&&document.hasFocus()){
      if(indoors)audio.footfall(p.foot)
      else audio.surfaceStep?.(p.foot,p.land)
    }
    const walking=p.stage==='walk',field=p.site.field
    ui.classList.toggle('riding',!walking&&!p.car)
    ui.classList.toggle('driving',!!p.car)
    actions.hidden=!walking&&!p.car
    jet.hidden=!walking||indoors
    trigger.hidden=indoors
    run.hidden=!!p.car
    directions(p)
    write(help,p.car?driveHelp:indoors?hallHelp:evaHelp)
    write(by('walkTime'),'MET '+time)
    if(p.car)return driving(p)
    if(walking){
      const gap=Math.max(0,p.floor-p.groundHeight),fall=p.airborne&&p.vy<0
      jet.classList.toggle('active',p.thrust>0)
      gauge.style.transform='scaleX('+p.pressure+')'
      write(by('walkPressure'),Math.round(100*p.pressure)+'%')
      write(by('walkJetState'),p.thrust?(p.braking?'减速':'喷射'):!p.airborne&&p.pressure<1?'回充':'背包')
      write(by('walkAltitude'),p.airborne?'离地 '+gap.toFixed(1)+' m   '+(fall?'↓ ':'↑ ')+Math.abs(p.vy).toFixed(1)+' m/s':'')
      write(trigger,fall?'按住减速':'按住喷射')
      const active=String(p.thrust>0)
      if(trigger.getAttribute('aria-pressed')!==active)trigger.setAttribute('aria-pressed',active)
    }
    write(by('walkShip'),flight.callsign+'　/　EVA')
    write(by('walkState'),walking?p.zone||(flight.landed.pad&&Math.hypot(p.x,p.z)<450?'千帆　月面':'Luna　月面'):
      p.stage==='lower'?(p.travel<.7?'气闸泄压':field?'反重力下行':'升降台下降'):
        field?'反重力上行':'气闸回收')
    write(by('walkSpeed'),walking?Math.hypot(p.vx,p.vz,p.vy).toFixed(1)+' m/s':Math.max(0,p.height-p.base).toFixed(1)+' m')
    if(p.nearCar&&!p.canBoard){
      write(back,'上车')
      back.title='驾驶月球车 (E)'
      ladder.hidden=false;guide.hidden=true
      write(ladder,'驾驶月球车　LRV '+p.nearCar.id)
      return
    }
    if(indoors||p.lockStatus){
      write(back,'朝向飞船')
      back.title='朝向飞船 (E)'
      ladder.hidden=true;guide.hidden=!p.lockStatus
      if(p.lockStatus)write(guide,'A-03　/　'+p.lockStatus)
      return
    }
    const berth=flight.canSwap&&nearbyBerth(flight,p)
    if(berth){
      const craft=fleet[berth.hull]
      if(!berth.ready){
        ladder.hidden=true
        guide.hidden=false
        write(back,'朝向入口')
        back.title='朝向'+craft.name+'入口 (E)'
        write(guide,craft.name+(berth.site.field?'　进入光圈':'　走到升降台外侧'))
        return
      }
      ladder.hidden=false
      guide.hidden=true
      write(back,'登舰')
      back.title='登上'+craft.name+' (E)'
      write(ladder,(touch?'':'E　')+'换乘 '+craft.name+'　/　'+craft.id)
      return
    }
    write(back,p.canBoard?'返回飞船':field?'朝向光圈':'朝向气闸')
    back.title=field?(p.canBoard?'反重力回舱 (E)':'转向地面光圈 (E)'):(p.canBoard?'登台返回 (E)':'转向升降台 (E)')
    ladder.hidden=!p.canBoard
    write(ladder,field?'反重力回舱':'登台回舱')
    guide.hidden=p.canBoard
    const angle=Math.round(p.bearing*180/Math.PI)
    const arrow=Math.abs(angle)<6?'↑':angle>0?'←':'→'
    write(guide,walking?arrow+(field?'　反重力门　':'　气闸　')+p.range.toFixed(1)+' m':
      field?(p.stage==='board'?'反重力门　·　返回气闸':'反重力门　·　月面转运'):
        p.stage==='board'?'收回升降台　·　舱内复压':'气闸 02　·　月面转运')
  }
  function update(dt,time){
    if(w.pose.outside)return outdoors(dt,time)
    const {helm,air,speed,arrival}=flight,p=w.pose
    const pending=helm.recovery>0,field=liftSite(flight)?.field
    write(by('walkState'),arrival?'穿越星门':air?air.profile.name+'入气　'+air.height.toFixed(1)+' km':
      flight.landed?(field?'月面悬停':'月面停泊'):flight.started?'惯性滑行':'出航待命')
    write(by('walkTime'),'MET '+time)
    write(by('walkSpeed'),flight.landed?'0.00 m/s':speed<1000?speed.toFixed(2)+' m/s':(speed/1000).toFixed(2)+' km/s')
    ui.classList.toggle('unsafe',!!air)
    ui.classList.toggle('recovering',pending)
    cycle.hidden=!pending
    by('walkView').hidden=pending
    hatch.hidden=pending||!flight.landed||!!p.climb||!!p.level
    if(!hatch.hidden){
      write(hatch,field?'反重力出舱':'出舱')
      hatch.title=field?'通过反重力门出舱 (B)':'通过气闸出舱 (B)'
    }
    if(pending){
      write(by('returnHint'),flight.landed?'月面停泊　·　解锁后离座':'主驱断电　·　保持滑行　·　解锁后离座')
      write(by('walkShip'),flight.callsign+'　/　驾驶位')
      write(by('returnPhase'),helm.recovery>2?'缓冲液回收':'约束锁释放')
      write(by('returnTime'),'00:'+String(Math.ceil(helm.recovery-1e-7)).padStart(2,'0'))
      level.style.transform='scaleX('+helm.fluid+')'
      write(back,'取消离座')
      return
    }
    if(waiting){clear();waiting=false;audio.latch()}
    if(requestEVA){
      enterMoon()
      if(w.pose.outside)return outdoors(0,time)
    }
    write(back,'返回驾驶')
    const step=Math.floor(p.gait),rung=Math.floor(p.rung)
    p.aspect=innerWidth/innerHeight
    w.update(dt)
    if(!document.hidden&&document.hasFocus()){
      if(p.climb&&Math.floor(p.rung)!==rung)audio.footfall(rung+1)
      else if(!p.climb&&Math.floor(p.gait)>step)audio.footfall(Math.floor(p.gait))
    }
    const layout=cabin.layout
    write(by('walkShip'),flight.callsign+'　/　'+(p.climb?'检修梯':layout?layout.zone(p.x,p.z,p.level):p.upper?'02 检修廊':'01 主甲板'))
    const distance=w.ladderDistance()
    ladder.hidden=!!p.climb||distance>(p.upper?1.15:1.62)
    guide.hidden=!ladder.hidden
    write(guide,layout?.guide?layout.guide(p):p.climb?(p.climb.down?'下降至主甲板':'攀升至检修廊'):
      (p.upper?'下层':'上层')+'检修梯　'+distance.toFixed(1)+' m')
    write(ladder,p.upper?'↓　返回主甲板':'↑　登上检修廊')
    if(flight.landed&&!p.level&&!p.climb){
      const [x,z]=layout?.hatch??[0,deck.aft-.74]
      const range=Math.hypot(p.x-x,z-p.z)
      if(atHatch(p)){
        ladder.hidden=false;guide.hidden=true
        write(ladder,field?'反重力门　·　月面出舱':'气闸　·　月面出舱')
      }else if(ladder.hidden)write(guide,(field?'反重力门　':'尾部气闸　')+range.toFixed(1)+' m　·　B 出舱')
    }
  }
  return {open,exit,down,up:key=>w.held.delete(key),clear,get pose(){return w.pose},update,suspend}
}

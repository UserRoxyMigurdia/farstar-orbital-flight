import {walk,car,rideTime,travel,itinerary,nearbyService,freightManifest,beginTransfer,moveLoad} from './lift-motion.js'
import {tetherStops} from './earthworks.js'
import {supportElevator} from './docking.js'
import {buildTerminals} from './transit-hall.js'
import {RenderBudget} from './quality.js'

const el=id=>document.getElementById(id)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const heightText=h=>h>=10000?(h/1000).toFixed(h>100000?0:1)+' km':Math.round(h)+' m'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const region=h=>h>600000?'外逸层':h>85000?'热层':h>50000?'中间层':h>16000?'平流层':'对流层'

export function elevatorTravel(world,f,audio,exit,report){
  const ui=el('transit'),held=new Set(),pad=el('liftPad')
  const speed=el('liftSpeed'),view=el('liftCamera'),windowView=el('liftWindow')
  const hold=el('liftHold')
  const use=el('liftUse'),outside=el('liftExterior')
  const meter=el('liftMeter')
  let model,p,station,ride,rate,lookout,first,run,paused,armed=false,dwell=0,reported=false
  let exterior=false,feedback='',until=0
  const freight=freightManifest()
  const budget=new RenderBudget()
  let priorScale
  let transfer=null
  const bay=()=>Math.abs(p.x)>8&&p.z<-2.2?(p.x>0?freight.ship:freight.cargo):null
  let eye,stick,dx=0,dz=0
  const onboard=()=>Math.abs(p.x)<car.width/2&&p.z<car.back-.7
  function clear(){
    held.clear()
    eye=stick=null;dx=dz=0
    pad.firstElementChild.style.transform=''
  }
  function open(id){
    model??=buildTerminals(world,f,audio)
    station=id
    p={...model.prepare(id),floor:0,stride:0,distance:0,clock:0,gait:0,runBlend:0,walkSpeed:0,pace:.66,
      height:id==='tian'?420000:travel,freight}
    p.facing=p.yaw+Math.PI
    first=armed=true
    ride=null;rate=1;dwell=until=0;reported=lookout=paused=run=false
    setExterior(false)
    el('liftRun').setAttribute('aria-pressed','false')
    clear()
    ui.hidden=false;hold.hidden=true;ui.classList.remove('clean')
    audio.latch()
    update(0)
  }
  function returnShip(){
    clear()
    audio.update(0,true)
    if(station==='port')supportElevator(f)
    ui.hidden=true
    audio.latch()
    exit(station)
  }
  function leaveConsole(){
    model.prepare('tian')
    ui.hidden=false
    p.yaw=Math.PI;p.pitch=-.09
    clear()
  }
  // Occupancy of the marked observation plate calls the car. Leaving the
  // plate cancels dispatch. The sensor must clear after every arrival.
  function dispatch(dt){
    const occupied=Math.abs(p.x)<1.8&&p.z<.23
    if(!occupied){armed=true;dwell=0}
    if(!armed||!occupied||transfer)return
    if(!dwell)audio.click(690,.1)
    dwell+=dt
    if(dwell<2.5)return
    clear()
    dwell=0;armed=false
    // Flight's quality controller is suspended during the transfer. Only
    // react to sustained load, and restore its scale at the other door.
    budget.reset()
    priorScale=budget.scale=world.resolutionScale
    ride={t:0,down:station==='port',seconds:0,velocity:0}
    station=null;rate=1;lookout=true
    p.yaw=0;p.pitch=-.13
    audio.latch()
  }
  function setExterior(enabled){
    if(exterior===enabled)return
    model.external(enabled)
    exterior=enabled
    lookout=true
    p.yaw=0;p.pitch=-.13
    outside.setAttribute('aria-pressed',String(exterior))
  }
  function inspect(){if(ride&&!paused)setExterior(!exterior)}
  function camera(){
    if((station==='tian'||station==='port')&&model.route(p)!=='hall')return
    setExterior(false)
    if(lookout){lookout=false;first=false}
    else first=!first
  }
  function panorama(){
    if(!ride)return
    if(exterior)setExterior(false)
    else lookout=!lookout
  }
  function service(){
    if(paused||lookout||until>p.clock||transfer)return
    if(p.deck){
      if(p.deck.climb()){clear();audio.click(410,.09)}
      return
    }
    transfer=beginTransfer(bay(),station)
    if(transfer){
      feedback=transfer.item.name+'　装卸联锁'
      until=p.clock+3
      audio.latch()
      return
    }
    const item=nearbyService(p.x,p.z)
    if(!item)return
    const rest=item.kind==='bunk'&&ride
    p.service={item,x:Math.sign(p.x)*item.x,started:p.clock}
    feedback=rest?'已休息至靠站':({water:'饮用水已补充',meal:'已领取航程餐',bunk:'卧铺已就绪',wash:'盥洗完毕'})[item.kind]
    until=p.clock+2.5
    // Advance via the regular timetable. The orbital epoch, mooring and door
    // interlocks must agree with a trip watched from beginning to end.
    if(rest){clear();ride.t=Math.max(ride.t,rideTime+.75)}
    audio.latch()
  }
  function faster(){if(ride)rate=rate===1?4:rate===4?16:1}
  function pause(){
    paused=!paused;hold.hidden=!paused
    clear()
    if(paused)audio.update(0,true)
  }
  function down(e){
    if(e.metaKey||e.ctrlKey||e.altKey||e.code==='Tab')return
    if((e.code==='Space'||e.code==='Enter')&&document.activeElement?.closest('#transit button'))return
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='Escape'||e.code==='KeyP'){pause();return}
    if(paused)return
    if(e.code==='KeyH'){ui.classList.toggle('clean');return}
    if(e.code==='KeyC'){camera();return}
    if(e.code==='KeyV'){panorama();return}
    if(e.code==='KeyX'){inspect();return}
    if(e.code==='KeyF'||p.deck&&e.code==='KeyE'){service();return}
    if(e.code==='Digit8'){faster();return}
    if(/^Key[WASD]$/.test(e.code)||(!exterior&&/^Arrow/.test(e.code))){
      setExterior(false)
      lookout=false
    }
    held.add(e.code)
  }
  for(const [id,fn] of Object.entries({liftPause:pause,liftResume:pause,liftCamera:camera,
    liftWindow:panorama,liftSpeed:faster,
    liftExterior:inspect,liftUse:service,
    liftRun:()=>{run=!run;el('liftRun').setAttribute('aria-pressed',String(run))}})){
    el(id).onclick=e=>{e.currentTarget.blur();audio.unlock();fn()}
  }
  ui.onpointerdown=e=>{
    if(e.target.closest('button')||paused)return
    if(pad.contains(e.target))stick=e.pointerId
    else{eye={id:e.pointerId,x:e.clientX,y:e.clientY}}
    ui.setPointerCapture(e.pointerId)
    if(stick===e.pointerId)ui.onpointermove(e)
  }
  ui.onpointermove=e=>{
    if(stick===e.pointerId){
      const r=pad.getBoundingClientRect()
      const x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
      const d=Math.max(36,Math.hypot(x,z))
      setExterior(false)
      dx=x/d;dz=z/d
      pad.firstElementChild.style.transform='translate('+36*dx+'px,'+36*dz+'px)'
      lookout=false
    }else if(eye?.id===e.pointerId){
      if(lookout&&!exterior){lookout=false;first=true}
      p.yaw-=(e.clientX-eye.x)*.005
      p.pitch=clamp(p.pitch-(e.clientY-eye.y)*.005,-1.52,1.39)
      eye.x=e.clientX;eye.y=e.clientY
    }
  }
  ui.onlostpointercapture=e=>{
    if(e.pointerId===stick){stick=null;dx=dz=0;pad.firstElementChild.style.transform=''}
    if(e.pointerId===eye?.id)eye=null
  }
  function advance(dt){
    let elapsed=dt
    if(ride){
      const r=ride
      r.t+=dt*rate
      const trip=itinerary(r.t-1.15,r.down)
      p.height=trip.height;r.velocity=trip.speed
      elapsed=trip.seconds-r.seconds
      r.seconds=trip.seconds
      if(r.t>=rideTime+2.3){
        station=r.down?'base':'port'
        p.height=r.down?0:travel
        setExterior(false)
        p.yaw=Math.abs(p.x)>8&&p.z>1.5?Math.sign(p.x)*Math.PI/2:Math.PI
        p.facing=p.yaw-Math.PI;p.pitch=-.12
        ride=null;lookout=false;first=true;clear()
        if(budget.scale!==priorScale)world.resolution(priorScale)
        audio.latch()
      }
    }
    // The ship stays rigidly locked to the rotating port. On return the
    // worker receives the updated epoch and pose together in its new snapshot.
    f.time+=elapsed;f.orbitTime+=elapsed
    const k=code=>Number(held.has(code))
    p.clock+=dt
    if(p.service&&p.clock-p.service.started>2.5)p.service=null
    if(transfer&&moveLoad(transfer,dt)){
      feedback=transfer.item.name+(transfer.at==='onboard'?' 已固定':' 已卸下')
      transfer=null
      until=p.clock+1.15
      audio.latch()
    }
    p.yaw+=dt*1.8*(k('ArrowLeft')-k('ArrowRight'))
    p.pitch=clamp(p.pitch+dt*1.55*(k('ArrowUp')-k('ArrowDown')),-1.52,1.39)
    const before=Math.floor(p.gait)
    const tx=dx+k('KeyD')-k('KeyA')
    const tz=dz+k('KeyS')-k('KeyW')
    const linked=station==='port'||station==='tian'
    const running=run||k('ShiftLeft')||k('ShiftRight')
    if(!linked||!model.walkDeck(p,tx,tz,dt,running))
      walk(p,tx,tz,dt,station,model.obstacles(station),running)
    if(linked){
      const route=model.route(p)
      if(route!=='hall')first=true
      if(route==='cabin'&&model.seated(p)){returnShip();return}
      if(station==='tian'){
        if(!reported&&model.atConsole(p)){
          clear();reported=true
          ui.hidden=true
          report()
          return
        }
        if(p.z>12||Math.abs(p.x)>3.5)reported=false
      }
    }
    if(station==='base'||station==='port')dispatch(dt)
    if(Math.floor(p.gait)>before)audio.footfall(Math.floor(p.gait))
    audio.update(ride?.velocity/1200||0,false)
  }
  function update(dt){
    if(!paused){
      if(ride&&budget.sample(dt))world.resolution(budget.scale)
      advance(dt)
    }
    if(ui.hidden)return
    const port=station==='port',tian=station==='tian',on=onboard()
    const zoneId=port||tian?model.route(p):'hall'
    const inside=zoneId!=='hall'
    const dest=tian?'天枢':'双阙'
    const nextZone=inside?zoneId:on?'car':'hall'
    if(ui.dataset.zone!==nextZone)ui.dataset.zone=nextZone
    if(view.hidden!==inside)view.hidden=inside
    const door=ride?clamp(Math.max(1-ride.t,ride.t-rideTime-1.3),0,1):1
    const lift=ride?(ride.down?'下行':'上行'):''
    const passing=ride&&tetherStops.find(stop=>Math.abs(stop.height-p.height)<800)
    if(ui.dataset.station!==(station||'moving'))ui.dataset.station=station||'moving'
    const q=p.deck?.pose
    const compartment=q?p.deck.layout.zone(q.x,q.z,q.level):'驾驶舱'
    write(el('liftStation'),inside?zoneId==='cabin'?f.callsign+'　/　'+compartment:dest+'　/　对接廊桥':tian?'ITA  /  天枢接驳厅':port?'ITA  /  双阙换乘港':station?'ITA  /  赤道基地':'双阙  /  '+lift)
    write(el('liftDetail'),ride?(passing?'途经'+passing.name:region(p.height))+'　'+Math.floor(ride.seconds/3600)+' h '+String(Math.floor(ride.seconds/60)%60).padStart(2,'0')+' min':
      inside?'已锁紧　·　压差正常':tian?f.callsign+'　已对接':port?f.callsign+'　已对接':'星际通航署　·　地球')
    write(el('liftHeight'),ride?heightText(p.height):tian?'TIANSHU':port?heightText(travel):'EQUATOR   01')
    if(meter.hidden!==!ride)meter.hidden=windowView.hidden=speed.hidden=outside.hidden=!ride
    if(ride){
      meter.firstElementChild.style.bottom=(100*p.height/travel).toFixed(2)+'%'
      write(speed,rate+'×')
      write(windowView,lookout&&!exterior?'自由走动':'观景')
    }
    write(view,lookout?'跟随视角':first?'跟随视角':'第一人称')
    const fixture=!lookout&&on&&nearbyService(p.x,p.z)
    const load=bay(),loadable=station&&load&&(load.at==='onboard'||load.at===station)
    const ladder=q&&!q.climb&&p.deck.ladderDistance()<=(q.upper?1.15:1.62)
    use.hidden=!(fixture||loadable||ladder)||until>p.clock||!!transfer
    if(ladder)write(use.querySelector('b'),q.upper?'返回主甲板':'登上检修廊')
    if(fixture)write(use.querySelector('b'),fixture.kind==='bunk'&&ride?'休息至靠站':fixture.action)
    if(loadable)write(use.querySelector('b'),(load.at==='onboard'?'卸下':'装载')+load.name)
    const distance=Math.hypot(p.x,p.z-car.back)
    const bearing=wrap(Math.atan2(p.x,p.z-car.back)-p.yaw)
    const arrow=Math.abs(bearing)<.23?'↑':bearing>0?'←':'→'
    const wing=Math.abs(p.x)>5
    const signs=Math.cos(p.yaw)>0?'← 货舱　机库 →':'← 机库　货舱 →'
    const zone=wing?(load?load.at==='onboard'?load.name:'空舱':'生活区'):p.z>1.4?signs:'观景厅'
    let hint
    if(until>p.clock)hint=feedback
    else if(ride)hint=door>0?'舱门联锁':(exterior?'外部':lookout?'观景':zone)+'　·　时间压缩　'+Math.max(0,Math.ceil((rideTime+2.3-ride.t)/rate))+' s'
    else if(q)hint=q.climb?'检修梯':ladder?'E　攀梯':p.deck.layout.guide?p.deck.layout.guide(q):'前往舰首　·　沿黄线进入对接廊桥'
    else if(inside)hint=zoneId==='cabin'?(p.clock<1.84?'对接锁紧　·　离开驾驶席':p.z>47&&Math.abs(p.x)<1.6?'向右走到黄线，再向左转':'沿黄线前往气闸　·　蓝色标牌指向驾驶席'):'沿廊桥步行　·　靠近自动开门'
    else if(tian)hint=reported?'沿标线返回飞船':'前往调度台　·　补给与换舰'
    else if(dwell>0)hint=(port?'下行':'上行')+'　'+(2.5-dwell).toFixed(1)+' s　·　离开感应区取消'
    else if(load&&!loadable)hint=load.name+' 在'+(load.at==='base'?'赤道基地':'双阙')
    else if(on&&wing)hint=arrow+'　中央出口　'+distance.toFixed(0)+' m'
    else if(on&&!armed)hint=port?'向前走出轿厢　·　直行回舰':'向前走出轿厢　·　赤道基地'
    else if(on)hint=signs+'　·　前窗感应区发车'
    else hint=port?'换乘港　·　沿黄线前往电梯或回舰':arrow+'　双阙电梯　'+distance.toFixed(0)+' m'
    write(el('liftHint'),hint)
    p.ride=ride;p.armed=armed;p.dwell=dwell
    model.draw(p,station,door,lookout,first,f.orbitTime,paused?0:dt)
  }
  return {open,leaveConsole,down,up:code=>held.delete(code),update,suspend(){if(!paused)pause()}}
}

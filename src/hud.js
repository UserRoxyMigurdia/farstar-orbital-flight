import {iceWarning} from './ring-space.js'
import {approachRadius,lockOffset,matchTolerance,stopDepth} from './docking.js'
import {AU} from './solar.js'
import {preparation,countdown,brakingPlan} from './titan.js'
import {ringState,inGap} from './cruise.js'
import {holeOrbit,beta,phaseLabel} from './blackhole.js'
import {instrument,sight} from './instruments.js'
import {experiments,required} from './research.js'
import {worlds} from './system.js'
import {relay,wreck,echoDelay,beam,feed} from './survey.js'
export const by=id=>document.getElementById(id)
const pad=n=>String(Math.floor(n)).padStart(2,'0')
export const duration=t=>pad(t/3600)+':'+pad(t/60%60)+':'+pad(t%60)
const label=(id,txt)=>{
  const el=by(id)
  if(el.textContent!==txt)el.textContent=txt
}
const signed=v=>(Math.abs(v)<.005?'0.00':(v>0?'+':'')+v.toFixed(2))
const names={ring:'卡西尼缝',port:'天枢',axis:'测点',relay:'R-17',wreck:'远星 04'}
const deg=180/Math.PI
const coarse=matchMedia('(pointer:coarse)').matches
function direction(v){
  const x=Math.atan2(v.x,-v.z)*deg,y=Math.asin(Math.max(-1,Math.min(1,v.y)))*deg
  const bearing=(val,pos,neg)=>(val>=0?pos:neg)+Math.abs(val).toFixed(1)+'°'
  return bearing(x,'右','左')+'　'+bearing(y,'上','下')
}
const range=m=>Math.abs(m)>=1e10?[(m/AU).toFixed(4),'AU']:Math.abs(m)>=10000?[(m/1000).toFixed(m>1e9?0:1),'km']:[m.toFixed(Math.abs(m)>=100?1:2),'m']
function predictedHazard(f){
  if(f.solar)return ''
  const safe=15+f.surveyOffset
  const hazards=f.deep?[[relay,safe,'中继台'],[wreck,safe,'远星 04']]:[[f.world.site,f.world.span*.5+f.contactRadius,f.world.satellite]]
  // A straight-line extrapolation reports a false station collision during
  // every successful assisted approach. Keep it for late / missed brakes.
  const safeApproach=f.canMatch&&f.dockMode&&f.p.z>=f.dockMin+Math.max(0,stopDepth(f))
  if(f.body==='earth'&&!safeApproach)hazards.push([f.target.clone().setScalar(0),f.dockMin,'天枢'])
  const speed=f.speed
  if(speed<.1)return ''
  const v=f.v.clone().divideScalar(speed)
  for(const [p,r,name] of hazards){
    const ahead=p.clone().sub(f.p),d=ahead.dot(v)
    if(d<=0||d>speed*12+f.stopDistance+r)continue
    const across=ahead.addScaledVector(v,-d).length()
    if(across<r)return name+'　预计碰撞 '+Math.max(0,(d-Math.sqrt(r*r-across*across))/speed).toFixed(1)+' s'
  }
  return ''
}
export function setupHud(f,world){
  const canvas=by('guidance'),c=canvas.getContext('2d')
  const markButtons=[...document.querySelectorAll('[data-mark]')]
  const root=by('hud'),menu=by('targetMenu'),selector=by('targetButton')
  let detailed=false
  function toggleDetails(){
    detailed=!detailed
    root.classList.toggle('detailed',detailed)
    by('telemetryButton').setAttribute('aria-pressed',String(detailed))
  }
  function closeMenu(){
    if(menu.hidden)return false
    if(selector===document.activeElement||menu.contains(document.activeElement))document.activeElement.blur()
    menu.hidden=true
    selector.setAttribute('aria-expanded','false')
    return true
  }
  selector.onclick=()=>{
    if(closeMenu()||f.arrival)return
    menu.hidden=false
    selector.setAttribute('aria-expanded','true')
  }
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#range'))closeMenu()
  },true)
  document.addEventListener('focusin',e=>{if(!e.target.closest('#range'))closeMenu()})
  function resize(){
    const scale=Math.min(2,devicePixelRatio)
    canvas.width=Math.round(innerWidth*scale)
    canvas.height=Math.round(innerHeight*scale)
    c.setTransform(scale,0,0,scale,0,0)
    c.lineWidth=1.2
    c.shadowBlur=3;c.shadowColor='#000'
  }
  resize()
  addEventListener('resize',resize)
  const ink='#eff1ee',dim='rgba(226,230,228,.72)'
  // Stroke both sides of the sight line for contrast across dark sky,
  // bright metal and the white-hot disk. Tick positions stay calibrated.
  function strokeSight(){
    c.save()
    c.shadowBlur=0
    c.strokeStyle='rgba(0,0,0,.62)'
    c.lineWidth+=1.75
    c.stroke()
    c.restore()
    c.stroke()
  }
  // Open corners leave the centre of a small target unobstructed.
  function targetBox(x,y,r){
    c.save()
    c.translate(Math.round(x)+.5,Math.round(y)+.5)
    c.beginPath()
    for(let i=0;i<4;i++){
      c.moveTo(r-5,r);c.lineTo(r,r);c.lineTo(r,r-5)
      c.rotate(Math.PI/2)
    }
    strokeSight()
    c.restore()
  }
  function heading(v){return String((v+360)%360).padStart(3,'0')}
  // A short heading scale is only drawn when detailed telemetry is open.
  function tape(){
    if(coarse||innerWidth<960||innerHeight<540)return
    const span=Math.min(163,innerWidth*.132)
    const yaw=-f.yaw*deg,gap=span/26
    c.save()
    const y=world.view.first&&!world.view.optics?innerHeight*.216:Math.min(38,Math.max(23,innerHeight*.036))
    c.translate(Math.round(innerWidth/2),Math.round(y)+.5)
    c.textAlign='center'
    c.lineWidth=1
    c.strokeStyle=dim;c.fillStyle=dim
    c.font='11px Consolas,monospace'
    for(let a=Math.floor(yaw-26);a<=yaw+26;a++){
      const x=Math.round((a-yaw)*gap)+.5
      if(Math.abs(x)>span||a%2)continue
      c.globalAlpha=Math.min(1,(span-Math.abs(x))/24)
      c.beginPath();c.moveTo(x,0);c.lineTo(x,a%10===0?8:4);c.stroke()
      if(a%10===0&&Math.abs(x)>31)c.fillText(heading(a),x,21)
    }
    c.globalAlpha=1
    c.fillStyle=ink
    c.fillRect(-.5,-5,1,13)
    c.font='15px Consolas,monospace'
    c.fillText(heading(Math.round(yaw))+'°',1,22)
    c.restore()
  }
  function drawOptics(t,dir,velocity){
    const w=innerWidth,h=innerHeight,cx=w/2,cy=h/2
    c.clearRect(0,0,w,h)
    const {view}=world
    if(f.arrival||view.headLook)return
    if(detailed)tape()
    if(view.limb)return
    const seated=view.first&&!view.optics
    c.save()
    c.translate(cx,cy)
    const focal=view.focal
    // Ship-relative sight for the calibrated bow camera; projected world
    // marker for the orbit camera. The axis measurement looks at infinity.
    const fixed=view.first
    let x=fixed?dir.x*focal:t.x-cx,y=fixed?-dir.y*focal:t.y-cy
    const behind=fixed?dir.z>=0:t.behind
    if(fixed&&!behind){x/=-dir.z;y/=-dir.z}
    if(!fixed&&behind){x=t.raw.x;y=-t.raw.y}
    if(!view.first&&document.pointerLockElement){
      c.strokeStyle=ink
      c.beginPath()
      c.arc(0,0,3,0,2*Math.PI)
      strokeSight()
    }
    if(view.first){
      c.strokeStyle=dim
      c.beginPath()
      for(let j=0;j<4;j++){
        const reach=Math.max(31,Math.min(focal*(detailed?.142:.094),j%2===0?cx-22:cy-88))
        c.moveTo(11,0);c.lineTo(reach,0)
        for(let i=1;i<=7;i++){
          const offset=focal*Math.tan(i*Math.PI/180),tick=i===5?7:3
          if(offset>reach)break
          c.moveTo(offset,-tick);c.lineTo(offset,tick)
        }
        c.rotate(Math.PI/2)
      }
      c.moveTo(4,0);c.arc(0,0,4,0,Math.PI*2);strokeSight()
      if(velocity.z<-.06){
        c.save()
        if(seated){
          c.beginPath();c.rect(-cx,-h*.31,w,h*.49);c.clip()
        }
        const a=-velocity.x*focal/velocity.z,b=velocity.y*focal/velocity.z
        c.strokeStyle=ink
        c.beginPath();c.arc(a,b,8,0,Math.PI*2)
        c.moveTo(a-19,b);c.lineTo(a-8,b);c.moveTo(a+8,b);c.lineTo(a+19,b)
        c.moveTo(a,b-8);c.lineTo(a,b-14);strokeSight()
        c.restore()
      }
    }
    c.strokeStyle=ink
    const edge=seated?h*(y>0?.155:.28):cy-28
    if(behind||Math.abs(x)>cx-26||Math.abs(y)>edge){
      const angle=Math.atan2(y,x),dx=Math.cos(angle),dy=Math.sin(angle)
      const scale=Math.min((cx-26)/Math.abs(dx),edge/Math.abs(dy))
      c.translate(dx*scale,dy*scale);c.rotate(angle)
      c.beginPath();c.moveTo(-8,-6);c.lineTo(0,0);c.lineTo(-8,6);strokeSight()
    }else targetBox(x,y,view.first?11:9)
    c.restore()
  }
  // A hull-relative cross section through the receiving beam or docking
  // axis. The dot is the axis, the centre is the ship. Side thrusters move
  // the ship in exactly the two directions printed on the instrument.
  function alignment(a){
    const g=a?.geometryNow
    const port=f.mark==='port'&&f.distance<180
    by('alignment').hidden=!(port||g&&f.distance<80)
    if(by('alignment').hidden)return
    const correction=port?f.p.clone().setZ(0).negate():
      feed.clone().addScaledVector(beam,g.along).sub(f.p)
    correction.applyQuaternion(f.q.clone().invert())
    const r=port?lockOffset:3.5
    const scale=42/Math.max(port?10:16,correction.length()*1.07)
    const ctx=by('scope').getContext('2d')
    ctx.setTransform(2,0,0,2,104,104)
    ctx.clearRect(-52,-52,104,104)
    const ring=(radius,stroke,fill)=>{
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2)
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      ctx.strokeStyle=stroke;ctx.stroke()
    }
    ring(45,'#d9dcda85','#07090ab3')
    if(g){
      ring(15*scale,'#e3e7e578','#e3e7e516')
      ring(5*scale,'#e3e7e578','#0c0e0f')
    }
    ring(r*scale,ink,'#f4f4f32b')
    ctx.beginPath();ctx.moveTo(-42,0);ctx.lineTo(42,0);ctx.moveTo(0,-42);ctx.lineTo(0,42)
    ctx.strokeStyle=dim;ctx.stroke()
    ctx.beginPath();ctx.arc(correction.x*scale,-correction.y*scale,3,0,Math.PI*2)
    ctx.fillStyle=ink;ctx.fill()
    label('scopeText',port?'对接轴':'天线轴')
  }
  const directions={A:'左移',D:'右移',W:'前推',S:'反推',Ctrl:'下降',Shift:'上升'}
  function brakeDisplay(velocity){
    const panel=by('brakePanel'),plan=brakingPlan(f,velocity)
    const time=t=>t<.01&&t>0?'<0.01 s':t>=3600?duration(t):t.toFixed(t>=100?1:2)+' s'
    const first=plan.steps[0],classic=document.body.classList.contains('classic')
    const key=k=>coarse?'':((classic?{A:'Q',D:'E'}[k]:null)||k)+' '
    const warn=f.helm.interlock?'松开推力键解锁':plan.short?'制动余量不足':
      f.cruise&&Math.hypot(f.spin.x,f.spin.y)>.027?'先稳住船头':
      first?.duration<.15&&!f.helm.fine?(coarse?'按住微调':'按住 Z 微调'):
      first?.duration<.15&&f.helm.index>0?(coarse?'降低推力档':'按 [ 降低推力档'):''
    panel.classList.toggle('caution',!!warn)
    const ref=f.mark==='world'?'目标':f.besideIce?'环冰':f.low&&f.mark==='gate'?'星门':'本地'
    label('brakeBasis',warn||ref+'相对速度　·　'+Number((plan.throttle*100).toPrecision(4))+'%')
    label('brakeDistance',plan.short?'—':range(plan.distance).join(' '))
    label('brakeTime',plan.short?'—':time(plan.seconds))
    label('brakeNext',!first?(plan.short?'当前推力储备无法停下':'相对静止　·　松开推力'):key(first.key)+directions[first.key])
    label('brakeHold',first?time(first.duration):'')
    label('brakeTail',plan.steps.slice(1).map(({key:k})=>'→ '+key(k)+directions[k]).join(' '))
  }
  function pressure(){
    const h=f.helm,box=by('pressure')
    const initial=!f.started&&!f.trial
    box.hidden=!f.heavy||!!f.arrival||!(h.recovery||!f.deep&&(h.preparing||f.cruise||initial))
    if(box.hidden)return
    const active=f.cruise,final=h.elapsed>=preparation
    by('pilotTip').hidden=!initial||coarse||document.body.classList.contains('classic')
    if(initial)label('pilotTip',f.canMatch?'W 靠近　空格 提前归零':document.pointerLockElement?'Alt 环视　左键标记　Esc 释放':'C 驾驶舱　F4 舱内　点击画面操舵')
    box.classList.toggle('caution',active?h.stress>=1:final)
    box.classList.toggle('idle',initial)
    if(initial){
      label('pressurePhase',coarse?'远轨试飞':(f.variant?.name??'玄鲸')+'　/　远轨试飞')
      label('remaining',coarse?'航线 › 地球':'N 3 K')
      label('procedure',coarse?'机库可在暂停菜单中打开':'B  天枢机库　　X  抗压准备 02:00')
      return
    }
    if(h.recovery){
      label('pressurePhase','缓冲液回收')
      label('remaining','00:'+pad(Math.ceil(h.recovery-1e-7)))
      label('procedure','常规推进可用　主驱闭锁')
      by('meter').firstElementChild.style.transform='scaleX('+h.fluid+')'
      return
    }
    const seconds=Math.ceil(h.remaining-1e-7)
    label('pressurePhase',active?(h.stress>1?'结构过载':'结构负荷'):h.phase[1])
    label('remaining',active?Math.round(h.stress*100)+'%':(final?'T−':'')+pad(seconds/60)+':'+pad(seconds%60))
    const thrust=h.acceleration.toFixed(h.acceleration<10?2:h.acceleration<100?1:0)
    label('procedure',active?'加速度 '+thrust+' m/s²　应变 '+Math.round(h.damage*100)+'%':h.phase[2])
    const fraction=active?Math.min(1,h.stress):final?h.remaining/countdown:h.progress
    by('meter').firstElementChild.style.transform='scaleX('+fraction+')'
  }
  function update(t,keys){
    pressure()
    const {mark,book,survey:s}=f
    const a=instrument(f),dir=sight(f),velocity=f.localSpeed
    const axis=a?.geometryNow?.inside
    drawOptics(t,dir,velocity)
    alignment(a)
    const view=world.view
    const seated=view.first&&!view.optics
    root.classList.toggle('cabin',seated)
    root.classList.toggle('glance',view.headLook)
    root.classList.toggle('aimGate',mark==='gate')
    by('touchLook').hidden=!seated||!!f.arrival
    const angle=v=>(v*deg>=.05?'+':'')+(Math.abs(v*deg)<.05?'0.0':(v*deg).toFixed(1))+'°'
    const near=!!a&&(f.distance<Math.max(150,a.max*2)||axis)
    const actionHeld=keys.has(f.heavy?'Enter':'Space')
    const assisted=f.canMatch,matched=assisted&&f.matching&&f.speed<matchTolerance
    const braking=f.heavy&&!assisted&&keys.has('Space')&&!f.arrival&&!f.result
    by('brakePanel').hidden=!braking
    if(braking)brakeDisplay(velocity)
    const aiming=view.first||actionHeld
    const showAxes=detailed||near||(view.first&&f.speed>.005)
    by('axes').hidden=!showAxes
    const ringAim=mark==='ring',direct=mark==='world'
    const air=f.air,entering=!!air
    label('closeLabel',entering?'下降速率':'接近速率')
    const beside=f.besideIce,relative=velocity.length()
    const swift=relative>=1000
    label('velocityRef',direct?'相对目标':beside?'相对环冰':mark==='port'?'相对天枢':'相对速度')
    by('helm').hidden=!f.modern
    if(f.modern){
      label('powerLimit',f.helm.gain*100+'%')
      label('damping',f.helm.damped?'阻尼':'自由')
      by('damping').setAttribute('aria-pressed',String(f.helm.damped))
    }
    label('rotation',f.modern?'ω '+[f.spin.x,-f.spin.y,f.spin.z].map(w=>signed(w*deg)).join(' ')+' °/s　'+f.helm.acceleration.toFixed(2)+' m/s²':'')
    const [distance,unit]=range(f.distance)
    const speedUnit=swift?'km/s':'m/s'
    const speed=v=>signed(v/(swift?1000:1))
    label('hullId',f.callsign)
    by('shipSwap').disabled=!f.inHangar
    by('drive').hidden=!f.sail&&(!f.fast||f.deep)
    by('drive').setAttribute('aria-pressed',String(f.cruise||!!f.helm.preparing))
    by('drive').title=f.helm.recovery?'缓冲液回收中，暂不能启动主驱':f.heavy?(f.cruise?'关闭主驱 (X)':f.helm.preparing?'中止准备 (X)':'启动全员抗压准备 (X)'):'切换常规推进与场推进 (X)'
    label('drive',f.helm.recovery?'回收中':f.heavy?(f.cruise?'主驱 ON':f.helm.preparing?'中止':coarse?'抗压':'抗压 X'):f.cruise?'场驱 ON':'场驱')
    if(f.sail){
      const {open,spread,pressure}=f.rig
      by('drive').setAttribute('aria-pressed',String(open))
      by('drive').title='收展光帆 (X) · 光压加速度 '+(pressure*1e6).toFixed(2)+' μm/s²'
      label('drive',spread>0&&spread<1?(open?'展':'收')+Math.round(100*spread)+'%':(open?'收帆':'展帆')+(coarse?'':' X'))
    }
    label('clockValue',duration(f.time))
    label('headingAngle','HDG '+heading(Math.round(-f.yaw*deg))+'°')
    label('pitchAngle','PIT '+angle(f.pitch))
    label('rollAngle','ROL '+angle(f.roll))
    label('operation',f.matching?(matched?'已归零':'自动制动'):keys.has('KeyZ')?(f.cruise?'微调 1%':f.heavy?'微调 12%':'微调 15%'):!f.heavy&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))?'加力':f.power>0?'点火':f.speed>.01?'滑行':'待命')
    label('orbitName',f.air?f.world.name+'入气':f.solar?'日心空间':f.low?'近环港':f.world.name+'轨道')
    label('orbitInfo',f.deep?holeOrbit.toFixed(2)+' Rs':range(f.altitude*1000).join(' '))
    label('orbitData',f.deep?beta.toFixed(3)+' c　'+phaseLabel(f.orbitTime):f.orbitalSpeed.toFixed(3)+' km/s')
    const cam=view.limb?(f.air?'入气观测机位':f.deep?'星门观测机位':direct?'目标观测机位':ringAim?'环面观测机位':'地平线机位'):view.first?(view.optics?'长焦光学':view.headLook?'驾驶舱环视':'船首驾驶舱'):view.follow?'追尾机位':'外部机位'
    label('cameraMode',cam)
    label('deltaV','Δv '+(f.cruise?(f.deltaV/1000).toFixed(1)+' km/s':f.deltaV.toFixed(0)+' m/s'))
    label('tank',f.cruise?'场驱余量':'推进剂')
    by('fuel').classList.toggle('low',f.cruise?f.charge<.15*f.capacity:f.fuelPercent<15)
    const t0=f.passageTime
    const opacity=Math.min(1,Math.max(0,-t0/.27,(t0-5.03)/.49))
    for(const id of ['status','telemetry'])by(id).style.opacity=opacity
    if(f.arrival)closeMenu()
    for(const el of markButtons)el.setAttribute('aria-pressed',String(el.dataset.mark===mark))
    by('ringButton').hidden=f.body!=='saturn'||!f.fast&&!f.low
    by('sites').hidden=!f.deep
    by('gateButton').hidden=f.solar
    by('targetButton').disabled=f.solar
    by('probeButton').hidden=f.deep||f.solar
    by('portButton').hidden=f.body!=='earth'
    label('logCount','调查 '+required.filter(key=>book.has(key)).length+'/'+required.length)
    label('task',book.objective)
    const dest=f.lowLink?'土星近环港':worlds[f.destination].name
    label('course',f.world.name+' › '+(direct?f.course==='sun'?'太阳':f.courseWorld.name:dest))
    label('gateDestination',dest)
    label('probeLabel',f.world.satellite||'')
    label('reference',direct?(f.course==='sun'?'日心':'直飞 / '+f.courseWorld.name):beside?'距环面':mark==='gate'?'星门 / '+dest:names[mark]||f.world.satellite)
    label('rangeUnit',unit);label('speedUnit',speedUnit);label('closeUnit',speedUnit)
    label('distance',distance)
    label('velocity',(relative/(swift?1000:1)).toFixed(2))
    label('closure',speed(f.closing))
    label('fuel',(f.cruise?f.charge*100/f.capacity:f.fuelPercent).toFixed(1))
    label('vx',speed(velocity.x));label('vy',speed(velocity.y));label('vz',speed(-velocity.z))
    const retro=f.heavy?f.helm.stop(f,velocity.z):null
    const stop=retro?.along??f.stopDistance
    by('braking').hidden=f.matching||stop<((detailed||near) ? .05 : 1)
    const brakeTime=retro&&f.cruise?' / '+retro.duration.toFixed(2)+' s':''
    label('braking',-velocity.z>f.deltaV?'余量不足以制动':'反推 ≈ '+range(stop).join(' ')+brakeTime)
    label('touchLens',world.view.optics?'广角':'长焦')
    by('actionKey').hidden=ringAim||direct||entering
    by('ringView').hidden=!ringAim&&!direct&&!entering
    label('ringView',view.limb?'返回外部机位':entering?'入气机位':direct?'目标机位':'环面机位')
    label('actionKey',mark==='port'?(assisted&&!f.heavy?'归零 / 锁紧':'按住锁紧'):'按住采样')
    label('brakeKey',f.heavy?(assisted?'归零':'制动表'):'加力')
    const progress=Math.min(100,Math.floor(f.link*100))
    let title='',state='',info='',warn=predictedHazard(f)
    if(direct){
      const radius=f.courseWorld.eq*1000
      const alt=f.distance-radius
      const transverse=Math.sqrt(Math.max(0,relative**2-f.closing**2))
      const goal=f.far&&f.course==='earth'
      state=(coarse?'高 ':'距表面 ')+range(alt).join(' ')+'　切向 '+(transverse/1000).toFixed(3)+' km/s'
      const targetAltitude=goal?420000:0
      const margin=f.heavy?f.helm.margin(f,radius+targetAltitude):null
      info=goal?(!f.started?(coarse?'点抗压　目标高度 420 km':'X 抗压准备 02:00　目标高度 420 km'):'至 420 km 轨道 '+range(alt-420000).join(' ')):''
      if(margin!==null&&f.closing>100){
        info=(goal?'420 km · ':'')+'制动余量 '+(margin>0?'+':'')+range(margin).join(' ')
        if(margin<=0)warn=keys.has('KeyS')?'制动余量耗尽':'已到制动距离　持续反推'
      }else if(!f.heavy&&f.closing>100&&-velocity.z>.995*relative&&stop>=alt)warn='已到制动距离　持续反推'
    }else if(ringAim){
      const ring=ringState(f),time=Math.max(0,f.time-f.exited)
      const pass=f.ringPass
      title='环面'
      state='出门 '+time.toFixed(1)+' s　环高 '+signed(ring.height/1000)+' km'
      if(beside){
        state='环高 '+signed(ring.height)+' m　垂速 '+signed(ring.vertical)+' m/s'
        info=f.cruise?'近距操作请切回常规推进':!f.started?(coarse?'点下降靠近冰群，点上升制动':f.heavy?'Ctrl 下降　Shift 制动　V 切换机位':'Q 下降　E 制动　V 切换机位'):
          pass?'穿越'+pass.name+'　'+pass.elapsed.toFixed(1)+' s':'轨道半径 '+Math.round(ring.radius/1000)+' km'
      }else if(pass){
        state='已穿越'+pass.name+'　'+pass.elapsed.toFixed(1)+' s'+(f.heavy||pass.name!=='卡西尼缝'?'':pass.elapsed<=120?'　达标':'　超时')
        info='半径 '+Math.round(pass.radius/1000)+' km　·　'+(pass.iceSpeed/1000).toFixed(1)+' km/s 相对环冰'
      }else if(!f.started){
        state=f.callsign+(f.heavy?' 试飞　·　X 抗压准备':' 试飞　·　120 s')
        info=coarse?'按住推进加速，松手滑行':'W 加速　S 反推　V 切换视角'
      }else if(ring.intercept!==null&&ring.eta<600){
        info='滑行 '+ring.eta.toFixed(1)+' s　切入半径 '+Math.round(ring.intercept/1000)+' km'
        if(!inGap(ring.intercept))warn='偏离环缝　调整航迹'
      }else info=f.cruise?'瞄准卡西尼缝':coarse?'点击场驱切换推进':'X 切换场推进'
    }else if(mark==='gate'){
      const hit=f.intercept
      if(hit)state='门心偏距 '+hit.radius.toFixed(0)+' / '+Math.floor(f.aperture-f.clearance)+' m'
      if(hit&&!hit.clear&&hit.t<12)warn='航迹偏离门心　修正侧漂'
    }else{
      const port=mark==='port',g=a.geometryNow
      title=mark==='probe'?experiments[f.body].name:mark==='relay'?'时序校准':mark==='axis'?'天线轴线':port?'对接':'光学链路'
      state=a.min+'–'+a.max+' m　≤ '+a.limit+' m/s　≤ '+a.cone+'°'
      if(port)info='正面轴偏 '+a.r.toFixed(1)+' / '+lockOffset+' m'
      if(port&&f.distance<100&&f.p.z<0)warn='对接口位于桁架正面'
      if(a.baseline)info=f.firstFix?'第二站　基线 '+a.gap.toFixed(1)+' / '+a.baseline+' m':'第一站　双点测量'
      if(mark==='probe'&&a.window)info=(a.window.open?'窗口剩余 ':'窗口开启前 ')+a.window.left.toFixed(1)+' s'
      if(g){
        const time=s.phase<echoDelay?'T+'+s.phase.toFixed(1):'T−'+s.until.toFixed(1)
        state=axis?'轴偏 '+g.offset.toFixed(1)+' m　≤ 0.35 m/s　≤ 6°':'绕开中继台　抵达天线前方 '+(42+f.surveyOffset)+' m'
        info=(g.blocked?'轴心':g.offset>=5?'偏轴':'边缘')+'　'+time+' s　'+(s.phase<echoDelay?'监听中':s.returned===null?'待发射':s.returned?'有回执':'无回执')
        if(axis)title=a.voice?'呼叫 · '+(book.frequency/10).toFixed(1)+' MHz':'星野 · 47 s'
      }
      if(a.sampled){
        if(!g){info='已归档';state=''}
      }else if(!a.issue){
        const action=port?'锁紧':a.voice?'接收':g?'跨发射点监听':'采样'
        const how=g&&!a.voice?'':a.seconds+' s'
        state=f.link>0?action+'　'+progress+' %　'+how:(coarse?'按住'+(port?'锁紧':'采样')+'　':(f.heavy?'按住 Enter　':'按住空格　')+action+'　')+how
        if(g&&!a.voice&&actionHeld&&!s.sample)state='等待下次发射　保持按下'
      }else if(!assisted&&!warn&&(actionHeld||axis||f.distance<=a.max+10))warn=a.issue
      if(assisted){
        const offset='轴偏 '+a.r.toFixed(1)+' / '+lockOffset+' m'
        const early=coarse?'按住归零':'按住空格提前归零'
        info=a.min+'–'+a.max+' m　'+offset
        if(f.matching&&!matched)state='自动制动　相对速度归零中'
        else if(matched){
          if(a.issue)state='已归零　'+(a.issue==='进入量程'?'继续靠近':a.issue)
          else info='已归零　'+offset
        }else if(keys.has('Space')&&f.power>0)state='松开推力键后归零'
        else if(f.distance<=a.max+10&&a.issue)state=a.issue==='降低相对速度'?'松开推力键后归零':a.issue
        else if(f.dockMode==='lateral')state='横漂抑制　近站自动归零'
        else if(a.issue)state=f.power>0?'松开推力键　近站自动归零':'近站自动归零　'+early
      }else if(port&&f.distance<=approachRadius&&(f.cruise||f.helm.preparing)){
        info=coarse?'切回常规推进以启用归零':'X 切回常规推进以启用归零'
      }
    }
    if(air){
      const h=air.height.toFixed(1),thermal=Math.min(100,Math.floor(f.heat*100))
      const q=air.pressure<100?air.pressure.toFixed(1)+' Pa':(air.pressure/1000).toFixed(2)+' kPa'
      title=f.world.name+'　大气层'
      state='动压 '+q+'　热负荷 '+thermal+'%'
      info='空速 '+(air.speed/1000).toFixed(2)+' km/s'
      if(f.cameraRate<.999)info+='　慢放 1∶'+(1/f.cameraRate).toFixed(f.cameraRate>.1?1:0)
      else if(f.shedMass)info+='　已脱落 '+(f.shedMass/1000).toFixed(2)+' t'
      label('reference',coarse?f.world.name+'高度':f.world.index>=5?'云顶基准高度':'入气高度')
      label('distance',h);label('rangeUnit','km')
      label('closure',signed(air.descent/1000));label('closeUnit','km/s')
      label('velocityRef','相对行星')
      label('velocity',f.orbitalSpeed.toFixed(2));label('speedUnit','km/s')
      by('braking').hidden=true
      const recent=f.shed.length&&f.time-f.shed.at(-1).time<1.45
      warn=recent?(f.shed.length<4?'外部构件脱落':'承力连接断裂'):air.load>.76?
        air.compression===air.load?'外压接近舱体极限':f.fatigue===air.load?'承力框架疲劳':air.stress>f.heat?'动压接近结构极限':'热防护即将失效':''
      label('orbitInfo',h+' km')
    }
    const working=air||direct||ringAim||near||detailed||aiming||assisted||mark==='port'&&f.distance<=approachRadius
    if(mark!=='gate'&&!working){state='';info=''}
    const bearing=direction(dir)
    label('scienceName',air?title+'　'+(air.descent>=0?'下降':'爬升')+' '+(Math.abs(air.descent)/1000).toFixed(2)+' km/s':(title?title+'　':'')+bearing)
    by('scienceName').hidden=!!entering||!working||direct&&coarse&&!detailed&&!view.first||(ringAim&&!detailed&&!view.first)
    by('measurement').hidden=!state
    label('measurement',state)
    by('signal').hidden=!info||(info==='已归档'&&f.orbitTime<f.messageUntil)
    label('signal',info)
    if(f.body==='saturn'&&!f.arrival){
      const impact=iceWarning(f)
      if(impact!==null)warn='环冰　预计碰撞 '+impact.toFixed(1)+' s'
    }
    if(f.cruise&&f.charge<=0)warn='场驱余量耗尽　切换常规推进'
    if(f.heavy&&f.helm.interlock)warn='松开所有推力键　解除闭锁'
    if(f.heavy&&f.helm.stress>1)warn='结构超限　立即松开推力'
    if(!warn&&f.fuelPercent<15)warn='推进剂不足　返回天枢补给'
    by('alert').hidden=!warn;label('alert',warn)
    by('event').hidden=f.arrival>0||f.orbitTime>=f.messageUntil||(ringAim&&!!f.ringPass&&f.message.startsWith('穿越'))
    label('event',coarse?f.message.replace('J 查看','查看日志'):f.message)
  }
  return {update,toggleDetails,closeMenu}
}

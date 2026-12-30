import {iceWarning} from './ring-space.js'
import {AU} from './solar.js'
import {preparation,countdown} from './titan.js'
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
  if(f.body==='earth')hazards.push([f.target.clone().setScalar(0),f.dockMin,'天枢'])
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
    c.translate(Math.round(innerWidth/2),Math.round(Math.min(38,Math.max(23,innerHeight*.036)))+.5)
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
    if(f.arrival)return
    if(detailed)tape()
    if(view.limb)return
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
        const a=-velocity.x*focal/velocity.z,b=velocity.y*focal/velocity.z
        c.strokeStyle=ink
        c.beginPath();c.arc(a,b,8,0,Math.PI*2)
        c.moveTo(a-19,b);c.lineTo(a-8,b);c.moveTo(a+8,b);c.lineTo(a+19,b)
        c.moveTo(a,b-8);c.lineTo(a,b-14);strokeSight()
      }
    }
    c.strokeStyle=ink
    if(behind||Math.abs(x)>cx-26||Math.abs(y)>cy-28){
      const angle=Math.atan2(y,x),dx=Math.cos(angle),dy=Math.sin(angle)
      const scale=Math.min((cx-26)/Math.abs(dx),(cy-28)/Math.abs(dy))
      c.translate(dx*scale,dy*scale);c.rotate(angle)
      c.beginPath();c.moveTo(-8,-6);c.lineTo(0,0);c.lineTo(-8,6);strokeSight()
    }else targetBox(x,y,view.first?11:9)
    c.restore()
  }
  // A hull-relative cross section through the receiving beam or docking
  // axis. The dot is the axis, the centre is the ship. A/D and Q/E move
  // the ship in exactly the two directions printed on the instrument.
  function alignment(a){
    const g=a?.geometryNow
    const port=f.mark==='port'&&f.distance<180
    by('alignment').hidden=!(port||g&&f.distance<80)
    if(by('alignment').hidden)return
    const correction=port?f.p.clone().setZ(0).negate():
      feed.clone().addScaledVector(beam,g.along).sub(f.p)
    correction.applyQuaternion(f.q.clone().invert())
    const r=port?4:3.5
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
  function pressure(){
    const h=f.helm,box=by('pressure')
    const initial=!f.started&&!f.trial
    box.hidden=!f.heavy||f.deep||!!f.arrival||!(h.preparing||f.cruise||initial)
    if(box.hidden)return
    const active=f.cruise,final=h.elapsed>=preparation
    box.classList.toggle('caution',active?h.stress>=1:final)
    box.classList.toggle('idle',initial)
    if(initial){
      label('pressurePhase',coarse?'远轨试飞':(f.variant?.name??'玄鲸')+'　/　远轨试飞')
      label('remaining',coarse?'航线 › 地球':'N 3 K')
      label('procedure',coarse?'机库可在暂停菜单中打开':'B  天枢机库　　X  抗压准备 02:00')
      return
    }
    const seconds=Math.ceil(h.remaining-1e-7)
    label('pressurePhase',active?(h.stress>1?'结构过载':'结构负荷'):h.phase[1])
    label('remaining',active?Math.round(h.stress*100)+'%':(final?'T−':'')+pad(seconds/60)+':'+pad(seconds%60))
    label('procedure',active?'加速度 '+h.acceleration.toFixed(0)+' m/s²　应变 '+Math.round(h.damage*100)+'%':h.phase[2])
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
    const angle=v=>(v*deg>=.05?'+':'')+(Math.abs(v*deg)<.05?'0.0':(v*deg).toFixed(1))+'°'
    const near=!!a&&(f.distance<Math.max(150,a.max*2)||axis)
    const aiming=view.first||keys.has('Space')
    const showAxes=detailed||near||(view.first&&f.speed>.005)
    by('axes').hidden=!showAxes
    const ringAim=mark==='ring',direct=mark==='world'
    const beside=f.besideIce,relative=velocity.length()
    const swift=relative>=1000||f.cruise&&!beside
    label('velocityRef',direct?'相对目标':beside?'相对环冰':'相对速度')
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
    by('drive').title=f.heavy?(f.cruise?'关闭主驱 (X)':f.helm.preparing?'中止准备 (X)':'启动全员抗压准备 (X)'):'切换常规推进与场推进 (X)'
    label('drive',f.heavy?(f.cruise?'主驱 ON':f.helm.preparing?'中止':coarse?'抗压':'抗压 X'):f.cruise?'场驱 ON':'场驱')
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
    label('operation',keys.has('KeyZ')?(f.cruise?'微调 1%':f.heavy?'微调 12%':'微调 15%'):!f.heavy&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))?'加力':f.power>.01?'点火':f.speed>.01?'滑行':'待命')
    label('orbitName',f.solar?'日心空间':f.low?'近环港':f.world.name+'轨道')
    label('orbitInfo',f.deep?holeOrbit.toFixed(2)+' Rs':range(f.altitude*1000).join(' '))
    label('orbitData',f.deep?beta.toFixed(3)+' c　'+phaseLabel(f.orbitTime):f.orbitalSpeed.toFixed(3)+' km/s')
    const cam=view.limb?(f.deep?'星门观测机位':direct?'目标观测机位':ringAim?'环面观测机位':'地平线机位'):view.first?(view.optics?'长焦光学':'船首光学'):view.follow?'追尾机位':'外部机位'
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
    by('braking').hidden=f.stopDistance<((detailed||near) ? .05 : 1)
    const stop=f.stopDistance
    const brakeTime=f.heavy&&f.cruise?' / '+Math.max(0,-velocity.z/f.helm.retro(f)).toFixed(2)+' s':''
    label('braking',-velocity.z>f.deltaV?'余量不足以制动':'反推 ≈ '+range(stop).join(' ')+brakeTime)
    label('touchLens',world.view.optics?'广角':'长焦')
    by('actionKey').hidden=ringAim||direct
    by('ringView').hidden=!ringAim&&!direct
    label('ringView',view.limb?'返回外部机位':direct?'目标机位':'环面机位')
    label('actionKey',mark==='port'?'按住锁紧':'按住采样')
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
      if(port)info='正面轴偏 '+a.r.toFixed(1)+' / 4 m'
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
        state=f.link>0?action+'　'+progress+' %　'+how:(coarse?'按住'+(port?'锁紧':'采样')+'　':'按住空格　'+action+'　')+how
        if(g&&!a.voice&&keys.has('Space')&&!s.sample)state='等待下次发射　保持按下'
      }else if(!warn&&(keys.has('Space')||axis||f.distance<=a.max+10))warn=a.issue
    }
    const working=direct||ringAim||near||detailed||aiming
    if(mark!=='gate'&&!working){state='';info=''}
    const bearing=direction(dir)
    label('scienceName',(title?title+'　':'')+bearing)
    by('scienceName').hidden=!working||direct&&coarse&&!detailed&&!view.first||(ringAim&&!detailed&&!view.first)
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

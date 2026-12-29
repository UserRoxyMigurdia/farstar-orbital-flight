import {Flight,stepSize} from './flight.js'
import {createWorld} from './scene.js'
import {by,duration,setupHud} from './hud.js'
import {Cabin} from './sound.js'
import {flightInputs} from './input.js'
import {navigation} from './navigation.js'
import {worlds} from './system.js'

const flight=new Flight(),keys=new Set(),audio=new Cabin()
const guideText='按 N 选择星门航线，G 引导穿门或中止引导。按 T 接近望舒卫星，F 与天枢交会。距对接口 30 米以内且相对速度不超过 3 m/s 时完成任务。'
const deepGuide='按 1 接近中继台，按 2 飞到天线前方并沿轴线观星。悬停时再次按对应数字可快进至下一轮监听。按 3 接近远星 04，朝向船身，距离小于 29 米、相对速度低于 0.55 米/秒时可对接记录器。也可以直接点选左下角的目标。按 G 返航。'
const inputGuide=matchMedia('(pointer:coarse)').matches
  ?'左侧方向键控制平移，按中央「切换」改为转向。按住方向键斜向滑动可组合两轴。按住微调或加力可改变推力。拖动画面环绕观察，双指捏合可缩放。'
  :'拖动鼠标只改变视角。用方向键转动船头，按住多个推进键可以斜向飞行。按住 Z 可将推力和转向速度降至 15%。'
const outcomes={
  docked:['交会成功','天枢空间站已捕获飞船。远星七号完成了本次近地轨道交会。'],
  impact:['发生碰撞','飞船撞上了空间站。提前按住空格键制动，低速进入对接口前方的捕获区。'],
  gateImpact:['撞击星门','飞船撞上了环架。保持在内环中央，或按 G 接通星门引导。'],
  contactImpact:['发生碰撞','飞船进入了目标的结构范围。接近卫星时按 T 引导制动，手动飞行时留意伸出的天线和翼板。'],
  fuel:['推进剂耗尽','飞船已失去机动能力。下次可以利用惯性滑行来节约推进剂。'],
  away:['超出任务范围','飞船已超出 12 公里作业半径。留意目标位置和相对速度，按 G 可自动前往星门。']
}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const axes=new Set(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
const command=new Set([...axes,'KeyM','KeyI','KeyF','KeyG','KeyC','KeyH','KeyR','KeyZ','KeyN','KeyT','KeyV','ShiftLeft','ShiftRight','Escape','KeyP','Digit1','Digit2','Digit3'])
async function start(){
  const canvas=by('world')
  const world=await createWorld(canvas,flight)
  const hud=setupHud(flight,world)
  const {view}=world
  let paused=false,overlay='',last=0,debt=0,sceneTime=0,cam=0
  let dirty=true,focus=false
  const nav=navigation(flight,world,{resume,jump,probe,pause(){
    release()
    paused=true;overlay='chart'
    audio.update(0,true)
    by('veil').hidden=true
  }})
  const inputs=flightInputs({
    canvas,world,keys,press,probe,unlock:()=>audio.unlock(),paused:()=>paused,
    canJump:()=>!flight.jumping&&!flight.arrival,jump,inspect,external:()=>{focus=false;view.limb=false;if(view.first)setCamera(1)},
    resetView:()=>setCamera(0)
  })
  const release=inputs.clear
  function show(type){
    release()
    paused=true;overlay=type;audio.update(0,true)
    document.body.classList.remove('hide')
    const end=type==='result'
    by('guide').hidden=type!=='help'
    by('credits').hidden=type!=='help'
    by('archive').hidden=!flight.survey.ready||type==='help'
    if(flight.survey.ready)by('archive').innerHTML=by('recorder').innerHTML
    by('stats').innerHTML=''
    by('closeBtn').hidden=end
    by('instructions').hidden=type!=='pause'
    by('sound').hidden=end
    by('again').hidden=end
    by('resume').textContent=end?'再次飞行':flight.started?'继续飞行':'返回飞船'
    by('eyebrow').textContent=end?'ORBITAL   /   任务报告':flight.arrival?'远星 07   /   跃迁中':'远星 07   /   '+flight.world.name+'轨道'
    by('panelTitle').textContent=type==='help'?'操作指南':end?outcomes[flight.result][0]:'飞行已暂停'
    const planetGuide='按 V 沿行星地平线观察。按 T 接近「'+flight.world.satellite+'」并保持低速，稳定对准卫星 3 秒后可读取观测记录。按 N 选择下一条航线，G 引导穿门。'
    by('brief').textContent=end?outcomes[flight.result][1]:flight.arrival?'穿越星门中。飞船将在离开星门后恢复正常导航。':flight.deep?deepGuide:type==='help'?inputGuide:flight.planetary?planetGuide:guideText
    by('route').hidden=end||flight.arrival>0
    by('routes').hidden=end||flight.arrival>0||flight.jumping
    by('route').textContent=flight.jumping?'停止引导':'跃迁至'+worlds[flight.destination].name
    if(type!=='help'){
      const stats=[['飞行时间',duration(flight.time)],['相对速度',flight.speed.toFixed(1)+' m/s'],['剩余燃料',Math.ceil(flight.fuelPercent)+'%']]
      for(const [title,value] of stats){
        const desc=document.createElement('div')
        desc.textContent=title
        const val=document.createElement('b')
        val.textContent=value;desc.append(val)
        by('stats').append(desc)
      }
    }
    by('veil').hidden=false
  }
  function resume(){
    if(flight.result){restart();return}
    by('veil').hidden=by('navigator').hidden=true
    paused=false;overlay='';last=performance.now();dirty=true
    document.activeElement?.blur()
  }
  function restart(){
    release()
    flight.reset()
    cam=0;world.reset();sceneTime=0;debt=0;focus=false
    resume()
  }
  function pause(){if(flight.result)return;paused?resume():show('pause')}
  function mode(){
    if(flight.arrival)return
    if(flight.survey.id){
      if(flight.auto||flight.survey.hold)flight.disengage()
      else inspect(flight.survey.id)
      return
    }
    if(flight.deep||flight.jumping){jump();return}
    if(flight.planetary){probe();return}
    if(flight.observing)setCamera(0)
    flight.engage()
    audio.click(flight.auto?1170:660)
  }
  function probe(){
    if(flight.deep||flight.arrival||flight.jumping||flight.result||paused)return
    release()
    flight.visitProbe()
    setCamera(flight.auto?1:0)
    focus=flight.auto
  }
  function inspect(id){
    if(!flight.deep||flight.arrival||flight.jumping||paused)return
    release()
    flight.inspect(id)
    if(flight.auto){
      setCamera(1)
      focus=true
    }
  }
  function jump(){
    if(flight.result||flight.arrival)return
    if(paused)resume()
    release()
    if(flight.survey.id||flight.observing)setCamera(0)
    flight.jump()
    if(flight.jumping&&!view.first){world.reset();cam=0}
    audio.click(flight.jumping?112:88,.12)
  }
  function switchAudio(){
    audio.sound(!audio.enabled)
    by('sound').textContent=audio.enabled?'关闭音效':'开启音效'
    by('sound').title=audio.enabled?'关闭音效 (M)':'开启音效 (M)'
    audio.click()
  }
  function setCamera(next){
    focus=false
    cam=next
    world.reset()
    if(cam===1){view.yaw=0;view.pitch=.092;view.zoom=.95}
    if(cam===2){view.yaw=0;view.first=true}
  }
  function horizon(){
    if(flight.deep||flight.arrival||flight.jumping)return
    focus=false
    if(view.first)setCamera(0)
    view.limb=!view.limb
  }
  function camera(){
    if(view.limb){view.limb=false;return}
    if(cam===2&&!flight.deep&&!flight.jumping&&!flight.arrival){horizon();return}
    setCamera((cam+1)%3)
  }
  const bind=(id,fn)=>by(id).addEventListener('click',()=>{
    audio.unlock();fn()
    if(fn!==jump&&fn!==mode&&fn!==switchAudio)audio.click()
    by(id).blur()
  })
  bind('hold',pause)
  bind('sound',switchAudio)
  bind('touchPilot',mode)
  bind('touchGate',jump)
  bind('touchCamera',camera)
  bind('route',jump)
  bind('routes',nav.open)
  bind('chartButton',nav.open)
  bind('probeButton',probe)
  bind('closeBtn',resume)
  bind('resume',resume)
  bind('again',restart)
  bind('instructions',()=>show('help'))
  for(const el of document.querySelectorAll('[data-site]')){
    el.addEventListener('click',()=>{audio.unlock();inspect(Number(el.dataset.site));el.blur()})
  }
  function press(key){
    keys.add(key)
    if(axes.has(key)){
      flight.disengage();flight.started=true
    }
  }
  window.addEventListener('keydown',e=>{
    if(overlay==='chart'){
      if(e.ctrlKey||e.metaKey||e.altKey||e.code==='Tab')return
      if((e.code==='Enter'||e.code==='Space')&&document.activeElement?.tagName==='BUTTON'&&
        (e.code==='Space'||!document.activeElement.dataset.route))return
      e.preventDefault()
      if(!e.repeat)nav.key(e.code)
      return
    }
    if(e.ctrlKey||e.metaKey||e.altKey||!command.has(e.code))return
    if(e.code==='Space'&&document.activeElement?.tagName==='BUTTON')return
    e.preventDefault()
    if(e.repeat)return
    audio.unlock()
    if(e.code==='KeyM'){switchAudio();return}
    if(e.code==='KeyR'){restart();return}
    if(e.code==='KeyN'){nav.open();return}
    if(e.code==='Escape'||e.code==='KeyP'){pause();return}
    if(e.code==='KeyI'&&!flight.result){overlay==='help'?resume():show('help');return}
    if(paused)return
    if(e.code.startsWith('Digit')){inspect(Number(e.code.at(-1)));return}
    if(e.code==='KeyF'){mode();return}
    if(e.code==='KeyG'){jump();return}
    if(e.code==='KeyT'){probe();return}
    if(e.code==='KeyC'){camera();return}
    if(e.code==='KeyV'){horizon();return}
    if(e.code==='KeyH'){document.body.classList.toggle('hide');return}
    inputs.down(e.code)
  })
  window.addEventListener('keyup',e=>inputs.up(e.code))
  window.addEventListener('blur',()=>{
    release()
    if(flight.started&&!paused)show('pause')
    audio.update(0,true)
  })
  window.addEventListener('resize',()=>dirty=true)
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(!paused)show('pause')})
  canvas.addEventListener('webglcontextrestored',()=>dirty=true)
  let monitor=0,frames=0
  function tick(now){
    const elapsed=last?clamp((now-last)/1000,0,.25):0
    last=now
    if(!paused){
      sceneTime+=elapsed
      const previous=flight.transits
      debt+=elapsed*flight.timeScale
      while(debt>=stepSize){
        flight.advance(keys)
        debt-=stepSize
        if(previous!==flight.transits){
          debt=0;release()
          break
        }
      }
      const region=flight.arrival>0?'passage':flight.body
      if(focus&&!flight.auto){
        if(flight.survey.hold||flight.observing)setCamera(2)
        focus=false
      }
      if(document.body.dataset.region!==region)document.body.dataset.region=region
      audio.update(flight.power,document.hidden||paused,flight.passageTime)
      if(flight.result){
        audio.click(flight.result==='docked'?1200:145,.41)
        show('result');dirty=true
      }
      if(sceneTime>3){
        monitor+=elapsed;frames++
        if(monitor>3){
          if(frames/monitor<29)world.reduce()
          monitor=frames=0
        }
      }
    }
    if(!paused||dirty){
      const projected=world.draw(sceneTime)
      hud.update(projected)
      dirty=false
    }
    requestAnimationFrame(tick)
  }
  tick(performance.now())
  document.body.dataset.ready='1'
  setTimeout(()=>by('splash').hidden=true,600)
}
start().catch(err=>{
  console.error(err)
  by('loadBar').hidden=true
  by('splash').querySelector('span').textContent='无法启动 3D 渲染。请用启用了硬件加速的新版 Chrome 或 Edge 打开。'
})

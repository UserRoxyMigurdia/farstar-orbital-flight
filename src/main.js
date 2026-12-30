import {preparation} from './titan.js'
import {fleet} from './harbor.js'
import {prediction} from './forecast.js'
import {echoDelay} from './survey.js'
import {Flight,stepSize} from './flight.js'
import {createWorld} from './scene.js'
import {by,duration,setupHud} from './hud.js'
import {Cabin} from './sound.js'
import {flightInputs} from './input.js'
import {navigation} from './navigation.js'
import {journal} from './journal.js'
import {evidenceText} from './research.js'

const flight=new Flight(undefined,'heavy'),keys=new Set(),audio=new Cabin()
const coarse=matchMedia('(pointer:coarse)').matches
const inputGuide=coarse?'用左侧十字键平移，点中心切换转向。船首视角拖动屏幕可瞄准。按住微调，点按反向推力抵消漂移。':
  '按 C 看船首，方向键或右键拖动让目标框对准十字中心。轻按 W 加速，松手滑行。带短线的圆圈指示航迹。提前用 S 反推，按住 Z 微调。'
const manual='点击左下目标名切换标记。'+(coarse?'向前速度为正时反推，向右或向上为正时用左移或下降抵消。':'F2 展开遥测，三轴速度以船身为准。前向、向右、向上为正时分别用 S、A、Q 抵消。')+'反推距离只估算正前方分量。'
const heavyGuide=coarse?'左侧控制升降和转向，点中心切换侧移和俯仰。右侧按住推进或反推。':'A / D 转向，W / S 前推和反推，Ctrl / Shift 下降和上升，Q / E 侧推。组合按键时可用 K / U 升降，避免浏览器快捷键。'
const heavyManual='常规推力用于交会。X 启动全员抗压，浸液舱均压后由虚构的补偿场承担高过载。准备 120 秒，再倒数 10 秒，松开推力键即可手动点火。松手保持惯性，S 只沿舰轴反推，过零会倒飞。全推力急转可能解体。'
const outcomes={
  breakup:['舰体解体','推进场横向载荷超限。先松开主推力，等船体转稳后再加速。'],
  moonImpact:['撞击卫星','接近卫星前降低相对速度。转动船首不会立即改变航迹。'],
  iceImpact:['与环冰相撞','冰块沿各自轨道运行。先降低相对速度，再用侧推绕过前方冰块，留出舰身和散热板的空间。'],
  surfaceImpact:['撞击天体','高速飞行时按 F2 检查高度，提前反推。'],
  impact:['撞击天枢','从对接口正面进入，保留 12–30 米距离。逐轴消除漂移，稳定后按住锁紧。'],
  gateImpact:['撞击星门','用平移修正航迹，检查门面预计偏距。船首朝向与飞行方向可能不同。'],
  contactImpact:['撞击设备','预留翼板和长杆的空间。先在目标外侧减速，绕开结构再靠近。'],
  fuel:['推进剂耗尽','利用惯性滑行。回地球手动对接天枢可以补给。'],
  away:['飞离作业区','已离开黑洞观测区。接近星门前注意三轴速度。']
}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const axes=new Set(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','Comma','Period','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
const lift=new Set(['ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyK','KeyU'])
const command=new Set([...axes,...lift,'Space','KeyM','KeyI','KeyF','KeyG','KeyC','KeyH','KeyR','KeyZ','KeyN','KeyT','KeyV','KeyL','KeyO','KeyJ','F2','Escape','KeyP','Digit1','Digit2','Digit3','Digit4','KeyB','KeyX','KeyY','BracketLeft','BracketRight'])
const marks={Digit4:'ring',KeyG:'gate',KeyT:'probe',KeyF:'port',Digit1:'relay',Digit2:'axis',Digit3:'wreck',1:'relay',2:'axis',3:'wreck'}

async function start(){
  const canvas=by('world')
  const {book}=flight
  let saved=0
  try{book.load(localStorage);saved=book.revision}catch{by('archiveStatus').textContent='仅本次会话'}
  function persist(){
    if(saved===book.revision)return
    saved=book.revision
    try{book.save(localStorage);by('archiveStatus').textContent='已归档'}
    catch{by('archiveStatus').textContent='仅本次会话'}
  }
  const world=await createWorld(canvas,flight)
  const hud=setupHud(flight,world)
  const {view}=world
  let paused=false,overlay='',last=0,debt=0,sceneTime=0,cam=0
  let dirty=true
  let fromChart=false
  const forecast=prediction(flight,world,()=>{
    if(fromChart){nav.open(true);dirty=true}
    else resume()
  })
  function predict(){
    if(flight.arrival||flight.result||overlay==='forecast')return
    fromChart=overlay==='chart'
    freeze('forecast')
    forecast.open()
  }
  const nav=navigation(flight,world,{predict,resume,mark,trial,far,pause:()=>freeze('chart')})
  const archive=journal(flight,{restart,pause:()=>freeze('book'),close:()=>flight.result?show('result'):resume()})
  const inputs=flightInputs({
    canvas,world,keys,press,mark,unlock:()=>audio.unlock(),heavy:()=>flight.heavy,paused:()=>paused||!!flight.result,
    canMark:()=>!flight.arrival,external:()=>{view.limb=false;if(view.first)setCamera(1)},
    steer(dx,dy){
      const gain=(flight.heavy&&flight.cruise?.26:1)*(keys.has('KeyZ')?.15:1)*(view.optics?.00085:.0028)
      flight.steer(dx*gain,dy*gain)
    },
    resetView:()=>setCamera(0)
  })
  function freeze(type){
    hud.closeMenu()
    inputs.clear()
    paused=true;overlay=type;audio.update(0,true)
    by('hangar').hidden=true
    by('prediction').hidden=true
    if(type!=='chart'&&type!=='book'&&type!=='forecast')document.body.classList.remove('hide')
    by('veil').hidden=by('journal').hidden=by('navigator').hidden=true
  }
  function show(type){
    freeze(type)
    const end=type==='result',help=type==='help',docked=flight.result==='docked'
    by('guide').hidden=!help||coarse
    by('retryRing').textContent=flight.far?'重飞远轨':'重飞环隙'
    by('credits').hidden=!help
    by('archive').hidden=!end||!!flight.impact
    const full=book.count===8
    const headline=book.delivered?(full?'八星归档 · 定位已交付':'定位已交付'):full?'八星巡航完成':'交会完成'
    const debrief=full?'天枢已拼合从水星到海王星的全部观测。':'天枢已确认锁紧。'
    by('archive').textContent='本航程新增 '+flight.sortie.size+' 条　·　行星档案 '+book.count+' / 8　·　穿门 '+flight.transits+' 次。'+
      (book.delivered?'天枢已收到定位，救援艇已出发。':book.has('voice')?evidenceText('voice'):book.objective)
    by('stats').replaceChildren()
    by('closeBtn').hidden=end
    by('instructions').hidden=type!=='pause'
    by('sound').hidden=by('again').hidden=end
    by('refuel').hidden=!end||!docked
    by('resume').textContent=end?'重新出航':'返回飞船'
    by('chooseCraft').hidden=!flight.inHangar||help
    by('retryRing').hidden=!flight.trial||help
    by('eyebrow').textContent=flight.callsign+'   /   '+(end?'航程报告':flight.arrival?'跃迁中':flight.world.name+'轨道')
    by('panelTitle').textContent=help?'手动飞行':end?docked?headline:outcomes[flight.result][0]:'飞行已暂停'
    by('brief').textContent=end?(docked?debrief+'可补给并离站，继续本次航程。':outcomes[flight.result][1]):help?inputGuide+manual:
      flight.arrival?'穿越星门中。出口保持入门时的相对速度。':book.objective+' '+manual
    if(!end&&flight.heavy)by('brief').textContent=help?heavyGuide+heavyManual:(flight.inHangar?'N 3 K 进入地球远轨试飞。':'N 选择星图。')+heavyManual
    if(end&&flight.heavy)by('eyebrow').textContent=fleet[flight.hull].name+' '+flight.callsign+'   /   航程报告'
    if(end&&flight.heavy&&flight.result==='impact')by('brief').textContent='从对接口正面进入，保留 '+flight.dockMin+'–'+flight.dockMax+' 米距离。逐轴消除漂移，稳定后按住锁紧。'
    if(!end&&!help&&flight.trial&&!flight.far)by('brief').textContent='W 加速，S 反推，松手滑行。对准卡西尼缝，切入半径保持在 117,630–122,000 km。R 重飞，重新出航返回地球。'
    if(!end&&!help&&flight.trial&&flight.low)by('brief').textContent='相对冰群沿轨滑行。用 Q 下降、E 抵消沉降，留意环高与相对速度，绕开冰块。'
    if(!end&&!help&&flight.heavy&&flight.low)by('brief').textContent='Ctrl 下降，Shift 制动，注意环高和相对速度。'
    if(!end&&!help&&flight.far&&flight.course==='earth')by('brief').textContent='目标高度 420 km。X 抗压并倒数。解锁后先试 W 全推力 72 秒，保留制动余量，持续 S 反推，分段接近。到近轨后微调径向速度，向上补足切向速度至约 7.66 km/s。'
    by('bayGuide').textContent=flight.sail?'天枢机库 / 收展光帆':flight.heavy?'天枢机库 / 抗压准备':'天枢机库 / 切换场推进'
    by('bayGuide').nextElementSibling.lastElementChild.hidden=!flight.sail&&!flight.fast
    if(!flight.fast&&!flight.sail)by('bayGuide').textContent='天枢机库'
    if(flight.explorer){
      const {dock}=flight.explorer
      const guide=flight.sail?'日晷用常规发动机交会。光压随帆面朝向和日距变化。X 收展光帆，行程 8 秒，对接前先收帆。':'长炬全长约 103 米。转向和反推都要提前，近距离建议切到船首视角。'
      if(help)by('brief').textContent=inputGuide+guide
      else if(end&&flight.result==='impact')by('brief').textContent=guide+' 从正面接近，保持 '+dock+'–'+(dock+18)+' 米再锁紧。'
    }
    if(help&&flight.modern)by('brief').textContent+=' Y 切换角速度阻尼。关闭后用反向操舵止转。方括号逐档调推力，触屏点百分比切换。'
    if(help&&flight.fast&&!flight.heavy)by('brief').textContent+=' 场驱用于远距离冲刺。土星按 4 标记卡西尼缝，穿环前预留反推距离。'
    by('archiveBtn').hidden=!!flight.arrival
    by('routes').hidden=end||!!flight.arrival
    if(!help){
      const hit=flight.impact
      const stats=end&&hit?[['独立碎片',String(hit.fragments)],['接触冲量',hit.impulse.toExponential(2)+' N·s'],['释放能量',hit.released.toExponential(2)+' J']]:[['飞行时间',duration(flight.time)],['相对速度',flight.relative.length().toFixed(2)+' m/s'],['剩余推进剂',flight.fuelPercent.toFixed(1)+'%']]
      for(const [title,value] of stats){
        const desc=document.createElement('div')
        desc.textContent=title
        const val=document.createElement('b')
        val.textContent=value;desc.append(val)
        by('stats').append(desc)
      }
    }
    by('veil').hidden=false
    by('panel').scrollTop=0
  }
  function resume(){
    if(flight.result){restart();return}
    document.body.classList.remove('wreck')
    by('replay').hidden=true
    by('hangar').hidden=by('prediction').hidden=by('veil').hidden=by('navigator').hidden=by('journal').hidden=true
    paused=false;overlay='';last=performance.now();dirty=true
    document.activeElement?.blur()
  }
  function restart(){
    hud.closeMenu()
    inputs.clear()
    flight.reset()
    cam=0;world.reset();sceneTime=0;debt=0
    resume()
  }
  function far(){
    if(!flight.startFar())return
    inputs.clear()
    sceneTime=debt=0
    setCamera(0)
    view.limb=true
    resume()
  }
  function retry(){flight.far?far():flight.trial?trial():restart()}
  function trial(low=flight.low){
    inputs.clear()
    flight.startTrial(low)
    sceneTime=0;debt=0
    setCamera(0)
    view.limb=true
    resume()
  }
  const inspection={hull:'keel',yaw:1.07}
  let previousPanel=''
  function previewHull(id){
    if(id!==inspection.hull)inspection.yaw=fleet[id].bay??(id==='sail'?.39:1.05)
    inspection.hull=id
    for(const child of by('fleet').children)child.setAttribute('aria-pressed',String(child.dataset.hull===id))
    const craft=fleet[id]
    by('bayForm').textContent=craft.path?craft.code+' · '+craft.path:''
    by('bayRole').textContent=craft.role
    const selected=by('fleet').querySelector('[aria-pressed=true]')
    if(!by('hangar').hidden)selected.scrollIntoView({block:'nearest'})
    by('board').textContent=id===flight.hull?'保留当前舰':'换乘'+fleet[id].name
  }
  for(const [id,craft] of Object.entries(fleet)){
    const button=document.createElement('button')
    button.dataset.hull=id
    for(const [tag,text] of [['b',craft.name],['span',craft.id],['small',craft.role]]){
      const label=document.createElement(tag)
      label.textContent=text
      button.append(label)
    }
    button.onclick=()=>previewHull(id)
    by('fleet').append(button)
  }
  function hangar(){
    if(!flight.inHangar){
      if(!paused)flight.notify('换舰需回天枢对接')
      return
    }
    previousPanel=overlay
    freeze('bay')
    inspection.yaw=flight.variant?.bay??(flight.sail?.39:1.05)
    by('hangar').hidden=false
    previewHull(flight.hull)
    by('board').focus({preventScroll:true})
  }
  function leaveBay(confirm){
    by('hangar').hidden=true
    if(confirm&&flight.hull!==inspection.hull&&flight.selectHull(inspection.hull)){
      inputs.syncHull()
      setCamera(0)
      flight.notify(fleet[flight.hull].name+'　·　'+flight.callsign)
    }
    dirty=true
    if(flight.result)show('result')
    else if(!confirm&&previousPanel==='pause')show('pause')
    else resume()
  }
  function damping(){
    if(!flight.modern||paused||flight.arrival)return
    flight.notify(flight.helm.toggle()?'角速度阻尼开启':'自由旋转　反向施力止转')
  }
  function throttle(delta){
    if(!flight.modern||paused||flight.arrival)return
    flight.helm.step(delta)
    flight.notify('推力限制　'+flight.helm.gain*100+'%')
  }
  function drive(){
    if(paused||flight.arrival)return
    if(keys.size&&!flight.sail&&!(flight.heavy&&(flight.cruise||flight.helm.preparing))){flight.notify('松开操纵键后切换推进');return}
    if(flight.toggleDrive())audio.click(560)
  }
  function pause(){if(flight.result)return;paused?resume():show('pause')}
  function mark(id){
    hud.closeMenu()
    if(!paused&&flight.designate(marks[id]||id))audio.click(820)
  }
  function switchAudio(){
    audio.sound(!audio.enabled)
    by('sound').textContent=audio.enabled?'关闭音效':'开启音效'
    audio.click()
  }
  function setCamera(next){
    cam=next
    world.reset()
    if(cam===1)view.first=true
    if(cam===2){view.follow=true;view.yaw=0;view.pitch=.092;view.zoom=.95}
  }
  function horizon(){
    if(flight.arrival)return
    if(view.first)setCamera(0)
    view.limb=!view.limb
  }
  function camera(){
    if(view.limb){setCamera(0);return}
    if(cam===2&&!flight.arrival){horizon();return}
    setCamera((cam+1)%3)
  }
  function lens(){
    if(!view.first)setCamera(1)
    view.optics=!view.optics
  }
  const bind=(id,fn)=>by(id).addEventListener('click',()=>{
    audio.unlock();fn();audio.click();by(id).blur()
  })
  bind('drive',drive)
  bind('shipSwap',hangar)
  bind('chooseCraft',hangar)
  bind('leaveHangar',()=>leaveBay(false))
  bind('board',()=>leaveBay(true))
  bind('damping',damping)
  bind('powerLimit',()=>{
    if(flight.helm.index===0){
      while(flight.helm.gain<1)flight.helm.step(1)
      flight.notify('推力限制　100%')
    }else throttle(-1)
  })
  bind('ringView',horizon)
  bind('retryRing',retry)
  bind('forecastButton',predict)
  bind('telemetryButton',hud.toggleDetails)
  bind('hold',pause)
  bind('sound',switchAudio)
  bind('touchLens',lens)
  bind('touchCamera',camera)
  bind('routes',nav.open)
  bind('chartButton',nav.open)
  bind('journalButton',archive.open)
  bind('archiveBtn',archive.open)
  bind('closeBtn',resume)
  bind('resume',resume)
  bind('again',restart)
  bind('refuel',()=>{if(flight.undock()){setCamera(0);resume()}})
  bind('instructions',()=>show('help'))
  bind('how',()=>show('help'))
  for(const el of document.querySelectorAll('[data-mark]')){
    el.addEventListener('click',()=>{audio.unlock();mark(el.dataset.mark);el.blur()})
  }
  function press(key){
    if(flight.arrival||flight.result)return
    keys.add(key)
    if(axes.has(key)||key==='Space'||flight.heavy&&lift.has(key))flight.started=true
  }
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.code==='Tab')return
    if(e.ctrlKey&&(!flight.heavy||paused||!axes.has(e.code)&&!lift.has(e.code)&&e.code!=='KeyZ'))return
    if(flight.impact&&!paused){
      if(e.code==='KeyR')retry()
      else if(e.code==='Escape')flight.wreckTime=6
      return
    }
    if(overlay==='bay'){
      if(e.code==='Tab'||e.code==='Enter'||e.code==='Space')return
      e.preventDefault()
      if(e.code==='Escape'||e.code==='KeyB')leaveBay(false)
      const id=Object.keys(fleet)[Number(e.key)-1]
      if(id)previewHull(id)
      return
    }
    if(overlay==='forecast'){
      if((e.code==='Enter'||e.code==='Space')&&document.activeElement?.tagName==='BUTTON')return
      e.preventDefault()
      if(!e.repeat||e.code.startsWith('Arrow'))forecast.key(e.code)
      return
    }
    if(overlay==='chart'||overlay==='book'){
      if((e.code==='Enter'||e.code==='Space')&&document.activeElement?.tagName==='BUTTON'&&
        (e.code==='Space'||!document.activeElement.dataset.route))return
      if(overlay==='book'&&['ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.code))return
      e.preventDefault()
      if(!e.repeat)(overlay==='chart'?nav:archive).key(e.code)
      return
    }
    if(!command.has(e.code))return
    if(e.code==='Space'&&document.activeElement?.tagName==='BUTTON')return
    e.preventDefault()
    if(e.repeat)return
    audio.unlock()
    if(e.code==='KeyM'){switchAudio();return}
    if(e.code==='KeyR'){retry();return}
    if(e.code==='KeyN'){nav.open();return}
    if(e.code==='KeyJ'){archive.open();return}
    if(e.code==='Escape'&&hud.closeMenu())return
    if(e.code==='Escape'||e.code==='KeyP'){pause();return}
    if(e.code==='KeyI'&&!flight.result){overlay==='help'?resume():show('help');return}
    if(e.code==='KeyB'&&(!paused||overlay==='pause'||flight.result==='docked')){hangar();return}
    if(paused||flight.arrival)return
    if(e.code==='KeyY'){damping();return}
    if(e.code==='BracketLeft'||e.code==='BracketRight'){throttle(e.code==='BracketLeft'?-1:1);return}
    if(e.code==='KeyX'){drive();return}
    if(e.code==='KeyO'){predict();return}
    if(marks[e.code]){mark(marks[e.code]);return}
    if(e.code==='KeyC'){camera();return}
    if(e.code==='KeyL'){lens();return}
    if(e.code==='KeyV'){horizon();return}
    if(e.code==='F2'){hud.toggleDetails();return}
    if(e.code==='KeyH'){hud.closeMenu();document.body.classList.toggle('hide');return}
    inputs.down(e.code)
  })
  window.addEventListener('keyup',e=>inputs.up(e.code))
  window.addEventListener('blur',()=>{
    inputs.clear()
    if(flight.started&&!flight.result&&!paused)show('pause')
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
      const records=book.entries.size,phase=flight.survey.phase
      const before=flight.helm.elapsed
      debt+=elapsed
      while(debt+1e-9>=stepSize){
        const previous=flight.transits
        flight.advance(keys)
        debt=Math.max(0,debt-stepSize)
        if(previous!==flight.transits)inputs.clear()
      }
      if(flight.heavy&&flight.helm.elapsed>=preparation&&Math.floor(before)<Math.floor(flight.helm.elapsed))
        audio.click(flight.cruise?1240:750,flight.cruise?.32:.08)
      if(flight.deep&&!flight.arrival&&(flight.mark==='axis'||flight.mark==='relay')){
        const radio=flight.survey
        if(radio.phase<phase)audio.radio(false)
        if(phase<echoDelay&&radio.phase>=echoDelay&&radio.returned)audio.radio(true)
      }
      if(book.entries.size>records&&flight.mark!=='axis')audio.click(1180,.22)
      const region=flight.arrival>0?'passage':flight.body
      if(document.body.dataset.region!==region)document.body.dataset.region=region
      audio.update(flight.power,document.hidden||paused,flight.passageTime,
        flight.modern?flight.helm.torque.length():0,flight.modern&&flight.cruise)
      if(flight.impact&&flight.wreckTime<5.5){
        if(!flight.wreckTime){
          inputs.clear()
          document.body.classList.add('wreck')
          by('replay').hidden=false
          audio.click(84,.48)
        }
        flight.wreckTime+=elapsed
      }else if(flight.result){
        document.body.classList.remove('wreck')
        by('replay').hidden=true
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
    if(overlay==='forecast'){
      forecast.draw(elapsed,dirty)
      dirty=false
    }else if(overlay==='bay'){
      inspection.yaw+=elapsed*.115
      world.draw(sceneTime,null,inspection)
    }else if(!paused||dirty){
      const target=world.draw(sceneTime)
      if(!flight.impact)hud.update(target,keys)
      else if(!paused){
        const {rate,fragments}=flight.impact
        by('replay').textContent=outcomes[flight.result][0]+'　/　'+fragments+' 碎片　·　'+(rate<.999?'慢放 1∶'+Math.round(1/rate):'实时')+(coarse?'':'　 Esc 跳过')
      }
      dirty=false
    }
    persist()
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

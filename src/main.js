import {berthOf} from './lunar-berths.js'
import {earthTarget,facility} from './earthworks.js'
import {outpost} from './station.js'
import {startContract} from './contracts.js'
import {legs,launchRescue} from './rescue.js'
import {rescuePanel,hints} from './rescue-panel.js'
import {elevatorTravel} from './elevator.js'
import {gateConsole} from './gate-console.js'
import {deckWalk} from './deck-walk.js'
import {preparation,countdown} from './titan.js'
import {fleet} from './harbor.js'
import {prediction} from './forecast.js'
import {echoDelay} from './survey.js'
import {Flight} from './flight.js'
import {trackPanel} from './track-panel.js'
import {RenderBudget} from './quality.js'
import {cruiseRates} from './sim-core.js'
import {simulation} from './sim-driver.js'
import {createWorld} from './scene.js'
import {by,duration,setupHud} from './hud.js'
import {Cabin} from './sound.js'
import {translationInput} from './velocity-match.js'
import {flightInputs} from './input.js'
import {navigation} from './navigation.js'
import {journal} from './journal.js'
import {evidenceText} from './research.js'

const flight=new Flight(undefined,'heavy'),keys=new Set(),audio=new Cabin()
const coarse=matchMedia('(pointer:coarse)').matches
const inputGuide=coarse?'用左侧十字键平移，点中心切换转向。船首视角拖动屏幕可瞄准。按住微调，点按反向推力抵消漂移。':
  '按 C 进入驾驶舱，方向键或右键拖动让目标框对准十字中心。轻按 W 加速，松手滑行。带短线的圆圈指示航迹。提前用 S 反推，按住 Z 微调。'
const alignmentHelp=coarse?'点「归零」自动匹配速度。点「对齐」只跟踪朝向，点「巡航」自动飞向目标。巡航时拖动画面环视，拖动底部滑条调节时间倍率，点「接管」恢复手动。':'N → D 打开地月设施。空格自动匹配相对速度，再按解除。0 仅对齐船头。9 开关自动巡航，拖动底部滑条或按 8 调节时间倍率。巡航时 C 进入驾驶舱，鼠标环视，方向键或推力键接管。'
const manual=alignmentHelp+'点击左下目标名切换标记。'+(coarse?'向前速度为正时反推，向右或向上为正时用左移或下降抵消。':'F2 展开遥测，三轴速度以船身为准。前向、向右、向上为正时分别用 S、A、Q 抵消。')+'反推距离只估算正前方分量。'
const heavyGuide=classic=>coarse?'左侧控制升降和转向，点中心切换侧移和俯仰。点归零自动匹配目标速度。':
  (classic?'A / D 转向，Q / E 侧推。按住右键拖动调船头。':'点击画面进入驾驶舱，左键标记准星内目标，按住 Alt 舱外环视，Esc 释放。A / D 侧推，Q / E 滚转。')+
  'W / S 前推和反推，Ctrl / Shift 下降和上升。场驱点火初段加速最快，微调用低档。组合键可用 K / U 升降。点按空格自动匹配三轴相对速度，再按取消。'
const dockGuide=coarse?'标记天枢或双阙后点「自动对接」，飞船会自主进场、减速并锁紧。':'F 标记天枢，9 自动进场并锁紧。0 仅调整朝向。按 N → D → 1 → 9 自动对接双阙，锁紧后沿舱内标线步行登梯。'
const heavyManual=alignmentHelp+'主驱空转时可快速调头，先稳住船头再点火。常规推力用于交会。X 启动全员抗压，浸液舱均压后由虚构的补偿场承担高过载。准备 '+preparation+' 秒后，屏幕上方显示 '+countdown+' 秒倒计时并鸣响警报。松开推力键，解锁后再手动点火。高速时松手保持惯性，S 只沿舰轴反推，过零会倒飞。场驱满档前推约 0.94 秒增速 100 km/s，反推同样迅速。离月面近时切回常规推进。全推力急转可能解体。'
const outcomes={
  jobDone:['行动完成','本段搜救完成。'],
  jobLost:['离开搜救区','与搜救队失去联系。'],
  podImpact:['撞上救生舱','给回收架留出距离，提前反推。'],
  entryBreakup:['大气层内解体','舰体未能承受入气载荷。'],
  breakup:['舰体解体','推进场横向载荷超限。先松开主推力，等船体转稳后再加速。'],
  moonImpact:['撞击卫星','选择平缓月面，收帆并调平船身。下降速度控制在 4 m/s 内，横移不超过 3 m/s。'],
  iceImpact:['与环冰相撞','冰块沿各自轨道运行。先降低相对速度，再用侧推绕过前方冰块，留出舰身和散热板的空间。'],
  surfaceImpact:['撞击天体','高速飞行时按 F2 检查高度，提前反推。'],
  impact:['撞击天枢','请从对接口正面接近，给自动制动留足距离。'],
  facilityImpact:['撞击轨道设施','航向对齐只控制船头。提前反推，留出横向间距绕过主体。'],
  gateImpact:['撞击星门','用平移修正航迹，检查门面预计偏距。船首朝向与飞行方向可能不同。'],
  contactImpact:['撞击设备','预留翼板和长杆的空间。先在目标外侧减速，绕开结构再靠近。'],
  fuel:['推进剂耗尽','利用惯性滑行。回地球手动对接天枢可以补给。'],
  away:['飞离作业区','已离开黑洞观测区。接近星门前注意三轴速度。']
}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const axes=new Set(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','Comma','Period','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
const lift=new Set(['ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyK','KeyU'])
const command=new Set([...axes,...lift,'Space','Enter','KeyM','KeyI','KeyF','KeyG','KeyC','KeyH','KeyR','KeyZ','KeyN','KeyT','KeyV','KeyL','KeyO','KeyJ','F2','F3','Escape','KeyP','Digit0','Numpad0','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Numpad8','Digit9','Numpad9','KeyB','KeyX','KeyY','Home','End','BracketLeft','BracketRight'])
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
  const rescue=rescuePanel(flight,audio,coarse)
  const {view}=world
  const physics=simulation(flight,keys,__FLIGHT_WORKER__,mode=>document.body.dataset.physics=mode)
  const budget=new RenderBudget()
  const track=trackPanel(flight)
  const {act}=physics
  let paused=false,overlay='',last=0,sceneTime=0,cam=0
  let dirty=true
  let fromChart=false,launchSite='earth'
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
  const nav=navigation(flight,world,{predict,resume,mark,trial,far,entry,approach,cruiseView,pause:()=>freeze('chart'),
    explore:body=>work(station.order('scan',body))})
  const channel=gateConsole(flight,world,audio,()=>freeze('gate'),resume,()=>flight.mark==='gate'?nav.open():mark('gate'))
  const station=outpost(flight,audio,coarse,nav,work)
  const archive=journal(flight,{restart,pause:()=>freeze('book'),close:()=>flight.result?show('result'):resume()})
  const inputs=flightInputs({
    changed:()=>act('keys',[...keys],flight.started),
    canvas,world,keys,press,mark,unlock:()=>audio.unlock(),heavy:()=>flight.heavy,paused:()=>paused||flight.unattended||!!flight.result,
    canMark:()=>!flight.arrival,external:()=>{view.limb=false;view.apron=0;if(view.first)setCamera(1)},
    cruising:()=>!!flight.autopilot,engage:()=>{if(!view.first)setCamera(1)},
    notify:text=>act('notify',text),
    steer(dx,dy){
      const gain=(flight.heavy?(flight.fieldBurn?.155:.8):1)*(keys.has('KeyZ')?.15:1)*(view.optics?.00085:.0028)
      act('steer',dx*gain,dy*gain)
    },
    operate,
    resetView:()=>setCamera(0)
  })
  const tour=deckWalk(()=>{
    inputs.clear()
    act('seat')
    overlay='';dirty=true
    document.activeElement?.blur()
  },audio,flight,hold=>{
    paused=hold
    if(hold){
      physics.stop()
      audio.update(0,true)
    }else{
      last=performance.now()
      physics.begin(last)
      budget.reset()
    }
  },berth=>{
    if(!flight.landed?.pad||!flight.canSwap)return false
    inputs.clear()
    physics.stop()
    const changed=flight.selectHull(berth.hull,berth)
    if(changed){
      inputs.syncHull()
      setCamera(0)
    }
    last=performance.now()
    physics.begin(last)
    return changed
  },cars=>act('parkRovers',cars))
  const transit=elevatorTravel(world,flight,audio,id=>{
    if(id==='tian')flight.undock()
    setCamera(1)
    resume()
  },()=>show('result'))
  function enterPassage(id){
    inputs.endLook()
    freeze('transit')
    transit.open(id)
  }
  function closeTerminal(){
    by('veil').hidden=true
    overlay='transit'
    document.activeElement?.blur()
    transit.leaveConsole()
  }
  function departPort(){
    if(!paused&&flight.moored&&act('depart'))audio.latch()
  }
  function visit(outside=false){
    if(!paused&&flight.moored&&!flight.autopilot)return enterPassage('port')
    if(paused||flight.job||flight.unattended||outside&&!flight.landed||!outside&&!flight.heavy||!act('leave'))return
    audio.unlock()
    hud.closeMenu()
    inputs.clear()
    overlay='walk'
    tour.open(duration(flight.time),outside)
  }
  function freeze(type){
    if(overlay==='walk')tour.exit()
    hud.closeMenu()
    inputs.clear()
    physics.stop()
    flight.fastPrep=false
    if(flight.autopilot)flight.autopilot.warp=flight.autopilot.rate=1
    paused=true;overlay=type;audio.update(0,true)
    by('hangar').hidden=true
    by('dispatch').hidden=by('outpost').hidden=true
    by('panel').hidden=false
    by('prediction').hidden=true
    if(type!=='chart'&&type!=='book'&&type!=='forecast')document.body.classList.remove('hide')
    by('veil').hidden=by('journal').hidden=by('navigator').hidden=true
  }
  function show(type){
    freeze(type)
    const end=type==='result',help=type==='help',docked=flight.result==='docked'
    by('continueJob').hidden=by('bankCargo').hidden=by('answerSOS').hidden=true
    by('resume').hidden=false
    by('workMenu').hidden=help||!flight.inHangar||!!flight.result
    by('resume').classList.add('primary')
    by('jobMenu').hidden=help||!flight.job&&(!flight.inHangar||!!flight.result)
    by('guide').hidden=!help||coarse
    by('retryRing').textContent=flight.facilityTrial?'重飞'+earthTarget(flight.facilityTrial).name:flight.entryTrial?'重飞入气':flight.far?'重飞远轨':'重飞环隙'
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
    by('layout').hidden=!flight.heavy||end||coarse
    by('layout').textContent=inputs.classic?'切换到鼠标操舵':'切换到旧键位'
    by('sound').hidden=by('again').hidden=end
    by('resume').textContent=end?(docked?'收起调度台':'重新出航'):'返回飞船'
    by('chooseCraft').hidden=!flight.canSwap||help
    by('chooseCraft').textContent=flight.landed?'千帆停机坪换舰':'天枢机库'
    by('retryRing').hidden=!flight.trial||help
    by('eyebrow').textContent=flight.callsign+'   /   '+(end?'航程报告':flight.arrival?'跃迁中':flight.location)
    by('panelTitle').textContent=help?'飞行操作':end?docked?headline:outcomes[flight.result][0]:'飞行已暂停'
    by('brief').textContent=end?(docked?debrief+'可在此调换舰船。收起调度台后，沿接驳廊走回驾驶位，补给完成后反推离港。':outcomes[flight.result][1]):help?inputGuide+manual:
      flight.arrival?'穿越星门中。出口保持入门时的相对速度。':book.objective+' '+manual
    if(!end&&flight.heavy)by('brief').textContent=help?heavyGuide(inputs.classic)+heavyManual:(flight.inHangar?'N 3 K 进入地球远轨试飞。':'N 选择星图。')+heavyManual
    if(end&&flight.heavy)by('eyebrow').textContent=fleet[flight.hull].name+' '+flight.callsign+'   /   航程报告'
    if(end&&flight.result==='facilityImpact')by('panelTitle').textContent='撞击'+facility(flight.impact.id).name
    if(!end&&!help&&flight.facilityTrial)by('brief').textContent=(flight.facilityTrial==='selene'?'SELENE 月轨星门。30 公里内按 G 连接，选择目的地后按 Enter 切换，通道重开后手动穿越。':flight.facilityTrial==='moon'?'月面勘察。前方为千帆北侧的环形山，注意离地高度。':flight.facilityTrial==='shuangque'?'双阙太空电梯。按 9 自动对接，锁紧后沿标线走过气闸，在轿厢前窗感应区停留 2.5 秒。':flight.facilityTrial==='qianfan'?'千帆登月。按 9 '+(flight.variant?.hover?'自动悬停':'自动着陆')+'，手动进场要调平船身，下降 ≤ 4 m/s，横移 ≤ 3 m/s。':facility(flight.facilityTrial).name+'近距试飞。')+alignmentHelp+'V 切换观测机位，R 重飞。绕飞时留意设施的外伸结构。'
    if(!end&&!help&&flight.trial&&!flight.far&&!flight.entryTrial&&!flight.facilityTrial)by('brief').textContent='W 加速，S 反推，松手滑行。对准卡西尼缝，切入半径保持在 117,630–122,000 km。R 重飞，重新出航返回地球。'
    if(!end&&!help&&flight.trial&&flight.low)by('brief').textContent='相对冰群沿轨滑行。用 Q 下降、E 抵消沉降，留意环高与相对速度，绕开冰块。'
    if(!end&&!help&&flight.heavy&&flight.low)by('brief').textContent='Ctrl 下降，Shift 制动，注意环高和相对速度。'
    if(!end&&!help&&flight.far&&flight.course==='earth')by('brief').textContent='目标高度 420 km。X 抗压并倒数。解锁后先试 W 约 75 秒，提前按空格自动制动，注意预留减速距离。到近轨后微调径向速度，向上补足切向速度至约 7.66 km/s。'
    if(!end&&!help&&flight.entryTrial)by('brief').textContent=flight.world.name+'入气试飞。V 观测机位，C 切换相机，R 重飞。极速入气时所有机位自动慢放。持续受热和气动载荷会使外部构件逐步脱落。'
    if(!end&&!help&&flight.autopilot)by('brief').textContent='自动巡航已暂停，继续时恢复实时飞行。'+alignmentHelp
    if(end&&flight.result==='entryBreakup'){
      const hit=flight.impact
      by('panelTitle').textContent=flight.world.name+'大气层内解体'
      by('brief').textContent=hit.cause+'　·　距'+(flight.world.index>=5?' 1 bar 基准面':'地表')+' '+hit.height.toFixed(1)+' km。'+
        (hit.cause==='外压超限'?'外部气压压坏了低压设备舱。':hit.cause==='结构疲劳'?'持续气动载荷使受热的承力框架断裂。':hit.cause==='动压超限'?'迎风结构超出强度极限。':'气动加热烧穿了防热层。')+
        '解体前已脱落 '+(flight.shedMass/1000).toFixed(2)+' 吨构件。'
    }
    by('bayGuide').textContent=flight.sail?'天枢机库 / 收展光帆':flight.heavy?'天枢机库 / 抗压准备':'天枢机库 / 切换场推进'
    by('bayGuide').nextElementSibling.lastElementChild.hidden=!flight.sail&&!flight.fast
    if(!flight.fast&&!flight.sail)by('bayGuide').textContent='天枢机库'
    if(flight.landed){
      by('bayGuide').textContent=flight.landed.pad?'出舱 / 到机位换乘':'月面出舱'
      const second=by('bayGuide').nextElementSibling.lastElementChild
      second.hidden=!flight.landed.pad
      second.textContent='E'
    }else by('bayGuide').nextElementSibling.lastElementChild.textContent='X'
    if(flight.explorer){
      const guide=fleet[flight.hull].name+' '+(flight.sail?'用常规发动机交会。光压随帆面朝向和日距变化。X 收展光帆，行程 8 秒，对接前先收帆。':'全长约 103 米。转向和反推都要提前，近距离建议切到船首视角。')
      if(help)by('brief').textContent=inputGuide+alignmentHelp+guide
      else if(end&&flight.result==='impact')by('brief').textContent=guide
    }
    if(help)by('brief').textContent+=(coarse?' 点天枢外勤接单，点指引查看滑行路线。':' 按 7 接外勤，按 5 看滑行路线，F2 展开遥测。')+'橙色表示危险，按提示手动反推。'
    if(help||end&&flight.result==='impact'){
      const lock=coarse?'锁紧':' Enter '
      by('brief').textContent+=' '+dockGuide+' 手动对接天枢时从正面靠近至 '+flight.dockMin+'–'+flight.dockMax+' 米，对准后按住'+lock+' 2 秒。'
    }
    if(help)by('brief').textContent+=coarse?' 在驾驶舱点“转头”后拖动画面，再点回正。':' 驾驶舱按住鼠标中键转头，松手回正。释放鼠标后，点左屏选目标，左旋钮开关舱灯，右旋钮换档。'+(flight.modern?'DAMP 切换阻尼。':'')
    if(help&&flight.landed)by('brief').textContent+=flight.variant?.hover?
      ' 按 B 经反重力门出舱。WASD 行走，空格跳跃。回到地面光圈按 E 回舱。':
      ' 停稳后按 B 出舱。WASD 行走，空格跳跃。靠近升降台按 E 回舱。'
    if(help)by('brief').textContent+=' 接近行星自动载入地表和大气。极速入气时所有机位自动慢放。出航前按 N 选金星至海王星可进行入气试飞。'
    if(help&&flight.modern)by('brief').textContent+=' Y 切换角速度阻尼。关闭后用反向操舵止转。'
    if(help)by('brief').textContent+=' 方括号逐档调推力，触屏点百分比切换。'
    if(help&&flight.fast&&!flight.heavy)by('brief').textContent+=' 场驱用于远距离冲刺。土星按 4 标记卡西尼缝，穿环前预留反推距离。'
    by('archiveBtn').hidden=!!flight.arrival
    by('routes').hidden=end||!!flight.arrival
    if(!help){
      const hit=flight.impact
      const stats=end&&hit?.kind==='entryBreakup'?[['相对大气',(hit.speed/1000).toFixed(2)+' km/s'],['动压',(hit.pressure/1000).toFixed(2)+' kPa'],['独立碎片',String(hit.fragments)]]:end&&hit?[['独立碎片',String(hit.fragments)],['接触冲量',hit.impulse.toExponential(2)+' N·s'],['释放能量',hit.released.toExponential(2)+' J']]:[['飞行时间',duration(flight.time)],['相对速度',flight.relative.length().toFixed(2)+' m/s'],['剩余推进剂',flight.fuelPercent.toFixed(1)+'%']]
      for(const [title,value] of stats){
        const desc=document.createElement('div')
        desc.textContent=title
        const val=document.createElement('b')
        val.textContent=value;desc.append(val)
        by('stats').append(desc)
      }
    }
    if(flight.job?.contract)station.report(end,help)
    else if(flight.job){
      const {index}=flight.job
      by('retryRing').textContent='重试本段'
      by('again').textContent='退出行动'
      by('routes').hidden=by('archiveBtn').hidden=true
      if(end)rescue.report()
      else{
        by('panelTitle').textContent=legs[index].name+(help?'　·　操作提示':'　·　已暂停')
        by('brief').textContent=legs[index].call+' '+hints[index]
      }
    }else by('again').textContent='重新出航'
    by('veil').hidden=false
    by('panel').scrollTop=0
  }
  function resume(){
    if(flight.result){
      if(flight.result==='docked')return closeTerminal()
      if(flight.job?.contract)return home()
      restart();return
    }
    by('outpost').hidden=true
    by('panel').hidden=false
    document.body.classList.remove('wreck')
    by('replay').hidden=true
    by('hangar').hidden=by('prediction').hidden=by('veil').hidden=by('navigator').hidden=by('journal').hidden=true
    paused=false;overlay='';last=performance.now();dirty=true
    budget.reset()
    physics.begin(last)
    document.activeElement?.blur()
  }
  function restart(site=launchSite){
    station.leave()
    hud.closeMenu()
    inputs.clear()
    physics.stop()
    launchSite=site
    if(site==='moon'){
      flight.startMoon()
      world.prepareYard()
    }else flight.reset()
    cam=0;world.reset();sceneTime=0
    view.apron=site==='moon'?1:0
    resume()
  }
  function originAvailable(){
    return !flight.result&&!flight.trial&&!flight.job&&!flight.autopilot&&!flight.arrival&&
      !flight.helm.preparing&&!flight.helm.recovery&&!flight.cruise&&!flight.gateSwitch&&
      (flight.inHangar||flight.landed?.launch)
  }
  function chooseOrigin(site){
    if(paused||!originAvailable()||site===launchSite)return
    restart(site)
  }
  function launchOptions(){
    const strip=by('spawnPicker')
    strip.hidden=!originAvailable()||view.first||document.pointerLockElement===canvas
    if(strip.hidden)return
    by('spawnEarth').setAttribute('aria-pressed',String(launchSite==='earth'))
    by('spawnMoon').setAttribute('aria-pressed',String(launchSite==='moon'))
  }
  let loadingJob=false,returnPanel=''
  function board(){
    if(loadingJob||!flight.inHangar||flight.result||flight.arrival)return
    freeze('outpost')
    by('panel').hidden=true
    by('outpost').hidden=by('veil').hidden=false
    station.list()
    by('outpost').scrollTop=0
  }
  function home(){
    if(loadingJob)return
    if(flight.result==='jobDone'&&!station.bank())return
    restart('earth')
    board()
  }
  async function work(order){
    if(loadingJob||!order||!flight.inHangar&&!flight.job?.contract)return
    loadingJob=true
    audio.unlock()
    freeze('workload')
    by('navigator').hidden=true
    by('veil').hidden=false
    by('panel').hidden=true
    by('outpost').hidden=false
    by('outpost').classList.add('loading')
    by('tradeNote').textContent='运输舰转场中…'
    try{
      await world.load(order.body)
      startContract(flight,order,station.port)
      inputs.clear();inputs.syncHull()
      station.ready()
      sceneTime=0
      setCamera(2);view.zoom=1.12
      document.body.classList.remove('hide')
      resume()
      audio.radio(false)
    }catch(error){
      console.error(error)
      loadingJob=false
      if(flight.job?.contract)show(flight.result?'result':'pause')
      else{board();by('tradeNote').textContent='行星载入失败，请重试。'}
    }finally{
      by('outpost').classList.remove('loading')
      loadingJob=false
    }
  }
  function dispatch(){
    if(loadingJob||flight.job?.contract||!flight.job&&(flight.arrival||!flight.inHangar||flight.result))return
    returnPanel=overlay
    freeze('dispatch')
    rescue.list()
    by('dispatchClose').disabled=false
    by('dispatch').hidden=by('veil').hidden=false
    by('panel').hidden=true
    by('dispatch').scrollTop=0
    by('dispatch').querySelector('p').textContent='“天枢呼叫，白鹭号失联，艇上两人。”'
  }
  function closeDispatch(){
    if(loadingJob)return
    by('dispatch').hidden=true
    by('panel').hidden=false
    if(flight.result)show('result')
    else if(returnPanel==='pause')show('pause')
    else resume()
  }
  async function launch(index){
    if(loadingJob||!legs[index])return
    if(overlay!=='dispatch')dispatch()
    if(overlay!=='dispatch')return
    loadingJob=true
    for(const el of by('dispatch').querySelectorAll('button'))el.disabled=true
    const note=by('dispatch').querySelector('p')
    note.textContent='正在接入搜救频道…'
    try{
      if(index!==2)await world.load('saturn')
      launchRescue(flight,index)
      inputs.clear()
      inputs.syncHull()
      rescue.reset()
      sceneTime=0
      setCamera(2)
      view.zoom=1.18
      if(index===1){view.yaw=.68;view.pitch=-.13;view.zoom=1.42}
      by('dispatch').hidden=true
      by('panel').hidden=false
      document.body.classList.remove('hide')
      resume()
      audio.radio(false)
    }catch(error){
      console.error(error)
      note.textContent='搜救频道接入失败，请重新选择。'
    }finally{
      loadingJob=false
      for(const el of by('dispatch').querySelectorAll('button'))el.disabled=false
    }
  }
  function approach(id){
    if(!flight.startFacility(id))return
    inputs.clear()
    sceneTime=0
    setCamera(0)
    view.limb=true
    resume()
  }
  function far(){
    if(!flight.startFar())return
    inputs.clear()
    sceneTime=0
    setCamera(0)
    view.limb=true
    resume()
  }
  function entry(id){
    if(!flight.startEntry(id))return
    inputs.clear()
    sceneTime=0
    setCamera(0)
    view.limb=true
    resume()
  }
  function retry(){
    if(flight.job?.contract){
      if(flight.result&&flight.result!=='jobDone')station.leave()
      if(flight.result!=='jobDone')work(flight.job.contract)
      return
    }
    if(flight.job)launch(flight.job.index)
    else if(flight.facilityTrial)approach(flight.facilityTrial)
    else if(flight.entryTrial)entry(flight.entryTrial)
    else if(flight.far)far()
    else if(flight.trial)trial()
    else restart()
  }
  function trial(low=flight.low){
    inputs.clear()
    flight.startTrial(low)
    sceneTime=0
    setCamera(0)
    view.limb=true
    resume()
  }
  const inspection={hull:'keel',yaw:1.07}
  let previousPanel=''
  const bayRole=craft=>craft.hover?
    (craft===fleet.tower?'纵向散热翼 · 高 ':'椭圆环舱 · 宽 ')+Math.round(craft.length)+' m · 悬浮停泊':craft.role
  function previewHull(id){
    if(id!==inspection.hull)inspection.yaw=fleet[id].bay??(id==='sail'?.39:1.05)
    inspection.hull=id
    for(const child of by('fleet').children)child.setAttribute('aria-pressed',String(child.dataset.hull===id))
    const craft=fleet[id]
    by('bayForm').textContent=craft.path?craft.code+' · '+craft.path:craft.alias??''
    by('bayRole').textContent=bayRole(craft)
    const selected=by('fleet').querySelector('[aria-pressed=true]')
    if(!by('hangar').hidden)selected.scrollIntoView({block:'nearest'})
    by('board').textContent=id===flight.hull?'保留当前舰':'换乘 '+craft.name
  }
  for(const [id,craft] of Object.entries(fleet)){
    const button=document.createElement('button')
    button.dataset.hull=id
    for(const [tag,text] of [['b',craft.name],['span',craft.id],['small',bayRole(craft)]]){
      const label=document.createElement(tag)
      label.textContent=text
      button.append(label)
    }
    button.onclick=()=>previewHull(id)
    by('fleet').append(button)
  }
  function hangar(){
    if(!flight.canSwap){
      if(!paused)act('notify','在天枢或千帆停机坪换舰')
      return
    }
    previousPanel=overlay
    freeze('bay')
    inspection.yaw=flight.variant?.bay??(flight.sail?.39:1.05)
    const name=flight.landed?'千帆停机坪':'天枢机库'
    by('hangar').setAttribute('aria-label',name)
    by('fleetPanel').querySelector('h1').textContent=name
    by('hangar').hidden=false
    previewHull(flight.hull)
    by('board').focus({preventScroll:true})
  }
  function leaveBay(confirm){
    by('hangar').hidden=true
    if(confirm&&flight.hull!==inspection.hull&&flight.selectHull(inspection.hull,flight.landed?berthOf(inspection.hull):null)){
      inputs.syncHull()
      setCamera(0)
      act('notify',fleet[flight.hull].name+'　·　'+flight.callsign)
    }
    dirty=true
    if(flight.result)show('result')
    else if(!confirm&&previousPanel==='pause')show('pause')
    else resume()
  }
  function align(){
    if(!paused&&!flight.arrival&&act('align'))audio.click(flight.aligning?1040:590)
  }
  function matchSpeed(){
    if(paused||flight.arrival||flight.result||flight.unattended)return
    const engage=!flight.velocityMatch
    if(engage&&flight.canVelocityMatch)inputs.releaseThrust(code=>translationInput(flight,[code]))
    if(act('match',engage))audio.click(engage?910:480)
  }
  function cruiseView(){
    if(flight.autopilot&&facility(flight.mark)&&!view.first&&!view.follow&&!view.drag)view.limb=true
  }
  function autopilot(){
    if(paused||flight.arrival||flight.job||flight.unattended)return
    if(!flight.autopilot&&keys.size){act('notify','松开操纵键后启动巡航');return}
    if(act('autopilot',!flight.autopilot)){
      if(flight.autopilot)inputs.release()
      cruiseView()
      audio.click(flight.autopilot?1060:540)
    }
  }
  function warp(...rate){
    if(!paused&&flight.autopilot&&!flight.arrival)act('warp',...rate)
  }
  function damping(){
    if(!flight.modern||paused||flight.arrival)return
    act('damper')
  }
  function throttle(delta){
    if(paused||flight.arrival)return
    act('throttle',delta)
  }
  function drive(){
    if(paused||flight.arrival||flight.job)return
    if(keys.size&&!flight.sail&&!(flight.heavy&&(flight.cruise||flight.helm.preparing))){act('notify','松开操纵键后切换推进');return}
    if(act('drive'))audio.click(560)
  }
  function pause(){if(flight.result)return;paused?resume():show('pause')}
  function mark(id){
    hud.closeMenu()
    const target=marks[id]||id
    if(!paused&&act('target',target,target==='moon'))audio.click(820)
  }
  function switchAudio(){
    audio.sound(!audio.enabled)
    by('sound').textContent=audio.enabled?'关闭音效':'开启音效'
    audio.click()
  }
  function setCamera(next){
    inputs.endLook()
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
    if(view.limb){setCamera(flight.autopilot&&cam===0?1:0);return}
    if(cam===2&&!flight.arrival){horizon();return}
    setCamera((cam+1)%3)
  }
  function operate(id){
    if(paused||flight.arrival||flight.result)return
    if(id==='targetButton')document.body.classList.remove('hide')
    if(id==='lamp'){
      view.cabinLight=!view.cabinLight
      audio.click(380,.045)
    }else by(id).click()
  }
  function lens(){
    inputs.endLook()
    if(!view.first)setCamera(1)
    view.optics=!view.optics
  }
  const bind=(id,fn)=>by(id).addEventListener('click',()=>{
    audio.unlock();fn();audio.click();by(id).blur()
  })
  bind('spawnMoon',()=>chooseOrigin('moon'))
  bind('spawnEarth',()=>chooseOrigin('earth'))
  bind('quickRun',board)
  bind('workMenu',board)
  bind('portClose',resume)
  bind('bankCargo',home)
  bind('answerSOS',()=>work(station.sos()))
  bind('quickJob',dispatch)
  bind('jobMenu',dispatch)
  bind('dispatchClose',closeDispatch)
  bind('continueJob',()=>launch(flight.job.index+1))
  legs.forEach((_,i)=>bind('job'+i,()=>launch(i)))
  bind('deckButton',visit)
  bind('evaButton',()=>visit(true))
  bind('departLift',departPort)
  bind('drive',drive)
  function fastPrep(){
    if(paused||!flight.heavy||!flight.helm.preparing||flight.helm.elapsed>=preparation)return
    if(!keys.size||flight.fastPrep)act('fastPrep')
    else act('notify','松开操纵键后再快进')
  }
  bind('fastPrep',fastPrep)
  bind('shipSwap',hangar)
  bind('chooseCraft',hangar)
  bind('leaveHangar',()=>leaveBay(false))
  bind('board',()=>leaveBay(true))
  bind('autoHeading',align)
  bind('matchSpeed',matchSpeed)
  bind('brakeKey',matchSpeed)
  bind('autopilot',autopilot)
  bind('warp',warp)
  const slider=by('warpSlider')
  slider.addEventListener('input',()=>warp(cruiseRates[slider.valueAsNumber]))
  slider.addEventListener('pointerup',()=>slider.blur())
  slider.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.code))e.stopPropagation()
  })
  bind('gateNotice',channel.open)
  bind('facilityMenu',()=>nav.open('facilities'))
  bind('damping',damping)
  bind('powerLimit',()=>throttle(flight.helm.index===0?'max':-1))
  bind('ringView',horizon)
  bind('retryRing',retry)
  bind('forecastButton',predict)
  bind('trackButton',track.toggle)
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
  bind('again',()=>restart())
  bind('instructions',()=>show('help'))
  bind('layout',()=>{inputs.switchLayout();show(overlay)})
  bind('how',()=>show('help'))
  for(const el of document.querySelectorAll('[data-mark]')){
    el.addEventListener('click',()=>{audio.unlock();mark(el.dataset.mark);el.blur()})
  }
  function press(key){
    if(flight.arrival||flight.result)return
    keys.add(key)
    if(axes.has(key)||key===(flight.heavy?'Enter':'Space')||flight.heavy&&lift.has(key))flight.started=true
  }
  window.addEventListener('keydown',e=>{
    if(overlay==='transit')return transit.down(e)
    if(overlay==='gate')return channel.key(e)
    if(overlay==='outpost'||overlay==='workload'){
      if(e.code==='Tab'||e.altKey||e.metaKey||e.ctrlKey)return
      if(overlay==='outpost'&&(e.code==='Enter'||e.code==='Space')&&document.activeElement?.closest('#outpost button'))return
      e.preventDefault()
      if(e.repeat||loadingJob)return
      if(e.code==='Escape'||e.code==='Digit7')resume()
      if(/^Digit[123]$/.test(e.code))work(station.offer(Number(e.code.at(-1))-1))
      return
    }
    if(overlay==='dispatch'){
      if(e.code==='Tab'||e.metaKey||e.ctrlKey||e.altKey)return
      if((e.code==='Enter'||e.code==='Space')&&document.activeElement?.closest('#dispatch button'))return
      e.preventDefault()
      if(e.repeat||loadingJob)return
      if(e.code==='Escape'||e.code==='Digit6')closeDispatch()
      else if(e.code==='Enter')launch(rescue.next())
      else if(/^Digit[123]$/.test(e.code))launch(Number(e.code.at(-1))-1)
      return
    }
    if(flight.result==='jobDone'&&overlay==='result'&&e.code==='Enter'&&document.activeElement?.tagName!=='BUTTON'){
      e.preventDefault()
      if(!e.repeat){
        if(flight.job.contract)home()
        else if(flight.job.index<legs.length-1)launch(flight.job.index+1)
        else restart()
      }
      return
    }
    if(overlay==='walk'){
      if(e.code==='KeyM'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey){switchAudio();return}
      if(!e.metaKey&&!e.altKey&&!e.ctrlKey)tour.down(e)
      return
    }
    if(e.code==='F4'&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&flight.heavy){
      e.preventDefault()
      if(!e.repeat)visit()
      return
    }
    if(inputs.locked()){
      if(e.code==='Escape'){e.preventDefault();inputs.clear();return}
      if(e.code==='AltLeft'||e.code==='AltRight'){
        e.preventDefault()
        if(!e.repeat)inputs.freeLook(true)
        return
      }
      if(e.code==='Tab'){e.preventDefault();inputs.clear();return}
    }
    if(e.metaKey||e.altKey&&!inputs.locked()||e.code==='Tab')return
    if(e.ctrlKey&&(!flight.heavy||paused||!axes.has(e.code)&&!lift.has(e.code)&&e.code!=='KeyZ'&&e.code!=='Space'))return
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
    if(!command.has(e.code)||e.code==='F3'&&(!view.first||view.optics||paused))return
    if(e.code==='Enter'&&(paused||flight.result))return
    if((e.code==='Space'||e.code==='Enter')&&document.activeElement?.tagName==='BUTTON')return
    e.preventDefault()
    if(e.repeat)return
    audio.unlock()
    if(e.code==='KeyM'){switchAudio();return}
    if(e.code==='KeyR'){retry();return}
    if(e.code==='Digit6'){dispatch();return}
    if(e.code==='Digit7'){board();return}
    if(flight.job&&['KeyN','KeyJ','KeyO'].includes(e.code))return
    if(e.code==='KeyN'){nav.open();return}
    if(!paused&&e.code==='Home'){chooseOrigin('earth');return}
    if(!paused&&e.code==='End'){chooseOrigin('moon');return}
    if(e.code==='KeyJ'){archive.open();return}
    if(e.code==='Escape'&&hud.closeMenu())return
    if(e.code==='Escape'&&flight.result==='docked'){closeTerminal();return}
    if(e.code==='Escape'||e.code==='KeyP'){pause();return}
    if(e.code==='KeyI'&&!flight.result){overlay==='help'?resume():show('help');return}
    if(flight.moored&&!paused&&e.code==='KeyS'){departPort();return}
    if(e.code==='KeyB'&&flight.landed&&!paused){visit(true);return}
    if(e.code==='KeyB'&&(!paused||overlay==='pause'||flight.result==='docked')){hangar();return}
    if(paused||flight.arrival)return
    if(e.code==='Space'){matchSpeed();return}
    if(e.code==='Digit0'||e.code==='Numpad0'){align();return}
    if(e.code==='KeyY'){damping();return}
    if(e.code==='BracketLeft'||e.code==='BracketRight'){throttle(e.code==='BracketLeft'?-1:1);return}
    if(e.code==='KeyX'){drive();return}
    if(e.code==='Digit9'||e.code==='Numpad9'){autopilot();return}
    if(e.code==='Digit8'||e.code==='Numpad8'){flight.autopilot?warp():fastPrep();return}
    if(e.code==='KeyO'){predict();return}
    if(e.code==='Digit4'&&flight.body==='earth'){mark('moon');return}
    if(e.code==='KeyG'&&channel.available()){channel.open();return}
    if(marks[e.code]){mark(marks[e.code]);return}
    if(e.code==='KeyC'){camera();return}
    if(e.code==='KeyL'){lens();return}
    if(e.code==='KeyV'){horizon();return}
    if(e.code==='Digit5'){track.toggle();return}
    if(e.code==='F2'){hud.toggleDetails();return}
    if(e.code==='F3'){operate('lamp');return}
    if(e.code==='KeyH'){hud.closeMenu();document.body.classList.toggle('hide');return}
    inputs.down(e.code)
  })
  window.addEventListener('keyup',e=>{
    if(overlay==='transit')return transit.up(e.code)
    if((e.code==='AltLeft'||e.code==='AltRight')&&inputs.locked()){e.preventDefault();inputs.freeLook(false)}
    tour.up(e.code)
    inputs.up(e.code)
  })
  function loseFocus(){
    if(overlay==='transit'){transit.suspend();return}
    tour.clear()
    inputs.clear()
    if(overlay==='walk'&&tour.pose.outside)tour.suspend()
    else if(flight.started&&!flight.result&&!paused)show('pause')
    audio.update(0,true)
  }
  window.addEventListener('blur',loseFocus)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      loseFocus()
      if(!paused)physics.stop()
    }else if(!paused){
      last=performance.now()
      physics.begin(last)
    }
  })
  window.addEventListener('resize',()=>dirty=true)
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(!paused)show('pause')})
  canvas.addEventListener('webglcontextrestored',()=>dirty=true)
  let lastReport=-Infinity
  function metrics(now){
    if(now-lastReport<750)return
    lastReport=now
    const {ships,ports}=world.residency
    const {textures,geometries}=world.renderer.info.memory
    const {backend,ticks,backlog}=physics.stats
    const fps=budget.fps?Math.round(budget.fps)+' FPS':'WebGL 2'
    const status=by('runtime')
    status.textContent=fps+'　'+Math.round(budget.scale*100)+'%　'+(backend==='worker'?'独立':'本地')+'物理 120 Hz'
    Object.assign(status.dataset,{ships,ports,textures,geometries,ticks,backlog})
  }
  async function tick(){
    const now=performance.now()
    const interval=last?(now-last)/1000:0
    const elapsed=clamp(interval,0,.25)
    last=now
    if(!paused){
      sceneTime+=elapsed
      const records=book.entries.size,phase=flight.survey.phase
      const before=flight.helm.elapsed,shed=flight.shed.length
      const previous=flight.transits,berthed=!!flight.moored
      if(!await physics.frame(now,track.active&&overlay!=='walk')){requestAnimationFrame(tick);return}
      inputs.syncCruise()
      if(previous!==flight.transits)inputs.clear()
      if(flight.result&&overlay==='walk')tour.exit()
      if(shed<flight.shed.length&&!flight.impact)audio.tear(flight.shed.length)
      if(flight.heavy&&view.first&&!view.optics&&before<15&&flight.helm.elapsed>=15)audio.latch()
      const fieldAudio=flight.heavy&&!paused&&!document.hidden&&!flight.result
      audio.driveAlarm(fieldAudio?flight.helm.finalSeconds:0)
      if(fieldAudio&&flight.cruise&&before<preparation+countdown)audio.click(1240,.32)
      if(flight.deep&&!flight.arrival&&(flight.mark==='axis'||flight.mark==='relay')){
        const radio=flight.survey
        if(radio.phase<phase)audio.radio(false)
        if(phase<echoDelay&&radio.phase>=echoDelay&&radio.returned)audio.radio(true)
      }
      if(book.entries.size>records&&flight.mark!=='axis')audio.click(1180,.22)
      const region=flight.arrival>0?'passage':flight.body
      if(document.body.dataset.region!==region)document.body.dataset.region=region
      const motion=world.feel.update(flight,elapsed)
      by('strain').style.opacity=view.first&&!view.optics&&!flight.unattended?motion.edge.toFixed(3):'0'
      audio.update(flight.power,document.hidden||paused||tour.pose.outside,flight.passageTime,
        flight.modern?flight.helm.torque.length():0,flight.modern&&flight.cruise,flight.air?.buffet||0,flight.wreckTime,
        flight.helm.recovery?42:flight.heavy&&view.first&&!view.optics&&!flight.result?flight.helm.elapsed:0,motion,
        !document.hidden&&tour.pose.outside?tour.pose:null)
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
        audio.click(flight.result==='docked'||flight.result==='jobDone'?1200:145,.41)
        if(flight.result==='docked')enterPassage('tian')
        else show('result')
        dirty=true
      }
      if(!berthed&&flight.moored&&!flight.result)enterPassage('port')
      if(sceneTime>3&&budget.sample(interval))world.resolution(budget.scale)
    }
    if(overlay==='transit'){
      transit.update(elapsed)
    }else if(overlay==='walk'){
      tour.update(elapsed,duration(flight.time))
      world.draw(sceneTime,null,null,flight.helm.recovery||overlay!=='walk'?null:tour.pose)
    }else if(overlay==='forecast'){
      forecast.draw(elapsed,dirty)
      dirty=false
    }else if(overlay==='bay'){
      inspection.yaw+=elapsed*.115
      world.draw(sceneTime,null,inspection)
    }else if(!paused||dirty){
      launchOptions()
      const target=world.draw(sceneTime)
      const correction=track.update(physics.plot)
      if(!flight.impact){rescue.update();station.update();hud.update(target,keys,correction);channel.update()}
      else if(!paused){
        const {rate,fragments}=flight.impact
        const loss=flight.result==='entryBreakup'?flight.world.name+'入气解体　·　'+flight.impact.cause:outcomes[flight.result][0]
        const playback=rate<.999?'慢放 1∶'+Number((1/rate).toPrecision(2)):'实时'
        by('replay').textContent=coarse?loss+'　/　'+fragments+' 碎片':loss+'　/　'+fragments+' 碎片　·　'+playback+'　 Esc 跳过'
      }
      dirty=false
    }
    metrics(now)
    persist()
    requestAnimationFrame(tick)
  }
  physics.begin(performance.now())
  await tick()
  document.body.dataset.ready='1'
  setTimeout(()=>by('splash').hidden=true,600)
}
start().catch(err=>{
  console.error(err)
  by('loadBar').hidden=true
  by('splash').querySelector('span').textContent='无法启动 3D 渲染。请用启用了硬件加速的新版 Chrome 或 Edge 打开。'
})

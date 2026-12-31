import {switchPrimary,primaryPhase} from './gate-switch.js'
import {seleneNear,linkProgress,tuneGate,switchTime,gateSite} from './selene.js'
import {worlds,routes} from './system.js'

const by=id=>document.getElementById(id)
const write=(el,str)=>{if(el.textContent!==str)el.textContent=str}
const names={mercury:'MERCURY',venus:'VENUS',earth:'EARTH',mars:'MARS',jupiter:'JUPITER',saturn:'SATURN',
  uranus:'URANUS',neptune:'NEPTUNE',hole:'R–17'}
// Only the marked local gate answers G. A first press on another target
// still marks the approach. SELENE has its own radio near the Moon.
export function gateSignal(f){
  if(f.solar||f.preview||f.arrival||f.result||f.job||f.unattended||f.moored||f.field>0)return null
  const target=f.mark==='gate'
  const delta=f.gate.clone().sub(f.p)
  const distance=delta.length()
  if(distance>f.aperture*(target?12:4))return null
  if(!target){
    const velocity=f.low?f.v.clone().sub(f.port.v):f.v
    if(delta.dot(velocity)<=0)return null
  }
  return {target,distance}
}

export function gateConsole(f,world,audio,pause,resume,navigate){
  const panel=by('gateConsole'),notice=by('gateNotice'),apply=by('gateApply'),list=by('gateList')
  const status=by('gateRule'),flash=by('gateSwitch'),meter=by('gateMeter')
  let selected,busy=false,session=0,stage=-1,lastAddress
  let lunar=false,active,settings,rows
  const gateKey=by('gateButton').querySelector('i')
  const local=document.createElement('button')
  local.hidden=true
  local.id='localGateNotice'
  local.setAttribute('aria-controls','gateConsole')
  local.setAttribute('aria-keyshortcuts','G')
  local.innerHTML='<span><small>附近设备　/　星际通航署</small><b></b></span><span><kbd></kbd><span></span></span>'
  const title=local.querySelector('b'),shortcut=local.querySelector('kbd'),action=local.lastChild.lastChild
  const localMeter=document.createElement('i')
  localMeter.hidden=true
  local.append(localMeter)
  local.onclick=()=>{
    local.blur()
    if(local.hidden)return
    if(f.mark==='gate')open()
    else navigate()
  }
  notice.after(local)
  function row(w){
    const button=document.createElement('button')
    button.dataset.link=w.id
    for(const [tag,label] of [['small','0'+w.index],['b',w.name],['span',names[w.id]],['i','']]){
      const el=document.createElement(tag)
      el.textContent=label
      button.append(el)
    }
    button.onclick=()=>{if(!busy){select(w);audio.click(680,.07)}}
    list.append(button)
    return button
  }
  function select(w){
    selected=w
    for(const [i,row] of rows.entries()){
      row.setAttribute('aria-pressed',String(settings[i]===w))
      const connected=settings[i].id===active
      row.classList.toggle('live',connected)
      row.lastChild.setAttribute('aria-label',connected?'已接通':'')
    }
    const same=active===w.id
    apply.disabled=same
    write(apply.firstElementChild,same?'已接通　'+w.name:'切换连接　/　'+w.name)
    write(status,same?'选择另一处节点以切换通道。':'切换需 '+switchTime+' 秒，通道重开后手动穿越。')
  }
  function available(){
    if(f.result||f.unattended||f.job||f.seleneNext||f.gateSwitch)return false
    return !!seleneNear(f)||!!gateSignal(f)?.target
  }
  function open(){
    if(!available())return
    const near=seleneNear(f)
    lunar=!!near
    active=lunar?f.seleneLink:f.destination
    settings=routes.filter(w=>w.id!==(lunar?'earth':f.body))
    list.replaceChildren()
    rows=settings.map(row)
    pause()
    panel.hidden=false
    write(by('gateChannel').querySelector('small'),lunar?'LGA–01　/　SELENE':f.world.code+'　/　'+names[f.body])
    by('gateAltitude').parentNode.firstChild.nodeValue=lunar?'月轨高度 ':'本地节点 '
    write(by('gateAltitude'),lunar?gateSite.altitude/1000+' km':f.world.name)
    write(by('gateSize'),lunar?(2*gateSite.opening/1000).toFixed(1)+' km':(2*f.aperture).toFixed(1)+' m')
    const current=!lunar&&f.lowLink?'土星近环港':worlds[active].name
    write(by('gateNow'),current+'　/　'+names[active])
    write(by('gateDist'),(f.p.distanceTo(near?.p??f.gate)/1000).toFixed(2)+' km')
    select(worlds[active])
    panel.focus({preventScroll:true})
    audio.click(930,.18)
  }
  function close(){
    session++
    busy=false
    panel.hidden=true
    resume()
  }
  async function commit(){
    if(busy||apply.disabled||panel.hidden)return
    const current=++session
    busy=true
    apply.disabled=true
    write(status,'正在同步远端信标…')
    try{
      await world.load(selected.id)
      if(current!==session)return
      // Paused, as on the navigation chart. Resume seeds both physics
      // backends from the same channel and switch epoch.
      if(!(lunar?tuneGate(f,selected.id):switchPrimary(f,selected.id)))throw Error('radio')
      close()
    }catch{
      if(current!==session)return
      busy=apply.disabled=false
      write(status,'未收到远端应答。原连接已保留，可重试。')
    }
  }
  function key(e){
    if(e.altKey||e.metaKey||e.ctrlKey)return
    const code=e.code
    if(code==='Tab'){
      const focus=[by('gateClose'),...rows,...(apply.disabled?[]:[apply])]
      const from=focus.indexOf(document.activeElement)
      focus[(from+(e.shiftKey?-1:1)+focus.length)%focus.length].focus()
      e.preventDefault()
      return
    }
    if((code==='Space'||code==='Enter'&&e.target===by('gateClose'))&&e.target.tagName==='BUTTON')return
    e.preventDefault()
    if(e.repeat)return
    if(code==='Escape'||code==='KeyG')return close()
    if(busy)return
    if(code==='Enter'||code==='NumpadEnter')return commit()
    const digit=/^(Digit|Numpad)[1-9]$/.test(code)?Number(code.at(-1)):0
    const offset={ArrowUp:-2,ArrowDown:2,ArrowLeft:-1,ArrowRight:1}[code]
    const w=offset?settings[(settings.indexOf(selected)+offset+settings.length)%settings.length]:
      settings.find(a=>a.index===digit)
    if(!w)return
    select(w)
    rows[settings.indexOf(w)].focus({preventScroll:true})
    audio.click(670,.052)
  }
  by('gateClose').onclick=close
  apply.onclick=commit
  function update(){
    const next=f.seleneNext
    const visible=!f.job&&!f.result&&!f.unattended&&!!seleneNear(f)
    const signal=visible?null:gateSignal(f)
    const phase=visible?linkProgress(f):primaryPhase(f)
    const step=phase<0?0:phase<.455?1:phase<.545?2:3
    const progress=['','通道收束','奇点','通道展开'][step]
    if((signal||visible)&&stage!==step&&(step||stage>0))
      audio.click([1100,390,95,610][step],step===2?.29:.16)
    local.hidden=!signal
    if(signal){
      const {target,distance}=signal
      const range=distance>=1000?(distance/1000).toFixed(2)+' km':Math.round(distance)+' m'
      const dest=f.lowLink?'土星近环港':worlds[f.destination].name
      write(title,'星门 → '+dest+'　'+range)
      local.disabled=!!step
      localMeter.hidden=!step
      if(step)localMeter.style.transform='scaleX('+phase+')'
      shortcut.hidden=!!step
      write(shortcut,'G')
      write(action,step?progress:target?'连接':'标记')
    }
    notice.hidden=!visible
    gateKey.hidden=visible
    if(!visible){stage=signal?step:-1;lastAddress=null;return}
    if(stage!==step||lastAddress!==f.seleneLink){
      lastAddress=f.seleneLink
      stage=step
      notice.disabled=!!next
      flash.hidden=meter.hidden=!next
      by('gateConnect').hidden=!!next
      write(notice.querySelector('b'),next?'SELENE　/　'+worlds[next].name:'星门　SELENE　/　'+worlds[f.seleneLink].name)
      if(next)write(flash,progress)
    }
    if(next)meter.style.transform='scaleX('+phase+')'
  }
  return {update,key,open,available}
}

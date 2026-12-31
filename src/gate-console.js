import {seleneNear,linkProgress,tuneGate,switchTime,gateSite} from './selene.js'
import {worlds,routes} from './system.js'

const by=id=>document.getElementById(id)
const write=(el,str)=>{if(el.textContent!==str)el.textContent=str}
const names={mercury:'MERCURY',venus:'VENUS',mars:'MARS',jupiter:'JUPITER',saturn:'SATURN',
  uranus:'URANUS',neptune:'NEPTUNE',hole:'R–17'}
const settings=routes.filter(w=>w.id!=='earth')
export function gateConsole(f,world,audio,pause,resume){
  const panel=by('gateConsole'),notice=by('gateNotice'),apply=by('gateApply'),list=by('gateList')
  const status=by('gateRule'),flash=by('gateSwitch'),meter=by('gateMeter')
  let selected,busy=false,session=0,stage=-1,lastAddress
  const gateKey=by('gateButton').querySelector('i')
  write(by('gateSize'),(2*gateSite.opening/1000).toFixed(1)+' km')
  write(by('gateAltitude'),gateSite.altitude/1000+' km')
  const rows=settings.map(w=>{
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
  })
  function select(w){
    selected=w
    for(const [i,row] of rows.entries()){
      row.setAttribute('aria-pressed',String(settings[i]===w))
      const active=settings[i].id===f.seleneLink
      row.classList.toggle('live',active)
      row.lastChild.setAttribute('aria-label',active?'已接通':'')
    }
    const same=f.seleneLink===w.id
    apply.disabled=same
    write(apply.firstElementChild,same?'已接通　'+w.name:'切换连接　/　'+w.name)
    write(status,same?'选择另一处节点以切换通道。':'切换需 '+switchTime+' 秒，通道重开后手动穿越。')
  }
  function open(){
    const near=seleneNear(f)
    if(!near||f.result||f.unattended||f.job||f.seleneNext)return
    pause()
    panel.hidden=false
    write(by('gateNow'),worlds[f.seleneLink].name+'　/　'+names[f.seleneLink])
    write(by('gateDist'),(f.p.distanceTo(near.p)/1000).toFixed(1)+' km')
    select(worlds[f.seleneLink])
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
      if(!tuneGate(f,selected.id))throw Error('radio')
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
    notice.hidden=!visible
    gateKey.hidden=visible
    if(!visible){stage=-1;return}
    const phase=linkProgress(f)
    const step=phase<0?0:phase<.455?1:phase<.545?2:3
    if(stage!==step||lastAddress!==f.seleneLink){
      lastAddress=f.seleneLink
      if(step||stage>0)audio.click([1100,390,95,610][step],step===2?.29:.16)
      stage=step
      notice.disabled=!!next
      flash.hidden=meter.hidden=!next
      by('gateConnect').hidden=!!next
      write(notice.querySelector('b'),next?'SELENE　/　'+worlds[next].name:'星门　SELENE　/　'+worlds[f.seleneLink].name)
      if(next)write(flash,['','通道收束','奇点','通道展开'][step])
    }
    if(next)meter.style.transform='scaleX('+phase+')'
  }
  return {update,key,open}
}

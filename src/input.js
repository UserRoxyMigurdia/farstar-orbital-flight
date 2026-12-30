const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))

// Keep each finger and the keyboard independent. A release only clears the
// command if no other input source is still holding it.
export function flightInputs({canvas,world,keys,press,unlock,heavy,paused,canMark,mark,steer,external,resetView}){
  const {view}=world
  const held=new Map(),pointers=new Map()
  const buttons=[...document.querySelectorAll('#touch [data-key]')]
  const pad=document.getElementById('pad'),toggle=document.getElementById('padMode')
  let turning=false
  const lift={KeyE:'ShiftLeft',KeyQ:'ControlLeft'}
  const slide={KeyA:'KeyQ',KeyD:'KeyE'}
  const command=el=>{
    const key=el.dataset.key
    if(heavy()&&el.dataset.turn)return turning?slide[key]||el.dataset.turn:lift[key]||key
    return turning&&el.dataset.turn||key
  }
  const labels=buttons.filter(el=>el.dataset.turn).map(el=>[el,el.textContent])
  const padKey=key=>command(labels.find(([el])=>el.dataset.key===key)[0])
  function refresh(){
    for(const [el,label] of labels){
      const k=el.dataset.key
      el.textContent=heavy()&&slide[k]?(turning?label:el.dataset.label):turning?el.dataset.label:label
    }
    toggle.textContent=heavy()?(turning?'航行':'侧移'):turning?'平移':'转向'
    toggle.setAttribute('aria-pressed',String(turning))
    document.querySelector('#throttle [data-key="ShiftLeft"]').textContent=heavy()?'上升':'加力'
  }
  function syncHull(){
    document.body.classList.toggle('heavy',heavy())
    turning=false
    refresh()
  }
  syncHull()
  function hold(source,codes){
    if(codes)held.set(source,codes)
    else held.delete(source)
    const active=new Set([...held.values()].flat())
    for(const code of keys)if(!active.has(code))keys.delete(code)
    for(const code of active)if(!keys.has(code))press(code)
    for(const el of buttons)el.classList.toggle('active',keys.has(command(el)))
  }
  function clear(){
    pointers.clear();held.clear();keys.clear()
    canvas.style.cursor=''
    for(const el of buttons)el.classList.remove('active')
  }
  toggle.addEventListener('click',()=>{
    if(paused())return
    // Switching modes with another thumb held must not start an unwanted burn.
    for(const [id,codes] of held)if(typeof id==='number'&&codes.some(c=>labels.some(([el])=>command(el)===c)))hold(id)
    turning=!turning
    refresh()
    toggle.blur()
  })
  for(const el of buttons){
    el.addEventListener('pointerdown',e=>{
      if(paused()||e.button!==0)return
      e.preventDefault()
      unlock()
      el.setPointerCapture(e.pointerId)
      hold(e.pointerId,[command(el)])
    })
    if(el.dataset.turn)el.addEventListener('pointermove',e=>{
      if(!held.has(e.pointerId)||paused())return
      // A single thumb can steer diagonally. The other thumb remains free
      // to operate the main engine or reverse jets at the same time.
      const b=pad.getBoundingClientRect()
      const dx=(e.clientX-b.left)/b.width-.5,dy=(e.clientY-b.top)/b.height-.5
      const codes=[]
      if(Math.abs(dx)>.15)codes.push(padKey(dx<0?'KeyA':'KeyD'))
      if(Math.abs(dy)>.15)codes.push(padKey(dy<0?'KeyE':'KeyQ'))
      // Keep tracking this pointer even if it passes through the neutral zone.
      hold(e.pointerId,codes)
    })
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      el.addEventListener(event,e=>{if(held.has(e.pointerId))hold(e.pointerId)})
    }
  }
  const zoom=ratio=>{if(!view.limb)external();view.zoom=clamp(view.zoom*ratio,.61,2.7)}
  const pick=(x,y)=>world.pickContact(x,y)||(world.pointsAtGate(x,y)?'gate':0)
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('pointerdown',e=>{
    if(paused()||pointers.size>=2)return
    unlock()
    canvas.setPointerCapture(e.pointerId)
    const x=e.clientX,y=e.clientY
    const selected=!pointers.size&&e.button===0&&canMark()&&pick(x,y)
    for(const other of pointers.values())other.selected=0
    pointers.set(e.pointerId,{x,y,selected,aim:e.button===2||view.first})
  })
  canvas.addEventListener('pointermove',e=>{
    const point=pointers.get(e.pointerId)
    if(!point){
      if(!pointers.size&&e.pointerType==='mouse'){
        canvas.style.cursor=!paused()&&canMark()&&pick(e.clientX,e.clientY)?'pointer':''
      }
      return
    }
    const dx=e.clientX-point.x,dy=e.clientY-point.y
    if(paused()||(!dx&&!dy)||(point.selected&&Math.hypot(dx,dy)<6))return
    point.selected=0
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==point)
      const before=Math.hypot(point.x-other.x,point.y-other.y)
      const after=Math.hypot(e.clientX-other.x,e.clientY-other.y)
      if(before>4&&after>4)zoom(before/after)
    }else if(point.aim){
      steer(dx,-dy)
    }else{
      external()
      view.yaw-=dx*.006
      view.pitch=clamp(view.pitch+dy*.006,-1.25,1.52)
    }
    point.x=e.clientX;point.y=e.clientY
  })
  canvas.addEventListener('pointerup',e=>{
    const point=pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if(!paused()&&point?.selected&&canMark()&&Math.hypot(e.clientX-point.x,e.clientY-point.y)<6){
      mark(point.selected)
    }
  })
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>pointers.delete(e.pointerId))
  canvas.addEventListener('dblclick',()=>{if(!paused()&&canMark())resetView()})
  canvas.addEventListener('wheel',e=>{
    if(!paused()&&!view.first)zoom(Math.exp(e.deltaY*.00085))
  },{passive:true})
  return {syncHull,clear,down:code=>hold(code,[code]),up:code=>{if(held.has(code))hold(code)}}
}

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))

// Simulation uses a single set of command codes. Translate the optional
// legacy layout at the keyboard boundary. It must never affect touch input.
const legacyHeavy={KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyQ:'KeyA',KeyE:'KeyD'}
const preference='farstar.heavy.layout'
export const heavyKey=(code,classic)=>classic?legacyHeavy[code]??code:code

// Keep each finger and the keyboard independent. A release only clears the
// command if no other input source is still holding it.
export function flightInputs({canvas,world,keys,press,changed=()=>{},unlock,heavy,paused,cruising,canMark,mark,steer,external,resetView,engage,notify,operate}){
  const {view}=world
  const held=new Map(),pointers=new Map()
  const buttons=[...document.querySelectorAll('#touch [data-key]')]
  const pad=document.getElementById('pad'),toggle=document.getElementById('padMode')
  let turning=false
  const lift={KeyE:'ShiftLeft',KeyQ:'ControlLeft'}
  const slide={KeyA:'ArrowLeft',KeyD:'ArrowRight'}
  let classic=false
  try{classic=localStorage.getItem(preference)==='classic'}catch{}
  const mouseFlight=()=>heavy()&&!classic
  const command=el=>{
    const key=el.dataset.key
    if(heavy()){
      if(el.dataset.turn)return turning?(slide[key]?key:el.dataset.turn):(lift[key]||slide[key])
      if(key==='Space')return 'Enter'
    }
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
    document.body.classList.toggle('classic',classic&&heavy())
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
    const update=active.size!==keys.size||[...active].some(code=>!keys.has(code))
    for(const code of keys)if(!active.has(code))keys.delete(code)
    for(const code of active)if(!keys.has(code))press(code)
    if(update)changed()
    for(const el of buttons)el.classList.toggle('active',keys.has(command(el)))
  }
  const locked=()=>document.pointerLockElement===canvas
  let looking=null,engaged=false,requesting=null,cruiseLook=false
  const aimButton='lockedAction'
  const lookButton=document.getElementById('touchLook')
  function head(on){
    cruiseLook=false
    view.headLook=!!(on&&view.first&&!view.optics&&!looking&&!paused()&&canMark())
    if(!view.headLook)view.headYaw=view.headPitch=0
    lookButton.setAttribute('aria-pressed',String(view.headLook))
  }
  function glance(dx,dy){
    const limit=heavy()?Math.PI:1.62
    view.headYaw=clamp(view.headYaw-dx*.0048,-limit,limit)
    view.headPitch=clamp(view.headPitch-dy*.0048,-1.03,.96)
  }
  lookButton.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    e.preventDefault()
    head(!view.headLook)
  })
  lookButton.addEventListener('click',e=>{if(!e.detail)head(!view.headLook)})
  function endLook(){
    head(false)
    if(!looking)return
    Object.assign(view,looking)
    looking=null
    document.body.classList.remove('freeLook')
  }
  function release(){
    requesting=null
    endLook()
    if(locked())document.exitPointerLock()
    engaged=false
    document.body.classList.remove('piloting')
    if(held.has(aimButton))hold(aimButton)
  }
  // A single tap can take over from an ongoing burn, including a touch
  // hold. Keep the pointer lock and the pilot's current view.
  function releaseThrust(isThrust){
    for(const [source,codes] of held){
      const remaining=codes.filter(code=>!isThrust(code))
      if(remaining.length)held.set(source,remaining)
      else held.delete(source)
    }
    hold(null)
  }
  function clear(){
    release()
    pointers.clear();held.clear()
    if(keys.size){keys.clear();changed()}
    canvas.title='';canvas.style.cursor=''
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
  function lockFailed(){
    if(!requesting)return
    const {selected}=requesting
    requesting=null
    if(cruising()&&!paused()&&canMark()){
      engage()
      notify('巡航保持　拖动画面环视')
      return
    }
    if(selected&&!paused()&&canMark())mark(selected)
    notify('鼠标未捕获　按住右键拖动操舵')
  }
  function capture(selected){
    if(requesting||locked())return
    requesting={selected}
    if(!canvas.requestPointerLock){lockFailed();return}
    try{canvas.requestPointerLock()?.catch(lockFailed)}catch{lockFailed()}
  }
  document.addEventListener('pointerlockerror',lockFailed)
  document.addEventListener('pointerlockchange',()=>{
    if(!locked()){
      if(engaged)clear()
      return
    }
    if(!requesting||!mouseFlight()||paused()||!canMark()){release();return}
    requesting=null
    engaged=true
    pointers.clear()
    document.body.classList.add('piloting')
    engage()
    notify(cruising()?'巡航保持　移动环视　中键回正　9 接管':'中键转头　Alt 舱外　Esc 释放')
  })
  function pan(dx,dy){
    view.yaw-=dx*.006
    view.pitch=clamp(view.pitch+dy*.006,-1.25,1.52)
  }
  // A pointer-lock delta can arrive immediately after entering the cockpit.
  // While guidance owns the helm, keep all view gestures out of the solver.
  function syncCruise(){
    if(cruiseLook&&!cruising())head(false)
  }
  function aim(dx,dy){
    syncCruise()
    if(view.headLook)return glance(dx,dy)
    if(!cruising())return steer(dx,-dy)
    if(!view.first){
      external()
      return pan(dx,dy)
    }
    if(!view.optics&&canMark()){
      head(true)
      cruiseLook=true
      glance(dx,dy)
    }
  }
  function freeLook(on){
    if(!on){endLook();return}
    if(!locked()||looking||paused())return
    head(false)
    looking={first:view.first,follow:view.follow,limb:view.limb,pitch:view.pitch,yaw:view.yaw,zoom:view.zoom,optics:view.optics,drag:view.drag}
    if(view.first||view.limb)Object.assign(view,{pitch:.092,yaw:0,zoom:.95})
    Object.assign(view,{first:false,limb:false,follow:false,optics:false,drag:true})
    document.body.classList.add('freeLook')
  }
  document.addEventListener('mousemove',e=>{
    if(!locked()||!engaged||paused()||!canMark())return
    const dx=e.movementX,dy=e.movementY
    if(!dx&&!dy)return
    if(looking)pan(dx,dy)
    else aim(dx,dy)
  })
  document.addEventListener('mousedown',e=>{
    if(!locked()||!engaged||paused()||!canMark())return
    if(e.button===1){e.preventDefault();head(true);return}
    if(view.headLook)return
    if(e.button===0){
      const target=pick(innerWidth/2,innerHeight/2)
      if(target)mark(target)
      else notify('准星内无可标记目标')
    }else if(e.button===2&&!cruising())hold(aimButton,['Enter'])
  })
  document.addEventListener('mouseup',e=>{
    if(e.button===1)head(false)
    if(e.button===2&&held.has(aimButton))hold(aimButton)
  })
  const zoom=ratio=>{if(!view.limb)external();view.zoom=clamp(view.zoom*ratio,.61,2.7)}
  const pick=(x,y)=>world.pickContact(x,y)||(world.pointsAtGate(x,y)?'gate':0)
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('pointerdown',e=>{
    if(locked()||paused()||pointers.size>=2)return
    unlock()
    canvas.setPointerCapture(e.pointerId)
    const x=e.clientX,y=e.clientY
    if(e.button===1&&view.first&&!view.optics){e.preventDefault();head(true)}
    const tap=!pointers.size&&e.button===0&&canMark()&&!view.headLook
    const control=tap&&world.cabinControl(x,y)
    const selected=tap&&!control&&pick(x,y)
    for(const other of pointers.values()){other.selected=0;other.control='';other.dragged=true}
    pointers.set(e.pointerId,{x,y,startX:x,startY:y,control,selected,aim:e.button===2||view.first,
      middle:e.button===1,glance:view.headLook,dragged:pointers.size>0})
  })
  canvas.addEventListener('pointermove',e=>{
    const point=pointers.get(e.pointerId)
    if(!point){
      if(!locked()&&!pointers.size&&e.pointerType==='mouse'){
        const id=world.cabinControl(e.clientX,e.clientY)
        canvas.title=({lamp:'舱内工作灯 (F3)',powerLimit:'调整推力档',damping:'角速度阻尼 (Y)',targetButton:'选择目标'})[id]||''
        canvas.style.cursor=!paused()&&canMark()&&(id||pick(e.clientX,e.clientY))?'pointer':''
      }
      return
    }
    const dx=e.clientX-point.x,dy=e.clientY-point.y
    if(paused()||(!dx&&!dy)||((point.selected||point.control)&&Math.hypot(dx,dy)<6))return
    point.selected=0;point.control=''
    if(point.glance){
      if(view.headLook)glance(dx,dy)
      point.x=e.clientX;point.y=e.clientY
      return
    }
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==point)
      const before=Math.hypot(point.x-other.x,point.y-other.y)
      const after=Math.hypot(e.clientX-other.x,e.clientY-other.y)
      if(before>4&&after>4)zoom(before/after)
    }else if(point.aim){
      aim(dx,dy)
    }else{
      external()
      pan(dx,dy)
    }
    if(Math.hypot(e.clientX-point.startX,e.clientY-point.startY)>=6)point.dragged=true
    point.x=e.clientX;point.y=e.clientY
  })
  canvas.addEventListener('pointerup',e=>{
    const point=pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if(point?.middle||cruiseLook&&!locked())head(false)
    if(point?.glance)return
    if(!paused()&&point&&canMark()&&Math.hypot(e.clientX-point.x,e.clientY-point.y)<6){
      if(point.control&&!point.dragged){operate(point.control);return}
      if(mouseFlight()&&e.pointerType==='mouse'&&e.button===0&&!point.dragged)capture(point.selected)
      else if(point.selected&&!point.dragged)mark(point.selected)
    }
  })
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(pointers.get(e.pointerId)?.middle||cruiseLook&&!locked())head(false)
    pointers.delete(e.pointerId)
  })
  canvas.addEventListener('dblclick',e=>{if(!locked()&&!paused()&&canMark()&&!world.cabinControl(e.clientX,e.clientY)&&e.button===0)resetView()})
  canvas.addEventListener('wheel',e=>{
    if(!paused()&&!view.first)zoom(Math.exp(e.deltaY*.00085))
  },{passive:true})
  function switchLayout(){
    clear()
    classic=!classic
    try{localStorage.setItem(preference,classic?'classic':'mouse')}catch{}
    refresh()
  }
  return {syncHull,syncCruise,clear,releaseThrust,locked,release,freeLook,endLook,switchLayout,get classic(){return classic},
    down:code=>hold(code,[heavy()?heavyKey(code,classic):code==='Enter'?'Space':code]),
    up:code=>{if(held.has(code))hold(code)}}

}

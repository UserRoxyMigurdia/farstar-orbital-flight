import {Quaternion} from 'three'
import {V} from './form.js'
import {studio,orientation,dimensions,footprint} from './studio.js'
import {buildModel} from './ships.js'
import {families,branch,roundLabel,decode} from './lineage.js'

const by=id=>document.getElementById(id)
const icons={
  back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',
  arrow:'M3 12h17m-7-7 7 7-7 7',x:'M5 5l14 14M19 5 5 19',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  check:'m4 12 5 5L20 6',reset:'M7 3H3v4M17 3h4v4M3 17v4h4m14-4v4h-4M8 12h8m-4-4v8',
  copy:'M9 8h11v13H9zM5 16H3V3h12v2',
  cube:'M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10',
  download:'M4 15v5h16v-5m-13-5 5 5 5-5M12 3v12'
}
function icon(key){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[key]+'"/></svg>'
}
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
const labels={hero:'推荐',iso:'等轴',front:'正视',side:'侧视',top:'俯视',rear:'尾视'}
const halo=document.body.hasAttribute('data-halo')
const storageKey=halo?'farstar.form-study.halo.v1':'farstar.form-study.v1'
const format=n=>String(n).padStart(2,'0')
function pressed(el,v){el.setAttribute('aria-pressed',String(v))}
const empty=()=>({parents:[],picks:[]})
let journal=halo?[{parents:[],picks:[1]},{parents:[{code:'A02',path:'02'}],picks:[]}]:[empty()]
let round=halo?1:0
try{
  const data=JSON.parse(localStorage.getItem(storageKey))
  if(data?.journal?.[data.round]&&data.journal.every(row=>Array.isArray(row.picks)&&
    row.picks.every(i=>Number.isInteger(i)&&i>=0&&i<10)&&
    row.parents.every(p=>/^([A-Z]+)(0[1-9]|10)$/.test(p.code)&&/^(02R\d|0[1-9]|10)\d*$/.test(p.path)))){
    journal=data.journal
    round=data.round
  }
}catch{}
let locked=false,timer
function announce(text){
  const el=by('message')
  const dialog=document.querySelector('dialog[open]')
  ;(dialog||document.body).append(el)
  el.textContent=text;el.hidden=false
  clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,2650)
}
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify({journal,round}))}
  catch{if(!locked){locked=true;announce('无法写入本地记录，请用「复制选择」保留造型码。')}}
}
const current=()=>journal[round]
const picks=()=>current().picks
const specs=()=>branch(current().parents,round,halo)
const choices=()=>picks().map(i=>models[i])
const allIndices=()=>models.map((_,i)=>i)
const indices=()=>comparing?picks().slice():allIndices()
const keyFor=spec=>spec.path
const title=spec=>families[spec.family][0]
const subtitle=spec=>spec.variant?spec.variant+'型':families[spec.family][1]
let models=specs(),comparing=false,equalSize=false,angle='hero',focus=-1
let draw,failed=false
const cache=new Map()
function model(spec){
  const key=keyFor(spec)
  if(!cache.has(key))cache.set(key,buildModel(spec))
  return cache.get(key)
}
function dispose(){
  for(const ship of cache.values())ship.geometry.dispose()
  cache.clear()
}
function basePreview(s){return !s.variant&&baked[s.family]}
function extent(s){return basePreview(s)?.size||dimensions(model(s))}
function prepare(){
  if(!draw&&!failed)try{draw=studio()}catch(error){
    failed=true
    console.warn(error)
    announce('实时三维需要启用 WebGL 2。目前可查看白模预览、入选和导出。')
  }
  return !!draw
}
function paint(canvas,obj,q,W,H,options={}){
  const result=draw(obj,q,Math.max(1,Math.round(W)),Math.max(1,Math.round(H)),options)
  if(canvas.width!==result.width)canvas.width=result.width
  if(canvas.height!==result.height)canvas.height=result.height
  const ctx=canvas.getContext('2d',{alpha:true})
  ctx.globalCompositeOperation='copy'
  ctx.drawImage(result,0,0)
}
function makeAngles(id,fn){
  const el=by(id)
  for(const [value,name] of Object.entries(labels)){
    const b=document.createElement('button')
    b.dataset.angle=value
    b.innerHTML=(value==='hero'?icon('cube'):'')+name
    b.onclick=()=>fn(value)
    el.append(b)
  }
}
function markAngle(id,value){
  for(const el of by(id).children)pressed(el,el.dataset.angle===value)
}
makeAngles('views',value=>{angle=value;linked.identity();renderGrid()})
makeAngles('poses',value=>setPose(value))

function refresh(){
  const count=picks().length
  pressed(by('all'),!comparing);pressed(by('compare'),comparing)
  by('tally').textContent=String(count)
  by('compare').disabled=by('breed').disabled=by('copyChoice').disabled=!count
  const tray=by('tray')
  tray.replaceChildren()
  by('hint').hidden=!!count
  by('hint').textContent='点舰体查看 3D，点 ＋ 入选。可选择多艘共同衍生。'
  tray.hidden=!count
  if(count){
    const label=document.createElement('span')
    label.textContent=comparing?'拖动同步旋转':'已入选'
    tray.append(label)
    for(const i of picks()){
      const chip=document.createElement('button')
      chip.title='移除 '+models[i].code+' '+title(models[i])
      chip.setAttribute('aria-label',chip.title)
      chip.innerHTML=models[i].code+icon('x')
      chip.onclick=()=>toggle(i)
      tray.append(chip)
    }
  }
  for(const card of by('grid').children){
    const index=Number(card.dataset.index),isPicked=picks().includes(index)
    const button=card.querySelector('.pick')
    card.classList.toggle('picked',isPicked)
    button.title=(isPicked?'取消入选 ':'入选 ')+models[index].code
    button.setAttribute('aria-label',button.title)
    pressed(button,isPicked)
    button.innerHTML='<span>'+icon(isPicked?'check':'plus')+'</span>'
  }
  if(focus>=0){
    const active=picks().includes(focus)
    pressed(by('choose'),active&&!prior)
    by('choose').innerHTML=prior?icon('arrow')+'返回 '+models[focus].code:active?icon('check')+'已入选 · 点击移除':icon('plus')+'加入选择'
  }
}
function toggle(i){
  const before=comparing
  if(picks().includes(i))current().picks=picks().filter(n=>n!==i)
  else picks().push(i)
  if(!picks().length){comparing=false;linked.identity()}
  save()
  if(before)renderGrid()
  else refresh()
}
function changeRound(which){
  if(!journal[which])return
  dispose()
  round=which;models=specs()
  comparing=false;linked.identity();angle='hero';equalSize=false
  const select=by('round')
  select.replaceChildren()
  journal.forEach((row,i)=>{
    const parent=row.parents.length?'  /  源自 '+row.parents.map(p=>p.code).join('、'):'  /  初始白模'
    select.add(new Option(roundLabel(i)+'　 第 '+format(i+1)+' 轮'+parent,String(i)))
  })
  select.selectedIndex=round
  select.disabled=journal.length===1
  by('roundValue').innerHTML='<b>'+roundLabel(round)+'</b>第 '+format(round+1)+' 轮'
  by('earlier').disabled=!round;by('later').disabled=round===journal.length-1
  save();renderGrid()
  window.scrollTo(0,0)
}
by('round').onchange=e=>changeRound(e.target.selectedIndex)
by('earlier').onclick=()=>changeRound(round-1)
by('later').onclick=()=>changeRound(round+1)
by('breed').onclick=()=>{
  if(!picks().length||!prepare())return
  const parents=choices().map(({path,code})=>({path,code}))
  const i=journal.findIndex(row=>JSON.stringify(row.parents)===JSON.stringify(parents))
  if(i>=0){changeRound(i);announce('已返回这组方案的衍生记录');return}
  journal.push({parents,picks:[]})
  changeRound(journal.length-1)
  announce('已按 '+parents.map(item=>item.code).join('、')+' 衍生 10 艘。右上角可回看历史。')
}
by('all').onclick=()=>{comparing=false;linked.identity();renderGrid();window.scrollTo(0,0)}
by('compare').onclick=()=>{
  if(!picks().length)return
  comparing=true;linked.identity()
  if(angle==='hero')angle='iso'
  renderGrid();window.scrollTo(0,0)
}
by('scale').onclick=()=>{equalSize=!equalSize;renderGrid()}

let epoch=0,queue=0
const linked=new Quaternion(),grid=by('grid')
const cards=()=>Array.from(grid.children)
function layout(){
  const n=grid.childElementCount
  const max=innerWidth<=760?2:innerWidth<=1000?3:5
  let cols=Math.min(n,max)
  if(comparing&&n>3&&max>2)cols=Math.min(max,Math.ceil(n/2))
  grid.style.setProperty('--cols',String(cols))
}
function renderGrid(){
  epoch++
  grid.classList.toggle('comparing',comparing)
  grid.replaceChildren()
  pressed(by('scale'),equalSize)
  markAngle('views',angle)
  for(const i of indices()){
    const s=models[i],card=document.createElement('article')
    card.dataset.index=i
    card.className='ship'
    const span=Math.max(...extent(s))
    const ancestor=s.from?'<span class="link">'+icon('back')+s.from+'</span>':''
    card.innerHTML='<button class="inspect" aria-label="查看 '+s.code+' '+title(s)+'">'+
      '<span class="cardtop"><b>'+s.code+'</b><strong>'+title(s)+'</strong>'+ancestor+'</span>'+
      '<span class="thumb"></span><span class="cardbase"><span>'+subtitle(s)+'</span>'+
      '<small title="最大外廓尺寸">'+span.toFixed(1)+' m</small></span></button><button class="pick"></button>'
    const inspect=card.firstChild
    let dragged=false
    if(comparing)attachDrag(inspect,(dx,dy)=>{
      dragged=true
      rotate(linked,dx,dy)
      markAngle('views','')
      requestGrid(true)
    },()=>requestGrid(false),()=>dragged=false)
    inspect.onclick=e=>{if(!dragged||e.detail===0)show(i)}
    card.lastChild.onclick=()=>toggle(i)
    grid.append(card)
  }
  layout()
  refresh()
  if(!comparing&&angle==='hero'&&!equalSize&&models.every(basePreview)){
    for(const [i,card] of cards().entries()){
      const img=new Image()
      img.alt=''
      img.src=basePreview(models[i]).url
      card.querySelector('.thumb').append(img)
    }
  }else requestGrid(false)
}
function requestGrid(quick){
  const job=++epoch
  cancelAnimationFrame(queue)
  queue=requestAnimationFrame(()=>{
    if(job!==epoch||!prepare())return
    const tasks=cards().map(card=>{
      const s=models[+card.dataset.index],frame=card.querySelector('.thumb')
      let canvas=frame.firstChild
      if(!canvas||canvas.tagName!=='CANVAS'){
        canvas=document.createElement('canvas')
        frame.replaceChildren(canvas)
      }
      const q=orientation(s,angle).premultiply(linked)
      const ship=model(s),fit=footprint(ship,q)
      return {ship,fit,q,canvas}
    })
    if(!tasks.length)return
    const frame=tasks[0].canvas.parentElement
    const w=frame.clientWidth,h=frame.clientHeight
    const ratio=quick?Math.min(1.05,430/Math.max(w,h)):Math.min(2.25,1340/Math.max(w,h))
    const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio))
    const scale=equalSize?Math.max(...tasks.map(({fit})=>Math.max(fit.w/W,fit.h/H))):0
    let index=0
    function batch(){
      if(job!==epoch)return
      const stop=quick?tasks.length:Math.min(index+2,tasks.length)
      while(index<stop){
        const {ship,fit,q,canvas}=tasks[index++]
        paint(canvas,ship,q,W,H,{fit,scale,padding:comparing?.905:.975})
      }
      if(index<tasks.length)queue=requestAnimationFrame(batch)
    }
    batch()
  })
}
function rotate(q,dx,dy){
  q.multiply(new Quaternion().setFromAxisAngle(V(0,1,0),-dx*.008))
    .multiply(new Quaternion().setFromAxisAngle(V(1,0,0),-dy*.008)).normalize()
}
function attachDrag(el,move,up,start,scale){
  const pointers=new Map()
  let active=false
  el.onpointerdown=e=>{
    if(e.button!==0||pointers.size>1)return
    if(!pointers.size){active=false;start?.()}
    pointers.set(e.pointerId,[e.clientX,e.clientY])
    el.setPointerCapture(e.pointerId)
  }
  el.onpointermove=e=>{
    const previous=pointers.get(e.pointerId)
    if(!previous)return
    const x=e.clientX,y=e.clientY,dx=x-previous[0],dy=y-previous[1]
    if(!active&&Math.abs(dx)+Math.abs(dy)<4)return
    active=true
    if(pointers.size===2&&scale){
      const other=Array.from(pointers.entries()).find(([id])=>id!==e.pointerId)[1]
      const distance=Math.hypot(previous[0]-other[0],previous[1]-other[1])
      if(distance>1)scale(Math.hypot(x-other[0],y-other[1])/distance)
    }else move(dx,dy)
    pointers.set(e.pointerId,[x,y])
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    el.addEventListener(event,e=>{if(pointers.delete(e.pointerId)&&active&&!pointers.size)up()})
  }
}

const viewer=by('viewer'),stage=by('orbit'),canvas=by('subject')
let prior=false
function sourceModel(){
  const spec=models[focus]
  const path=spec.family>=10&&!spec.variant?'02':spec.path.slice(0,-1)
  return {...decode(path),code:models[focus].from,path}
}
const displayed=()=>prior?sourceModel():models[focus]
let order=[],pose='hero',rotation=new Quaternion(),zoom=1,frameJob=0,planJob=0,pane=0,release
function drawDetail(live=false){
  if(focus<0||!draw)return
  cancelAnimationFrame(frameJob)
  frameJob=requestAnimationFrame(()=>{
    if(focus<0||!viewer.open)return
    const obj=model(displayed())
    const {clientWidth:w,clientHeight:h}=stage
    const ratio=live?Math.min(1,900/Math.max(w,h)):Math.min(2.05,2260/Math.max(w,h))
    const padding=Math.min(.87,1-130/h)
    const W=Math.round(w*ratio),H=Math.round(h*ratio)
    const fit=footprint(obj,rotation)
    let scale=0
    if(models[focus].from){
      const other=footprint(model(prior?models[focus]:sourceModel()),rotation)
      scale=Math.max(fit.w/W,fit.h/H,other.w/W,other.h/H)
    }
    paint(canvas,obj,rotation,W,H,{fit,zoom,scale,padding:Math.max(.57,padding)})
  })
}
function zoomBy(factor){
  zoom=Math.min(4,Math.max(.5,zoom*factor))
  drawDetail(true)
  clearTimeout(release)
  release=setTimeout(()=>drawDetail(),140)
}
function setPose(value){
  pose=value;zoom=1
  rotation=orientation(models[focus],pose)
  markAngle('poses',pose)
  drawDetail()
}
attachDrag(stage,(dx,dy)=>{
  rotate(rotation,dx,dy)
  markAngle('poses','')
  drawDetail(true)
},()=>drawDetail(),null,zoomBy)
stage.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0011))},{passive:false})
stage.ondblclick=by('home').onclick=()=>setPose('hero')
by('larger').onclick=()=>zoomBy(1.22)
by('smaller').onclick=()=>zoomBy(1/1.22)
function show(i,advance=false,switchTo=null){
  prior=switchTo===true
  const choice=models[i]
  const spec=prior?sourceModel():choice
  const [name,feature,about]=families[spec.family]
  by('ancestry').hidden=!choice.from
  by('parentModel').textContent='上版 '+choice.from
  by('childModel').textContent='当前 '+choice.code
  pressed(by('parentModel'),prior)
  pressed(by('childModel'),!prior)
  if(!advance){
    order=indices()
    pose=angle
  }
  focus=i
  const task=++pane
  by('page').textContent=format(order.indexOf(i)+1)+' / '+format(order.length)
  by('prev').disabled=by('next').disabled=order.length<2
  by('line').textContent=spec.code+(prior?'　 /　'+(spec.variant?spec.variant+'型':'初始方案'):spec.from?'　 /　源自 '+spec.from+(spec.variant?'　·　'+spec.variant+'型':''):'　 /　初始方案')
  by('title').innerHTML=name+'<small>'+feature+'</small>'
  by('about').textContent=about
  const size=extent(spec)
  for(const [j,key] of ['length','beam','height'].entries()){
    by(key).innerHTML=size[j].toFixed(1)+'<small> m</small>'
  }
  by('plans').replaceChildren()
  refresh()
  if(!viewer.open)viewer.showModal()
  viewer.querySelector('aside').scrollTop=0
  const previous=stage.querySelector('img')
  if(previous)previous.remove()
  if(!prepare()){
    canvas.hidden=true
    const img=new Image()
    img.src=basePreview(spec)?.url||''
    img.alt='白模预览'
    stage.append(img)
    return
  }
  if(switchTo!==null)drawDetail()
  else{
    setPose(pose)
    if(comparing&&!advance){
      rotation.premultiply(linked)
      if(linked.w!==1)markAngle('poses','')
    }
  }
  cancelAnimationFrame(planJob)
  planJob=requestAnimationFrame(()=>{
    if(task!==pane||!viewer.open||!by('plans').offsetWidth)return
    for(const view of ['top','side','rear']){
      const b=document.createElement('button')
      const sheet=document.createElement('canvas')
      b.append(sheet,labels[view])
      b.onclick=()=>setPose(view)
      by('plans').append(b)
      paint(sheet,model(spec),orientation(spec,view),232,173,{padding:.92})
    }
  })
}
by('close').onclick=()=>viewer.close()
viewer.onclose=()=>{focus=-1;pane++}
function shift(step){
  const i=(order.indexOf(focus)+step+order.length)%order.length
  show(order[i],true)
}
by('prev').onclick=()=>shift(-1)
by('next').onclick=()=>shift(1)
by('parentModel').onclick=()=>show(focus,true,true)
by('childModel').onclick=()=>show(focus,true,false)
by('choose').onclick=()=>prior?show(focus,true,false):toggle(focus)
function file(name,data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(data)
  a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
by('download').onclick=async()=>{
  const spec=displayed()
  by('download').disabled=true
  try{
    const {GLTFExporter}=await import('three/examples/jsm/exporters/GLTFExporter.js')
    const mesh=model(spec).clone()
    mesh.rotation.y=Math.PI/2
    mesh.userData={code:spec.code,shape:spec.path,project:'Farstar',lengthUnit:'metre'}
    const output=await new GLTFExporter().parseAsync(mesh,{binary:true})
    file('远星-'+spec.code+'-'+title(spec)+'-'+spec.path+'.glb',new Blob([output],{type:'model/gltf-binary'}))
  }catch(e){console.error(e);announce('导出失败，请重试。')}
  finally{by('download').disabled=false}
}

by('copyChoice').onclick=()=>{
  const lines=choices().map(s=>s.code+' '+title(s)+'（'+subtitle(s)+'，造型码 '+s.path+'）')
  by('brief').value=['远星白模选型 · 第 '+format(round+1)+' 轮',...lines,'','请沿这些方向继续出下一轮白模。'].join('\n')
  by('note').showModal()
}
by('copy').onclick=async()=>{
  const el=by('brief')
  try{
    await navigator.clipboard.writeText(el.value)
  }catch{
    el.focus();el.select()
    if(!document.execCommand('copy')){announce('已选中文字，请手动复制。');return}
  }
  by('note').close()
  announce('已复制选择，可以贴回对话。')
}
by('saveNote').onclick=()=>file('远星-选型-'+roundLabel(round)+'.txt',new Blob(['\ufeff'+by('brief').value],{type:'text/plain;charset=utf-8'}))
window.addEventListener('keydown',e=>{
  if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey||by('note').open||e.target.tagName==='SELECT')return
  if(viewer.open){
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault()
      shift(e.code==='ArrowLeft'?-1:1)
    }else if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)by('choose').click()}
    return
  }
  if(/^Digit[0-9]$/.test(e.code)&&!e.repeat){
    const i=(Number(e.code.at(-1))+9)%10
    if(indices().includes(i))show(i)
  }
})
let resizeTimer
window.addEventListener('resize',()=>{
  clearTimeout(resizeTimer)
  resizeTimer=setTimeout(()=>{
    layout()
    if(viewer.open)drawDetail()
    if(comparing||angle!=='hero'||equalSize||!models.every(basePreview))requestGrid(false)
  },110)
})
changeRound(round)

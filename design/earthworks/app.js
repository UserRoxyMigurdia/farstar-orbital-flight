import {setupAtlas} from './atlas.js'
import {Quaternion,Vector3} from 'three'
import {studio,footprint} from '../studio.js'
import {catalog,confirmed,families,modelOf,pose,miniature} from './catalog.js'

const by=id=>document.getElementById(id)
const all=by('all'),compare=by('compare'),grid=by('grid'),viewer=by('viewer'),stage=by('stage'),canvas=by('object')
const angles={hero:'推荐',iso:'等轴',front:'正面',side:'侧面',top:'俯视'}
const pref='farstar.earthworks.selection.3'
const selected=new Set(confirmed)
try{
  const saved=JSON.parse(localStorage.getItem(pref))
  if(Array.isArray(saved)){
    selected.clear()
    for(const code of saved)if(catalog.some(s=>s.code===code))selected.add(code)
  }
}catch{}
let mode='all',view='hero',items=catalog,pass=0,draw,failed=false
function element(tag,cls,label){
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(label)e.textContent=label
  return e
}
function pressed(b,p){b.setAttribute('aria-pressed',String(p))}
function setView(id,v){
  for(const b of by(id).children)pressed(b,b.dataset.view===v)
}
function makeViews(id,callback){
  for(const [v,label] of Object.entries(angles)){
    const b=element('button','',label)
    b.dataset.view=v
    b.onclick=()=>callback(v)
    by(id).append(b)
  }
}
function renderer(){
  if(!draw&&!failed)try{
    if(!window.WebGL2RenderingContext)throw Error('WebGL2')
    draw=studio(1)
  }catch{
    failed=true
    by('notice').hidden=false
    by('notice').textContent='当前浏览器无法启动 WebGL 2，仍可使用推荐视图、选型和模型下载。'
    for(const e of document.querySelectorAll('.views button'))e.disabled=true
  }
  return draw
}
const check='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 8l4 4 8-8"/></svg>'
const plus='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M2 8h12 M8 2v12"/></svg>'
function pickCard(card,s){
  const active=selected.has(s.code)
  const b=card.querySelector('.pick')
  card.classList.toggle('picked',active)
  pressed(b,active)
  b.innerHTML=active?check:plus
  b.setAttribute('aria-label',(active?'移除 ':'入选 ')+s.code+' '+s.name)
  b.title=active?'取消入选':'加入选单'
}
function report(){
  const n=selected.size
  by('count').textContent=n
  compare.disabled=!n
  by('choice').disabled=!n
  by('clear').hidden=!n
  by('summary').classList.toggle('active',!!n)
  by('summary').textContent=n?'已选 '+n+' 件　'+Array.from(selected).join('　'):
    '点模型查看三维细节，点 ＋ 入选。每件独立缩至最长边 30 厘米。'
  for(const card of grid.querySelectorAll('.card'))pickCard(card,catalog[card.dataset.id])
  if(subject){
    const p=selected.has(subject.code)
    by('pick').textContent=p?'✓　已入选　·　取消':'＋　加入选单'
    pressed(by('pick'),p)
  }
}
function toggle(s){
  if(selected.has(s.code))selected.delete(s.code)
  else selected.add(s.code)
  try{localStorage.setItem(pref,JSON.stringify(Array.from(selected)))}catch{}
  if(mode==='chosen'&&!viewer.open)gallery(selected.size?'chosen':'all')
  else report()
}
function showCard(s){
  const card=element('article','card')
  card.dataset.id=s.id;card.dataset.code=s.code
  const btn=element('button','inspect')
  btn.setAttribute('aria-label','查看 '+s.code+' '+s.name+' 三维模型')
  const img=new Image()
  img.alt=s.name
  img.src=window.PLATES[s.id]
  img.draggable=false
  const read=element('span','read')
  read.append(element('b','',s.name),element('small','',s.shape))
  btn.append(img,element('span','identifier',s.code),read)
  btn.onclick=()=>inspect(s)
  const choose=element('button','pick')
  choose.onclick=()=>toggle(s)
  card.append(btn,choose)
  return card
}
function gallery(next){
  mode=next
  pressed(all,mode==='all');pressed(compare,mode==='chosen')
  grid.replaceChildren()
  const everything=mode==='all',picked=mode==='chosen'
  by('legend').hidden=everything
  items=everything?catalog:catalog.filter(s=>picked?selected.has(s.code):s.family===mode)
  if(everything){
    grid.className=''
    families.forEach(([name,kind],i)=>{
      const column=element('section','column')
      const label=element('button','cap')
      label.append(element('em','','A0'+(i+1)),element('b','',name),element('small','',kind),element('span','','↗'))
      label.title='并排查看三款'+name
      label.onclick=()=>gallery(i)
      column.append(label,...catalog.slice(3*i,3*i+3).map(showCard))
      grid.append(column)
    })
  }else{
    by('subhead').textContent=picked?'入选对比':items[0].tag+'　'+families[mode][0]
    by('explain').textContent=picked?'每件按画面独立适配，可用上方按钮统一切换视角。':families[mode][2]
    grid.className='focus '+(items.length===2?'pair':items.length===1?'single':items.length>3?'many':'')
    grid.append(...items.map(showCard))
  }
  report()
  renderBoard()
  window.scrollTo(0,0)
}
// One offscreen WebGL context for the entire board. The baked plates give
// instant previews, including in browsers with no 3D acceleration.
function renderBoard(){
  const version=++pass
  setView('galleryViews',view)
  const cards=Array.from(grid.querySelectorAll('.inspect'))
  if(view==='hero'||!renderer()){
    for(const b of cards){
      b.querySelector('canvas')?.remove()
      b.querySelector('img').hidden=false
    }
    grid.removeAttribute('aria-busy')
    return
  }
  grid.setAttribute('aria-busy','true')
  function next(){
    if(version!==pass||viewer.open)return
    const b=cards.shift()
    if(!b){grid.removeAttribute('aria-busy');return}
    const mesh=modelOf(catalog[b.parentElement.dataset.id])
    const q=pose(null,view),fit=footprint(mesh,q)
    const side=mode==='all'?550:875
    const scale=side/Math.max(fit.w,fit.h)
    const c=document.createElement('canvas')
    c.width=Math.max(1,Math.ceil(scale*fit.w));c.height=Math.max(1,Math.ceil(scale*fit.h))
    c.getContext('2d').drawImage(draw(mesh,q,c.width,c.height,{fit,padding:.97}),0,0)
    mesh.geometry.dispose()
    b.querySelector('canvas')?.remove()
    b.querySelector('img').hidden=true
    b.prepend(c)
    requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
}
makeViews('galleryViews',v=>{view=v;renderBoard()})
by('back').onclick=all.onclick=()=>gallery('all')
compare.onclick=()=>gallery('chosen')
by('clear').onclick=()=>{
  selected.clear()
  try{localStorage.setItem(pref,'[]')}catch{}
  if(mode==='chosen')gallery('all')
  else report()
}

let subject=null,model=null,orientation=new Quaternion(),zoom=1,offsetX=0,offsetY=0,state='hero',frame=0
const pointers=new Map()
const touch=matchMedia('(pointer:coarse)').matches
function schedule(){
  if(!viewer.open||frame||!model)return
  frame=requestAnimationFrame(()=>{
    frame=0
    if(!viewer.open||!model)return
    const w=stage.clientWidth,h=stage.clientHeight
    if(!w||!h)return
    const limit=pointers.size?830:1700
    const pixel=Math.min(devicePixelRatio*1.2,limit/Math.max(w,h))
    const W=Math.round(w*pixel),H=Math.round(h*pixel)
    const fit=footprint(model,orientation)
    const unit=Math.max(fit.w/w,fit.h/h)/.86/zoom
    fit.cx-=offsetX*unit
    fit.cy+=(offsetY-12)*unit
    const image=draw(model,orientation,W,H,{fit,padding:.86,zoom})
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    const c=canvas.getContext('2d')
    c.clearRect(0,0,W,H);c.drawImage(image,0,0)
    by('poster').hidden=true
    canvas.hidden=false
  })
}
function reset(v='hero'){
  state=v;orientation=pose(subject,v)
  zoom=1;offsetX=offsetY=0
  setView('angles',state);schedule()
}
function inspectionList(){
  return by('atlas').open?assembly.items():items
}
function inspect(s){
  const items=inspectionList()
  if(!s)return
  subject=s
  if(!viewer.open)viewer.showModal()
  by('index').textContent=String(items.indexOf(s)+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0')
  by('serial').textContent=s.code+'　/　'+families[s.family][0]
  by('title').textContent=s.name
  by('concept').textContent=s.shape
  by('story').textContent=s.story
  by('scope').textContent=families[s.family][2]
  by('poster').src=window.PLATES[s.id];by('poster').hidden=false
  canvas.hidden=true
  by('prev').disabled=by('next').disabled=items.length<2
  by('instruction').textContent=touch?'单指旋转　双指缩放或平移':'拖动旋转　·　滚轮缩放　·　右键平移　·　左右键切换'
  model?.geometry.dispose()
  model=modelOf(s)
  const size=model.geometry.boundingBox.getSize(new Vector3()).toArray()
  by('size').textContent=size.map(x=>(x*30/Math.max(...size)).toFixed(1)).join(' × ')
  if(!renderer()){
    model.geometry.dispose();model=null
    by('instruction').textContent='当前设备仅支持预览'
    by('zoomBar').hidden=true
  }
  pointers.clear()
  stage.classList.remove('grab')
  reset(view)
  report()
  stage.focus({preventScroll:true})
}
function step(direction){
  const items=inspectionList()
  if(items.length>1)inspect(items[(items.indexOf(subject)+direction+items.length)%items.length])
}
by('prev').onclick=()=>step(-1)
by('next').onclick=()=>step(1)
by('close').onclick=()=>viewer.close()
viewer.onclose=()=>{
  subject=null
  if(by('atlas').open)assembly.report()
  pointers.clear()
  model?.geometry.dispose();model=null
  if(mode==='chosen')gallery(selected.size?'chosen':'all')
  else if(grid.hasAttribute('aria-busy'))renderBoard()
}
by('pick').onclick=()=>toggle(subject)
makeViews('angles',reset)
by('reset').onclick=()=>reset()
new ResizeObserver(schedule).observe(stage)

function turn(dx,dy){
  orientation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-dx*.008))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-dy*.008)).normalize()
  setView('angles','custom');schedule()
}
function magnify(amount,x=0,y=0){
  const v=Math.min(7,Math.max(.45,zoom*amount))
  offsetX=x+(offsetX-x)*v/zoom
  offsetY=y+(offsetY-y)*v/zoom
  zoom=v
  schedule()
}
by('more').onclick=()=>magnify(1.25)
by('less').onclick=()=>magnify(.8)
stage.oncontextmenu=e=>e.preventDefault()
stage.onwheel=e=>{
  e.preventDefault()
  const r=stage.getBoundingClientRect()
  magnify(Math.exp(-e.deltaY*.0011),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
}
stage.onpointerdown=e=>{
  if(e.target.closest('button')||pointers.size>=2||!model)return
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  stage.setPointerCapture(e.pointerId)
  stage.classList.add('grab')
}
stage.onpointermove=e=>{
  const prior=pointers.get(e.pointerId)
  if(!prior)return
  const [px,py]=prior,x=e.clientX,y=e.clientY
  pointers.set(e.pointerId,[x,y])
  if(pointers.size===2){
    const [a,b]=Array.from(pointers.entries()).find(([id])=>id!==e.pointerId)[1]
    const r=stage.getBoundingClientRect()
    magnify(Math.hypot(x-a,y-b)/Math.max(1,Math.hypot(px-a,py-b)),(px+a-r.width)/2-r.left,(py+b-r.height)/2-r.top)
    offsetX+=(x-px)*.5;offsetY+=(y-py)*.5
  }else if(e.buttons===2||e.shiftKey){offsetX+=x-px;offsetY+=y-py;schedule()}
  else turn(x-px,y-py)
}
for(const ev of ['pointerup','lostpointercapture','pointercancel'])stage.addEventListener(ev,e=>{
  if(pointers.delete(e.pointerId)&&!pointers.size){stage.classList.remove('grab');schedule()}
})
viewer.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const bindings={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),ArrowUp:()=>turn(0,-25),ArrowDown:()=>turn(0,25),
    KeyR:()=>reset(),KeyS:()=>toggle(subject),Equal:()=>magnify(1.25),Minus:()=>magnify(.8)}
  if(bindings[e.code]){e.preventDefault();bindings[e.code]()}
}
function download(name,blob){
  const a=element('a')
  a.download=name
  a.href=URL.createObjectURL(blob)
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
by('get').onclick=async()=>{
  const item=subject
  const mesh=miniature(item)
  const button=by('get')
  button.disabled=true
  try{
    const {GLTFExporter}=await import('three/examples/jsm/exporters/GLTFExporter.js')
    const data=await new GLTFExporter().parseAsync(mesh,{binary:true})
    download('远星-'+item.code+'-'+item.name+'.glb',new Blob([data],{type:'model/gltf-binary'}))
  }catch{
    by('instruction').textContent='导出失败，请重试'
  }finally{mesh.geometry.dispose();button.disabled=false}
}
by('choice').onclick=()=>{
  by('brief').value=['远星 · 地球巨构选型 · A 期',
    ...catalog.filter(s=>selected.has(s.code)).map(s=>s.code+'　'+families[s.family][0]+' · '+s.name+'（'+s.shape+'）')].join('\n')
  by('copy').textContent='复制选单'
  by('order').showModal()
}
by('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(by('brief').value)
    by('copy').textContent='已复制'
  }catch{
    by('brief').focus();by('brief').select()
    by('copy').textContent=document.execCommand('copy')?'已复制':'请手动复制'
  }
}
by('done').onclick=()=>by('order').close()
by('save').onclick=()=>download('远星-地球巨构选单.txt',new Blob(['\uFEFF'+by('brief').value],{type:'text/plain;charset=utf-8'}))
const assembly=setupAtlas({selected,inspect,download,compareCities:()=>gallery(1),adopt:list=>{
  for(const s of list)if(!selected.has(s.code))toggle(s)
}})
function startView(){
  const cities=location.hash==='#cities'
  if(viewer.open)viewer.close()
  if(by('atlas').open)by('atlas').close()
  gallery(cities?1:'all')
  if(!cities&&location.hash!=='#models')assembly.open(location.hash==='#pair'?'pair':'home')
}
startView()
window.addEventListener('hashchange',startView)

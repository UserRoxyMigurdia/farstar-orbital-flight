import {catalog,confirmed,groups,model,pose} from './catalog.js'
import {studio,footprint} from '../studio.js'
import {Quaternion,Vector3} from 'three'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'

const $=id=>document.getElementById(id)
const saved='farstar.transit.gallery.1'
let picks=confirmed
try{picks=JSON.parse(localStorage.getItem(saved))||confirmed}catch{}
const kept=new Set(catalog.filter(x=>Array.isArray(picks)&&picks.includes(x.code)))
const shelf=$('shelf'),viewer=$('detail'),canvas=$('model'),context=canvas.getContext('2d')
const plates=window.plates
let only=false,current=null
const press=(b,v)=>b.setAttribute('aria-pressed',v)
function filter(selected){
  only=selected
  press($('all'),!only);press($('kept'),only)
  update()
  scrollTo(0,0)
}
function selection(b,item){
  const on=kept.has(item)
  b.textContent=on?'✓ 已入选':'＋ 入选'
  press(b,on)
  b.setAttribute('aria-label',item.code+(on?' 取消入选':' 入选'))
}
function toggle(item){
  if(kept.has(item))kept.delete(item)
  else kept.add(item)
  try{localStorage.setItem(saved,JSON.stringify([...kept].map(i=>i.code)))}catch{}
  update()
  if(viewer.open)$('prev').disabled=$('next').disabled=only&&kept.size<=Number(kept.has(current))
}
function update(){
  $('num').textContent=kept.size
  $('export').disabled=!kept.size
  if(current)selection($('pick'),current)
  for(const i of catalog){
    const card=$(i.code)
    card.hidden=only&&!kept.has(i)
    card.classList.toggle('active',kept.has(i))
    selection(card.querySelector('.choose'),i)
  }
  for(const section of shelf.children){
    section.hidden=!section.querySelector('article:not([hidden])')
    $('goto'+section.id).hidden=section.hidden
  }
  if(!shelf.querySelector('section:not([hidden])')){
    shelf.dataset.empty='true'
  }else delete shelf.dataset.empty
  active()
}
function active(){
  const visible=[...shelf.children].filter(s=>!s.hidden)
  let group=visible.filter(s=>s.getBoundingClientRect().top<innerHeight*.33).at(-1)||visible[0]
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)group=visible.at(-1)
  for(const s of shelf.children)$('goto'+s.id).setAttribute('aria-current',group===s)
}
for(const [family,[name,altitude,description]] of groups.entries()){
  const bar=document.createElement('button'),s=document.createElement('section')
  const tag='B0'+(family+1)
  bar.id='goto'+tag
  bar.innerHTML=name+'<small>'+altitude+'</small>'
  bar.onclick=()=>s.scrollIntoView({block:'start'})
  $('routes').append(bar)
  s.id=tag;s.className='section'
  s.innerHTML='<div class="heading"><em>'+tag+'</em><h2>'+name+'</h2><p>'+description+'</p></div><div class="grid"></div>'
  for(const item of catalog.filter(i=>i.family===family)){
    const card=document.createElement('article')
    card.id=item.code
    card.innerHTML='<button class="plate"><img alt="'+item.name+'　查看三维白模"><em>'+item.code+'</em><i>↗</i></button>'+
      '<div class="notes"><div><b>'+item.name+'</b><small>'+item.call+'</small><div>'+item.type+'</div></div><button class="choose"></button></div>'
    card.querySelector('img').src=plates[item.i].src
    if(confirmed.includes(item.code))card.querySelector('.plate i').textContent='定选　↗'
    card.querySelector('.plate').onclick=()=>open(item)
    card.querySelector('.choose').onclick=()=>toggle(item)
    s.lastElementChild.append(card)
  }
  shelf.append(s)
}
$('all').onclick=()=>filter(false)
$('kept').onclick=()=>filter(true)
filter(false)
addEventListener('scroll',active,{passive:true})
$('pick').onclick=()=>toggle(current)
$('back').onclick=()=>viewer.close()
$('close').onclick=()=>$('list').close()
$('export').onclick=()=>{
  $('manifest').value=['远星 · 双阙电梯白模选型 · B 期','',...catalog.filter(x=>kept.has(x))
    .map(i=>i.code+'　'+i.name+'（'+groups[i.family][0]+' · '+i.type+'）')].join('\n')
  $('notice').textContent=''
  $('list').showModal()
}
$('copy').onclick=async()=>{
  const field=$('manifest')
  field.focus();field.select()
  try{await navigator.clipboard.writeText(field.value);$('notice').textContent='选单已复制'}
  catch{$('notice').textContent=document.execCommand('copy')?'选单已复制':'请手动复制选中文字'}
}
function save(data,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data]))
  a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('save').onclick=()=>save('\ufeff'+$('manifest').value,'双阙电梯选单.txt')
$('glb').onclick=async()=>{
  const spec=current,part=model(spec)
  $('glb').disabled=true
  try{
    const file=await new GLTFExporter().parseAsync(part,{binary:true})
    save(file,spec.code+'-'+spec.name+'.glb')
  }finally{part.geometry.dispose();$('glb').disabled=false}
}
let mesh,draw,q,view,zoom,offsetX,offsetY,scale,frame=0,fallback=false
const contacts=new Map()
function repaint(){
  if(frame||!mesh||fallback)return
  frame=requestAnimationFrame(()=>{
    frame=0
    if(!mesh)return
    const rect=canvas.getBoundingClientRect()
    const k=Math.min(devicePixelRatio,1800/Math.max(rect.width,rect.height))
    const W=Math.round(rect.width*k),H=Math.round(rect.height*k)
    if(!(W&&H))return
    const fit=footprint(mesh,q)
    if(!scale)scale=Math.max(fit.w/(W*.82),fit.h/(H*.8))
    fit.cx-=offsetX*k*scale/zoom
    fit.cy+=offsetY*k*scale/zoom
    try{
      draw??=studio(1)
      const picture=draw(mesh,q,W,H,{fit,scale,padding:1,zoom})
      canvas.width=W;canvas.height=H
      context.drawImage(picture,0,0)
      $('poster').hidden=true
    }catch(e){
      console.warn(e)
      fallback=true
      $('poster').hidden=false
      $('views').hidden=$('tools').hidden=true
      $('tip').textContent='当前设备使用静态预览，可下载三维模型'
    }
  })
}
function choose(angle){
  view=angle
  for(const b of $('views').children)press(b,b.dataset.view===angle)
  q=pose(current,angle)
  zoom=1;offsetX=offsetY=scale=0
  repaint()
}
function open(i){
  current=i
  if(!viewer.open)viewer.showModal()
  $('title').textContent=i.name
  $('serial').textContent=i.code
  $('types').textContent=i.type
  $('story').textContent=i.story
  $('call').textContent=i.call+'　/　'+groups[i.family][0]+'　'+groups[i.family][1]
  $('size').textContent=plates[i.i].size.join(' × ')+' m'
  $('poster').src=plates[i.i].src
  $('poster').hidden=false
  canvas.width=1
  selection($('pick'),i)
  mesh?.geometry.dispose()
  mesh=model(i)
  choose(view||'hero')
  $('prev').disabled=$('next').disabled=only&&kept.size<=1
}
viewer.onclose=()=>{
  mesh?.geometry.dispose()
  mesh=current=view=null
  contacts.clear();active()
}
function cycle(n){
  const items=only?catalog.filter(i=>kept.has(i)||current===i):catalog
  open(items[(items.indexOf(current)+items.length+n)%items.length])
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
addEventListener('keydown',e=>{
  if(viewer.open&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
    e.preventDefault()
    cycle(e.key==='ArrowRight'?1:-1)
  }
})
for(const b of $('views').children)b.onclick=()=>choose(b.dataset.view)
function magnify(factor){
  const old=zoom
  zoom=Math.min(6,Math.max(.32,zoom*factor))
  offsetX*=zoom/old;offsetY*=zoom/old
  repaint()
}
$('more').onclick=()=>magnify(1.21)
$('less').onclick=()=>magnify(1/1.21)
$('reset').onclick=()=>choose('hero')
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0014))}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  contacts.set(e.pointerId,e)
}
canvas.onlostpointercapture=e=>contacts.delete(e.pointerId)
canvas.onpointermove=e=>{
  const last=contacts.get(e.pointerId)
  if(!last||fallback)return
  const dx=e.clientX-last.clientX,dy=e.clientY-last.clientY
  contacts.set(e.pointerId,e)
  const other=[...contacts.values()].find(v=>v.pointerId!==e.pointerId)
  if(other){
    const d=a=>Math.hypot(a.clientX-other.clientX,a.clientY-other.clientY)
    magnify(d(e)/Math.max(1,d(last)))
    offsetX+=dx/2;offsetY+=dy/2
  }else if(e.buttons===2||e.shiftKey){offsetX+=dx;offsetY+=dy}
  else{
    q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-dx*.009))
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-dy*.009)).normalize()
    for(const b of $('views').children)press(b,false)
  }
  repaint()
}
addEventListener('resize',()=>{scale=0;repaint();active()})

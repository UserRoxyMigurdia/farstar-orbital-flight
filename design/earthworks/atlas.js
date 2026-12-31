import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {catalog,families} from './catalog.js'
import {cityPair,initial,syncRadius,isCity,preview,validLayout} from './assembly.js'
import {createGlobe} from './globe.js'

const by=id=>document.getElementById(id)
const pressed=(b,value)=>b.setAttribute('aria-pressed',String(value))
const button=(text,cls,action)=>{
  const b=document.createElement('button')
  b.className=cls;b.textContent=text;b.onclick=action
  return b
}
const storage='farstar.earthworks.assembly.3'
const paint=(type,attrs={})=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',type)
  for(const [key,v] of Object.entries(attrs))node.setAttribute(key,v)
  return node
}
export function setupAtlas({selected,adopt,inspect,download,compareCities}){
  const atlas=by('atlas'),space=by('space'),canvas=by('universe'),lineup=by('lineup')
  const overlay=by('callouts'),svg=paint('svg',{'aria-hidden':'true'})
  overlay.append(svg)
  let ids=initial.slice(),scene,controls,ready,frame=0,angle='home',long=false,showLabels=true
  let prior=new Set(),focusing=false
  try{
    const saved=JSON.parse(localStorage.getItem(storage))
    if(validLayout(saved)){
      ids=saved;prior=new Set(selected)
    }
  }catch{}
  const items=()=>ids.map(id=>catalog[id])
  function applyLayout(next){
    if(next.length===ids.length&&next.every((id,i)=>id===ids[i]))return
    ids=next
    scene?.install(ids)
    if(focusing&&!cityPair.every(id=>ids.includes(id)))reset()
    try{localStorage.setItem(storage,JSON.stringify(ids))}catch{}
    report()
    schedule()
  }
  function report(){
    const cityCount=ids.filter(isCity).length
    for(const b of lineup.querySelectorAll('[data-spec]')){
      const id=+b.dataset.spec,visible=ids.includes(id),s=catalog[id]
      pressed(b,visible)
      b.classList.toggle('chosen',selected.has(s.code))
      const onlyCity=isCity(id)&&visible&&cityCount===1
      b.setAttribute('aria-disabled',String(onlyCity))
      const action=onlyCity?'至少显示一座城市':isCity(id)&&visible?'隐藏':'显示'
      b.title=action+' '+s.code+' '+s.name+' · '+s.shape
      b.setAttribute('aria-label',b.title)
    }
    for(const [id,ref] of pins){
      if(ids.includes(id))continue
      ref.label.hidden=true
      ref.line.style.display='none'
    }
    for(const [i,title] of headings.entries()){
      const names=items().filter(s=>s.family===i).map(s=>s.name)
      title.title='查看 '+names.join('、')+' 单体'
    }
    const missing=items().filter(s=>!selected.has(s.code))
    by('keepSystem').disabled=!missing.length||!scene
    by('keepSystem').textContent=!missing.length?'✓ 已入选':
      missing.length===1&&missing[0].family===1?'＋ 入选此城':'＋ 加入选单'
    for(const b of by('direction').children)pressed(b,angle===b.dataset.angle)
    for(const b of by('radii').children)pressed(b,Number(long)===+b.dataset.long)
    pressed(by('labels'),showLabels)
    const ratio=syncRadius.toFixed(2)
    by('scaleHint').textContent=long?'同步港距地心约 '+ratio+' 个地球半径，其余尺寸为示意。':'轨道间距已压缩，设施放大显示。'
    by('orbitHint').textContent=long?'':matchMedia('(pointer:coarse)').matches?'双指缩放或平移。':'拖动旋转，滚轮缩放，右键平移。'
  }
  const headings=families.map(([name],i)=>{
    const section=document.createElement('section')
    const title=button('','familyLabel',()=>inspect(items().find(s=>s.family===i)))
    title.innerHTML='<small>A0'+(i+1)+'</small>'+name+'<span>↗</span>'
    const row=document.createElement('div')
    row.className='variantButtons'
    for(const spec of catalog.filter(s=>s.family===i)){
      const b=button(spec.name,'',()=>applyLayout(preview(ids,spec.id,!ids.includes(spec.id))))
      b.dataset.spec=spec.id
      row.append(b)
    }
    if(i===1){
      const head=document.createElement('div')
      head.className='cityHeading'
      const compare=button('三款对比','',()=>{
        atlas.close()
        compareCities()
      })
      compare.id='compareCities'
      const hint=document.createElement('small')
      hint.textContent='可多选'
      head.append(title,hint,compare)
      section.append(head)
    }else section.append(title)
    section.append(row);lineup.append(section)
    return title
  })
  const pins=new Map(catalog.map(spec=>{
    const label=button('','callout',()=>inspect(spec))
    label.hidden=true
    label.dataset.code=spec.code
    label.title='查看 '+spec.code+' '+spec.name+' 单体'
    const code=document.createElement('small'),text=document.createElement('span')
    code.textContent=spec.code;text.textContent=spec.name
    label.append(code,text)
    const line=paint('path')
    svg.append(line)
    overlay.append(label)
    return [spec.id,{label,line}]
  }))

  function annotate(){
    overlay.hidden=!showLabels
    if(!showLabels)return
    const w=space.clientWidth,h=space.clientHeight,compact=w<1120||h<570
    const unit=w*scene.camera.zoom/(2*scene.camera.right)
    const occupied=[],origin=scene.pin(-1)
    const locations=new Map(ids.map(id=>[id,scene.pin(id)]))
    const sites=ids.filter(id=>locations.get(id)&&catalog[id].family!==2).map(id=>locations.get(id))
    ids.forEach(id=>{
      const {label,line}=pins.get(id),i=catalog[id].family
      const pin=locations.get(id)
      label.hidden=true
      line.style.display='none'
      if(!pin||pin.x<0||pin.x>w||pin.y<0||pin.y>h)return
      // Place callouts in screen space so they stay legible as the scene
      // turns. Suppress a callout if it crosses a control or another label.
      let dir=pin.x>origin.x?1:-1
      const paired=angle==='pair'&&cityPair.includes(id)&&w>=h
      const dx=paired?unit*(id===cityPair[0]?.275:.337):Math.min(.39*unit,focusing?400:185)*(i===2?.62:1)
      const pad=compact?9:24,edge=compact?48:59
      const width=compact?74:110,height=compact?25:32
      if(paired&&(dir===1?w-pin.x:pin.x)<dx+pad+width+8)dir*=-1
      const sign=i===3||i===0&&w>=h?-1:1
      const side=pin.y<origin.y?-1:1
      const offset=i===0?side*Math.max(height*.84,Math.min(dx*.8,110)):pad*1.3
      const choices=[
        [dir,sign*offset],[dir,-sign*offset],
        [0,side*(dx+pad+height*.5)],[0,-side*(dx+pad+height*.5)],
        [-dir,sign*offset],[-dir,-sign*offset],
        [dir,0],[-dir,0],
        [0,-dx-pad-height*1.5],[0,dx+pad+height*1.5],
        [0,-dx-pad-height*.5,dir*width*.44],[0,dx+pad+height*.5,dir*width*.44],
        ...[side,-side].flatMap(d=>[dir,-dir].map(k=>[k,d*(height+pad)]))
      ]
      for(const [direction,y,offsetX=0] of choices){
        const x=direction*(dx+pad)+offsetX
        const target=Math.round(pin.x+x+(direction-1)*width*.5)
        const left=direction?target:Math.max(5,Math.min(w-width-5,target))
        const top=Math.round(pin.y+y-height*.5)
        if(left<5||left+width>w-5||top<edge||top+height>h-edge)continue
        const distanceTo=p=>Math.hypot(Math.max(0,Math.abs(left+width*.5-p.x)-width*.5),
          Math.max(0,Math.abs(top+height*.5-p.y)-height*.5))
        if(distanceTo(origin)<unit*1.01||sites.some(p=>distanceTo(p)<unit*(paired&&p===pin?.25:.31)))continue
        if(occupied.some(o=>Math.abs(o.x-left)<width+10&&Math.abs(o.y-top)<height+5))continue
        occupied.push({x:left,y:top})
        label.style.transform='translate('+left+'px,'+top+'px)'
        label.style.left=label.style.top='0'
        label.style.width=width+'px';label.style.height=height+'px'
        label.style.justifyContent='center'
        label.hidden=false
        if(direction&&!compact){
          line.setAttribute('d','M '+(pin.x+direction*dx*.79)+' '+pin.y+' L '+(pin.x+direction*dx)+' '+(pin.y+y)+' H '+(pin.x+x))
          line.style.display=''
        }
        break
      }
    })
  }
  function schedule(){
    if(!scene||!atlas.open||frame)return
    frame=requestAnimationFrame(()=>{
      frame=0
      if(!atlas.open)return
      scene.draw()
      annotate()
    })
  }
  function resize(){
    if(scene&&atlas.open){
      scene.resize(space.clientWidth,space.clientHeight,devicePixelRatio)
      schedule()
    }
  }
  new ResizeObserver(resize).observe(space)
  // Only open a detail after a tap. A drag or a second pointer belongs to
  // OrbitControls, even if the pointer returns to the starting position.
  let tap=null
  canvas.addEventListener('pointerdown',e=>{
    tap=e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY}:null
  })
  canvas.addEventListener('pointermove',e=>{
    if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>5)tap=null
  })
  canvas.addEventListener('pointercancel',()=>{tap=null})
  canvas.addEventListener('click',e=>{
    if(!tap||!scene)return
    tap=null
    const r=canvas.getBoundingClientRect()
    const id=scene.pick(e.clientX-r.left,e.clientY-r.top)
    if(id!==undefined)inspect(catalog[id])
  })
  function reset(view='home',wide=long){
    if(!scene)return
    focusing=view==='pair'
    space.classList.toggle('focus-pair',focusing)
    if(focusing)applyLayout(cityPair.reduce((list,id)=>preview(list,id),ids))
    angle=view
    long=wide
    controls.target.set(0,0,0)
    scene.preset(angle,long)
    controls.update()
    report()
    schedule()
  }
  function zoom(factor){
    if(!scene)return
    const c=scene.camera
    c.zoom=Math.min(controls.maxZoom,Math.max(controls.minZoom,c.zoom*factor))
    c.updateProjectionMatrix()
    schedule()
  }
  by('zoomOut').onclick=()=>zoom(.8)
  by('zoomIn').onclick=()=>zoom(1.25)
  by('fitEarth').onclick=()=>reset()
  by('labels').onclick=()=>{showLabels=!showLabels;report();annotate()}
  for(const b of by('direction').children)b.onclick=()=>reset(b.dataset.angle)
  for(const b of by('radii').children)b.onclick=()=>reset('home',!!+b.dataset.long)
  by('keepSystem').onclick=()=>{adopt(items());report()}
  by('showModels').onclick=()=>atlas.close()
  by('getSystem').onclick=async e=>{
    const b=e.currentTarget,original=b.textContent
    b.disabled=true;b.textContent='正在导出…'
    const name='远星-地球轨道全景-'+items().map(s=>s.code.split('-')[1]).join('')+(long?'-同步':'')+'.glb'
    try{
      const file=await scene.exportGLB()
      download(name,new Blob([file],{type:'model/gltf-binary'}))
    }catch{
      by('scaleHint').textContent='导出失败，请重试。'
    }finally{b.disabled=false;b.textContent=original}
  }
  async function prepare(){
    by('earthPhoto').src=window.MAPS.poster
    try{
      if(!window.WebGL2RenderingContext)throw Error('WebGL2')
      scene=await createGlobe(canvas,window.MAPS,ids)
      controls=new OrbitControls(scene.camera,canvas)
      controls.minZoom=.42;controls.maxZoom=18;controls.zoomToCursor=true;controls.rotateSpeed=.68
      let interacting=false
      controls.addEventListener('start',()=>{interacting=true})
      controls.addEventListener('end',()=>{interacting=false})
      controls.addEventListener('change',()=>{
        if(interacting&&angle){
          for(const b of by('direction').children)pressed(b,false)
          angle=null
        }
        schedule()
      })
      resize()
      scene.draw()
      by('earthPhoto').hidden=true
      atlas.classList.add('ready')
      by('getSystem').disabled=false
    }catch(e){
      scene=null
      atlas.classList.add('static')
      by('scaleHint').textContent='当前设备显示全景预览。可返回单体选型查看全部方案。'
      console.warn('Earth preview only',e)
    }
  }
  async function open(view){
    atlas.showModal()
    // Apply fresh gallery picks once, without discarding an assembly the user
    // has already adjusted or modifying the separate shortlist while browsing.
    let next=ids
    for(const code of selected)if(!prior.has(code))next=preview(next,catalog.find(s=>s.code===code).id)
    for(const code of prior)if(!selected.has(code))next=preview(next,catalog.find(s=>s.code===code).id,false)
    applyLayout(next)
    prior=new Set(selected)
    ready??=prepare()
    await ready
    if(!scene||!atlas.open)return
    report()
    resize()
    if(view)reset(view)
    canvas.focus({preventScroll:true})
  }
  atlas.onclose=()=>{prior=new Set(selected)}
  atlas.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='KeyR')reset()
    if(e.code==='Equal')zoom(1.25)
    if(e.code==='Minus')zoom(.8)
  })
  by('showEarth').onclick=()=>open()
  return {open,items,report}
}

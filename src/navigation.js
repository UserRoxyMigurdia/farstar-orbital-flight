import {switchPrimary} from './gate-switch.js'
import selenePlate from '../assets/selene.webp'
import moonTexture from '../assets/moon.jpg'
import {earthTarget,earthTargets,facilityMotion,facilityVisible} from './earthworks.js'
import {catalog,confirmed} from '../design/earthworks/catalog.js'
import plates from '../assets/facilities.webp'
import lunarPlate from '../assets/lunar-yard.webp'
import {division} from './cruise.js'
import {atmospheres} from './atmosphere.js'
import {holeOrbit} from './blackhole.js'
import {experiments} from './research.js'
import {routes,worlds,orbitSpeed,gateDiameter} from './system.js'
import {solarChart,courseFacts} from './solar-nav.js'
import {sunWorld,sunDirection,frameRotation} from './solar.js'
import {lunarRotation} from './lunar.js'
import {Vector3} from 'three'
import {by} from './hud.js'
import chart from '../assets/chart.jpg'
import lens from '../assets/lens.jpg'
import rings from '../assets/rings.png'

const degrees=Math.PI/180
const english=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Black hole']
const clamp=v=>Math.min(1,Math.max(0,v))
const distance=m=>m>1e9?(m/1e9).toFixed(2)+' Gm':m>=10000?fmt(m/1000)+' km':fmt(m)+' m'
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:0})
const text=(name,value)=>{by(name).textContent=value}
function canvas(w,h=w){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
async function decode(src){
  const image=new Image()
  image.src=src
  await image.decode()
  return image
}

// The navigation instrument is a globe, not an equirectangular thumbnail.
// Its epoch is fixed so the same markings can identify a planet at a glance.
function portrait(w,atlas,ring,n){
  const c=canvas(n,Math.round(n*.57)),g=c.getContext('2d')
  const frame=g.createImageData(c.width,c.height)
  const r=c.height*(w.index===6?.338:.443)
  const tilt=[-8,-10,20,-18,-13,-19,79,19][w.index-1]*degrees
  const lon=[.63,.43,.733,.279,.419,.5,.56,.516][w.index-1]
  const co=Math.cos(tilt),si=Math.sin(tilt)
  // Orthographic rays in the planet's equatorial frame. Tilt the pole
  // towards the eye for Saturn and trace the same rings along the solar ray.
  const saturn=w.index===6,inv=w.eq/w.polar
  const sin=saturn?.321:0,cos=Math.sqrt(1-sin*sin)
  const sideLight=-.77*co-.38*si,topLight=.77*si-.38*co
  const sx=saturn?-.816:sideLight,sy=saturn?-.262:topLight,sz=saturn?.515:.47
  const A=sin*sin*inv*inv+cos*cos
  const texel=dist=>4*Math.min(2047,Math.max(0,Math.floor((dist-1.11)/1.215*2048)))
  for(let j=0;j<c.height;j++)for(let i=0;i<n;i++){
    const dx=(i-n/2)/r,dy=(j-c.height/2)/r
    const x=dx*co+dy*si,vp=-dx*si+dy*co
    const B=vp*sin*cos*(1-inv*inv)
    const h=B*B-A*(x*x+vp*vp*(cos*cos*inv*inv+sin*sin)-1)
    const depth=h>0?(Math.sqrt(h)-B)/A:-Infinity
    let a=0,red=0,green=0,blue=0
    if(h>0){
      const y=vp*cos-depth*sin,z=vp*sin+depth*cos
      const u=((Math.atan2(x,z)/(2*Math.PI)+lon+1)%1*1024)|0
      const v=clamp(Math.asin(Math.min(1,Math.max(-1,y*inv)))/Math.PI+.5)*511|0
      const k=4*((512*(w.index-1)+v)*1024+u)
      const direct=sx*x+sy*y*inv*inv+sz*z,mu=Math.sqrt(h)
      let lit=(.067+Math.pow(clamp(direct+.016),.59)*1.11)*(.7+.3*mu**.45)
      if(saturn&&y*sy<0){
        const t=-y/sy,dist=Math.hypot(x+t*sx,z+t*sz)
        if(dist>1.11&&dist<2.325)lit*=1-.81*ring[texel(dist)+3]/255
      }
      red=atlas[k];green=atlas[k+1];blue=atlas[k+2]
      if(w.index===8){
        red=57+green*.68;blue=135+green*.75;green=100+green*.74
      }
      if(w.index===2){green=green*.8+red*.2;blue=blue*.67+red*.33}
      const halo=Math.exp(-mu*7)*clamp(direct*3+.16)*65
      red=lit*red+halo*.74;green=lit*green+halo*.91;blue=lit*blue+halo
      a=clamp(h*r*.55)
    }else if(h>-.113&&w.index!==1){
      a=.32*Math.exp(h*41)*clamp(.25-dx-.5*dy)
      red=201;green=223;blue=230
    }
    if(saturn){
      const z=vp/sin,dist=Math.hypot(x,z)
      if(dist>1.11&&dist<2.325&&z*cos>depth){
        const q=texel(dist)
        const opacity=clamp(ring[q+3]/223)
        const proj=Math.min(0,x*sx+z*sz)
        const d2=dist*dist-proj*proj/(sx*sx+sy*sy*inv*inv+sz*sz)
        const bright=.24+1.39*clamp(25*(d2-.98))
        const fac=opacity/(opacity+a*(1-opacity)||1)
        red+=(ring[q]*bright-red)*fac
        green+=(ring[q+1]*bright-green)*fac
        blue+=(ring[q+2]*bright*.92-blue)*fac
        a+=opacity*(1-a)
      }
    }
    const at=(j*n+i)*4
    frame.data[at]=red;frame.data[at+1]=green;frame.data[at+2]=blue;frame.data[at+3]=255*a
  }
  g.putImageData(frame,0,0)
  return c
}

// Use the same epoch, pole, surface coordinates and sun as the tracker.
// The map pauses the simulation, so one orthographic disc per visit suffices.
function lunarPortrait(f,map){
  const t=f.orbitTime,n=440,r=n/2
  const disc=canvas(n),ctx=disc.getContext('2d'),pixels=ctx.createImageData(n,n)
  const observer=f.p.clone().sub(facilityMotion(f,'moon').p).normalize()
    .applyQuaternion(frameRotation(f.body,t))
  const polar=Math.abs(observer.y)>.995?new Vector3(1,0,0):new Vector3(0,1,0)
  const right=polar.cross(observer).normalize(),up=new Vector3().crossVectors(observer,right)
  const basis=frameRotation('earth',t).multiply(lunarRotation(t)).invert()
  for(const v of [observer,right,up])v.applyQuaternion(basis)
  const sun=sunDirection('earth',t).applyQuaternion(lunarRotation(t).invert())
  const normal=new Vector3()
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5-r)/r,y=(r-j-.5)/r,d=1-x*x-y*y
    if(d<=0)continue
    normal.copy(observer).multiplyScalar(Math.sqrt(d)).addScaledVector(right,x).addScaledVector(up,y)
    const u=Math.floor((Math.atan2(normal.z,normal.x)/(2*Math.PI)+.5)*1024)&1023
    const v=Math.min(511,Math.floor((.5-Math.asin(Math.min(1,Math.max(-1,normal.y)))/Math.PI)*512))
    const albedo=map[4*(1024*v+u)],light=Math.sqrt(Math.max(0,normal.dot(sun)))
    const value=albedo*(.15+1.62*light),at=4*(j*n+i)
    pixels.data[at]=value
    pixels.data[at+1]=value+1
    pixels.data[at+2]=value+6-8*light
    pixels.data[at+3]=255*clamp(d*r)
  }
  ctx.putImageData(pixels,0,0)
  return disc
}

export function navigation(f,world,actions){
  const wrapper=by('navigator'),list=by('destinations'),main=by('ephemeris')
  const g=main.getContext('2d')
  const buttons=[],images=new Map()
  function control(id,label,key,before){
    const button=document.createElement('button'),shortcut=document.createElement('i')
    shortcut.textContent=key
    button.id=id
    button.setAttribute('aria-keyshortcuts',key)
    button.append(label,shortcut)
    by(before).before(button)
    return button
  }
  const toggle=control('solarMode','太阳系','M','navClose')
  toggle.setAttribute('aria-label','切换太阳系航图')
  const orbitTab=control('facilityTab','地月设施','D','navClose')
  orbitTab.setAttribute('aria-label','切换地月设施')
  const preview=control('facilityTrial','近距试飞','K','depart')
  const follow=control('facilityFollow','标记并对齐','0','depart')
  const tag=control('facilityTag','标记','F','depart')
  const cruise=control('facilityCruise','自动巡航','9','depart')
  const entry=control('entryTrial','入气试飞','E','tickMarks')
  const far=control('farTrial','远轨试飞','K','depart')
  const course=control('worldCourse','直航标记','F','depart')
  const sun=control('markSun','标记太阳','0','tickMarks')
  const explore=control('explore','就近探索','7','depart')
  const details=control('navDetails','参数','F2','navClose')
  const ribbon=document.createElement('div')
  ribbon.id='routeStrip'
  by('navFacts').before(ribbon)
  function detail(on){
    by('navFacts').hidden=!on
    details.setAttribute('aria-pressed',String(on))
    details.firstChild.textContent=on?'路线':'参数'
    ribbon.hidden=on
  }
  details.onclick=()=>detail(by('navFacts').hidden)
  detail(false)
  const map=canvas(1)
  map.id='solarMap'
  map.hidden=true
  map.setAttribute('aria-hidden','true')
  main.after(map)
  const plot=solarChart(map,f,select,w=>artReady&&imageFor(w))
  list.setAttribute('aria-label','选择目标天体')
  let low=false,solar=false
  let selected=null,busy=false,artReady=false,atlas,ring,black
  let sites=false,previousWorld=null,plateArt,yardArt,gateArt,moonArt,moonMap,moonEpoch
  const siteButtons=[]
  const current=()=>selected===f.world
  function imageFor(w){
    if(w.id==='hole')return black
    if(!images.has(w.id))images.set(w.id,portrait(w,atlas,ring,864))
    return images.get(w.id)
  }
  function drawSite(ctx,site,x,y,width,height){
    if(!plateArt)return
    if(site.id==='moon'){
      if(moonEpoch!==f.orbitTime){
        moonArt=lunarPortrait(f,moonMap)
        moonEpoch=f.orbitTime
      }
      const d=Math.min(width,height)*.91
      ctx.drawImage(moonArt,x+(width-d)/2,y+(height-d)/2,d,d)
      return
    }
    if(site.lunar||site.lunarGate){
      const art=site.lunarGate?gateArt:yardArt
      const scale=Math.min(width/art.width,height/art.height)
      const w=art.width*scale,h=art.height*scale
      ctx.drawImage(art,x+(width-w)/2,y+(height-h)/2,w,h)
      return
    }
    const index=confirmed.indexOf(site.code)
    const scale=Math.min(width/plateArt.width,height/(plateArt.height/confirmed.length))
    const w=plateArt.width*scale,h=plateArt.height/confirmed.length*scale
    ctx.drawImage(plateArt,0,index*plateArt.height/confirmed.length,plateArt.width,plateArt.height/confirmed.length,
      x+(width-w)/2,y+(height-h)/2,w,h)
  }
  function draw(){
    if(solar||!selected||!sites&&!artReady)return
    g.clearRect(0,0,main.width,main.height)
    let seed=32713
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    for(let i=0;i<450;i++){
      const size=random()**4*1.91+.51
      g.fillStyle='rgba(197,213,234,'+(random()*.75+.11)+')'
      g.fillRect(random()*960,random()*504,size,size)
    }
    if(sites){
      drawSite(g,selected,168,28,760,448)
    }else if(selected.id==='hole'){
      g.drawImage(black,0,-29,960,567)
    }else{
      const saturn=selected.index===6
      const width=saturn?966:861
      g.drawImage(imageFor(selected),(saturn?527:564)-width*.5,252-width*.285,width,width*.57)
    }
    const shade=g.createLinearGradient(0,0,326,0)
    shade.addColorStop(0,'rgba(5,10,14,.83)')
    shade.addColorStop(1,'rgba(5,10,14,0)')
    g.fillStyle=shade;g.fillRect(0,0,326,504)
  }
  async function prepare(){
    const [tiles,ice,hole]=await Promise.all([decode(chart),decode(rings),decode(lens)])
    const tmp=canvas(1024,4096),ctx=tmp.getContext('2d')
    ctx.drawImage(tiles,0,0)
    atlas=ctx.getImageData(0,0,1024,4096).data
    tmp.width=2048;tmp.height=1
    ctx.drawImage(ice,0,0,2048,1)
    ring=ctx.getImageData(0,0,2048,1).data
    black=hole
    artReady=true
    for(const [i,btn] of buttons.entries()){
      const ctx=btn.querySelector('canvas').getContext('2d')
      const art=i===8?black:portrait(routes[i],atlas,ring,144)
      ctx.drawImage(art,0,0,144,82)
    }
    if(solar)plot(selected)
    draw()
  }
  let loading
  function art(){
    return loading??=prepare().catch(()=>{loading=null})
  }
  function select(w){
    if(busy)return
    selected=w
    const next=!!earthTarget(w.id)
    if(next!==sites){
      sites=next
      list.replaceChildren(...(sites?siteButtons:buttons))
      list.setAttribute('aria-label',sites?'选择地月设施':'选择目标天体')
      wrapper.classList.toggle('facilities',sites)
    }
    orbitTab.hidden=f.deep
    orbitTab.setAttribute('aria-pressed',String(sites))
    orbitTab.firstChild.textContent=sites?'天体图':'地月设施'
    preview.hidden=!sites||!f.inHangar||!!f.result
    follow.hidden=tag.hidden=cruise.hidden=!sites
    if(sites)return selectSite(w)
    previousWorld=w
    const here=current(),hole=w.id==='hole',star=w===sunWorld
    if(hole)solar=false
    wrapper.classList.toggle('solar',solar)
    toggle.hidden=f.deep
    explore.hidden=hole||star||!f.inHangar||!!f.result
    const via=here?'本地':solar||f.solar?'直航标记':w.id==='saturn'&&low?'近环港':'星门'
    ribbon.replaceChildren(...[f.world.name,via,star?'太阳':w.name].map(s=>{
      const span=document.createElement('span')
      span.textContent=s
      return span
    }))
    toggle.setAttribute('aria-pressed',String(solar))
    toggle.firstChild.textContent=solar?'天体图':'太阳系'
    text('navTitle',solar?'太阳系航图':f.solar?'行星导航':'星门航线')
    by('chartPrediction').hidden=!hole
    const playable=w.id==='saturn'&&!f.solar&&!f.started&&!f.trial&&(f.fast||low)
    by('ringTrial').hidden=!playable
    entry.hidden=solar||!atmospheres[w.id]||(!f.inHangar&&!f.entryTrial)
    entry.title=w.name+'大气层入射试飞 (E)'
    by('portMode').hidden=w.id!=='saturn'||here||f.solar
    by('depart').hidden=f.solar||star
    sun.hidden=!solar||star
    const canTryFar=f.heavy&&!f.started&&!f.trial&&f.body==='earth'
    far.hidden=!canTryFar||!here
    course.hidden=f.deep||hole
    text('portMode',low?'近环港':'高轨门')
    text('targetName',star?'太阳':w.name)
    text('targetCode',star?'SUN':english[w.index-1].toUpperCase())
    for(const [i,el] of buttons.entries()){
      const item=routes[i]
      el.setAttribute('aria-pressed',String(item===w))
      el.lastChild.textContent=canTryFar&&item===f.world?'远轨试飞':f.mark==='world'&&item.id===f.course?'直航目标':
        item===f.world?'当前':f.book.has(item.id)?'已记录':!f.solar&&item.id===f.destination?'已连接':f.visited.has(item.id)?'已抵达':''
    }
    const facts=(solar||f.solar)&&!hole?courseFacts(f,w):
      hole?[['观测半径',holeOrbit.toFixed(2)+' Rs'],['中继周期','47 s'],['星门口径',fmt(gateDiameter(w))+' m']]:
      [['轨道高度',fmt(w.height)+' km'],['环绕速度',orbitSpeed(w).toFixed(2)+' km/s'],['星门口径',fmt(gateDiameter(w))+' m']]
    displayFacts(facts)
    if(!solar&&!f.solar){
      const probe=w.satelliteAlias?w.satellite+' · '+w.satelliteAlias:w.satellite
      text('orbiterName',hole?'深空中继台':probe+'  /  '+w.task)
      text('missionCode',w.code)
      text('missionText',hole?'调查失联的远星 04，比较中继台两侧的回执。':'跨度约 '+w.span+' m　'+w.hardware)
      by('logText').hidden=!f.book.has(w.id)
      text('logText',f.book.has(w.id)?experiments[w.id].note:'')
    }
    const touch=matchMedia('(pointer:coarse)').matches
    if(solar||f.solar){
      by('logText').hidden=true
      text('orbiterName',hole?'太阳系外目标':solar?'日心黄道面投影':'行星直航')
      text('missionCode',hole?'R-17':'SOL  /  0'+w.index)
      text('missionText',star?'航标指向太阳中心。请手动调整航向与速度，为近太阳飞越保留足够的侧向速度。':
        hole?'日心空间内没有星门。进入行星引力区后可连接黑洞星门。':
        !f.fast?'行星间自动巡航需要场驱飞船。':touch?'点「直航标记」，再点「巡航」自动飞往目标轨道。':'F 标记行星，返回飞船后按 9 自动入轨。巡航中按 8 调整时间倍率。')
    }else if(w.id==='saturn'&&!here&&low){
      text('missionText','近环港　与冰群同向绕行。用常规推进靠近环面，注意避开冰块。')
      by('navFacts').children[0].replaceChildren('出门环高',Object.assign(document.createElement('b'),{textContent:'105 m'}))
      by('navFacts').children[1].querySelector('b').textContent=(Math.sqrt(w.mu/division.radius)/1000).toFixed(2)+' km/s'
    }else if(playable&&f.heavy)text('missionText','要直接看冰群，切换至近环港。要从高处手动冲进土星环，选高轨门试飞。')
    else if(playable)text('missionText','选试飞从高轨门手动穿环，或切换至近环港低速飞入冰群。')
    else if(w.id==='saturn'&&!here&&!f.fast)text('missionText','常规推进舰可从近环港进入冰群。点高轨门或按 U 切换。')
    else if(w.id==='saturn'&&f.fast&&!f.heavy)text('missionText','按 4 标记卡西尼缝，X 切换场推进。到达环面前注意制动。')
    if(!far.hidden)text('missionText',touch?'从地球远处出发，点「巡航」自动入轨，也可按指引手动飞行。':'K 从地球远处出发。按 9 自动入轨，或跟随指引手动飞行。')
    if(!explore.hidden&&!solar&&!here&&w.id!=='saturn')text('missionText','选就近探索，直接在'+w.name+'附近接收信号。'+(touch?'连接星门后点「巡航」自动穿门。':'G 连接星门，返回飞船后按 9 自动穿门。'))
    const compact=matchMedia('(pointer:coarse),(max-width:745px)').matches
    text('depart',here?(hole?'返回飞船':'标记本地卫星'):compact?'连接星门':'连接并标记星门　G')
    text('navHint',star?'太阳没有星门。':f.solar?'日心空间内没有星门。':here?'标记不改变航向和速度。':compact?'标记后点「巡航」自动飞行。':'标记后按 9 自动巡航。穿门保留速度。')
    by('navError').hidden=true
    plot(solar?w:null)
    draw()
  }
  function displayFacts(facts){
    by('navFacts').replaceChildren(...facts.map(([label,value])=>{
      const row=document.createElement('div'),number=document.createElement('b')
      number.textContent=value
      row.append(label,number)
      return row
    }))
  }
  // A close-range trial can skip the entire approach. Use time on the
  // chart to build the same pad in slices, stopping on selection change.
  let yardPending=false
  function warmSelection(){
    yardPending=!wrapper.hidden&&(selected?.lunar||selected?.id==='moon')&&!world.prepareYard()
    if(yardPending)requestAnimationFrame(warmSelection)
  }
  // The chart pauses the simulation. All bearings and ranges use that same epoch.
  function selectSite(site){
    siteArt()
    solar=false
    wrapper.classList.remove('solar')
    plot(null)
    toggle.hidden=false
    toggle.firstChild.textContent='太阳系'
    toggle.setAttribute('aria-pressed','false')
    for(const el of [explore,entry,far,course,sun,by('portMode'),by('ringTrial'),by('depart'),
      by('chartPrediction'),by('logText'),by('navError')])el.hidden=true
    const {p,relative}=facilityMotion(f,site.id)
    const visible=facilityVisible(f,site.id)
    const touch=matchMedia('(pointer:coarse)').matches
    const moon=site.id==='moon',gate=site.lunarGate
    if(!yardPending&&(moon||site.lunar)){
      yardPending=true
      requestAnimationFrame(warmSelection)
    }
    const spec=catalog.find(s=>s.code===site.code)
    text('navTitle','地月设施')
    text('targetName',site.name)
    text('targetCode',site.alias?site.alias+'　/　'+site.code:site.code)
    follow.firstChild.textContent=moon?'跟踪月球':'标记并对齐'
    follow.disabled=!!f.landed
    text('orbiterName',gate?'星际通航署　/　月轨星门':moon?'地球天然卫星　/　Luna':site.lunar?'月球　/　超级船厂':site.kind+'　/　'+spec.shape)
    preview.firstChild.textContent=gate?'星门试飞':moon?'月面勘察':site.lunar?'登月试飞':'近距试飞'
    const hover=!!f.variant?.hover
    const lift=site.id==='shuangque'
    const land=hover?'悬停千帆':'降落千帆'
    cruise.firstChild.textContent=lift?'自动对接':gate?'巡航至门前':moon?land:site.lunar?(hover?'自动悬停':'自动登月'):'自动巡航'
    text('missionCode',distance(site.span))
    text('missionText',lift?'双阙同步轨道换乘港。自动对接会绕开缆带、减速并锁紧。登梯后可下行至星际通航署赤道基地，返程回到自己的飞船。':gate?'外径 6.5 公里，沿月球上空 480 公里的圆轨道运行。巡航停在门前 8 公里。进入通信范围后可切换目的地，手动穿越。':moon?'跟踪月心只调整舰首朝向，推力由你控制。'+(preview.hidden?'选择「'+land+'」可自动进场。':'月面勘察从千帆以北的环形山上空开始。'):site.lunar?'厂区横跨约 42 公里，北侧是 Saha 通信阵列，东西两翼分布精炼与储运设施。'+(hover?'巡航会在停机坪上空悬停，可经反重力门出舱。':'巡航可在中央停机坪着陆。')+'按住'+(touch?'上升':f.heavy?' Shift ':' E ')+'可再次起飞。':spec.story)
    text('navHint',lift?(touch?'点「自动对接」，锁定后沿标线步行登梯。':'9 自动对接，锁紧后步行登梯。0 只对齐方向，无需向前顶。'):gate?(touch?'30 公里内点「连接」打开星门控制。':'30 公里内按 G 连接。切换期间暂停通行。'):moon?(touch?'点对齐可解除跟踪。':'地球附近按 4 直接跟踪月球，0 解除。'):site.lunar?'手动'+(hover?'悬停':'着陆')+'时保持船身水平，下降不超过 4 m/s，横移不超过 3 m/s。':visible?'对齐只转船头。巡航自动推进和制动，可切换时间倍率。':'地球遮挡，请留意航迹。')
    ribbon.replaceChildren(...[f.landed?'月面':f.world.name,visible?distance(p.distanceTo(f.p)):'天体遮挡',site.name].map(value=>
      Object.assign(document.createElement('span'),{textContent:value})))
    displayFacts([gate?['月轨高度',distance(site.altitude)]:moon?['直径',distance(site.span)]:site.lunar?['位置','月球近地侧']:['轨道高度',distance(site.orbit.radial.length()-worlds.earth.eq*1000)],
      ['目标距离',distance(p.distanceTo(f.p))],
      ['相对速度',relative.length()>=1000?(relative.length()/1000).toFixed(2)+' km/s':relative.length().toFixed(1)+' m/s']])
    for(const [i,btn] of siteButtons.entries()){
      const item=earthTargets[i]
      if(item.id==='moon'&&plateArt&&moonEpoch!==f.orbitTime){
        const ctx=btn.querySelector('canvas').getContext('2d')
        ctx.clearRect(0,0,144,82)
        drawSite(ctx,item,0,0,144,82)
      }
      btn.setAttribute('aria-pressed',String(item===site))
      btn.lastChild.textContent=f.mark===item.id?'已标记':distance(facilityMotion(f,item.id).p.distanceTo(f.p))
    }
    draw()
  }
  for(const [index,site] of earthTargets.entries()){
    const btn=document.createElement('button')
    btn.dataset.route=site.id
    btn.append(Object.assign(document.createElement('small'),{textContent:'0'+(index+1)}),
      canvas(144,82),Object.assign(document.createElement('span'),{textContent:site.lunarGate?'星门':site.name}),document.createElement('em'))
    btn.onclick=()=>select(site)
    siteButtons.push(btn)
  }
  let loadingPlates
  function siteArt(){
    loadingPlates??=Promise.all([decode(plates),decode(lunarPlate),decode(moonTexture),decode(selenePlate)]).then(([img,yard,moon,gate])=>{
      gateArt=gate
      const c=canvas(1024,512),ctx=c.getContext('2d')
      ctx.drawImage(moon,0,0,c.width,c.height)
      moonMap=ctx.getImageData(0,0,1024,512).data
      plateArt=img
      yardArt=yard
      for(const [i,btn] of siteButtons.entries())drawSite(btn.querySelector('canvas').getContext('2d'),earthTargets[i],0,0,144,82)
      if(sites)draw()
    }).catch(()=>{loadingPlates=null})
  }
  function changeSites(){
    if(busy||f.deep)return
    if(sites)select(previousWorld||worlds.earth)
    else select(earthTarget(f.mark)||earthTargets[0])
  }
  function markSite(mode){
    if(!sites||busy||mode==='align'&&follow.disabled||!f.designate(selected.id))return
    // The clock is stopped while the chart is open. Seed it with the
    // selected course and flight mode together when the pilot resumes.
    if((mode==='cruise')!==!!f.autopilot)f.toggleAutopilot()
    if(mode==='align'&&!f.aligning)f.toggleAlign()
    if(mode==='cruise')actions.cruiseView()
    actions.resume()
  }
  orbitTab.onclick=changeSites
  preview.onclick=()=>{if(sites&&!busy&&!preview.hidden)actions.approach(selected.id)}
  tag.onclick=()=>markSite('tag')
  follow.onclick=()=>markSite('align')
  cruise.onclick=()=>markSite('cruise')
  for(const w of routes){
    const btn=document.createElement('button')
    btn.dataset.route=w.id
    const key=document.createElement('small'),label=document.createElement('span'),status=document.createElement('em')
    label.textContent=w.name
    key.textContent='0'+w.index
    btn.append(key,canvas(144,82),label,status)
    btn.addEventListener('click',()=>select(w))
    list.append(btn);buttons.push(btn)
  }
  function resumeMarked(target,action){
    if(!f.autopilot&&!f.aligning){
      const control=matchMedia('(pointer:coarse)').matches?'点「巡航」':'按 9 '
      f.notify(target+'　'+control+action)
    }
    actions.resume()
  }
  async function confirm(){
    if(busy||wrapper.hidden||by('depart').hidden)return
    const w=selected
    if(current()){
      actions.resume()
      if(!f.deep)actions.mark('probe')
      return
    }
    busy=true
    by('depart').disabled=true
    text('depart','正在连接…')
    try{
      await world.load(w.id)
      if(!switchPrimary(f,w.id,low))throw Error('route locked')
      resumeMarked(w.name+(f.gateSwitch?'　通道切换中':'星门已连接'),'自动穿门')
    }catch(e){
      console.error(e)
      text('navError','连接失败，请重选目标。')
      text('depart','重新连接')
      by('navError').hidden=false
    }finally{
      by('depart').disabled=false
      busy=false
    }
  }
  by('navClose').onclick=()=>{if(!busy)actions.resume()}
  wrapper.addEventListener('click',e=>{if(e.target===wrapper&&!busy)actions.resume()})
  by('chartPrediction').onclick=()=>{if(!busy)actions.predict()}
  async function trial(){
    if(busy||by('ringTrial').hidden||selected.id!=='saturn'||f.started)return
    busy=true
    by('ringTrial').disabled=true
    try{
      await world.load('saturn')
      actions.trial(low)
    }catch(e){
      console.error(e)
      text('navError','土星载入失败，请重试')
      by('navError').hidden=false
    }finally{
      by('ringTrial').disabled=false
      busy=false
    }
  }
  const changePort=()=>{
    if(busy||by('portMode').hidden)return
    low=!low
    select(selected)
  }
  function direct(){
    if(busy||course.hidden||!f.setCourse(selected.id))return
    if(f.fast)resumeMarked(selected===sunWorld?'已标记太阳':'已标记'+selected.name,'自动入轨')
    else actions.resume()
  }
  function markSun(){
    if(!busy&&!f.deep&&f.setCourse('sun'))actions.resume()
  }
  async function startEntry(){
    if(busy||entry.hidden)return
    busy=entry.disabled=true
    try{
      const id=selected.id
      await world.load(id,{entry:true})
      actions.entry(id)
    }catch(e){
      console.error(e)
      text('navError','行星载入失败，请重试')
      by('navError').hidden=false
    }finally{
      busy=entry.disabled=false
    }
  }
  entry.onclick=startEntry
  function startFar(){
    if(!busy&&!far.hidden)actions.far()
  }
  function changeMap(){
    if(busy||toggle.hidden)return
    solar=!solar
    if(sites)return select(worlds.earth)
    if(selected===sunWorld)select(worlds[f.body]||worlds.earth)
    else select(selected.id==='hole'?f.courseWorld:selected)
  }
  toggle.onclick=changeMap
  sun.onclick=markSun
  far.onclick=startFar
  course.onclick=direct
  by('portMode').onclick=changePort
  by('ringTrial').onclick=trial
  by('depart').onclick=()=>confirm()
  explore.onclick=()=>{if(!busy&&!explore.hidden)actions.explore(selected.id)}
  return {
    async picture(w,canvas){
      await art()
      if(!artReady||!canvas.isConnected)return
      const g=canvas.getContext('2d'),img=imageFor(w)
      g.drawImage(img,0,0,canvas.width,canvas.height)
    },
    open(restore=false){
      if(busy||f.arrival||f.result)return
      actions.pause()
      low=f.lowLink
      if(restore!==true)solar=f.solar||f.mark==='world'&&!f.entryTrial
      text('shipName',f.callsign+'　/　NAV')
      text('currentOrbit',f.location)
      text('navProgress','观测记录　'+f.book.count+' / 8')
      wrapper.hidden=false
      const primary=f.entryTrial&&!solar?f.world:solar?f.courseWorld:worlds[f.destination]
      previousWorld=primary
      const initial=restore==='facilities'?earthTarget(f.mark)||earthTargets[0]:earthTarget(f.mark)
      select(restore===true&&selected?selected:initial||primary)
      by('console').focus({preventScroll:true})
      by('console').scrollTop=0
      art()
    },
    key(code){
      if(busy)return
      if(['Escape','KeyN','KeyP'].includes(code))return actions.resume()
      if(code==='KeyD')return changeSites()
      if(code==='KeyM')return changeMap()
      if(code==='F2')return detail(by('navFacts').hidden)
      if(sites){
        if(code==='KeyK')return preview.onclick()
        if(code==='KeyF'||code==='Enter')return tag.onclick()
        if(code==='Digit0'||code==='Numpad0')return follow.onclick()
        if(code==='Digit9'||code==='Numpad9')return cruise.onclick()
      }
      if(code==='Digit0'||code==='Numpad0')return markSun()
      if(!sites&&code==='Digit7')return explore.onclick()
      if(code==='KeyU')return changePort()
      if(code==='KeyE')return startEntry()
      if(code==='KeyK')return far.hidden?trial():startFar()
      if(code==='KeyF'||(code==='Enter'&&(f.solar||solar)))return direct()
      if(code==='KeyO'&&selected.id==='hole')return actions.predict()
      if(code==='Enter'||code==='KeyG')return confirm()
      const digit=/^(Digit|Numpad)[1-9]$/.test(code)?Number(code.at(-1)):0
      const dir=['ArrowUp','ArrowLeft'].includes(code)?-1:['ArrowDown','ArrowRight'].includes(code)?1:0
      if(dir||digit){
        const items=sites?earthTargets:routes
        const pos=sites?items.indexOf(selected):selected.index-1
        const index=digit?digit-1:(pos+dir+items.length)%items.length
        if(!items[index])return
        select(items[index])
        ;(sites?siteButtons:buttons)[index].focus({preventScroll:true})
      }
    }
  }
}

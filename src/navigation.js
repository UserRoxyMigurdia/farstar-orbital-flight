import {division} from './cruise.js'
import {holeOrbit} from './blackhole.js'
import {experiments} from './research.js'
import {routes,worlds,orbitSpeed} from './system.js'
import {by} from './hud.js'
import chart from '../assets/chart.jpg'
import lens from '../assets/lens.jpg'
import rings from '../assets/rings.png'

const degrees=Math.PI/180
const english=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Black hole']
const clamp=v=>Math.min(1,Math.max(0,v))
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

export function navigation(f,world,actions){
  const wrapper=by('navigator'),list=by('destinations'),main=by('ephemeris')
  const g=main.getContext('2d')
  const buttons=[],images=new Map()
  let low=false
  let selected=null,busy=false,artReady=false,atlas,ring,black
  const current=()=>selected===f.world
  function imageFor(w){
    if(w.id==='hole')return black
    if(!images.has(w.id))images.set(w.id,portrait(w,atlas,ring,864))
    return images.get(w.id)
  }
  function draw(){
    if(!selected||!artReady)return
    g.clearRect(0,0,main.width,main.height)
    const img=imageFor(selected)
    let seed=32713
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    for(let i=0;i<450;i++){
      const size=random()**4*1.91+.51
      g.fillStyle='rgba(197,213,234,'+(random()*.75+.11)+')'
      g.fillRect(random()*960,random()*504,size,size)
    }
    if(selected.id==='hole'){
      g.drawImage(black,0,-29,960,567)
    }else{
      const saturn=selected.index===6
      const width=saturn?966:861
      g.drawImage(img,(saturn?527:564)-width*.5,252-width*.285,width,width*.57)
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
    draw()
  }
  function select(w){
    if(busy)return
    selected=w
    const here=current(),hole=w.id==='hole'
    by('chartPrediction').hidden=!hole
    const playable=w.id==='saturn'&&!f.started&&!f.trial&&(f.fast||low)
    by('ringTrial').hidden=!playable
    by('portMode').hidden=w.id!=='saturn'||here
    text('portMode',low?'近环港':'高轨门')
    text('targetName',w.name)
    text('targetCode',english[w.index-1].toUpperCase())
    for(const [i,el] of buttons.entries()){
      const item=routes[i]
      el.setAttribute('aria-pressed',String(item===w))
      el.lastChild.textContent=item===f.world?'当前':f.book.has(item.id)?'已记录':item.id===f.destination?'已连接':f.visited.has(item.id)?'已抵达':''
    }
    const facts=hole?[['观测半径',holeOrbit.toFixed(2)+' Rs'],['中继周期','47 s'],['星门口径','228 m']]:
      [['轨道高度',fmt(w.height)+' km'],['环绕速度',orbitSpeed(w).toFixed(2)+' km/s'],['星门口径',fmt(228*w.scale)+' m']]
    by('navFacts').replaceChildren(...facts.map(([label,value])=>{
      const row=document.createElement('div'),number=document.createElement('b')
      number.textContent=value
      row.append(label,number)
      return row
    }))
    text('orbiterName',hole?'深空中继台':w.satellite+'  /  '+w.task)
    text('missionCode',w.code)
    text('missionText',hole?'调查失联的远星 04，比较中继台两侧的回执。':'跨度约 '+w.span+' m　'+w.hardware)
    by('logText').hidden=!f.book.has(w.id)
    text('logText',f.book.has(w.id)?experiments[w.id].note:'')
    if(w.id==='saturn'&&!here&&low){
      text('missionText','近环港　与冰群同向绕行。用常规推进靠近环面，注意避开冰块。')
      by('navFacts').children[0].replaceChildren('出门环高',Object.assign(document.createElement('b'),{textContent:'105 m'}))
      by('navFacts').children[1].querySelector('b').textContent=(Math.sqrt(w.mu/division.radius)/1000).toFixed(2)+' km/s'
    }else if(playable)text('missionText','高轨门　120 秒手动穿环。点下方高轨门或按 U 切换至近环港，低速飞入冰群。')
    else if(w.id==='saturn'&&!here&&!f.fast)text('missionText','运输艇可从近环港进入冰群。点高轨门或按 U 切换。')
    else if(w.id==='saturn'&&f.fast)text('missionText','按 4 标记卡西尼缝，X 切换场推进。到达环面前注意制动。')
    text('depart',here?(hole?'返回飞船':'标记本地卫星'):'连接并标记星门'+(matchMedia('(pointer:coarse)').matches?'':'　G'))
    text('navHint',here?'标记不改变航向和速度。':'穿过门环中心才会跃迁。出门时保留速度。')
    by('navError').hidden=true
    draw()
  }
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
  async function confirm(){
    if(busy||wrapper.hidden)return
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
      if(!f.setRoute(w.id,low))throw Error('route locked')
      actions.resume()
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
  by('portMode').onclick=changePort
  by('ringTrial').onclick=trial
  by('depart').onclick=()=>confirm()
  let prepared=false
  return {
    open(restore=false){
      if(busy||f.arrival||f.result)return
      actions.pause()
      low=f.lowLink
      text('shipName',f.callsign+'　/　NAV')
      text('currentOrbit',f.world.name+'轨道')
      text('navProgress','观测记录　'+f.book.count+' / 8')
      wrapper.hidden=false
      select(restore===true?selected:worlds[f.destination])
      by('console').focus({preventScroll:true})
      by('console').scrollTop=0
      if(!prepared){prepared=true;prepare().catch(()=>{prepared=false})}
    },
    key(code){
      if(busy)return
      if(code==='KeyU')return changePort()
      if(code==='KeyK')return trial()
      if(code==='KeyO'&&selected.id==='hole')return actions.predict()
      if(['Escape','KeyN','KeyP'].includes(code))return actions.resume()
      if(code==='Enter'||code==='KeyG')return confirm()
      const digit=/^(Digit|Numpad)[1-9]$/.test(code)?Number(code.at(-1)):0
      const dir=['ArrowUp','ArrowLeft'].includes(code)?-1:['ArrowDown','ArrowRight'].includes(code)?1:0
      if(dir||digit){
        const index=digit?digit-1:(selected.index-1+dir+routes.length)%routes.length
        select(routes[index])
        buttons[index].focus({preventScroll:true})
      }
    }
  }
}

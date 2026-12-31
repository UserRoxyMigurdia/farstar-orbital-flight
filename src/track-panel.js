import {advice,profile} from './pilot-guide.js'
import {Vector3} from 'three'
import {engineState} from './flight-feel.js'
const by=id=>document.getElementById(id)
const tau=Math.PI*2
const minus='−'
const num=(n,d=1)=>Math.abs(n).toFixed(d)
const sign=n=>Math.abs(n)<.05?'':n<0?minus:'+'
const speed=n=>Math.abs(n)>=1000?num(n/1000,Math.abs(n)>1e6?1:3)+' km/s':num(n)+' m/s'
const range=m=>m==null?'开放':(m<0?minus:'')+(Math.abs(m)>1e9?num(m/1e9,2)+' Gm':num(m/1000,Math.abs(m)<1e7?1:0)+' km')
const clock=t=>t<100?num(t,2)+' s':t<3600?Math.floor(t/60)+'m '+Math.floor(t%60)+'s':
  t<86400?num(t/3600,2)+' h':num(t/86400,1)+' d'
const fix=p=>num(p.lat)+'°'+(p.lat<0?'S':'N')+'  '+num(p.lon)+'°'+(p.lon<0?'W':'E')
const cyan='#a1e2db',amber='#ffc18c',grey='#91a6b0'

function trace(canvas,a){
  const g=canvas.getContext('2d')
  const {events,points,radius,top}=a
  const size=Math.max(radius,...points.map(p=>Math.hypot(p.x,p.y)))
  const log=size>radius*3
  const length=r=>log?24*Math.log1p(r/radius)/Math.LN2:65*r/size
  const project=r=>log?length(r)*65/length(size):length(r)
  const coords=p=>{
    const d=Math.hypot(p.x,p.y)||1,k=project(d)/d
    return [154+p.x*k,86-p.y*k]
  }
  const circle=(x,y,r,ink,fill=false)=>{
    g.beginPath();g.arc(x,y,r,0,tau)
    if(fill){g.fillStyle=ink;g.fill()}else{g.strokeStyle=ink;g.stroke()}
  }
  const line=(x,y,u,v,color)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.stroke()
  }
  function text(s,x,y,color=grey,align='left'){
    g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y)
  }
  g.setTransform(2,0,0,2,0,0)
  g.clearRect(0,0,308,172)
  g.font='12px Consolas, monospace'
  g.lineWidth=.8
  for(let i=0;i<72;i++){
    const x=Math.cos(i*tau/72),y=Math.sin(i*tau/72),n=i%9===0?69:73
    line(154+x*n,86+y*n,154+x*76,86+y*76,'#6c95a061')
  }
  g.setLineDash([2,5])
  line(6,86,302,86,'#64869488');line(154,3,154,169,'#64869488')
  g.setLineDash([])
  const body=project(radius)
  const gradient=g.createRadialGradient(154-body*.32,86-body*.64,0,154,86,body)
  gradient.addColorStop(0,'#203b46');gradient.addColorStop(1,'#0d1a23')
  circle(154,86,body,gradient,true)
  circle(154,86,body,'#597987')
  line(149,86,159,86,'#76939b');line(154,81,154,91,'#76939b')
  if(top)circle(154,86,project(radius+top),'#c5a37399')
  if(a.shell>top){
    g.setLineDash([3,3]);circle(154,86,project(radius+a.shell),grey);g.setLineDash([])
  }
  const enter=a.inside?0:events.entry?.t??Infinity
  g.lineWidth=1.45
  for(let i=1;i<points.length;i++){
    const p=points[i-1],b=points[i]
    if(p.t>=enter)g.setLineDash([2.5,2])
    line(...coords(p),...coords(b),p.t>=enter?amber:cyan)
  }
  g.setLineDash([])
  const [x,y]=coords(points[0])
  const dir=Math.atan2(-a.radial,a.tangent)
  g.save();g.translate(x,y);g.rotate(dir);g.fillStyle='#f5faf7'
  g.beginPath();g.moveTo(6,0);g.lineTo(-4,3.6);g.lineTo(-2,0);g.lineTo(-4,-3.6);g.fill();g.restore()
  if(a.e>.002)for(const [key,label] of [['peri','Pe'],['apo','Ap']]){
    if(!events[key])continue
    const [u,v]=coords(events[key])
    if(Math.hypot(x-u,y-v)<8)continue
    circle(u,v,2.4,cyan,true)
    const side=u>154
    text(label,u+(side?7:-7),v+3,cyan,side?'left':'right')
  }
  const hit=events.entry??events.moon??events.surface??events.encounter??events.exit
  if(hit){
    const [u,v]=coords(hit)
    circle(u,v,3.6,amber);circle(u,v,1.5,amber,true)
    const end=Math.max(32,Math.min(140,v+20))
    line(u+4,v,233,end,'#dca56ea8')
    text(events.entry?'入气':events.moon?'卫星':events.surface?'基准面':events.exit?'出界':'交会',237,end+4,amber)
  }
  text('COAST',4,15,cyan)
  text(log?'对数径向':'等比',304,15,grey,'right')
  text('+'+clock(a.duration),4,164)
  text('e '+a.e.toFixed(a.e>1000?0:3),304,164,grey,'right')
}

function describe(f,a){
  const {events:e,brake:b,assist,inside}=a
  const surface=f.world.index>=5?'1 bar':f.solar?'光球':'地表'
  let next='',note='',burn='',warn=false
  if(e.entry||inside){
    next=inside?'已入大气　·　真空轨迹仅供参考':'入气 '+clock(e.entry.t)+'　'+fix(e.entry)
    note=e.surface?'忽略气阻　至'+surface+' '+clock(e.surface.t):'掠过大气　气阻将改变轨迹'
  }else if(e.surface||e.moon){
    next=(e.moon?'卫星撞击':surface+'撞击')+'　'+clock((e.moon||e.surface).t)
    note=e.surface?.lat!==undefined?fix(e.surface):'滑行路径与天体相交'
  }else if(e.encounter){
    next=e.encounter.name+'引力区　'+clock(e.encounter.t)
    note='抵近后切换至行星参考系'
  }else if(assist){
    next='飞掠近心点　'+clock(e.peri.t)+'　偏转 '+num(assist.deflection)+'°'
    note='理想借力　日心 '+sign(assist.gain)+speed(assist.gain)
  }else if(e.exit){
    next='离开引力区　'+clock(e.exit.t)
    note='越界后按日心航迹计算'
  }else{
    const target=[['近心点',e.peri],['远心点',e.apo]].filter(([,p])=>p).sort((x,y)=>x[1].t-y[1].t)[0]
    next=target&&a.e>.002?'至'+target[0]+'　'+clock(target[1].t):'当前高度圆轨速度　'+speed(a.circular)
    note='切向补差 '+sign(a.circular-a.tangent)+speed(a.circular-a.tangent)+'　径向需归零'
  }
  if(b){
    const target=a.shell>a.top?'420 km':a.top?'入气线':surface
    const key=matchMedia('(pointer:coarse)').matches?'反推':'S'
    warn=b.status==='late'||b.status==='reserve'||b.wait<2
    // Never round a deadline up. One heavy-field tick can cover tens of km.
    const latest=Math.floor((b.wait||0)*100)/100
    const message={late:'已过反推窗口',reserve:'推力储备不足',locked:'主驱闭锁',attitude:'反推方向不合适',uncertain:'未解出制动窗口',
      burning:b.hold<.01?'接近径向零速　松开'+key:key+' 保持约 '+clock(b.hold||0),
      window:(latest<.01?'立即 '+key:key+' 最迟 '+clock(latest)+' 后')+' · 约 '+clock(b.hold||0)}
    burn=target+'　'+message[b.status]
  }else if(inside)burn='气动载荷与热损伤由入气仪表显示'
  else if(a.escape)burn='双曲余速　'+speed(Math.sqrt(Math.max(0,a.tangent**2+a.radial**2-2*a.circular**2)))
  else if(a.period)burn='瞬时周期　'+clock(a.period)+'　·　无推力外推'
  return {next,note,burn,warn}
}

export function trackPanel(f){
  const root=by('trackPanel'),button=by('trackButton')
  const correction=new Vector3()
  const label=(name,text,caution=false)=>{
    const el=by('track'+name)
    if(el.textContent!==text)el.textContent=text
    el.classList.toggle('caution',caution)
  }
  let active=false,last=null,details=false,burnLength=0
  const touch=matchMedia('(pointer:coarse)').matches
  const keys={X:'抗压',W:'推进',S:'反推',N:'航线',8:'快进'}
  function toggle(){
    if(f.deep||f.arrival||f.result)return
    active=!active
    button.setAttribute('aria-pressed',String(active))
    if(!active)root.hidden=true
  }
  function update(a){
    const disabled=f.deep||f.arrival>0||!!f.result
    button.hidden=disabled
    root.hidden=!active||disabled||!a||a.id!==f.body
    if(root.hidden)return null
    const advanced=by('hud').classList.contains('detailed')
    if(a!==last||advanced!==details){
      last=a;details=advanced
      if(advanced)trace(by('flightPlot'),a)
      else profile(by('routeView'),f,a)
      const threat=a.inside||a.events.entry||a.events.moon||a.events.surface
      label('Body',(f.solar?'日心':f.world.name)+' / 滑行预报')
      const inserted=f.far&&a.ap!=null&&a.pe>=400000&&a.ap<=440000
      label('Type',threat?'相交航迹':inserted?'420 km 入轨':a.assist?'双曲飞越':a.escape?'逃逸轨道':a.e<.002?'近圆轨道':'椭圆轨道',!!threat)
      label('Pe',range(a.pe),a.pe<a.top)
      label('Ap',range(a.ap))
      label('Radial',sign(a.radial)+speed(a.radial))
      label('Tangent',speed(a.tangent))
      const {next,note,burn,warn}=describe(f,a)
      label('Next',next,!!threat)
      label('Fix',note)
      label('Burn',burn,warn)
      const trim=by('trackTrim')
      trim.hidden=a.inside||!!a.assist||!!a.brake
      if(!trim.hidden)trim.textContent='◇ 此处圆化 Δv　'+speed(a.delta)
    }
    if(!details){
      const cue=advice(f,a)
      if(a.brake?.status==='burning'){
        burnLength=Math.max(burnLength,a.brake.hold)
        cue.level=1-a.brake.hold/Math.max(.01,burnLength)
      }else burnLength=0
      by('pilotGuide').classList.toggle('risk',cue.risk)
      by('pilotAction').textContent=cue.title
      by('pilotKey').textContent=touch&&cue.key==='X'&&f.helm.preparing?'中止':(touch?keys[cue.key]:cue.key)||'↝'
      by('pilotTipText').textContent=cue.detail
      by('pilotMeter').hidden=cue.level===null
      if(cue.level!==null)by('pilotMeter').firstElementChild.style.transform='scaleX('+cue.level+')'
    }
    const engine=engineState(f)
    label('Engine',engine.stage+'　'+num(engine.acceleration,engine.acceleration<10?2:0)+' m/s²'+
      (f.heavy?'　结构 '+num(engine.stress*100,0)+'%':'　输出 '+num(engine.load*100,0)+'%'),engine.stress>=1)
    if(f.helm.preparing||f.helm.recovery){
      const seconds=f.helm.timerSeconds
      label('Engine',(f.helm.recovery?'缓冲液回收':f.helm.phase[1])+'　'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))
    }
    by('thrustStrip').firstElementChild.style.transform='scaleX('+engine.load+')'
    if(by('trackTrim').hidden||a.delta<.05)return null
    return correction.fromArray(a.correction).normalize().applyQuaternion(f.q.clone().invert())
  }
  return {toggle,update,get active(){return active}}
}

import {facility,facilityVisible} from './earthworks.js'
import {matchTolerance} from './docking.js'
import {canFastPrep} from './sim-core.js'

export function advice(f,a){
  const b=a.brake,e=a.events
  const cue=(key,title,detail,risk=false,level=null)=>({key,title,detail,risk,level})
  if(f.air||a.inside)return cue('','正在穿过大气','热量和气阻会改变航迹',true)
  if(f.landed&&f.variant?.hover&&!f.autopilot)return cue('B','悬浮停泊','反重力门出舱，按住 Shift 起飞')
  if(f.landed&&!f.autopilot)return cue(f.heavy?'Shift':'E',f.landed.pad?'千帆停机坪':'月面停泊','按住上升离开月面')
  if(e.moon&&!(f.mark==='qianfan'&&f.autopilot))return cue('','即将撞上卫星','向侧面转移，避开橙色交点',true)
  if(f.autopilot){
    const {phase,rate,warp}=f.autopilot
    return cue('8','巡航 · '+phase,rate<warp?'已限速至 '+rate+'×，设定 '+warp+'×':'切换时间倍率，手动操纵可接管')
  }
  if(f.helm.finalSeconds)return cue('X','场驱倒计时','松开推力键，解锁后再点火')
  if(f.helm.preparing)return f.fastPrep?cue('8','正在快进','再次按下恢复实时'):
    canFastPrep(f)?cue('8','抗压准备中','可以快进到倒计时'):cue('','等待解锁','松开推力键，保持航向')
  if(f.helm.interlock)return cue('','松开操纵键','主驱已闭锁',true)
  if(f.velocityMatch)return cue('空格',f.relative.length()<matchTolerance?'保持相对静止':'自动匹配速度','再按一次解除，手动推力可接管')
  if(f.mark==='moon')return f.aligning?cue('0','Luna · 跟踪月心','推力手动，解除跟踪可自主转向'):cue('0','对齐月心',f.variant?.hover?'9 自动巡航至千帆上空悬停':'9 自动巡航至千帆船厂着陆')
  const site=facility(f.mark)
  if(site){
    if(e.entry||e.surface||!facilityVisible(f,site.id))return cue('','航线被遮挡','先绕开行星，再接近'+site.name,true)
    if(f.closing>1&&f.distance-site.span/2<=Math.max(f.stopDistance,8*f.closing))
      return cue('空格','接近'+site.name,'匹配目标速度，留出制动距离',true)
    if(!f.aligning)return cue('0','对齐'+site.name,'跟踪目标朝向，推力由你控制')
    return cue('空格','跟踪'+site.name,'按一次自动匹配相对速度')
  }
  const far=f.far&&f.course==='earth'&&a.height>1e7
  if(far&&!f.cruise)return cue('X','启动抗压准备','等主驱上线再向地球推进')
  if(!b&&f.heavy&&f.helm.holds.z>0&&a.radial>=0)return cue('','松开反推','径向速度已经归零')
  // These burn cues only apply to the nose-inward Earth training run.
  // Leave a pilot who has changed the heading in charge of the new course.
  const aligned=far&&f.localSpeed.z<=1&&f.target.clone().sub(f.p).normalize()
    .applyQuaternion(f.q.clone().invert()).z<-.985
  if(aligned&&!b&&a.radial<=1&&!a.inside)return cue('W','前推接近地球','按住前推，等待滑行提示')
  if(b){
    if(b.status==='burning')return b.hold<.03?cue('','松开反推','检查是否需要侧推入轨'):
      cue('S','保持反推','进度到头时松手',false,1-Math.min(1,b.hold/12))
    if(b.status==='window'){
      if(b.wait<=2.6)return cue('S','现在反推','松开前推，按住反推减速',true,1)
      if(aligned&&b.wait>8)return cue('W','前推接近地球','按住前推，等待滑行提示',false,Math.min(1,8/b.wait))
      if(b.wait<=12)return cue('','松手滑行','准备反推，等橙色提示',false,1-(b.wait-2.6)/9.4)
      return cue('','可以滑行','留意反推提示，保持船头朝向')
    }
    if(b.status==='attitude')return cue('','调整船头','反推方向应朝向行星外侧',true)
    if(b.status==='late')return cue('S','反推已经偏晚','尽快减速，可能越过目标高度',true)
    if(b.status==='reserve')return cue('','推进余量不足','全力制动也可能无法停下',true)
    if(b.status==='locked')return cue('','主驱暂时闭锁','松开推进键，等待解锁',true)
    return cue('','暂时无法预测','留出更多制动空间',true)
  }
  if(e.entry||e.surface)return cue('',e.entry?'将进入大气':'航线与地面相交','改变航向，避开橙色交点',true)
  if(e.encounter)return cue('','接近'+e.encounter.name,'将进入行星引力区')
  if(a.assist)return cue('','将绕过行星','引力会改变滑行方向')
  if(e.exit||a.escape)return cue('','即将远离'+f.world.name,'检查星图上的下一站')
  if(far)return cue('','对准地球','把目标框移到船头十字线')
  if(f.mark==='gate'){
    if(f.intercept&&!f.intercept.clear)return cue('','航迹擦过门框','用侧推对准门心',true)
    if(f.intercept?.clear)return cue('','航线通过门心','松手滑行，穿门后减速')
    if(!f.started)return cue('N','选择目的地','对准门心后推进，或选就近探索')
  }
  if(f.mark==='port'&&f.canMatch)return cue('','接近空间站','松手让飞船匹配相对速度')
  return a.e<.01?cue('','轨道平稳','松手即可绕行'):cue('','沿轨道滑行','飞船会随引力改变高度')
}

// An altitude profile, read from left to right. Each point is sampled from
// the existing coast predictor. Only the display compresses the heights.
export function profile(canvas,f,a){
  const ctx=canvas.getContext('2d')
  const e=a.events,hit=e.entry||e.moon||e.surface||e.encounter||e.exit
  const danger=a.inside||e.entry||e.moon||e.surface
  const sky='#9ae6da',warn='#ffb078',color=danger?warn:sky
  const limit=hit?.t||a.duration||1
  const path=a.points.filter(p=>p.t<limit)
  path.push(hit||a.points.at(-1))
  const height=p=>Math.max(0,Math.hypot(p.x,p.y)-a.radius)
  const range=Math.max(1,a.top*2,...path.map(height))
  const horizon=x=>89+((x-144)/36)**2
  const position=p=>{
    const x=21+Math.min(1,p.t/limit)*246
    return [x,horizon(x)-Math.sqrt(height(p)/range)*72]
  }
  const line=(x,y,u,v)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()}
  const dot=(x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
  ctx.setTransform(2,0,0,2,0,0)
  ctx.clearRect(0,0,288,118)
  ctx.save()
  ctx.font='12px "Microsoft YaHei UI",sans-serif'
  const tint='#'+(f.world.tint??0xf4cf8f).toString(16).padStart(6,'0')
  const fill=ctx.createLinearGradient(0,82,0,118)
  fill.addColorStop(0,tint+'88');fill.addColorStop(1,tint+'08')
  ctx.beginPath();ctx.moveTo(0,horizon(0));ctx.quadraticCurveTo(144,73,288,horizon(288))
  ctx.strokeStyle=tint;ctx.lineWidth=1;ctx.stroke()
  ctx.lineTo(288,118);ctx.lineTo(0,118);ctx.fillStyle=fill;ctx.fill()
  if(a.top){
    const thickness=Math.sqrt(a.top/range)*72
    ctx.beginPath();ctx.moveTo(0,horizon(0)-thickness);ctx.quadraticCurveTo(144,73-thickness,288,horizon(288)-thickness)
    ctx.setLineDash([2,4]);ctx.strokeStyle=tint+'88';ctx.stroke()
  }
  ctx.fillStyle='#dfecef';ctx.textAlign='center'
  ctx.fillText(f.world.name,144,108)
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([5,3])
  const points=path.map(position)
  ctx.beginPath()
  for(const p of points)ctx.lineTo(...p)
  ctx.stroke();ctx.setLineDash([])
  const [x,y]=points[0],[u,v]=points.at(-1)
  const [x1,y1]=points.find(p=>p[0]>x+4)??points.at(-1)
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(y1-y,x1-x))
  ctx.fillStyle='#f7ffff';ctx.beginPath()
  ctx.moveTo(12,0);ctx.lineTo(-9,-7);ctx.lineTo(-5,0);ctx.lineTo(-9,7);ctx.fill()
  ctx.restore()
  dot(u,v,8,color+'33');dot(u,v,3.4,color)
  ctx.textAlign='left';ctx.fillStyle='#f6ffff'
  ctx.fillText('本船',9,y>64?y-16:y+23)
  ctx.fillStyle=color;ctx.textAlign='right'
  ctx.fillText(a.inside?'大气内':e.entry?'入气':e.surface||e.moon?'撞击':e.encounter?'抵近':e.exit?'离开':'滑行后',279,v>53?v-14:v+23)
  ctx.restore()
}

import {earthTarget} from './earthworks.js'
import {Vector3} from 'three'
import {lockOffset,axisLimit,matchTolerance} from './docking.js'
import {beam,geometry,echoDelay} from './survey.js'
import {experiments,evidenceTitle} from './research.js'

const deg=180/Math.PI
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.dot(b))))*deg
// Entering the measurement corridor changes the reticle from the rendezvous
// point to the distant star field. Use the same ray for steering and sensing.
export function aimVector(f){
  if(f.mark==='axis'&&geometry(f.p,f.surveyOffset).inside)return beam.clone().multiplyScalar(10000)
  return f.target.clone().sub(f.p)
}
export function sight(f){
  return aimVector(f).normalize().applyQuaternion(f.q.clone().invert())
}
const forward=new Vector3(0,0,-1)
export function windowState(f){
  const setting=experiments[f.body]?.window
  if(!setting)return null
  const [cycle,width,offset]=setting
  const t=(f.orbitTime+offset)%cycle
  return {open:t<width,left:(t<width?width:cycle)-t}
}

// All conditions are sampled at physics cadence. The display reads the same
// conditions as the receiver. Looking at a target with a free camera is not aim.
export function instrument(f){
  const {mark,book}=f
  if(f.job||earthTarget(mark)||mark==='gate'||mark==='ring'||mark==='world')return null
  const axis=mark==='axis',port=mark==='port',probe=mark==='probe'
  const exp=probe?experiments[f.body]:null
  const geometryNow=axis?geometry(f.p,f.surveyOffset):null
  const align=angle(sight(f),forward)
  const r=Math.hypot(f.p.x,f.p.y)
  const d=f.distance
  const padding=f.surveyOffset??0
  const probeReach=f.heavy&&!f.variant?19:padding
  const min=probe?f.world.span*.5+10+probeReach:port?f.dockMin:17+padding
  const max=probe?f.world.standoff+(f.heavy&&!f.variant?32:12+padding):port?f.dockMax:(mark==='relay'?42:29)+padding
  const limit=axis?.35:port?.5:probe?.65:.55
  const cone=axis?6:port?7:9
  let id=probe?f.body:mark
  const window=windowState(f)
  const baseline=exp?.baseline
  const gap=f.firstFix?f.p.distanceTo(f.firstFix):0
  let issue=''
  if(axis&&!geometryNow.inside)issue='靠近测点'
  else if(!axis&&(d<min||d>max))issue=d<min?'退离目标':'进入量程'
  else if(port&&f.sail&&(f.rig.open||f.rig.spread))issue='先收帆再对接'
  else if(port&&(f.p.z<=0||r>lockOffset))issue='从正面收拢轴偏'
  else if(port&&angle(forward.clone().applyQuaternion(f.q),forward)>axisLimit)issue='船首偏离对接轴'
  else if(port&&f.canMatch&&!f.matching&&f.power>0)issue='松开推力键'
  else if(port&&f.matching&&f.speed>=matchTolerance)issue='相对速度归零中'
  else if(f.speed>limit)issue='降低相对速度'
  else if(align>cone)issue=axis?'对准星野':'对准目标'
  else if(axis&&!geometryNow.blocked&&geometryNow.offset<5)issue='离开波束边缘'
  else if(baseline&&f.firstFix&&gap<baseline)issue='拉开基线'
  else if(probe&&window&&!window.open)issue='等待窗口'
  const voice=axis&&book.calibrated&&!book.has('voice')&&geometryNow.offset>=5
  if(voice)id='voice'
  const sampled=axis?!voice&&book.has(geometryNow.blocked?'shadow':'clear'):book.has(id)
  const seconds=port?2:axis?(voice?4:echoDelay):probe?3:mark==='relay'?2:2.6
  return {id,issue,align,cone,min,max,limit,r,geometryNow,window,baseline,gap,seconds,sampled,voice}
}

export function receive(f,dt,pressed){
  const s=f.survey
  const state=pressed?instrument(f):null
  const listening=state&&!state.issue&&!state.sampled
  const pulse=listening&&state.id==='axis'
  const result=f.deep&&s.tick(f.p,dt,pulse)
  if(result){
    const offset=state.geometryNow.offset.toFixed(1)
    f.record(result,'轴偏 '+offset+' m　·　T + 2.6 s')
  }
  if(!listening||pulse){
    f.link=s.sample?s.phase/echoDelay:0
    return
  }
  const {id,seconds,baseline,gap}=state
  f.link=Math.min(1,f.link+dt/seconds)
  if(f.link<1-1e-9)return
  f.link=0
  if(id==='port'){
    if(f.book.has('voice')){
      f.book.delivered=true
      f.book.revision++
    }
    f.result='docked'
  }else if(baseline&&!f.firstFix){
    f.firstFix=f.p.clone()
    f.notify('第一站已测　·　移动至少 '+baseline+' m 后复测')
  }else if(id==='voice'&&!f.book.tuned){
    f.notify('仅有底噪　·　核对听雷和牧环的频谱记录')
  }else{
    const detail=id==='voice'?(f.book.frequency/10).toFixed(1)+' MHz':baseline?'基线 '+gap.toFixed(1)+' m':'距离 '+f.distance.toFixed(1)+' m'
    f.record(id,detail)
    f.firstFix=null
  }
}

export function notice(id){return '已归档　'+evidenceTitle(id)+'　·　J 查看'}

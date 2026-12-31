import {legs,reach,lockSpeed,recoveryState} from './rescue.js'
import {ringMotion} from './ring-space.js'

const by=id=>document.getElementById(id)
const key='farstar.rescue.v1'
const pad=n=>String(n+1).padStart(2,'0')
const seconds=t=>t.toFixed(1)+' s'
const comms=[
  ['天枢　中继已装船。穿门后记得反推。','牧环　收到信号。稳住，我来接通频道。'],
  ['牧环　冰粒挡着信号，往下飞一点。','白鹭　……有人吗……我们穿了门……','牧环　定位收齐了！拉起，脱离冰群。'],
  ['白鹭　看见你了！我们在闪橙灯。','白鹭　两个座椅都锁好了，等你投索。','白鹭　接上了！我们在向你靠拢。']
]
export const hints=[
  '保持出发朝向，推到 30 m/s 左右松手。穿门后速度会保留，反推到 12 m/s 以内，松手稳住 2.5 秒。',
  '缓慢下降到接收带，在带内累计停留 6 秒，收齐后再上升。飞出接收带也会保留已经收到的录音。',
  '朝橙灯靠近，进入 150 m 内并把相对速度降至 6 m/s 以内。按住投索 2 秒，松开推进键等待回收。'
]
export function readScores(storage){
  try{
    const data=JSON.parse(storage.getItem(key))
    if(Array.isArray(data))return legs.map((_,i)=>{
      const r=data[i]
      return Number.isFinite(r?.time)&&r.time>0?{time:r.time,skill:r.skill===true}:null
    })
  }catch{}
  return legs.map(()=>null)
}
export function recordRun(records,job,time){
  const prior=records[job.index]
  const best=!prior||time<prior.time
  records[job.index]={time:best?time:prior.time,skill:job.skill||!!prior?.skill}
  return best
}

// Read-only guidance. Check the velocity in ship axes before recommending
// a key: a pilot who has turned around must not get a backwards burn cue.
export function directions(f,touch){
  const j=f.job,v=f.localSpeed
  const push=touch?'推进':'W',brake=touch?'反推':'S'
  const up=touch?'上升':f.heavy?'Shift':'E',down=touch?'下降':f.heavy?'Ctrl':'Q'
  const capture=touch?'投索':f.heavy?'Enter':'空格'
  const stop=v.z>0?push:brake
  const slow=limit=>Math.hypot(v.x,v.y)>limit&&Math.abs(v.z)<limit?
    '用侧推和升降抵消漂移':'按住 '+stop+'　降到 '+limit+' m/s 以内'
  if(j.index===0){
    if(!f.transits){
      const hit=f.intercept
      if(hit&&!hit.clear)return ['避开门框','侧移，让门心偏距回到安全范围']
      if(!hit&&f.speed>2&&f.closing<=0)return ['正在远离星门','用 '+stop+' 抵消漂移，再对准门心']
      if(!j.coast)return ['穿过土星星门','按住 '+push+'　加速到 30 m/s']
      if(f.speed>43)return ['进门太快','轻按 '+stop+'　减到 40 m/s']
      return ['航迹通过门内','松开推进键，出门后用 '+brake+' 减速']
    }
    return f.speed>12?['接通中继',slow(12)]:['中继握手　'+seconds(j.progress*2.5)+' / 2.5','松手滑行，速度保持在 12 m/s 内']
  }
  if(j.index===1){
    const ring=ringMotion(f),h=ring.height,rate=ring.relative.dot(ring.normal)
    const zone=j.floor+'–'+j.ceiling+' m'
    const height='环高 '+h.toFixed(0)+' m'
    if(j.phase===2)return ['录音收齐　'+height,'按住 '+up+'　升至 '+j.exit+' m']
    if(h<j.floor||rate< -5||h+rate*3<j.floor+4&&rate< -1)
      return ['注意冰群　'+height,'按住 '+up+'　止住下沉']
    if(h>j.ceiling)return ['降至 '+zone,rate> -2.6?'按住 '+down+'　缓慢下降':'松手滑行，接近冰群再按 '+up]
    return ['收听 '+seconds(j.progress*6)+' / 6　'+height,rate>2.5?'轻按 '+down+'　保持在 '+zone:'保持在 '+zone+'，收齐后拉起']
  }
  const {ready,distance,speed,closing}=recoveryState(f)
  if(j.phase===2){
    if(j.cradle)return ['缓冲架接触','保持滑行，等待锁紧']
    const title='收索　'+Math.round(distance)+' m　'+speed.toFixed(1)+' m/s'
    if(speed>=17)return [title,'收索过快！松开快收，用 '+stop+' 减速']
    if(j.fastReel)return [title,speed>=9?'松开快收！绳索仍有拉力':'接近 9 m/s 时松开快收']
    if(!j.released)return [title,'已接索，松开投索键']
    if(speed>=9||distance<j.berth+30)return [title,'松手滑行，等待缓冲架接住']
    return [title,touch?'可轻按快收，9 m/s 前松手':'可轻按 '+capture+' 快收，9 m/s 前松手']
  }
  if(ready)return ['投索窗口　'+Math.round(distance)+' m',touch?'按住投索 2 秒':'按住 '+capture+'　投索 2 秒']
  const safeStop=f.stopDistance+Math.max(0,closing)*.45
  if(speed>lockSpeed&&distance<reach+Math.min(80,safeStop*.6))return ['匹配救生舱速度',slow(lockSpeed)]
  if(closing<1)return ['接近橙色闪灯','对准目标，轻按 '+push+' 接近']
  return ['接近救生舱　'+Math.round(distance)+' m',!f.started?'轻按 '+push+'　起步后松手滑行':'松手滑行，接近 150 m 再按 '+brake]
}

export function rescuePanel(f,audio,coarse){
  let scores
  try{scores=readScores(localStorage)}catch{scores=legs.map(()=>null)}
  const next=()=>Math.max(0,scores.findIndex(r=>!r))
  let stage='',stamp=-1,heard=0,recorded=false,newBest=false,stored=true
  function reset(){
    stage='';stamp=-1;heard=0;recorded=false;newBest=false;stored=true
  }
  function list(){
    const ix=next()
    by('jobCount').textContent=scores.filter(Boolean).length+' / 3　完成'
    for(const [i,leg] of legs.entries()){
      const r=scores[i],row=by('job'+i)
      row.setAttribute('aria-current',String(i===ix))
      const best=row.querySelector('.best')
      best.textContent=r?seconds(r.time):i===ix?'待出发':'可选'
      const goal=document.createElement('small')
      goal.textContent=(r?.time<=leg.goal?'✓ ':'目标 ')+leg.goal+' s'
      best.append(goal)
      const bonus=row.querySelector('.bonus')
      bonus.textContent=(r?.skill?'◆  ':'◇  ')+leg.tip
    }
  }
  function update(){
    const j=f.job,offer=!j&&f.inHangar&&!f.result&&!f.unattended&&!f.arrival&&f.mark==='gate'
    by('quickJob').hidden=!offer
    if(offer){
      const ix=next()
      const msg=pad(ix)+'　'+legs[ix].name+'　·　约半分钟'
      if(by('jobTease').textContent!==msg)by('jobTease').textContent=msg
    }
    const panel=by('jobReadout')
    if(j?.contract)return
    panel.hidden=!j||!!f.arrival||!!f.impact||!!f.result
    if(panel.hidden)return
    const leg=legs[j.index],id=j.index+'-'+j.phase
    const [title,action]=directions(f,coarse)
    if(id!==stage){
      if(stage)audio.radio(true)
      stage=id;stamp=f.time
      by('jobRadio').textContent=comms[j.index][j.phase]
    }
    if(j.index===1&&j.phase===1&&Math.floor(j.progress*6)>heard){
      heard=Math.floor(j.progress*6)
      audio.click(540+heard*76,.085)
    }
    by('jobRadio').hidden=f.time-stamp>5.5
    by('jobTitle').textContent=pad(j.index)+'　'+leg.name
    by('jobTime').textContent=seconds(f.time)
    by('jobAim').textContent=title
    by('jobCue').textContent=action
    panel.classList.toggle('caution',j.index===2&&j.phase===2&&!j.cradle&&
      (j.fastReel?f.relative.length()>=9:f.relative.length()>=17))
    by('jobProgress').style.transform='scaleX('+j.progress+')'
  }
  function report(){
    const j=f.job,leg=legs[j.index],ok=f.result==='jobDone'
    if(ok&&!recorded){
      newBest=recordRun(scores,j,f.time)
      recorded=true
      try{localStorage.setItem(key,JSON.stringify(scores))}catch{stored=false}
    }
    const nextLeg=ok&&j.index<legs.length-1
    by('continueJob').hidden=!nextLeg
    if(nextLeg)by('continueJob').textContent='下一段　'+legs[j.index+1].name
    by('resume').textContent='返回自由飞行'
    by('resume').classList.toggle('primary',!nextLeg)
    by('archiveBtn').hidden=by('archive').hidden=true
    by('eyebrow').textContent='白鹭搜救　/　'+pad(j.index)+'　'+leg.name
    if(!ok){
      if(f.result==='podImpact'&&j.phase===2){
        by('brief').textContent='接索后速度过大，缓冲架没能刹住救生舱。下次松开投索键，等绞盘常速收回。'
      }else by('brief').textContent+=' '+hints[j.index]
      return
    }
    by('panelTitle').textContent=['中继已接通','锁定求救位置','两名船员已获救'][j.index]
    by('brief').textContent=leg.done
    by('archive').hidden=false
    by('archive').textContent=(j.skill?'◆ '+leg.skill+'　达成':'额外挑战　'+leg.tip)+'　·　'+
      (f.time<=leg.goal?'限时达成':'限时目标 '+leg.goal+' s')+(stored?'':'　·　成绩仅本次有效')
    by('stats').replaceChildren()
    for(const [title,val] of [['本段用时',seconds(f.time)],[newBest?'个人新纪录':'个人最佳',seconds(scores[j.index].time)],['已完成',scores.filter(Boolean).length+' / 3']]){
      const el=document.createElement('div'),b=document.createElement('b')
      el.textContent=title;b.textContent=val;el.append(b);by('stats').append(el)
    }
  }
  return {list,next,reset,update,report}
}

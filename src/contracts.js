import {Vector3} from 'three'
import {planetList} from './system.js'
import {capsule,podRadius,lineReach} from './rescue.js'

const V=(...a)=>new Vector3(...a)
const types=['scan','salvage','rescue']
const finds=['晨昏线的陨坑','云层下的雷暴','极光下的船队','峡谷中的旧信标','风暴里的低频脉冲','环缝中的冰屑','倾斜的磁极','暗面风暴']
const discoveries=[
  '拼图里有一列静止不动的阴影。沿着晨昏线放大，能看见早期勘探车留下的轮迹。',
  '雷声间隔里有段人声。“浮空站收到，今天能从云缝里看见太阳。”落款是三十年前。',
  '极光下的亮点组成了一支远行船队。最后一艘向地球发回了第一次出航的合影。',
  '峡谷深处还亮着一枚旧信标。它一直在发送同一条短讯，前方有水冰。',
  '风暴里传来的敲击声来自一艘无人气球，磁暴刚刚让它的发报机重新上线。',
  '冰粒间的回波拼出一片薄帆。帆上的编号属于第一支穿过环缝的运输队。',
  '磁极偏转处的信号来自一对探针。两枚探针失联多年，仍然在彼此校时。',
  '黑暗风暴的边缘浮现出一盏微灯。远征队的气象舱还在每天发回天气预报。'
]
const parts=['低温泵','导航芯','氦罐','备用线圈']
export const modules=[
  {id:'array',name:'广域阵列',cost:120,detail:'扩大探测范围，飞掠时更容易收齐信号'},
  {id:'line',name:'长距缆盘',cost:180,detail:'可在更远处投索，留出更长的减速距离'}
]
export const storeKey='farstar.outpost.v1'
const num=n=>Number.isSafeInteger(n)&&n>=0?n:0
export function readPort(storage,random=Math.random){
  let data
  try{data=JSON.parse(storage.getItem(storeKey))}catch{}
  const known=planetList.filter(w=>Array.isArray(data?.known)&&data.known.includes(w.id)).map(w=>w.id)
  return {credits:num(data?.credits),flights:num(data?.flights),saved:num(data?.saved),
    cargo:num(data?.cargo),known,array:data?.array===true,line:data?.line===true,
    seed:num(data?.seed)%2147483647||Math.ceil(random()*2147483646)||1}
}
export function upgrade(port,id){
  const m=modules.find(m=>m.id===id)
  if(!m||port[id]||port.credits<m.cost)return false
  port[id]=true;port.credits-=m.cost
  return true
}
// A dispatch cycle is stable across retries and reloads. Advance it only
// when the captain actually delivers the manifest to the station.
export function contract(port,kind,body){
  if(!types.includes(kind))return null
  let s=(port.seed%2147483646+types.indexOf(kind)*3491+port.flights*137)%2147483647||1
  const roll=n=>Math.floor((s=s*48271%2147483647)*n/2147483647)
  const circuit=planetList.slice(port.seed%8).concat(planetList.slice(0,port.seed%8))
  const unexplored=circuit.filter(w=>!port.known.includes(w.id))
  const first=unexplored[0]||circuit[port.flights%8]
  const w=body?planetList.find(w=>w.id===body):kind==='scan'?first:
    circuit[(circuit.indexOf(first)+(kind==='salvage'?3:5))%8]
  if(!w)return null
  const part=parts[roll(4)],rare=roll(3)===0
  const discovery=kind==='scan'&&!port.known.includes(w.id)
  const fee=kind==='scan'?(discovery?130:80):kind==='salvage'?(rare?230:160):190
  const name=kind==='scan'?finds[w.index-1]:kind==='salvage'?part+'回收':'失联的巡检艇'
  const distress=kind!=='rescue'&&roll(100)<55
  const story=kind==='scan'?discoveries[w.index-1]:''
  return {kind,body:w.id,name,fee,discovery,story,rare:rare&&kind==='salvage',distress,
    callAt:4+roll(6),offset:roll(29)-14,range:310+roll(81),cycle:port.flights}
}
export function settle(port,manifest){
  if(!manifest.length||manifest.some(c=>c.cycle!==port.flights))return 0
  let paid=0
  for(const c of manifest){
    if(c.kind==='scan'&&!port.known.includes(c.body))port.known.push(c.body)
    if(c.kind==='salvage')port.cargo++
    if(c.kind==='rescue')port.saved+=2
    paid+=c.fee
  }
  port.credits+=paid;port.flights++
  port.seed=port.seed*48271%2147483647||1
  return paid
}

export function startContract(f,c,port){
  if(!c||!types.includes(c.kind)||!planetList.some(w=>w.id===c.body))return false
  f.reset()
  f.body=c.body;f.destination=c.body==='earth'?'hole':'earth'
  f.visited.add(c.body)
  f.trial=true
  f.mark='pod'
  const scan=c.kind==='scan'
  // The carrier releases the player in a clear lane near the job.
  // Both bodies coast in the same rotating orbital frame from here on.
  f.p.set(2180,620,-1520)
  const axis=f.world.up.clone().negate().lerp(V(.18,.04,-1),.44).normalize()
  f.q.setFromUnitVectors(V(0,0,-1),axis)
  f.syncAngles()
  const berth=f.contactRadius+podRadius+19
  const j=f.job={contract:c,phase:0,progress:0,breaks:0,axis,count:0,
    drift:V(),pod:f.p.clone(),berth,
    reach:lineReach(berth)+(port.line?40:0),band:port.array?105:76}
  if(scan){
    j.pod.addScaledVector(axis,175)
    f.v.copy(axis).multiplyScalar(10)
  }else{
    const offset=(c.kind==='salvage'?34:40)+c.offset
    j.pod.add(V(offset,12,-c.range).applyQuaternion(f.q))
    j.drift.copy(V(-.35,.04,-.7).applyQuaternion(f.q))
    f.v.copy(j.drift).addScaledVector(axis,11)
    if(c.kind==='salvage'){
      j.wreck=j.pod.clone().add(V(44,8,-42).applyQuaternion(f.q))
      j.wreckV=V(.15,.02,-.15).applyQuaternion(f.q)
      j.drift.setScalar(0)
      f.v.copy(axis).multiplyScalar(11)
    }
  }
  return true
}
export function fieldStep(f,keys,dt){
  const j=f.job
  if(f.body!==j.contract.body||f.distance>2200){f.result='jobLost';return}
  if(j.contract.kind!=='scan'){
    if(j.wreck&&j.wreck.distanceTo(f.p)<f.contactRadius+18){
      f.result='contactImpact'
      f.impact={kind:f.result,velocity:f.v.clone().sub(j.wreckV),normal:f.p.clone().sub(j.wreck).normalize(),otherMass:46000}
      return
    }
    // Once the pilot starts braking, do not flash a coast cue when the
    // simulated retro engine spools up and the predicted stop shrinks.
    j.braking=f.relative.length()>6&&(j.braking||brakeNow(f))
    capsule(f,keys,dt)
    return
  }
  const held=keys.has(f.heavy?'Enter':'Space')
  if(f.distance<=j.band&&held){
    j.progress+=dt/.95
    if(j.progress>=1-1e-8){
      j.count++
      if(j.count===3){j.progress=1;f.result='jobDone';return}
      j.pod.addScaledVector(j.axis,185)
      j.progress=0
    }
  }
}

function brakeNow(f){
  return f.distance<=f.job.reach-20+f.stopDistance+Math.max(0,f.closing)*.4
}
export function fieldCue(f){
  const j=f.job,v=f.localSpeed,d=f.distance,c=f.closing,s=f.relative.length()
  const brake=v.z>0?'W':'S'
  const cue=(key,title,tip,danger=false)=>({key,title,tip,danger})
  if(j.contract.kind==='scan'){
    if(d<j.band)return cue('action','正在穿过信号区','按住接收，点亮三枚信标')
    if(c<0&&s>1)return cue(brake,'错过了信标','减速后倒回光圈内',true)
    if(s>31)return cue(brake,'飞得太快','给接收机留一点时间',true)
    if(s<22&&d>j.band+38)return cue('W','飞向蓝色光圈','按住推进，看到滑行就松手')
    return cue('', '松手滑行','进入光圈后按住接收')
  }
  if(j.phase===2){
    if(j.cradle)return cue('','缓冲架接触','保持滑行，等待锁紧')
    if(s>=17)return cue(brake,'收索过快','反向推力，避免撞击',true)
    if(j.fastReel&&s>9)return cue('','松开快收','让缆索自然卸力',true)
    return cue('','绞盘收回中',j.released?'保持滑行，轻按快收可抢时间':'现在可以松开投索键')
  }
  if(d<=j.reach&&s<=6)return cue('action','已进入投索范围','按住投索，等双缆接通')
  if(d<j.berth+22&&c>0)return cue(brake,'小心撞击','立即减速',true)
  if(c<0&&s>2)return cue(brake,'目标正在远离','先抵消漂移',true)
  if(j.braking||s>6&&brakeNow(f))
    return cue(brake,'现在减速','按住反推，等投索提示',true)
  if(c<1||(!f.started||s<16)&&d>j.reach+95)
    return cue('W','接近橙色闪灯','按住推进，看到滑行就松手')
  return cue('','松手滑行','快到目标时会提示反推')
}

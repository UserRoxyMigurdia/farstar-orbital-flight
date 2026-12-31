import {planetList,worlds} from './system.js'

// Baselines are metres. A window is [period, open duration, start phase] in s.
// These are instrument cycles, independent of rendering and the player's inputs.
export const experiments={
  mercury:{name:'太阳风脉冲',window:[18,8,3],note:'烛照的自检脉冲正常。星门两侧的钟差小于 0.01 秒，不能解释中继失联。'},
  venus:{name:'雷达双视角',baseline:16,note:'云下同一山峰在两幅雷达图上错开了。移动观测点，才能把真正的运动与视差分开。'},
  earth:{name:'校时信标',note:'天枢最后一次收到 04 的时间是 03:17:42。木星的听雷保存了它的载波，土星的牧环截获了一条边带。'},
  mars:{name:'峡谷立体像对',baseline:24,note:'两帧峡谷影像的时间戳相差 47 秒。'+worlds.mars.satellite+' 也收到过 R-17 的脉冲，周期一直没变。'},
  jupiter:{name:'磁场差分',baseline:30,note:'两端磁场相减，背景噪声消失。远星 04 的主载波稳定在 143.2 MHz，舱外电台另用一个边带。'},
  saturn:{name:'环隙掩星',window:[24,9,8],note:'环隙中的信号清晰可辨。舱外电台只在主载波的下边带发射，频差 400 kHz。1 MHz = 1000 kHz。'},
  uranus:{name:'长基线磁测',baseline:36,note:'长杆两端信号同相。黑影经过时，远处的射电源仍在发射。检查接收端附近的遮挡。'},
  neptune:{name:'低温红外曝光',window:[28,10,12],note:'冷却后的探测器分辨出两处热源。较小的一处每 47 秒闪烁一次，编码属于 04 的舱外服。'}
}
export const evidence={
  relay:['R-17　发射时序','每 47 秒发射一次，2.6 秒后应收到回执。轴线测点在天线前方，按仪表标记预留舰体净空。对比轴心和偏离轴心 5 米以上的两次监听。'],
  shadow:['轴心　未收到回执','发射后 2.6 秒，黑影掠过视野中心。载波消失，只有本船的反射峰。'],
  clear:['偏轴　收到回执','同样的黑影，同样的时刻。移开飞船后，回执重新出现。天线旁多出一段微弱的人声。'],
  wreck:['YX-04　03:17:42','“已确认目标静止，准备出舱检查。” 舱门外只留下一截系绳。最后一帧光学画面与 R-17 的指向相同。'],
  voice:['EVA-04　复原的呼叫','“七号，听见我了吗？我把每隔 47 秒拍到的同一帧当成了静止。别停在波束里，你的船会挡住我。系绳断了……把我的定位带回天枢。”']
}
export const required=['jupiter','saturn','relay','shadow','clear','wreck']
export const evidenceTitle=id=>evidence[id]?.[0]||worlds[id].name+' · '+worlds[id].satellite
export const evidenceText=id=>evidence[id]?.[1]||experiments[id].note
export const archiveKey='farstar.echo.logbook.v1'
const known=new Set([...Object.keys(evidence),...planetList.map(w=>w.id)])

export class Logbook{
  constructor(){
    this.entries=new Map()
    this.frequency=1420 // integer tenths of a MHz
    this.delivered=false
    this.revision=0
  }
  clear(){
    this.entries.clear()
    this.frequency=1420
    this.delivered=false
    this.revision++
  }
  has(id){return this.entries.has(id)}
  get count(){return planetList.filter(w=>this.has(w.id)).length}
  get paired(){return this.has('shadow')&&this.has('clear')}
  get calibrated(){return required.every(id=>this.has(id))}
  get tuned(){return this.frequency===1432-4}
  tune(step){
    this.frequency=Math.min(1440,Math.max(1410,this.frequency+step))
    this.revision++
  }
  add(id,time,detail=''){
    if(!known.has(id)||this.has(id))return
    this.entries.set(id,{time,detail})
    this.revision++
  }
  get objective(){
    if(this.delivered)return this.count===8?'档案已归库。自由巡航或核对观测记录。':'定位已交付。可继续完成八星观测。'
    if(this.has('voice'))return '带着定位返回地球，手动对接天枢。'
    if(!this.has('wreck'))return '前往黑洞轨道，读取远星 04 的记录器。'
    if(!this.has('relay'))return '靠近 R-17，采集天线的发射时序。'
    if(!this.paired)return this.has('shadow')?'稍微侧移，比较下一次回执。': '前往天线轴线，记录黑影经过时的信号。'
    if(!this.has('jupiter'))return '前往木星，找听雷提取 04 的主载波。'
    if(!this.has('saturn'))return '前往土星，找牧环确认舱外电台的频差。'
    return '用两份频谱记录调谐，在轴线外侧复原呼叫。'
  }
  save(storage){
    storage.setItem(archiveKey,JSON.stringify({entries:[...this.entries],frequency:this.frequency,delivered:this.delivered}))
  }
  load(storage){
    const data=JSON.parse(storage.getItem(archiveKey)||'null')
    if(!Array.isArray(data?.entries))return
    for(const row of data.entries){
      if(!Array.isArray(row))continue
      const [id,item]=row
      if(known.has(id)&&Number.isFinite(item?.time)&&typeof item.detail==='string')this.add(id,item.time,item.detail.slice(0,90))
    }
    if(!this.calibrated)this.entries.delete('voice')
    this.delivered=this.has('voice')&&data.delivered===true
    if(Number.isInteger(data.frequency)&&data.frequency>=1410&&data.frequency<=1440)this.frequency=data.frequency
  }
}

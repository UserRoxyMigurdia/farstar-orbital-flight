import {contract,fieldCue,modules,readPort,settle,storeKey,upgrade} from './contracts.js'
import {planetList,worlds} from './system.js'
const by=id=>document.getElementById(id)
const titles={scan:'深空探索',salvage:'残骸打捞',rescue:'紧急救援'}
const tips={scan:'穿过三片蓝色信号区，在光圈内按住接收。飞过头了可以倒回来。',salvage:'靠近失事货船旁的橙灯，反推减速后按住投索。接上就松手。',rescue:'跟上闪橙灯的救生舱，反推减速后按住投索。等绞盘回收两人。'}
const label=(id,s)=>{const el=by(id);if(el.textContent!==s)el.textContent=s}
const create=(tag,s)=>{const el=document.createElement(tag);if(s)el.textContent=s;return el}
const money=n=>n+' 信用点'

export function outpost(f,audio,touch,nav,start){
  let port,stored=true
  try{port=readPort(localStorage)}catch{port=readPort(null);stored=false}
  const save=()=>{
    try{localStorage.setItem(storeKey,JSON.stringify(port));stored=true}catch{stored=false}
  }
  save()
  const manifest=[]
  let offers=[],message='',phase='',said=false,sent=false
  const order=(kind,body)=>contract(port,kind,body)
  const sos=()=>order('rescue',f.job.contract.body)
  function leave(){
    manifest.length=0;phase='';said=sent=false
  }
  function ready(){
    phase='';said=sent=false
  }
  function market(delta){
    const el=by('balance')
    el.replaceChildren(create('small','可用余额'),create('strong',money(port.credits)))
    if(delta)message=delta
    label('tradeNote',message||'选一单，搭运输舰直达现场。手动完成作业，一键返站结算。')
    label('portTip',(touch?'点选合约即可出发':'1 – 3　直接出发　　　Esc　返回飞船')+'　　　'+
      (stored?'已救 '+port.saved+' 人　·　回收 '+port.cargo+' 件':'存储不可用，进度仅本次有效'))
    by('stamps').replaceChildren(...planetList.map(w=>{
      const dot=create('button',w.name)
      const known=port.known.includes(w.id),survey=order('scan',w.id)
      dot.classList.toggle('known',known)
      dot.title=known?'查看'+survey.name:'探索'+w.name
      dot.onclick=()=>{
        if(!known){start(survey);return}
        label('tradeNote',survey.name+'　·　'+survey.story)
        by('outpost').scrollTop=0
      }
      return dot
    }))
    by('supplies').replaceChildren(...modules.map(m=>{
      const btn=create('button'),box=create('span'),owned=port[m.id]
      btn.id='buy-'+m.id
      box.append(create('strong',m.name),create('small',m.detail))
      btn.append(box,create('b',owned?'已安装':money(m.cost)))
      btn.disabled=owned||port.credits<m.cost
      btn.classList.toggle('owned',owned)
      btn.onclick=()=>{
        if(!upgrade(port,m.id))return
        save();audio.unlock();audio.click(900)
        market(m.name+'已装好，所有外勤船只都能使用。')
      }
      return btn
    }))
  }
  function list(){
    market()
    message=''
    offers=['scan','salvage','rescue'].map(kind=>order(kind))
    by('offers').replaceChildren(...offers.map((c,i)=>{
      const btn=create('button'),w=worlds[c.body],art=create('canvas')
      art.width=530;art.height=302
      btn.dataset.work=c.kind
      const cat=create('span',titles[c.kind]),heading=create('strong',w.name),what=create('span',c.name)
      cat.append(create('kbd',String(i+1)))
      const tag=c.kind==='scan'?c.discovery?'首次探索':'再次观测':c.kind==='rescue'?'两人待救':c.rare?'站内急购':'漂流货舱'
      const fee=create('div')
      fee.append(create('small',tag),create('b','+ '+money(c.fee)))
      btn.append(art,cat,heading,what,fee)
      btn.onclick=()=>start(c)
      nav.picture(w,art)
      return btn
    }))
  }
  function update(){
    const j=f.job,c=j?.contract
    by('quickRun').hidden=by('quickJob').hidden
    by('hud').classList.toggle('inField',!!c)
    by('workKey').hidden=!c
    if(!c)return
    const panel=by('jobReadout')
    panel.hidden=!!f.impact||!!f.result
    if(panel.hidden)return
    const cue=fieldCue(f),scan=c.kind==='scan'
    const key=cue.key==='action'?(touch?scan?'接收':'投索':f.heavy?'Enter':'空格'):
      cue.key?touch?(cue.key==='W'?'推进':'反推'):cue.key:'↝'
    panel.classList.toggle('caution',cue.danger)
    by('workKey').classList.toggle('coast',!cue.key)
    label('workKey',key)
    label('jobTitle',f.world.name+'　·　'+titles[c.kind])
    label('jobAim',cue.title)
    label('jobCue',cue.tip)
    label('jobTime',scan?'◆'.repeat(j.count)+'◇'.repeat(3-j.count):j.phase===2?'已连接':c.name)
    let p=scan?(j.count+j.progress)/3:j.phase===0?Math.max(0,1-f.distance/c.range)*.36:
      j.phase===1?.36+.2*j.progress:.56+.44*j.progress
    by('jobProgress').style.transform='scaleX('+Math.min(1,p)+')'
    const stage=scan?j.count:j.phase
    if(stage!==phase){
      if(phase!=='')audio.click(680+stage*120,.08)
      phase=stage
    }
    const distress=c.distress&&f.time>=c.callAt
    if(distress&&!said){audio.radio(true);said=true}
    by('jobRadio').hidden=!distress
    if(distress)label('jobRadio','求救信号　附近有两人失联，完成后可改道救援。')
  }

  function report(end,help){
    const c=f.job.contract,success=f.result==='jobDone'
    const button=by('resume')
    button.hidden=success
    by('again').textContent='退出外勤'
    by('retryRing').textContent='重新接近'
    by('retryRing').hidden=success||help
    for(const id of ['jobMenu','workMenu','archive','archiveBtn','routes'])by(id).hidden=true
    label('eyebrow',f.world.name+'　/　'+titles[c.kind])
    if(!end){
      label('panelTitle',c.name+(help?'　·　飞行指引':'　·　已暂停'))
      label('brief',tips[c.kind]+(manifest.length?' 退出会放弃本次未交付的货物。':''))
      return
    }
    if(!success){
      manifest.length=0
      label('resume','回空间站')
      if(f.result==='jobLost')label('panelTitle','飞离作业区')
      if(c.kind==='salvage'&&f.result==='podImpact')label('panelTitle','撞上回收舱')
      label('brief',tips[c.kind]+' 本次未交付的货物已丢失。')
      return
    }
    if(!sent){manifest.push(c);sent=true}
    label('panelTitle',c.kind==='scan'?'三段信号已拼合':c.kind==='salvage'?'回收舱已锁紧':'两人安全登舰')
    const story=c.kind==='scan'?c.story:c.kind==='salvage'?'黑匣子送回了货单。'+c.name+'完毕，天枢已确认收货价。':'“这里是巡检艇，两个人都在。我们能回家了。”'
    label('brief',story)
    by('stats').replaceChildren(...manifest.map(item=>{
      const row=create('div',worlds[item.body].name+' · '+titles[item.kind])
      row.append(create('b','+ '+money(item.fee)))
      return row
    }))
    const total=manifest.reduce((sum,m)=>sum+m.fee,0)
    by('bankCargo').hidden=false
    label('bankCargo','返站结算　+'+total)
    if(c.distress){
      by('archive').hidden=false
      label('archive','附近收到求救信号。救出两人会有额外报酬，失败会丢失这趟未结算的收入。')
      by('answerSOS').hidden=false
      label('answerSOS','改道救人　+'+sos().fee)
    }
  }
  function bank(){
    if(f.result!=='jobDone'||!manifest.length)return false
    const paid=settle(port,manifest)
    if(!paid)return false
    save()
    message='交付完成　+'+money(paid)+'。站内收购单已更新。'
    leave()
    return true
  }
  return {port,order,list,update,report,leave,ready,bank,sos,offer:i=>offers[i]}
}

import {required,evidenceTitle,evidenceText} from './research.js'
import {by,duration} from './hud.js'
import {echoDelay} from './survey.js'

const hints={
  jupiter:'木星 · 主载波',saturn:'土星 · 边带',relay:'中继台 · 时序',
  shadow:'轴心 · 监听',clear:'偏轴 · 监听',wreck:'04 · 记录器'
}
const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
function trace(book){
  const c=by('trace').getContext('2d')
  c.fillStyle='#0a0c0e';c.fillRect(0,0,660,200)
  c.strokeStyle='#33383a';c.lineWidth=1;c.beginPath()
  for(let x=20;x<660;x+=31){c.moveTo(x,0);c.lineTo(x,200)}
  for(let y=0;y<200;y+=25){c.moveTo(0,y);c.lineTo(660,y)}
  c.stroke()
  c.font='20px Consolas, monospace'
  c.fillStyle='#b3c7d1'
  c.fillText('TX',148,30)
  c.fillText('T + '+echoDelay.toFixed(1)+' s',445,30)
  for(const [id,label,base] of [['shadow','轴心',90],['clear','偏轴',170]]){
    const sample=book.has(id)
    c.fillStyle=c.strokeStyle=sample?id==='shadow'?'#b3b8b9':'#fafafa':'#829199'
    c.fillText(label,20,base-8)
    c.beginPath();c.lineWidth=2.6
    for(let x=95;x<638;x++){
      const peak=x0=>Math.exp(-(((x-x0)/17)**2))*Math.cos((x-x0)*.55)
      const response=peak(158)+(id==='clear'?.78*peak(485):0)
      c.lineTo(x,base-(sample?response*39+1.6*Math.sin(x*.7):0))
    }
    c.stroke()
    if(!sample)c.fillText('未采集',271,base-10)
  }
}

export function journal(f,actions){
  const book=f.book
  function tune(step){
    if(step)book.tune(step)
    by('freq').textContent=(book.frequency/10).toFixed(1)+' MHz'
    by('lower').disabled=book.frequency<=1410
    by('raise').disabled=book.frequency>=1440
  }
  function open(){
    if(f.arrival)return
    actions.pause()
    by('journal').hidden=false
    by('resetLog').hidden=!book.entries.size
    by('resetLog').textContent='新建调查'
    by('bookStats').textContent='关键证据 '+required.filter(id=>book.has(id)).length+' / 6　　行星 '+book.count+' / 8'
    by('next').textContent=book.objective
    by('entries').replaceChildren(...[...book.entries].reverse().map(([id,entry])=>{
      const article=document.createElement('article')
      article.append(element('small','T+ '+duration(entry.time)+'　'+entry.detail),element('h3',evidenceTitle(id)),element('p',evidenceText(id)))
      return article
    }))
    by('clues').replaceChildren(...required.map(id=>{
      const el=element('span',(book.has(id)?'◆  ':'◇  ')+hints[id])
      if(book.has(id))el.className='seen'
      return el
    }))
    by('cue').textContent=book.has('voice')?'已提取舱外服定位。'+book.objective:book.calibrated?
      '按记录推算舱外频率，每格 0.1 MHz。在天线前方偏轴 5–15 m，对准星野，持续接收 4 秒。':
      '在黑洞轨道标记 1、2、3。测点在天线前方，接近时绕开天线。记录两次完整脉冲，结合听雷和牧环的数据复原呼叫。'
    trace(book)
    tune(0)
    by('book').focus({preventScroll:true})
    by('book').scrollTop=by('notes').scrollTop=0
  }
  by('resetLog').onclick=()=>{
    const b=by('resetLog')
    if(b.textContent==='新建调查'){
      b.textContent='确认清空日志并重新出航'
      return
    }
    book.clear()
    actions.restart()
  }
  by('bookClose').onclick=actions.close
  by('journal').onclick=e=>{if(e.target===by('journal'))actions.close()}
  by('lower').onclick=()=>tune(-1)
  by('raise').onclick=()=>tune(1)
  return {open,key(code){
    if(['Escape','KeyJ','KeyP'].includes(code))actions.close()
    if(['ArrowLeft','Minus','BracketLeft'].includes(code))tune(-1)
    if(['ArrowRight','Equal','BracketRight'].includes(code))tune(1)
  }}
}

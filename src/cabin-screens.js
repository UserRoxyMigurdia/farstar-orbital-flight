import {lunarState,nearMoon} from './lunar.js'
import {facility} from './earthworks.js'
import * as T from 'three'
import {frame,meshAt,origin} from './cabin-kit.js'
import {AU} from './solar.js'
import {worlds} from './system.js'
import {fleet} from './harbor.js'
import {sight} from './instruments.js'
import {whalePanel} from './whale-panel.js'

const pi=Math.PI,deg=180/pi,ice='#c5ebef',white='#eff8ed',gray='#85a6ad',mint='#92e7bd',amber='#ffbe6e'
const signed=v=>Math.abs(v)<.005?'0.00':(v>0?'+':'')+v.toFixed(2)
const range=m=>m>=1e10?[(m/AU).toFixed(4),'AU']:m>=10000?[(m/1000).toFixed(m>=1e9?0:1),'km']:[m.toFixed(m>=100?1:2),'m']
const two=v=>String(Math.floor(v)).padStart(2,'0')
const time=t=>two(t/3600)+':'+two(t/60%60)+':'+two(t%60)
const target={pod:'白鹭救生舱',port:'天枢',probe:'探测器',ring:'卡西尼缝',relay:'R-17',axis:'测点',wreck:'远星 04'}
function destination(f){
  if(f.air)return f.world.name+'高度'
  if(f.besideIce)return '距环面'
  if(f.job?.contract)return f.job.contract.name
  if(f.mark==='moon')return 'Luna / 月球'
  if(f.mark==='world')return f.courseWorld.name
  if(f.mark==='gate')return '星门 / '+(f.lowLink?'近环港':worlds[f.destination].name)
  return f.mark==='probe'?f.world.satellite:facility(f.mark)?.name??target[f.mark]
}

// All flight instruments share one power-of-two-height, mipmapped LCD atlas.
// Refresh from the simulation only. Moving your head cannot rotate the gyro.
export function flightDeck(scene){
  const c=document.createElement('canvas')
  c.width=1536;c.height=512
  const g=c.getContext('2d',{alpha:false})
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const surface=new T.MeshBasicMaterial({map:tex,toneMapped:false})
  function screen(m,w,h,x,y,sw,sh){
    const geometry=new T.PlaneGeometry(w,h),uv=geometry.attributes.uv
    for(let i=0;i<4;i++)uv.setXY(i,(x+1+uv.getX(i)*(sw-2))/c.width,1-(y+1+(1-uv.getY(i))*(sh-2))/c.height)
    meshAt(scene,m,geometry,surface)
  }
  function indicator(m,i){
    const x=889+(i%4)*161,y=321+Math.floor(i/4)*58
    screen(m,.045,.014,x,y,142,47)
  }
  function lamps(f,light){
    const flags=[
      ['LIGHT',light],['DOCK',f.canMatch],['MATCH',f.matching],['SEAL',f.heavy&&f.helm.seal===1],
      ['LINK',f.link>0||f.arrival],['DAMP',f.modern&&f.helm.damped],['THR',f.power>0],
      ['FIELD',f.cruise],['HEAT',f.heat>.4],['FAULT',f.helm.stress>1||f.shed.length>0]
    ]
    for(let i=0;i<flags.length;i++){
      const [title,on]=flags[i],x=889+(i%4)*161,y=321+Math.floor(i/4)*58
      rect(x,y,142,47,on?(i===9?'#a23b18':i===8?'#bc7120':'#356157'):'#1c2224')
      text(title,x+71,y+25,36,on?(i<8?mint:white):'#73746d','center',134)
    }
  }
  function display(m,side,w,h){
    screen(frame(m,0,0,.0181),w,h,512*(side+1),0,512,302)
  }
  screen(frame(frame(origin,0,.477,-1.069,.128),0,.02,.094),.335,.059,0,312,864,144)
  function text(str,x,y,size,color=white,align='left',width=510){
    g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
    g.font='600 '+size+'px Consolas,"Microsoft YaHei",monospace'
    g.fillText(str,x,y,width)
  }
  function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function line(x,y,a,b,color,w=2){
    g.beginPath();g.moveTo(x,y);g.lineTo(a,b)
    g.strokeStyle=color;g.lineWidth=w;g.stroke()
  }
  function circle(x,y,r,color,w=2){
    g.strokeStyle=color;g.lineWidth=w
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()
  }
  function panel(title,status,col){
    const grad=g.createLinearGradient(0,0,0,301)
    grad.addColorStop(0,'#13242b');grad.addColorStop(1,'#061117')
    g.fillStyle=grad;g.fillRect(0,0,512,302)
    rect(15,14,6,28,col)
    text(title,34,30,29,ice,'left',246)
    text(status,490,30,29,col,'right',195)
    rect(16,55,480,2,'#55717a')
  }
  function number(v,u){
    text(v,20,112,75,white,'left',372)
    text(u,490,121,36,ice,'right',90)
    rect(17,166,478,2,'#3c5159')
  }
  function strip(x,y,n,total,frac,shade,height=13){
    for(let i=0;i<n;i++)rect(x+i*total/n,y,total/n-3,height,i/n<frac?shade:'#2b3e46')
  }
  function navigation(f,v){
    const air=f.air
    if(nearMoon(f,65000)){
      const s=lunarState(f)
      panel('距月面',f.landed?'停泊':f.autopilot?.phase??'月球',mint)
      number(...range(Math.max(0,s.height)))
      for(const [i,name,value] of [[0,'下降率',-s.vertical],[1,'横移',s.slide]]){
        const y=207+i*58
        text(name,19,y,32,gray)
        text(signed(value),377,y,44,s.height<100&&value>(i?3:4)?amber:ice,'right',240)
        text('m/s',492,y,29,gray,'right')
      }
      return
    }
    panel(destination(f),air?'ATM':f.autopilot?'巡航 '+f.autopilot.rate+'×':f.matching?'归零':f.aligning?'航向跟踪':f.world.name+'  /  NAV',air?amber:mint)
    if(air)number(air.height.toFixed(1),'km')
    else number(...range(f.distance))
    const rate=air?air.descent:f.closing,km=air||v.length()>=1000
    text(air?'下降率':'接近率',19,207,32,gray)
    text(signed(rate/(km?1000:1)),377,208,44,ice,'right',240)
    text(km?'km/s':'m/s',492,207,29,gray,'right')
    if(air){
      text('动压',18,266,29,gray)
      text((air.pressure/1000).toFixed(2)+' kPa',490,266,36,amber,'right')
    }else{
      const d=sight(f),x=Math.atan2(d.x,-d.z)*deg,y=Math.asin(T.MathUtils.clamp(d.y,-1,1))*deg
      text('AZ '+signed(x)+'°',19,265,32,ice,'left',231)
      text('EL '+signed(y)+'°',490,265,32,ice,'right',218)
    }
  }
  function propulsion(f,v){
    const speed=f.air?f.orbitalSpeed*1000:v.length()
    const fuel=f.cruise?f.charge/f.capacity:f.fuelPercent/100
    panel(f.air?'相对行星':f.besideIce?'相对环冰':'相对速度',f.air?'热负荷 '+Math.round(f.heat*100)+'%':f.cruise?'场驱':'常规推进',f.air||f.cruise?amber:mint)
    number((speed/(speed>=1000?1000:1)).toFixed(2),speed>=1000?'km/s':'m/s')
    text(f.cruise?'场驱余量':'推进剂',19,202,29,gray)
    text((fuel*100).toFixed(1)+'%',490,202,34,fuel<.15?amber:white,'right')
    strip(20,230,36,474,fuel,fuel<.15?amber:mint,12)
    if(f.air){
      text('脱落',19,273,29,gray)
      text((f.shedMass/1000).toFixed(2)+' t',490,273,32,amber,'right')
    }else{
      text('ΔV',19,273,32,gray)
      text(f.cruise?(f.deltaV/1000).toFixed(1)+' km/s':f.deltaV.toFixed(0)+' m/s',490,273,32,ice,'right')
    }
  }
  function gyro(f,v){
    const heading=String((Math.round(-f.yaw*deg)+360)%360).padStart(3,'0')
    rect(0,0,512,302,'#091319')
    g.save()
    g.translate(256,150)
    circle(0,0,130,'#577180',3)
    for(let i=-6;i<=6;i++){
      g.save();g.rotate(i*pi/12)
      rect(-2,-141,4,i%2?8:15,ice);g.restore()
    }
    g.save()
    g.beginPath();g.arc(0,0,122,0,2*pi);g.clip()
    g.rotate(f.roll)
    const offset=f.pitch*deg*3.15
    rect(-180,-500,360,500+offset,'#326684')
    rect(-180,offset,360,500,'#80553c')
    rect(-150,offset-2,300,4,white)
    for(let i=-9;i<=9;i++)if(i){
      const width=i%3?27:49,y=offset-31.5*i
      rect(-width,y-1.5,2*width,3,'#b8d2d6')
      if(i%3===0)text(Math.abs(i*10),width+8,y,20,white)
    }
    g.restore()
    for(const s of [-1,1]){
      line(89*s,0,40*s,0,'#13242a',13)
      line(89*s,0,40*s,0,amber,7);line(40*s,-3,40*s,13,amber,7)
    }
    circle(0,0,7,amber,5)
    rect(-53,-138,106,44,'#0c171d');text(heading+'°',0,-114,36,mint,'center')
    rect(-46,109,92,34,'#0c171d');text('HDG',0,129,24,gray,'center')
    g.restore()
    text('PIT',14,38,25,gray);text((f.pitch*deg).toFixed(1)+'°',14,77,31,ice,'left',111)
    text('ROL',14,131,25,gray);text((f.roll*deg).toFixed(1)+'°',14,170,31,ice,'left',109)
    text(f.modern?(f.helm.damped?'DAMP':'FREE'):'RCS',14,228,25,mint)
    text(f.autopilot?'AUTO':f.helm.gain*100+'%',14,267,30,ice)
    const div=v.length()>=1000?1000:1
    for(const [i,val] of [-v.z,v.x,v.y].entries()){
      text(['FWD','RGT','UP'][i],496,32+i*85,23,gray,'right')
      text(signed(val/div),496,68+i*85,29,white,'right',112)
    }
    text(div===1?'m/s':'km/s',496,277,25,mint,'right')
  }
  let whale,last=-1,key=''
  function update(f,t,lighting){
    const h=f.helm
    const state=[f.hull,f.body,f.destination,f.mark,f.air?.profile.name,f.cruise,h.preparing,!!h.recovery,h.index,h.damped,f.matching,f.aligning,f.autopilot?.rate,f.autopilot?.phase,lighting].join('/')
    if(last<=t&&t-last<1/20&&key===state)return
    key=state;last=t
    const yx12=f.hull==='heavy'
    g.save()
    lamps(f,lighting)
    if(yx12){
      whale??=whalePanel(g,{rect,text,line,circle,range,signed,destination})
      whale(f)
    }else{
      const v=f.localSpeed
      navigation(f,v)
      g.translate(512,0);gyro(f,v)
      g.translate(512,0);propulsion(f,v)
    }
    g.restore()
    g.save()
    g.translate(0,312)
    rect(0,0,864,144,yx12?'#060d0f':'#14191a')
    text(f.callsign,32,48,56,white)
    text(yx12?'玄鲸  /  ITA':fleet[f.hull].name,36,107,35,gray)
    rect(279,24,2,96,'#667777')
    if(h.preparing||h.recovery){
      const n=h.timerSeconds
      text(h.recovery?'缓冲液回收':h.phase[1],316,54,43,amber)
      text(two(n/60)+':'+two(n%60),838,54,55,amber,'right')
      strip(316,101,27,524,h.pressureLevel,amber,14)
    }else{
      const alert=f.air?.load>.65||h.stress>1
      if(yx12){
        const pilot=f.autopilot?'AUTO':f.matching?'MATCH':f.aligning?'TRK':'MAN'
        const mode=alert?'超限':f.landed?'停泊':f.cruise?'场驱':'常规'
        const light=alert?'#ff7650':f.cruise?amber:pilot==='MAN'?ice:mint
        rect(309,21,173,53,light)
        text(pilot,396,49,47,'#061012','center',161)
        text(mode,397,105,37,light,'center')
      }else text(alert?'警 告':f.cruise?'主驱接通':'MET',315,71,40,alert||f.cruise?amber:gray)
      text(time(f.time),837,72,58,ice,'right',328)
    }
    g.restore()
    for(let i=0;i<302;i+=4)rect(0,i,1536,1,'rgba(0,0,0,.085)')
    if(!lighting)rect(0,0,c.width,c.height,'rgba(32,6,0,.22)')
    tex.needsUpdate=true
  }
  return {display,indicator,update}
}

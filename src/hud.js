import {Vector3} from 'three'
import {names,wreck} from './survey.js'
import {linkLabel,worlds} from './system.js'
export const by=id=>document.getElementById(id)
const pad=n=>String(Math.floor(n)).padStart(2,'0')
export const duration=t=>pad(t/3600)+':'+pad(t/60%60)+':'+pad(t%60)
const label=(id,txt)=>{
  const el=by(id)
  if(el.textContent!==txt)el.textContent=txt
}
const signed=v=>(Math.abs(v)<.005?'0.00':(v>0?'+':'')+v.toFixed(2))

export function setupHud(f,world){
  const canvas=by('guidance'),c=canvas.getContext('2d')
  const alert=by('alert'),mode=by('mode')
  const siteButtons=[...by('sites').querySelectorAll('button')]
  function resize(){
    const scale=Math.min(2,devicePixelRatio)
    canvas.width=Math.round(innerWidth*scale)
    canvas.height=Math.round(innerHeight*scale)
    c.setTransform(scale,0,0,scale,0,0)
    c.strokeStyle='rgba(236,241,241,.85)'
    c.lineWidth=1.12
    c.shadowBlur=2;c.shadowColor='#000'
  }
  resize()
  addEventListener('resize',resize)
  let clear=true
  const velocity=new Vector3()
  function drawOptics(target){
    const w=innerWidth,h=innerHeight
    const outside=(!f.deep||f.jumping||f.survey.id&&!f.survey.hold)&&(target.behind||target.x<10||target.x>w-10||target.y<10||target.y>h-10)
    if(!clear){c.clearRect(0,0,w,h);clear=true}
    if(f.survey.hold||f.observing||world.view.limb)return
    if(!world.view.first&&!outside)return
    clear=false
    c.save()
    c.translate(w/2,h/2)
    c.beginPath()
    if(world.view.first){
      // Calibrated reticle on the forward camera. Each minor tick spans one degree.
      const focal=world.view.focal
      for(let j=0;j<4;j++){
        c.moveTo(11,0);c.lineTo(focal*.142,0)
        for(let i=1;i<=7;i++){
          const x=focal*Math.tan(i*Math.PI/180),tick=i===5?7:3.5
          c.moveTo(x,-tick);c.lineTo(x,tick)
        }
        c.rotate(Math.PI/2)
      }
      c.moveTo(5,0);c.arc(0,0,5,0,Math.PI*2)
      // Flight path vector from the actual velocity relative to the station.
      velocity.copy(f.v).applyQuaternion(f.q.clone().invert())
      if(velocity.z<-.24){
        const x=-velocity.x*focal/velocity.z,y=velocity.y*focal/velocity.z
        if(Math.abs(x)<w*.47&&Math.abs(y)<h*.47){
          c.moveTo(x+8,y);c.arc(x,y,8,0,Math.PI*2)
          c.moveTo(x-18,y);c.lineTo(x-8,y)
          c.moveTo(x+8,y);c.lineTo(x+18,y)
          c.moveTo(x,y-8);c.lineTo(x,y-14)
        }
      }
    }
    if(outside){
      const angle=Math.atan2(-target.raw.y,target.raw.x)
      const dx=Math.cos(angle),dy=Math.sin(angle)
      const scale=Math.min((w*.5-26)/Math.abs(dx),(h*.5-28)/Math.abs(dy))
      c.translate(dx*scale,dy*scale);c.rotate(angle)
      c.moveTo(-8,-6);c.lineTo(0,0);c.lineTo(-8,6)
    }
    c.stroke();c.restore()
  }
  function survey(){
    const s=f.survey,visible=f.deep&&!f.jumping&&!f.arrival
    by('sites').hidden=!visible
    by('recorder').hidden=!visible||!s.ready||f.p.distanceTo(wreck)>40
    const radio=s.id===1||s.id===2
    let info=''
    if(visible){
      for(const [i,el] of siteButtons.entries())el.setAttribute('aria-pressed',String(s.id===i+1))
      if(radio){
        const status=s.blocked?'轴线遮挡':s.phase>41.5?'天线转向':s.phase<.56?'发射':'R-17'
        const timer=s.until.toFixed(1).padStart(4,'0')
        const skip=s.hold&&s.phase>4&&s.until>6
        const last=s.phase>9&&s.returned!==null?'上次'+(s.returned?'已收':'未收'):s.report
        info=status+'　'+last+'　T−'+timer+' s'+(skip?(s.wait?'　×8':'　再按 '+s.id+' 快进'):'')
      }else if(s.download>0&&!s.ready){
        info='记录器对接　'+Math.floor(100*s.download)+' %'
      }else if(s.id===3&&!s.ready&&!f.auto){
        info='光学对接　朝向船身　低速靠近'
      }
    }
    by('signal').hidden=!info
    label('signal',info)
  }
  function update(target){
    drawOptics(target)
    survey()
    const t=f.passageTime
    const opacity=Math.min(1,Math.max(0,-t/.27,(t-5.03)/.49))
    by('telemetry').style.opacity=canvas.style.opacity=opacity
    const probe=f.trackingProbe&&!f.jumping&&!f.deep
    by('links').hidden=f.arrival>0||f.jumping
    by('probeButton').hidden=f.deep
    label('course',linkLabel(f))
    label('probeLabel',probe&&(f.auto||f.observing)?'接管':f.world.satellite||'')
    const measuring=probe&&f.link>0&&!f.logs.has(f.body)
    const recorded=probe&&f.logs.has(f.body)&&f.distance<f.world.standoff+10
    by('science').hidden=!(recorded||measuring)&&!f.planetary||!!f.arrival||f.jumping
    if(!by('science').hidden){
      label('scienceName',f.world.code+'　/　'+f.world.task)
      label('measurement',measuring?'遥测接收　'+Math.floor(f.link*100)+' %':recorded?'已记录　'+f.world.satellite+'　·　'+f.logs.size+' / 8':
        f.altitude.toFixed(0)+' km　　'+f.orbitalSpeed.toFixed(2)+' km/s')
    }
    label('reference',probe?'距'+f.world.satellite:f.survey.id?names[f.survey.id]:f.trackingGate?'星门距离':'距空间站')
    label('distance',f.distance.toFixed(f.distance>=100?1:2))
    label('velocity',f.speed.toFixed(2))
    label('closure',signed(f.closing))
    label('fuel',f.fuelPercent.toFixed(1))
    mode.hidden=!f.auto&&f.arrival<=0
    label('mode',f.jumping?worlds[f.destination].name+'星门引导  ×'+f.timeScale:
      f.survey.id||probe?'接近引导  ×'+f.timeScale:f.auto?'自动交会':f.world.name+'轨道')
    label('touchGate',f.jumping?'取消':f.destination==='earth'?'返航':'星门')
    by('touchPilot').hidden=f.deep||f.jumping
    label('touchPilot',f.planetary?(f.auto||f.observing?'接管':'卫星'):f.auto&&!probe?'接管':'自动')
    const danger=!f.trackingGate&&(!probe||!f.auto)&&(!f.deep||!f.auto&&f.survey.id!==2)&&f.closing>3&&f.distance<f.safeDistance+f.closing*.74+30
    const caution=danger?'接近过快　制动':f.fuelPercent<15?'推进剂不足':''
    alert.hidden=!caution
    label('alert',caution)
  }
  return {update}
}

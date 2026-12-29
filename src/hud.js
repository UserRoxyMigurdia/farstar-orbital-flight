import {Vector3} from 'three'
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
    const outside=(!f.deep||f.jumping)&&(target.behind||target.x<10||target.x>w-10||target.y<10||target.y>h-10)
    if(!clear){c.clearRect(0,0,w,h);clear=true}
    if(!world.view.first&&!outside)return
    clear=false
    c.save()
    c.translate(w/2,h/2)
    c.beginPath()
    if(world.view.first){
      // Calibrated reticle on the forward camera. Each minor tick spans one degree.
      const focal=h*.5/Math.tan(25*Math.PI/180)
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
  function update(target){
    drawOptics(target)
    const t=f.passageTime
    const opacity=Math.min(1,Math.max(0,-t/.27,(t-5.03)/.49))
    by('telemetry').style.opacity=canvas.style.opacity=opacity
    label('reference',f.trackingGate?'星门距离':'距空间站')
    label('distance',f.distance.toFixed(f.distance>=100?1:2))
    label('velocity',f.speed.toFixed(2))
    label('closure',signed(f.closing))
    label('fuel',f.fuelPercent.toFixed(1))
    mode.hidden=!f.auto&&f.arrival<=0
    label('mode',f.jumping?(f.deep?'返航引导  ×3.5':'星门引导  ×3.5'):f.auto?'自动交会':f.deep?'黑洞观测轨道':'近地轨道')
    label('touchGate',f.jumping?'取消':f.deep?'返航':'星门')
    by('touchPilot').hidden=f.deep||f.jumping
    label('touchPilot',f.auto?'接管':'自动')
    const danger=!f.trackingGate&&f.closing>3&&f.distance<f.safeDistance+f.closing*.74+30
    const caution=danger?'接近过快　制动':f.fuelPercent<15?'推进剂不足':''
    alert.hidden=!caution
    label('alert',caution)
  }
  return {update}
}

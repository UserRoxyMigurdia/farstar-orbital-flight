import {Quaternion,Vector3} from 'three'

// Developed coordinates of the longitudinal deck and transverse torus.
// The latter is the centre of the pressure band of hull 024, scaled 1.8×.
// Its down direction is aft. Magnetic soles change local up through the bend.
const pi=Math.PI,tau=2*pi,xAxis=new Vector3(1,0,0)
export const pilotDepth=42
export const floor=-1.23,turn=39,radius=5,lip=turn+radius*pi/2
export const rimStart=floor+radius,ringPlane=turn+radius
const w=.4231940451673854,g=-.34486626581819646
const mid=32+w*7-(7.3+g*2.9)/2
export const X=mid*1.8*(1+.38*w),Z=mid*1.8*(1-.22*w)
export const theta=.24,step=tau/80
export const sectors=['观景廊','生态园','舱务站','居住区','水培园','医疗站','休息区','机电间']
export const spokeA={x:0,z:8.3,az:theta},spokeB={x:4.5,z:6,az:theta+tau/5}
for(const p of [spokeA,spokeB]){
  p.tx=X*Math.sin(p.az);p.tz=Z*Math.cos(p.az)
  const x=p.tx-p.x,z=p.tz-p.z
  p.len=Math.hypot(x,z);p.dx=x/p.len;p.dz=z/p.len;p.yaw=Math.atan2(x,z)
  p.span=p.len-3.42
  p.bays=Math.ceil(p.span/3.5)
}
function lane(p,x,z,r){
  const dx=x-p.x,dz=z-p.z
  const u=dx*p.dx+dz*p.dz
  return u>=-1&&u<p.len&&Math.abs(dx*p.dz-dz*p.dx)<=1.43-r
}
function allows(x,z,r=.34,level=0){
  if(!level){
    if(z<1.05+r||z>lip+.68)return false
    const a=Math.abs(x)
    if(z<4.69-r)return a<3.21-r
    if(z<35.8)return a<(x>0&&z>17+r&&z<20.72-r?3.5:2.24)-r
    return a<1.56-r
  }
  if(z>rimStart-.68&&z<8.38&&x> -3+r&&x<4.56){
    if(z<rimStart+r&&Math.abs(x)>1.56-r)return false
    if(z>8.3-r&&(x< -1.86+r||x>1.73-r))return false
    if(x>4.5-r&&Math.abs(z-6)>1.43-r)return false
    if(x< -2.26+r&&z<7.4+r&&z>4.6-r)return false
    if(x>2.19-r&&z>7.46-r)return false
    return true
  }
  if(lane(spokeA,x,z,r)||lane(spokeB,x,z,r))return true
  const ratio=Math.hypot(x/X,z/Z)
  if(ratio<.85||ratio>1.15)return false
  // Actual radial distance to the ellipse on the ray from the hub.
  const offset=(1-1/ratio)*Math.hypot(x,z)
  if(offset>2.05-r)return false
  if(offset>=-2.2+r)return true
  return offset>=-3.42+r&&x<0
}
function cross(x,z,level){
  if(!level&&z>=lip)return {x,z:rimStart+z-lip,level:1}
  if(level&&z<rimStart&&z>=rimStart-.68&&Math.abs(x)<1.56)
    return {x,z:lip+z-rimStart,level:0}
  return null
}
function map(x,z,h,level=0){
  const position=new Vector3(),quaternion=new Quaternion()
  if(level){
    quaternion.setFromAxisAngle(xAxis,-pi/2)
    position.set(x,z,ringPlane-h)
  }else if(z>turn){
    const a=Math.min(pi/2,(z-turn)/radius)
    quaternion.setFromAxisAngle(xAxis,-a)
    position.set(x,rimStart-(radius-h)*Math.cos(a)+Math.max(0,z-lip),turn+(radius-h)*Math.sin(a))
  }else position.set(x,floor+h,z)
  return {position,quaternion}
}
// Distance to the nearest exit follows the deck, not a chord through space.
const lengths=[0]
for(let i=0;i<80;i++){
  const a=theta+(i+.5)*step
  lengths.push(lengths[i]+2*Math.sin(step/2)*Math.hypot(X*Math.cos(a),Z*Math.sin(a)))
}
const onRing=(x,z)=>Math.hypot(x/X,z/Z)>.944
function guide({x,z,level,yaw}){
  if(!level)return z<turn?'沿中轴廊前往环舱　·　Shift 快走':'磁靴贴合　·　沿弧面行走'
  if(!onRing(x,z)){
    if(x<=4.5&&z<=8.3)return 'A　观景廊　　 B　生态园'
    const p=z>8.3?spokeA:spokeB
    return '通往环舱　'+Math.round(Math.hypot(x-p.tx,z-p.tz))+' m'
  }
  const a=Math.atan2(x/X,z/Z),index=(a-theta+tau)%tau/step,i=Math.floor(index)
  const total=lengths[80],at=lengths[i]+(index-i)*(lengths[i+1]-lengths[i])
  const toward=d=>(d-at+total*1.5)%total-total/2
  const left=toward(0),right=toward(lengths[16])
  const useA=Math.abs(left)<Math.abs(right),delta=useA?left:right
  const name=(useA?'A':'B')+' 辐廊'
  if(Math.abs(delta)<2.2)return name+'　·　内侧返回舰首'
  const angle=Math.atan2(-X*Math.cos(a)*delta,Z*Math.sin(a)*delta)-yaw
  const arrow=Math.cos(angle)>.77?'↑':Math.cos(angle)<-.77?'↓':Math.sin(angle)>0?'←':'→'
  return arrow+'　'+name+'　'+Math.round(Math.abs(delta))+' m'
}
function zone(x,z,level=0){
  if(!level)return z>=turn?'磁靴转向段':z>20?'中轴廊 · 环舱方向':z>17?'月面气闸':z>6?'前部工作舱':'驾驶舱'
  if(onRing(x,z)){
    const angle=(Math.atan2(x/X,z/Z)-theta+tau+step/2)%tau
    return '环舱 '+String(1+Math.floor(angle/step/10)).padStart(2,'0')+' · '+sectors[Math.floor(angle/step/10)]
  }
  return z>8.3?'A 辐廊 · 通往观景区':x>4.5?'B 辐廊 · 通往生态园':'中枢 · 双向换乘'
}
export const haloLayout={allows,cross,map,zone,guide,hatch:[2.9,18],ceiling:(x,z,level)=>level?2.51:z<35?3.09:2.44}

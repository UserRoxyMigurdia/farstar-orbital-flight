import {Vector3,MathUtils} from 'three'
const V=(...xyz)=>new Vector3(...xyz)
export const relay=V(-156,24,-574),wreck=V(85,-31,-536)
export const feed=relay.clone().add(V(0,4,0))
export const beam=V(-.60,.24,-1).normalize()
const rest=V(.19,.37,-1).normalize()
export const period=47
export const sites=[null,relay.clone().add(V(12,3,27)),feed.clone().addScaledVector(beam,42),wreck.clone().add(V(6,2,23))]
const bodies=[relay,wreck]
export const names=['','R-17','天线轴线','远星 04']

// Keep the antenna phase centre, the pointing of the optics and the radio
// shadow in one local frame. The hull casts a shadow only in front of the dish.
export function blocksLink(p){
  const r=p.clone().sub(feed),along=r.dot(beam)
  return along>4&&r.addScaledVector(beam,-along).lengthSq()<3.5**2
}

// Route to the near side of each object. A direct chord between the two
// antenna viewpoints would cross the array, so first pass over its edge.
function divert(start,end,depth=0){
  if(depth>=3)return []
  const delta=end.clone().sub(start),len=delta.length()
  if(len<1)return []
  delta.divideScalar(len)
  for(const body of bodies){
    const along=body.clone().sub(start).dot(delta)
    if(along<=0||along>=len)continue
    const normal=start.clone().addScaledVector(delta,along).sub(body)
    if(normal.length()>=20)continue
    if(normal.length()<2)normal.set(0,1,0).projectOnPlane(delta)
    if(normal.lengthSq()<.01)normal.set(1,0,0)
    const via=body.clone().addScaledVector(normal.normalize(),41)
    return [...divert(start,via,depth+1),via,...divert(via,end,depth+1)]
  }
  return []
}

export class Survey{
  constructor(){
    this.elapsed=0
    this.returned=null
    this.retry=false
    this.blocked=false
    this.download=0
    this.clear()
  }
  clear(){
    this.id=0
    this.cancel()
  }
  cancel(){
    this.via=[]
    this.hold=false
    this.wait=false
  }
  plan(f,end){
    // Account for inertia when changing targets during a burn.
    const stop=f.p.clone().addScaledVector(f.v,f.speed/15.5)
    this.via=divert(stop,end)
    if(f.speed>3)this.via.unshift(stop)
  }
  get point(){return sites[this.id]}
  get object(){return this.id===1?relay:this.id===3?wreck:this.point}
  get phase(){return (this.elapsed+period-26)%period}
  get until(){return period-this.phase}
  get ready(){return this.download>=1}
  get locked(){return this.hold&&this.id===2}
  get scale(){return this.wait?8:1}
  get report(){
    if(this.phase<2.6)return '等待回执'
    if(this.returned===null)return '监听中'
    return this.returned?'收到回执':'无回执'
  }
  get pointing(){
    const t=this.phase
    const gain=MathUtils.smoothstep(t,41.5,46.2)+1-MathUtils.smoothstep(t,this.retry?6.4:4.2,this.retry?10:8)
    return rest.clone().lerp(beam,gain).normalize()
  }
  get tx(){return Math.exp(-((this.phase/.33)**2))}
  get rx(){return this.returned?Math.exp(-(((this.phase-2.82)/.27)**2)):0}
  look(p){
    if(this.id===2&&p.distanceTo(this.point)<65)return beam
    return this.object.clone().sub(p).normalize()
  }
  tick(f,dt){
    const old=this.phase
    this.elapsed+=dt
    const t=this.phase
    this.blocked=blocksLink(f.p)
    if(t<old){
      this.retry=this.blocked
      this.returned=null
    }
    if(t<2.6&&this.blocked)this.retry=true
    if(old<2.6&&t>=2.6)this.returned=!this.retry
    if(this.until<=6||t<.2)this.wait=false
    // A passive optical service port can be interrogated without matching
    // the tumble of the disabled ship. A broken lock restarts the transfer.
    if(!this.ready){
      const delta=wreck.clone().sub(f.p)
      const lock=delta.length()<29&&f.speed<.55&&
        delta.normalize().dot(V(0,0,-1).applyQuaternion(f.q))>.9848
      this.download=lock?Math.min(1,this.download+dt/2.6):0
    }
  }
  impact(p){
    return bodies.some(body=>p.distanceToSquared(body)<15**2)
  }
}

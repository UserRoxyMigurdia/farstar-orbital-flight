import {Vector3,MathUtils} from 'three'
const V=(...xyz)=>new Vector3(...xyz)
export const relay=V(-156,24,-574),wreck=V(85,-31,-536)
export const feed=relay.clone().add(V(0,4,0))
export const beam=V(-.60,.24,-1).normalize()
const rest=V(.19,.37,-1).normalize()
export const period=47,echoDelay=2.6
export const sites=[null,relay,feed.clone().addScaledVector(beam,42),wreck]

// Distance from the transmitting ray, independent of where the pilot looks.
export function geometry(p,extension=0){
  const r=p.clone().sub(feed),along=r.dot(beam)
  const offset=r.addScaledVector(beam,-along).length()
  return {along,offset,blocked:along>4&&offset<3.5,inside:along>=26+extension&&along<=60+extension&&offset<=15}
}
export const blocksLink=p=>geometry(p).blocked

export class Survey{
  constructor(){
    this.elapsed=0
    this.returned=null
    this.retry=false
    this.sample=null
  }
  get phase(){return (this.elapsed+period-26)%period}
  get until(){return period-this.phase}
  get pointing(){
    const t=this.phase
    const gain=MathUtils.smoothstep(t,41.5,46.2)+1-MathUtils.smoothstep(t,this.retry?6.4:4.2,this.retry?10:8)
    return rest.clone().lerp(beam,gain).normalize()
  }
  get tx(){return Math.exp(-((this.phase/.33)**2))}
  get rx(){return this.returned?Math.exp(-(((this.phase-2.82)/.27)**2)):0}
  // The radio keeps running with the receiver off. A measurement must span
  // the SAME transmission and reply, from one side of the beam boundary.
  tick(position,dt,recording){
    const old=this.phase
    this.elapsed+=dt
    const t=this.phase, g=geometry(position)
    const band=g.blocked?'shadow':g.offset>=5?'clear':null
    if(t<old){
      this.retry=g.blocked
      this.returned=null
      this.sample=recording?band:null
    }
    if(!recording||this.sample!==band)this.sample=null
    if(t<echoDelay&&g.blocked)this.retry=true
    if(old<echoDelay&&t>=echoDelay){
      this.returned=!this.retry
      const sample=this.sample
      this.sample=null
      if(sample&&(this.returned===(sample==='clear')))return sample
    }
    return null
  }
  impact(p,range=15){return [relay,wreck].some(body=>p.distanceToSquared(body)<range**2)}
}

import {Vector3,MathUtils} from 'three'
import {fieldAcceleration} from './cruise.js'
import {fieldThrust,sideThrust,riseTime} from './thrust-profile.js'
import {engine} from './thrusters.js'

const V=()=>new Vector3()
const clamp=x=>Math.min(1,Math.max(0,x))

export function engineState(f){
  const field=f.cruise
  const rise=riseTime(f,field&&!f.burn.z?'x':'z')
  const axis=rise?Math.max(...f.helm.holds.toArray().map(Math.abs)):0
  const spool=rise?clamp(axis/rise):Number(f.power>0)
  const load=clamp(f.power/(field?2.6:1))
  const stress=f.heavy?f.helm.stress:0
  const acceleration=field?f.power*(f.heavy?fieldThrust:fieldAcceleration)/2.6:f.power?f.helm.acceleration:0
  const stage=!f.power?'滑行':spool<.22?(field?'预励磁':'点火'):spool<1?(field?'场强爬升':'推力建立'):
    f.burn.z>0?'反推':f.burn.z<0?'前推':'侧推'
  return {stage,load,spool,stress,field,acceleration}
}

// The seat, camera and audio are observers. The field couples to the whole
// ship, so crew cues represent differential loads and structure vibration,
// never the full coordinate acceleration of the fictional drive.
export function flightFeel(reduced=false){
  const offset=V(),velocity=V(),goal=V()
  let previous=0,shock=0,edge=0,lastId,lastTime
  const out={offset,pitch:0,yaw:0,roll:0,edge:0,resonance:0,tone:1}
  function reset(){
    offset.setScalar(0);velocity.setScalar(0)
    previous=shock=edge=0
    Object.assign(out,{pitch:0,yaw:0,roll:0,edge:0,resonance:0,tone:1})
    lastTime=null
  }
  function update(f,dt){
    if(f.hull!==lastId||f.time<lastTime||f.result||f.arrival||f.unattended)reset()
    lastId=f.hull;lastTime=f.time
    if(f.result||f.arrival||f.unattended||dt<=0)return out
    const {load,field,stress,acceleration}=engineState(f)
    const massRatio=f.mass/13000
    const tone=MathUtils.clamp(massRatio**(-.16),.58,1.1)
    // Relative to each hull's own nominal axial rating.
    const thrust=field?load:clamp(acceleration*f.mass/engine(f).forward)
    const cross=Math.hypot(f.burn.x,f.burn.y)
    const transverse=field?clamp(cross/(f.heavy?2.6*sideThrust/fieldThrust:.884)):clamp(cross*3)
    const drive=clamp(thrust+.5*transverse)
    const strain=clamp((stress-.52)*1.1)
    shock=clamp(shock*Math.exp(-dt*(6+4*tone))+Math.abs(drive-previous))
    previous=drive
    const flex=clamp(.4*drive+.63*shock+.89*strain)
    out.resonance=flex;out.tone=tone
    if(reduced)return out
    const reaction=field?.66*drive+.36*strain:clamp(acceleration/10)
    goal.copy(f.burn).normalize().multiplyScalar(-reaction)
    goal.x*=.014;goal.y*=.013;goal.z*=.028
    // Damped mount. Substep only the camera, even during a long frame.
    const w=24*tone
    for(let left=Math.min(dt,.25);left>0;){
      const h=Math.min(1/120,left)
      velocity.addScaledVector(goal,h*w*w).addScaledVector(offset,-h*w*w)
        .multiplyScalar(Math.exp(-1.25*w*h))
      offset.addScaledVector(velocity,h)
      left-=h
    }
    edge+=(clamp((field?.57:.15)*drive+.6*strain)-edge)*(1-Math.exp(-dt*3.4))
    const phase=f.time*2*Math.PI*8*tone
    out.pitch=flex*(.00135*Math.sin(phase)+.00052*Math.cos(phase*1.61))-.19*offset.y
    out.yaw=flex*.00086*Math.sin(phase*1.37)-.19*offset.x
    out.roll=flex*.0011*Math.sin(phase*.57)+.26*offset.x
    out.edge=edge
    return out
  }
  return {update,reset,state:out}
}

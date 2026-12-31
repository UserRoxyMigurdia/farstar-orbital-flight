import {Vector3,Quaternion} from 'three'
import {departElevator} from './docking.js'
import {facilityHazard} from './earthworks.js'
import {manualInput} from './autopilot.js'
import {setMatch,stopMatch,translationInput} from './velocity-match.js'
import {Flight,stepSize} from './flight.js'
import {observationRate,atmospheres} from './atmosphere.js'
import {trajectory} from './trajectory.js'
import {Titan,preparation} from './titan.js'
import {Helm} from './helm.js'

// No DOM or WebGL objects cross this boundary. Structured cloning preserves
// doubles, Maps and Sets but strips prototypes. The berth is derived at the
// current orbital time, so it is cheaper and safer to recompute it locally.
export function snapshot(f){
  return {...f,berth:null,air:f.air?{...f.air,profile:undefined}:null}
}
function vectorFields(record){
  if(!record)return
  for(const item of Object.values(record)){
    if(!item||typeof item!=='object')continue
    if(item.isQuaternion)Object.setPrototypeOf(item,Quaternion.prototype)
    else if('x' in item&&'y' in item&&'z' in item)Object.setPrototypeOf(item,Vector3.prototype)
  }
}
export function restoreFlight(f,state){
  // The journal UI holds the book by reference. The debris renderer also
  // uses the identity of the event stream to distinguish a new sortie.
  const {book,survey,shed}=f
  Object.assign(book,state.book)
  Object.assign(survey,state.survey)
  if(state.shed.length<shed.length)shed.length=0
  for(let i=shed.length;i<state.shed.length;i++){
    vectorFields(state.shed[i])
    shed.push(state.shed[i])
  }
  // Cloud decks are keyed by a shared atmosphere profile in this realm.
  if(state.air)state.air.profile=atmospheres[state.body]
  vectorFields(state)
  for(const record of [state.helm,state.departure,state.air,state.impact,state.job,state.landed,state.autopilot])vectorFields(record)
  Object.assign(f,state,{book,survey,shed})
  if(f.autopilot){
    const a=f.autopilot
    a.warp=cruiseRates.includes(a.warp)?a.warp:a.warp>maxRate?maxRate:1
    a.limit=Math.min(a.limit??maxRate,maxRate)
    a.rate=Math.min(a.rate??1,a.warp,a.limit)
  }
  Object.setPrototypeOf(f.helm,f.heavy?Titan.prototype:Helm.prototype)
  return f
}

// Accelerate only the uneventful part of pressure preparation. Stop before
// nearby hardware or air can pass through the pilot's reaction window.
export function canFastPrep(f){
  if(f.seleneNext||f.gateSwitch||f.autopilot||!f.heavy||!f.helm.preparing||f.helm.elapsed>=preparation||f.result||f.arrival||f.field||
      f.unattended||f.aligning||f.velocityMatch&&!f.matchDrive||f.air||f.low||f.deep||f.solar||f.dockMode||f.spin.length()>.03)return false
  const margin=8*f.speed
  const air=(atmospheres[f.body]?.top??0)
  return f.altitude>air+margin/1000+8&&f.p.length()>margin+(f.planetary?115:970)&&
    f.p.distanceTo(f.world.site)>margin+145&&f.p.distanceTo(f.gate)>margin+f.aperture*1.5&&!facilityHazard(f)
}

export const cruiseRates=[1,2,4,8,16]
const maxRate=cruiseRates.at(-1)
// Guidance owns the approach and braking limits. The clock additionally
// guards the passage and atmosphere clocks, including a change mid-batch.
function automaticRate(f){
  const a=f.autopilot
  if(!a||a.warp<=1||f.seleneNext||f.gateSwitch||f.result||f.arrival||f.field||f.air||f.unattended)return 1
  const air=atmospheres[f.body]
  if(air){
    // Use the radial component only. Fast motion along a circular orbit
    // does not mean the ship is about to enter the atmosphere.
    const r=f.p.clone().add(f.world.radial),radius=r.length()
    const clearance=radius-(f.world.eq+air.top)*1000
    if(clearance<=6000+4*Math.max(0,-f.v.dot(r)/radius))return 1
  }
  return Math.max(1,Math.floor(Math.min(a.warp,a.limit??maxRate,maxRate))||1)
}

// The same commands update the immediate instrument view and the authoritative
// ship. Never apply a second burn or integrate a predicted position in the UI.
export function pilot(f,op,args,held){
  if(f.result&&op!=='seat')return false
  const takeover=['drive','leave','align','seat','damper','throttle'].includes(op)||
    op==='steer'&&args.some(Boolean)||op==='keys'&&manualInput(args[0])
  if(takeover&&f.autopilot){
    const stoppingPrep=op==='drive'&&f.autopilot.prepared&&f.helm.preparing
    f.cancelAutopilot('手动接管')
    if(stoppingPrep)return true
  }
  if(takeover||op==='target'||op==='autopilot')f.fastPrep=false
  switch(op){
    case 'match': return setMatch(f,args[0])
    case 'autopilot':
      // A stop click may reach the worker just after automatic arrival.
      // Replay the UI's explicit intent rather than starting a second leg.
      if(args?.[0]===!!f.autopilot)return false
      if(!f.autopilot&&held?.size){
        f.notify('松开操纵键后启动巡航')
        return false
      }
      return f.toggleAutopilot()
    case 'warp':{
      const a=f.autopilot
      if(!a||f.arrival||f.seleneNext||f.gateSwitch||f.unattended||held?.size)return false
      // Drags send absolute detents so delayed worker replies cannot turn a
      // backwards drag into a cycle. The 8 key and readout still step forward.
      const next=args.length?args[0]:cruiseRates[(cruiseRates.indexOf(a.warp)+1)%cruiseRates.length]
      if(!cruiseRates.includes(next))return false
      a.warp=next
      a.rate=automaticRate(f)
      return true
    }
    case 'fastPrep':
      f.fastPrep=!f.fastPrep&&canFastPrep(f)
      return f.fastPrep
    case 'keys':
      if(args[1]&&!f.arrival)f.started=true
      if(f.velocityMatch&&translationInput(f,args[0]))stopMatch(f,'速度匹配解除')
      break
    case 'steer': return f.steer(...args)
    case 'align': return f.toggleAlign()
    case 'target': return f.designate(...args)
    case 'drive': {
      const stoppingPrep=f.matchDrive&&f.helm.preparing
      stopMatch(f)
      return stoppingPrep||f.toggleDrive()
    }
    case 'depart': return departElevator(f)
    case 'leave': return f.leaveSeat()
    case 'seat': return f.takeSeat()
    // Only parking is authoritative in flight. Wheel motion and suspension
    // stay with EVA on the render thread between embark and disembark.
    case 'parkRovers':
      if(!f.landed||!f.unattended)return false
      f.parkedRovers=args[0]
      return true
    case 'notify': return f.notify(...args)
    case 'damper':
      f.cancelAlign()
      return f.notify(f.helm.toggle()?'角速度阻尼开启':'自由旋转　反向施力止转')
    case 'throttle':
      if(args[0]==='max'){while(f.helm.gain<1)f.helm.step(1)}
      else f.helm.step(args[0])
      return f.notify('推力限制　'+f.helm.gain*100+'%')
    default: throw Error('Unknown pilot command '+op)
  }
}

// Wall-clock scheduling is distinct from the ship's proper simulation time.
// Atmospheric slow motion changes only the duration integrated per tick.
// A slow wake can take multiple slices, but never drops a fraction of a burn.
export class FlightClock{
  constructor(state,now,keys=[]){
    this.flight=restoreFlight(new Flight(),state)
    this.keys=new Set(keys)
    this.origin=now
    this.ticks=0
    this.nextPlot=0
  }
  get at(){return this.origin+this.ticks*(stepSize*1000)}
  advanceTo(now,budget=240){
    const end=Math.floor((now-this.origin)/(stepSize*1000)+1e-7)
    const limit=Math.min(end,this.ticks+budget)
    const f=this.flight
    // Bound worker catch-up by solver work as well as wall ticks. Leave
    // remaining wall time as debt; timestamped inputs still drain it first.
    let remaining=budget===Infinity?Infinity:2048
    while(this.ticks<limit&&!f.result&&remaining>0){
      const transits=f.transits
      if(f.autopilot&&this.keys.size&&manualInput(this.keys))f.cancelAutopilot('手动接管')
      if(f.fastPrep&&(this.keys.size||!canFastPrep(f)))f.fastPrep=false
      const auto=f.autopilot
      if(auto)auto.rate=automaticRate(f)
      const steps=auto?auto.rate:f.fastPrep?8:1
      // Repeat the ordinary fixed solver. A transfer, handoff, or safety
      // downshift ends this batch immediately, even at the highest rate.
      for(let i=0;i<steps&&!f.result;i++){
        f.cameraRate=observationRate(f,stepSize)
        f.advance(this.keys,stepSize*f.cameraRate)
        remaining--
        if(auto){
          if(f.autopilot!==auto)break
          auto.rate=f.cameraRate<1?1:automaticRate(f)
          if(auto.rate<steps||transits!==f.transits)break
        }
        if(f.fastPrep&&!canFastPrep(f)){f.fastPrep=false;break}
      }
      this.ticks++
      if(transits!==f.transits)this.keys.clear()
    }
    return f.result?0:Math.max(0,end-this.ticks)
  }
  // Refresh every frame near a burn deadline. Distant orbits need fewer samples.
  plot(enabled){
    const f=this.flight
    if(!enabled||f.arrival||f.deep||f.result){
      this.plottedBody=null
      return null
    }
    if(this.plottedBody===f.body&&this.at<this.nextPlot)return undefined
    this.plottedBody=f.body
    const track=trajectory(f)
    const urgent=track.brake?.wait<12||track.brake?.status==='burning'||track.events.entry?.t<6
    this.nextPlot=this.at+(urgent?0:100)
    return track
  }
  apply({now,op,args}){
    this.advanceTo(now,Infinity)
    if(op==='keys')this.keys=new Set(args[0])
    pilot(this.flight,op,args,this.keys)
  }
}

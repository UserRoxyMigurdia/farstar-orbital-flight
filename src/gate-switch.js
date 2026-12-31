import {switchTime} from './selene.js'

// A route change is a radio operation, separate from a physical crossing.
// Preflight trials can hold orbital time at zero, so count solver seconds.
export const primaryPhase=f=>f.gateSwitch?f.gateSwitch.elapsed/switchTime:-1
export const primaryAddress=f=>f.gateSwitch&&primaryPhase(f)<.5?f.gateSwitch.from:f.destination
export const primaryLow=f=>f.gateSwitch&&primaryPhase(f)<.5?f.gateSwitch.low:f.lowLink

export function switchPrimary(f,id,low=false){
  const changed=f.destination!==id||f.lowLink!==(id==='saturn'&&low)
  if(changed&&f.field>0)return false
  const from=primaryAddress(f),wasLow=primaryLow(f)
  if(!f.setRoute(id,low))return false
  if(!changed||f.p.distanceToSquared(f.gate)>20000**2)return true
  // Retuning a second time while opening reverses the iris continuously.
  // In the first half it only changes the remote channel still being loaded.
  const t=f.gateSwitch?.elapsed??0
  f.gateSwitch={from,low:wasLow,elapsed:Math.min(t,switchTime-t)}
  f.fastPrep=false
  return true
}
export function advanceSwitch(f,dt){
  if(!f.gateSwitch)return
  f.gateSwitch.elapsed+=dt
  if(f.gateSwitch.elapsed>=switchTime-1e-9)f.gateSwitch=null
}

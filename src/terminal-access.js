import {stationLock} from './lunar-layout.js'
import {terminalBounds} from './terminal-layout.js'

export const terminalFixtures=terminalBounds.map(b=>({
  ...b,x:b.x+stationLock.x,z:b.z+stationLock.z
}))
const outerZ=1.4,innerZ=-3
const approach=(a,b,step)=>a<b?Math.min(a+step,b):Math.max(a-step,b)

// The pressure cycle is driven by the occupant's position. Backing up
// through either threshold reverses the request, never both leaves at once.
export function cycleLock(apron,p,at,dt){
  const x=at.x-stationLock.x,z=at.z-stationLock.z
  const low=at.y>-.5&&at.y<3.21&&p.stage==='walk'
  p.inLock=low&&Math.abs(x)<1.72&&z<=outerZ&&z>=innerZ
  p.inHall=low&&x> -13.6&&x<6.6&&z<0&&z> -16.9&&!p.inLock
  const close=low&&Math.abs(x)<1.95&&z<outerZ+3.6&&z>innerZ-3.1
  const wantOuter=close&&z>-.8,wantInner=close&&!wantOuter
  const step=dt/.68
  if(!wantOuter)apron.outer=approach(apron.outer,0,step)
  if(!wantInner)apron.inner=approach(apron.inner,0,step)
  if(close&&!apron.outer&&!apron.inner)
    apron.pressure=approach(apron.pressure,wantInner?1:0,dt/1.45)
  if(wantOuter&&apron.pressure===0&&!apron.inner)apron.outer=approach(apron.outer,1,step)
  if(wantInner&&apron.pressure===1&&!apron.outer)apron.inner=approach(apron.inner,1,step)
  p.lockStatus=''
  if(close){
    if(wantOuter&&apron.inner||wantInner&&apron.outer)p.lockStatus='舱门闭锁'
    else if(wantOuter&&apron.pressure>0||wantInner&&apron.pressure<1)
      p.lockStatus=(wantInner?'增压  ':'泄压  ')+Math.round(apron.pressure*100)+'%'
    else p.lockStatus=(wantInner?'内门':'外门')+((wantInner?apron.inner:apron.outer)<1?'开启中':'已开启')
  }
  p.zone=p.inLock?'A-03　气闸':p.inHall?x< -4.1?'02　货运调度':z< -13?'03　观景廊':x>2?'03　休息区':'03　转运大厅':''
}

export function doorBlocked(apron,x,z,y,r,walking){
  x=Math.abs(x-stationLock.x);z-=stationLock.z
  if(y>=3.2||x>1.25+r)return false
  // Leave room for the suit and the pressure-door sweep while cycling.
  // Camera probes only hit the metal itself, not this waiting zone.
  const margin=walking?1.16:.1
  return Math.abs(z-outerZ)<margin+r&&x+r>1.25*apron.outer||
    Math.abs(z-innerZ)<margin+r&&x+r>1.25*apron.inner
}

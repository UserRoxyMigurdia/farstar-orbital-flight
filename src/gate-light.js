import {Vector3} from 'three'

// The entrance frame and sunlight remain visible until the optical throat
// closes. At minimum exposure the exit sky can replace the entire probe.
export const gateBlackout=1.08

// Track aperture *angular* motion at the ship, independently of the orbit
// camera. Avoid filtering another HDR map on every frame of an approach.
export function reflectionClock(){
  const previous=new Vector3(),axis=new Vector3()
  let body='',map,link,remote,time=-Infinity,radius=0,angle=0,stage=0
  return function sample(f,local,other,id,eyeRadius,offset,opening){
    if(f.arrival&&f.passageTime<gateBlackout&&body===f.departure.body)return 0
    const distance=offset.length()
    const span=!f.arrival&&!f.solar&&!f.preview&&opening>0&&distance<10*opening?
      Math.atan2(opening,distance):0
    axis.copy(offset).normalize()
    const phase=f.arrival?(f.passageTime>=4.08?2:1):0
    const dt=Math.abs(time-f.orbitTime)
    const changed=body!==f.body||map!==local||Math.abs(radius-eyeRadius)>.2||
      stage!==phase||dt>(f.preview?50:f.air?1:9)
    const aperture=span>0
    const shifted=aperture&&(Math.abs(angle-span)>.13||axis.dot(previous)<.988)
    if(!changed&&aperture===(angle>0)&&(!aperture||link===id&&remote===other)&&
      !(shifted&&dt>.2))return 0
    body=f.body;map=local;time=f.orbitTime;radius=eyeRadius;stage=phase
    link=id;remote=other;angle=span
    previous.copy(axis)
    return aperture?2:1
  }
}

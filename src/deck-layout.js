import {haloLayout,pilotDepth} from './halo-layout.js'
import {cargoLayout,hold} from './cargo-layout.js'

// Distances are measured from the pilot's eye, not the docking collar.
// Keep both the flight camera and the hull study on this datum.
export const layoutOf=hull=>hull==='halo'?haloLayout:hull==='cargo'?cargoLayout:null
export const pilotDistance=f=>f.hull==='halo'?pilotDepth:f.hull==='cargo'?hold.pilotDepth:
  f.variant?.nose??f.explorer?.nose??(f.heavy?27.6:f.keel?11.35:f.fast?8.37:6.68)

// Resolve a step on the developed deck, then change coordinate charts at
// the end of the bend. A chart change contributes no distance or footfall.
const slides=[]
for(let i=1;i<=5;i++)for(const sign of [-1,1]){
  const angle=i*Math.PI/12
  slides.push([Math.cos(angle)**2,sign*Math.sin(angle)*Math.cos(angle)])
}
export function stepDeck(p,layout,dx,dz){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1))
  dx/=n;dz/=n
  let x=0,z=0
  for(let i=0;i<n;i++){
    const fits=(a,b)=>layout.allows(p.x+a,p.z+b,.34,p.level)
    let a=dx,b=dz
    if(!fits(a,b)){
      // Slide along oblique spokes and curved walls. A head-on collision
      // stops the walker instead of choosing a direction for them.
      a=b=0
      if(layout===cargoLayout){
        if(fits(dx,0))a=dx
        if(fits(a,dz))b=dz
      }else for(let j=0;j<slides.length;j+=2){
        const [c,s]=slides[j]
        const left=fits(dx*c-dz*s,dz*c+dx*s),right=fits(dx*c+dz*s,dz*c-dx*s)
        if(left&&right)break
        if(!left&&!right)continue
        const k=left?s:-s
        a=dx*c-dz*k;b=dz*c+dx*k
        break
      }
    }
    p.x+=a;p.z+=b;x+=a;z+=b
    const next=layout.cross(p.x,p.z,p.level)
    if(next)Object.assign(p,next)
  }
  return {dx:x,dz:z}
}

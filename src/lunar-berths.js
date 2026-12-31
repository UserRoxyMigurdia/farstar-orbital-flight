import {Vector3} from 'three'
import {skidHeight,luna} from './lunar.js'
import {legs} from './landing-gear.js'
import {liftSite} from './eva-lift.js'
import {prototypes} from './prototypes.js'

// Qianfan's north apron. Each stand has a permanent callsign. The flown
// hull leaves its own bay vacant even when using the central launch mark.
// All craft face +Z so the dorsal fins and service wings clear the approach.
export const berths=[
  ['halo',-228,-236,84,60],
  ['sail',-118,-213,15,28],
  ['transport',-83,-199,14,12],
  ['falcon',-55,-199,10,12],
  ['keel',-28,-201,12,15],
  ['heavy',15,-213,20,33],
  ['cargo',67,-213,19,33],
  ['torch',139,-237,27,58],
  ['tower',225,-235,34,79]
].map(([hull,x,z,w,d],i)=>{
  const site=liftSite({hull}),y=skidHeight({hull})
  const entry={x:x-site.x,z:z-site.z}
  return {hull,x,y,z,w,d,site,entry,yaw:Math.PI,number:i+1}
})
export const berthOf=hull=>berths.find(b=>b.hull===hull)

export function nearbyBerth(f,p){
  if(!f.landed?.pad||p.stage!=='walk'||p.airborne)return null
  const point=new Vector3(p.x,p.floor,p.z).applyQuaternion(p.frame)
    .applyQuaternion(f.landed.orientation).add(f.landed.offset)
  if(Math.abs(point.y-luna.radius)>1)return null
  const b=berths.find(b=>b.hull!==f.hull&&Math.hypot(point.x-b.entry.x,point.z-b.entry.z)<=9)
  if(!b)return null
  // All stand doors face -X. Approach the open side of the lift cage.
  const dx=b.entry.x-point.x,dz=b.entry.z-point.z,range=Math.hypot(dx,dz)
  const ready=b.site.field?range<b.site.radius-.01:range<4.22&&dx>1.13
  const front=new Vector3(0,0,1).applyQuaternion(p.frame).applyQuaternion(f.landed.orientation)
  const angle=Math.atan2(front.x,front.z)
  return {...b,point,ready,delta:angle-b.yaw,aim:Math.atan2((b.site.field?0:3.28)-dx,-dz)-angle}
}

// Pressure envelopes and folded appendages in flight axes. Preserve the
// space under the hull for a suit, including the open centre of YX-15.
const volumes={
  keel:[[0,0,0,3.2,2.3,10],[0,0,1,6,6,2]],
  transport:[[0,.7,0,2.2,2.9,6],[0,1,0,11.3,.54,3.1]],
  falcon:[[0,.5,0,1.93,1.61,7],[0,.2,1,5,.75,2]],
  sail:[[0,0,0,4.4,4.4,21]],
  torch:[[0,0,0,6,6,51],[0,0,-6,14,16,19]],
  heavy:[[0,0,0,5.4,5.4,25],[0,0,0,8.4,8.4,17]],
  cargo:[[0,-1,0,8.6,10.1,23],[1,14,-16,4.7,13.6,4.6]]
}
export const berthBounds=[],hullBoxes={}
for(const b of berths){
  const {hull,x,y,z,entry,site}=b
  const boxes=hullBoxes[hull]=[]
  const add=(dx,dy,dz,halfX,halfY,halfZ)=>{
    boxes.push({offset:new Vector3(dx,dy,dz),extent:new Vector3(halfX,halfY,halfZ)})
    berthBounds.push({hull,x:x-dx,z:z-dz,base:y+dy-halfY,height:y+dy+halfY,halfX,halfZ})
  }
  if(site.field){
    for(const [dx,dy,dz,r] of prototypes[hull].sections)add(dx,dy,dz,r,r,r)
    continue
  }
  for(const part of volumes[hull])add(...part)
  const [root,mount,span]=legs[hull]
  for(const sx of [-1,1])for(const sz of [-1,1]){
    for(let k=0;k<4;k++){
      const u=(k+.5)/4
      add(sx*(span+(root-span)*u),-y+y*u*.78,sz*mount*(1.3-.3*u),
        .58+(span-root)/8,y*.78/8,.45+mount*.3/8)
    }
  }
  berthBounds.push({hull,x:entry.x,z:entry.z,halfX:1.13,halfZ:1.02,base:0,height:y+site.top+2.4})
}

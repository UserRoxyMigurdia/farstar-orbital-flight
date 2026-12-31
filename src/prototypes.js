import {Vector3} from 'three'

const V=(...p)=>new Vector3(...p)
// The codes come from the original white-model gallery. Hull coordinates
// in flight are +X starboard, +Y up, -Z forward. Sections are local metres.
// Moments per kg and jet arms are handling estimates for these prototypes.
const haloSections=[ [0,0,-21,5],[0,0,-12,5],[0,0,-4,6],[0,0,5,6],[0,0,14,5],[0,0,22,4.5] ]
for(let i=0;i<28;i++){
  const a=i*2*Math.PI/28
  haloSections.push([36.9*Math.sin(a),28.8*Math.cos(a),0,6])
}
for(let i=0;i<5;i++){
  const a=.1+2*Math.PI*i/5
  for(const t of [.25,.47,.68,.87]){
    const r=28.6*t,b=5.7*t
    haloSections.push([1.161*(r*Math.sin(a)+b*Math.cos(a)),.907*(r*Math.cos(a)-b*Math.sin(a)),0,3.7])
  }
}
// The gallery retains its original coordinates. Scale flight geometry and
// collision volumes together. I/m grows as length²; longer moment arms and
// larger attitude jets preserve turn authority at the same laden mass.
function hoverHull(base,hover,keel){
  const scale=1.8
  // Keel is the physical underside, not the field's parking height.
  const spec={...base,scale,hover,keel:keel*scale}
  for(const key of ['nose','dock','extent','length','ice','view'])spec[key]*=scale
  spec.moments.multiplyScalar(scale**2)
  spec.arms.multiplyScalar(scale)
  spec.jets.multiplyScalar(scale)
  spec.sections=base.sections.map(part=>part.map(n=>n*scale))
  return spec
}
export const prototypes={
  tower:hoverHull({
    code:'F05',path:'078',id:'YX-13',name:'天碑',role:'逆折型 · 纵向散热翼 · 高速远航',
    dry:126000,fuel:45000,forward:2320000,reverse:1592000,lateral:577600,
    moments:V(555,177,422),arms:V(27,22,21),jets:V(506000,330000,408000),rates:V(.23,.34,.26),
    nose:36,dock:39,extent:81,length:101,ice:96,view:163,yaw:1.02,bay:-2.18,
    sections:[[0,0,-31,5],[0,0,-23,7],[0,0,-12,9],[0,0,0,11],[0,0,12,10],[0,0,20,6],
      [-1,10,0,10],[-2,18,0,8],[-3,24,-3,7],[-4,31,-5,3],
      [-2,-12,8,11],[-2,-10,18,9],[-3,-20,11,9],[-3,-20,23,8],
      [-4,-29,16,9],[-4,-29,27,8],[-5,-38,20,8],[-5,-38,29,8],
      [-6,-47,24,8],[-6,-47,32,7],[-7,-55,28,7],[-8,-62,35,3],[-9,-67,40,2]]
  },138,68.5),
  cargo:{
    code:'F06',path:'049',id:'YX-14',name:'垒城',role:'紧凑型 · 模块货舱 · 六发重载',
    dry:214500,fuel:73500,forward:2592000,reverse:1936000,lateral:857600,
    moments:V(249,213,82),arms:V(17,17,8),jets:V(503000,476000,328000),rates:V(.21,.22,.31),
    nose:26,dock:29,extent:34,length:53,ice:42,view:81,yaw:.98,bay:-2.23,
    sections:[[0,0,-21,5],[2,13,-16,6],[2,19,-16,5],[.7,25,-16,3.3],
      ...[-15,-6,3,12,20].flatMap(z=>[-4.4,4.4].flatMap(x=>[-4,5].map(y=>[x,y,z,6.4])))]
  },
  halo:hoverHull({
    code:'F01',path:'024',id:'YX-15',name:'回环',role:'后掠型 · 椭圆环舱 · 五辐承力',
    dry:105250,fuel:38250,forward:1728000,reverse:1291200,lateral:515200,
    moments:V(355,506,693),arms:V(26,32,32),jets:V(420000,472000,413000),rates:V(.26,.23,.22),
    nose:28,dock:31,extent:44,length:83,ice:62,view:114,yaw:.955,bay:-2.47,
    sections:haloSections
  },72,32.5)
}

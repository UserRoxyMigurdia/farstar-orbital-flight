import {fade,lunarRelief,moonRadius as moon} from './lunar-relief.js'

// Metres in the tangent frame of the Qianfan pad. Keep this file free of
// rendering dependencies: the worker uses the same grades and clearances.
export const apronRadius=450, yardRadius=26000
// Bowl, raised rim and an ejecta skirt. Leave the four excavated beds flat.
const craters=[
  [-1710,2050,890], [1960,4090,720], [-2150,5470,480], [1560,7240,1130],
  [-7770,-6310,1550], [7970,-5220,1230], [-8340,2960,710], [7420,6750,1580],
  [2650,-10130,1380], [-5970,8720,1110]
]
export const sectors=320
export const rings=[500]
for(let r=600;r<yardRadius;r+=r<4500?100:r<13000?145:210)rings.push(r)
rings.push(yardRadius)
const step=2*Math.PI/sectors,det=Math.sin(step)
const curve=r2=>-r2/(moon+Math.sqrt(Math.max(0,moon*moon-r2)))

export function bedHeight(x,z){
  const r2=x*x+z*z
  if(r2<501*501)return 0
  const r=Math.sqrt(r2)
  const sphere=curve(r2)
  // The outer industrial shelf follows the same field as the globe.
  if(r>=13200)return sphere+lunarRelief(x,moon+sphere,z)
  const shelf=r>10600?lunarRelief(x,moon+sphere,z):0
  const rise=fade(500,1100,r),fall=1-fade(10600,13200,r)
  let y=0
  for(const [cx,cz,radius] of craters){
    const dx=x-cx,dz=z-cz,t2=(dx*dx+dz*dz)/(radius*radius)
    if(t2<2.25){
      const t=Math.sqrt(t2)
      y+=radius*(.081*fade(.7,1,t)*(1-fade(1,1.48,t))-.14*(1-fade(.19,1,t)))
    }
  }
  const outside=fade(0,1800,Math.max(Math.abs(x)-10100,Math.abs(z)-8270))
  const ridge=Math.sin(.0027*x-.0014*z)*Math.cos(.0036*z)+.36*Math.cos(.0091*x+.0057*z)
  y+=outside*(62+36*ridge+18*Math.sin(z*.005+x*.002))
  return rise*(sphere+fall*(y+1.2+.65*ridge)+(1-fall)*shelf)
}

// Touch the rendered triangle, not the analytic crater below or above it.
// Decompose the point into its two radial grid lines, then use the same
// diagonal as the index buffer. The landing pad has a flat fast path.
export function yardGround(x,z){
  const r2=x*x+z*z
  if(r2<499*499)return 0
  if(r2>=yardRadius*yardRadius){
    const sphere=curve(r2)
    return sphere+lunarRelief(x,moon+sphere,z)
  }
  const angle=Math.floor(Math.atan2(z,x)/step)*step
  const ax=Math.cos(angle),az=Math.sin(angle),bx=Math.cos(angle+step),bz=Math.sin(angle+step)
  const a=(x*bz-z*bx)/det,b=(z*ax-x*az)/det,r=a+b
  if(r<=rings[0])return 0
  if(r>=yardRadius)return bedHeight(x,z)
  let i=0,j=rings.length-1
  while(j-i>1){
    const k=(i+j)>>1
    if(rings[k]<r)i=k
    else j=k
  }
  const lo=rings[i],hi=rings[j],t=(r-lo)/(hi-lo)
  const start=bedHeight(ax*lo,az*lo),end=bedHeight(bx*hi,bz*hi)
  if(b/hi<=t)return (1-t)*start+(t-b/hi)*bedHeight(ax*hi,az*hi)+(b/hi)*end
  return (a/lo)*start+(1-t-a/lo)*bedHeight(bx*lo,bz*lo)+t*end
}

// A gantry is hollow below the traversing bridge. Separate the legs, the
// suspended hull and the bottom rail so a ship can pass through the gaps.
export const slips=[
  {x:-510,z:-3110,scale:1,across:true},
  {x:640,z:-6810,scale:.74,across:true},
  {x:4770,z:3850,scale:.65,across:false},
  {x:-5120,z:3200,scale:.58,across:false}
]
export const bridges=[-4880,-1270,1900,4920]
export const tankFarms=[[-2590,-460],[2530,-370],[-6830,-1850],[7190,740]]
export const yardBounds=[]
function bound(x,z,halfX,halfZ,height,base=0){
  yardBounds.push({x,z,halfX,halfZ,height,base})
}
// LRV 12 at the charger and 07 on the crew transfer lane, pointed at
// the drop-off just outside A-03. They move independently of yardBounds.
export const stationLock={x:-106,z:-133}
export const yardRovers=[
  {x:-95,z:-130,id:'12',yaw:Math.PI},
  {x:-22,z:-50,id:'07',yaw:Math.atan2(84,75)}
].map(car=>({...car,y:0,pitch:0,roll:0,speed:0,distance:0,steer:0,brake:false}))
{
  const {x,z}=stationLock
  bound(x+11,z,4.4,5.8,5.76,5.06)
  for(const dz of [-4.9,4.9])bound(x+15,z+dz,.22,.22,5.06)
}
// EVA uses the hollow, furnished shell in terminal-layout. The orbital
// collision solver only needs the outer envelope.
export const stationBounds=yardBounds.slice()
const terminalHull=yardBounds.length
bound(stationLock.x-3.5,stationLock.z-8.5,10.45,8.5,6.61)
bound(stationLock.x,stationLock.z+.88,2.74,.88,4.28)
export const stationHull=yardBounds.slice(terminalHull)
for(const {x,z,scale:s,across} of slips){
  function part(dx,dz,w,d,h,base=0){
    if(across)bound(x+dx*s,z+dz*s,w*s,d*s,h*s,base*s)
    else bound(x+dz*s,z-dx*s,d*s,w*s,h*s,base*s)
  }
  part(0,0,6120,1375,122)
  part(-260,0,4920,568,1350,122)
  for(const u of bridges){
    part(u,0,210,1500,1750,1420)
    for(const sign of [-1,1])part(u,sign*1100,290,235,1450,120)
  }
}
bound(0,-1660,1125,117,108)
for(const [x,z] of tankFarms)bound(x,z,580,620,302)
for(const side of [-1,1]){
  bound(side*940,-790,169,139,210)
  bound(side*9000,-1580,1060,3180,96)
}

// Grade each outlying building separately. Carry its footing down through
// the low corner instead of cutting one level slab across the whole basin.
function plinth(x,z,w,d){
  let top=-Infinity,bottom=Infinity
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const h=yardGround(x+i*w/4,z+j*d/4)
    top=Math.max(top,h)
    bottom=Math.min(bottom,h)
  }
  const y=top+42,base=bottom-70
  bound(x,z,w/2,d/2,y,base)
  return {x,y,z,w,d,base}
}

// Saha. The large Earth-facing dish and the deep-space stations have
// separate support and reflector volumes so the gaps remain flyable.
export const saha=[
  [-8910,-14800,586],[-5820,-16250,904],[-2730,-17100,642],
  [2380,-17150,628],[6350,-15900,745]
].map(([x,z,r])=>{
  const pad=plinth(x,z,1.32*r,1.24*r)
  bound(x,z,.48*r,.48*r,pad.y+1.08*r,pad.y)
  bound(x+.11*r,z-.18*r,.94*r,.76*r,pad.y+2.04*r,pad.y+.347*r)
  bound(x,z+.51*r,.59*r,.103*r,pad.y+.15*r,pad.y)
  return {...pad,r}
})

// Krios and Ferrum. Cryogenic vessels and reduction lines share a
// cross-feed with a central transfer house on their respective wings.
export const krios=[-3970,-2050,410,2330].flatMap((z,i)=>
  [-16950,-18920].map((x,j)=>{
    const r=(j?454:635)-(i%3)*42
    const pad=plinth(x,z,2.34*r,2.34*r)
    // The equatorial walkway, header pipe and vent have different spans.
    bound(x,z,1.072*r,1.072*r,pad.y+2.04*r,pad.y)
    bound(x,z,.70*r,.70*r,pad.y+2.32*r,pad.y+2.04*r)
    bound(x+.46*r,z,.70*r,.24*r,pad.y+2.46*r,pad.y)
    bound(x,z,.16*r,.16*r,pad.y+2.65*r,pad.y+2.45*r)
    return {...pad,r}
  }))
export const ferrum=[-3450,1810].map(z=>{
  const pad=plinth(18100,z,4540,2890)
  const {x,y}=pad
  bound(x-1640,z,490,580,y+1594,y)
  bound(x-40,z,1110,495,y+915,y)
  for(let i=0;i<4;i++)bound(x-1140+i*485,z,243,254,y+1310-i*103,y+1062-i*103)
  bound(x+1650,z,511,1220,y+1240,y)
  for(const s of [-1,1])bound(x-293,z+996*s,1400,312,y+289,y)
  return pad
})

export const transfers=[-1,1].map(side=>{
  const z=-820,pad=plinth(side*17570,z,4430,750)
  bound(pad.x,z,2180,356,pad.y+270,pad.y)
  const piers=[]
  let rail=pad.y+146
  for(let i=0;i<=10;i++){
    const x=side*(10150+524*i),base=yardGround(x,z)-55
    piers.push({x,base})
    rail=Math.max(rail,base+207)
  }
  const end=piers.at(-1).x,start=piers[0].x
  bound((start+end)/2,z,Math.abs(end-start)/2,66,rail+58,rail-48)
  bound(start,z,110,212,rail+91,piers[0].base)
  for(const {x,base} of piers)bound(x,z,62,100,rail+27,base)
  return {...pad,piers,rail}
})

// Header cabinets follow the two rows of spherical tanks. Opposite them
// a single ore conveyor feeds both of the reduction lines.
export const headers=[
  [-16342,-3970,2330],[-18474,-3970,2330],[16460,-3450,1810]
].map(([x,start,end])=>{
  const z=(start+end)/2,d=end-start
  const roof=(x<0?transfers[0]:transfers[1]).y+137
  bound(x,z,101,d/2+22,roof,-135)
  return {x,z,d,roof}
})

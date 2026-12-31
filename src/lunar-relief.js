// All samples use metres on the reference sphere in the rotating Moon frame.
// No equirectangular seam, polar singularity, time dependency or tile seeds.
export const moonRadius=1737400,peakLimit=3600,troughLimit=-4800
export function fade(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
function mix(a,b,t){return a+(b-a)*t}
function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return (n^(n>>>16))>>>0
}
const X=73856093,Y=19349663,Z=83492791
function value(x,y,z,scale){
  x/=scale;y/=scale;z/=scale
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
  const a=fade(0,1,x-i),b=fade(0,1,y-j),c=fade(0,1,z-k)
  const n=Math.imul(i,X)+Math.imul(j,Y)+Math.imul(k,Z)
  return mix(
    mix(mix(hash(n),hash(n+X),a),mix(hash(n+Y),hash(n+X+Y),a),b),
    mix(mix(hash(n+Z),hash(n+Z+X),a),mix(hash(n+Z+Y),hash(n+Z+Y+X),a),b),c
  )/2147483648-1
}

// Excavated floors, slumped inner walls, raised lips and ejecta. Old basins
// have broader shoulders, and only large impacts develop central uplifts.
function bowl(d,r,age){
  const lip=fade(.65,.99,d)*(1-fade(.99,1.44,d))
  const flat=.18+.23*age+.11*fade(2500,12000,r)
  const wall=1-fade(flat,.99,d)
  const peak=(1-fade(0,.26,d))*fade(2200,9200,r)
  return Math.min(r,14500)*(.085*lip-.211*wall+.091*peak)*(1-.57*age)
}

// Project jittered 3D cells onto the local tangent. Each centre stays within
// .29 cells of its lattice point. Its entire influence fits within the eight
// neighbouring samples, including when a crater straddles a streaming edge.
function impacts(x,y,z,size,warp){
  const a=x/size+.367,b=y/size+.741,c=z/size+.128
  const i=Math.floor(a-.5),j=Math.floor(b-.5),k=Math.floor(c-.5)
  let sum=0
  for(let u=i;u<=i+1;u++){
    for(let v=j;v<=j+1;v++){
      for(let w=k;w<=k+1;w++){
        const h=hash(Math.imul(u,X)^Math.imul(v,Y)^Math.imul(w,Z)^size)
        const dx=u+.21+.58*(h&255)/255-a
        const dy=v+.21+.58*((h>>>8)&255)/255-b
        const dz=w+.21+.58*((h>>>16)&255)/255-c
        const r=.134+.248*(h>>>24)/255
        const normal=(dx*x+dy*y+dz*z)/moonRadius
        if(Math.abs(normal)>.32)continue
        const d2=dx*dx+dy*dy+dz*dz-normal*normal
        if(d2>2.75*r*r)continue
        const d=Math.sqrt(Math.max(0,d2))/r*warp
        if(d<1.44)sum+=bowl(d,r*size,(hash(h)&255)/255)*(1-fade(.175,.32,Math.abs(normal)))
      }
    }
  }
  return sum
}

const scales=[78000,21600,5400,1310,303,81]
const ridges=[28000,9600,3200,1060,353,118,39,13]
export function lunarRelief(x,y,z,pitch=0){
  const range2=x*x+z*z,basin=y>0&&range2<80000**2
  if(basin&&range2<=12200**2)return 0
  // The surveyed shelf blends both fields out completely. Avoid evaluating
  // six impact scales and eight ridge octaves there, including for pad mesh
  // generation and the collision solver.
  let h=0,craters=0
  if(!basin||range2>24200**2){
    const mare=value(x,y,z,164000)
    const warp=value(x,y,z,51000)
    const highland=fade(-.44,.52,mare+.4*warp)
    h=1170*mare+745*warp+390*highland
    let gain=570
    for(const size of ridges){
      if(size<=pitch)break
      const n=value(x+size*3.14,y+size*.7,z-size*2.76,size)
      const crest=1-Math.abs(n)
      h+=gain*(.16+.84*highland)*(.44*n+.97*(crest*crest-.52))*fade(1,3,size/(pitch||1))
      gain*=.418
    }
    for(const width of scales){
      if(width<=pitch*3)break
      const weather=value(x,y,z,width*.094)
      craters+=impacts(x,y,z,width,1+.092*weather)*fade(3,10,width/(pitch||1))
    }
  }
  if(basin){
    const r=Math.sqrt(range2)
    // Surveyed surroundings of Qianfan. Preserve an open southern approach
    // and cut the northern massif with a single large, recognisable basin.
    const step=fade(12200,16500,r)
    const spur=value(x,y,z,4100)+.5*value(x,y,z,1450)+.21*value(x,y,z,490)
    const shelf=step*(37+79*spur)
    const arc=1-fade(0,18200,Math.abs(r-40400))
    const rim=arc*(760+375*spur)*(1-.86*fade(0,27000,z))
    const d=Math.sqrt((x+21300)**2+(z+46600)**2)/16500
    const feature=bowl(d*(1+.046*spur),16500,.35)
    const margin=fade(24200,33000,r)
    const broken=margin?value(x,y,z,1720)*110+value(x,y,z,570)*49+value(x,y,z,190)*14:0
    h=mix(shelf,h,fade(24500,71200,r))+rim+feature+margin*broken
    craters*=margin
  }
  h+=craters
  return Math.max(troughLimit,Math.min(peakLimit,h))
}

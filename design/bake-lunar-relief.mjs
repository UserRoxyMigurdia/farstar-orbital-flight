// Regenerate the two *data* maps used for lunar shading, from the same
// metre-space relief that the flight solver uses. No baked sun direction.
import {deflateSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {lunarRelief,moonRadius as R,fade} from '../src/lunar-relief.js'
import {bedHeight} from '../src/lunar-layout.js'

function chunk(type,data){
  const part=Buffer.alloc(12+data.length)
  part.writeUInt32BE(data.length)
  part.write(type,4)
  data.copy(part,8)
  let crc=0xffffffff
  for(let i=4;i<part.length-4;i++){
    crc^=part[i]
    for(let k=0;k<8;k++)crc=(crc>>>1)^(crc&1?0xedb88320:0)
  }
  part.writeUInt32BE(~crc>>>0,part.length-4)
  return part
}
function save(name,n,at){
  const head=Buffer.alloc(13),raw=Buffer.alloc(n*(3*n+1))
  head.writeUInt32BE(n);head.writeUInt32BE(n,4)
  head[8]=8;head[9]=2
  let i=0
  for(let y=0;y<n;y++){
    raw[i++]=1
    let last=[0,0,0]
    for(let x=0;x<n;x++){
      const channels=at(x,y)
      for(let j=0;j<3;j++){
        const byte=Math.min(255,Math.max(0,128+Math.round(channels[j]*64)*2))
        raw[i++]=byte-last[j]
        last[j]=byte
      }
    }
  }
  const bytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),
    chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))])
  writeFileSync(new URL('../assets/'+name+'.png',import.meta.url),bytes)
  console.log(name,bytes.length)
}

// 512 km local survey. Encode surface slopes relative to the sphere and
// loss of sky light in hollows. One texel is 1/3 km at the landing site.
function survey(n=1536){
  const pitch=512000/n,h=new Float32Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*pitch,z=(j+.5-n/2)*pitch
    const y=Math.sqrt(R*R-x*x-z*z)
    h[j*n+i]=x*x+z*z<26000**2?bedHeight(x,z)+R-y:lunarRelief(x,y,z,120)
  }
  const get=(x,y)=>h[Math.min(n-1,Math.max(0,y))*n+Math.min(n-1,Math.max(0,x))]
  save('lunaSurvey',n,(x,y)=>{
    const slope=(a,b)=>(get(x+a,y+b)-get(x-a,y-b))/(2*pitch)
    let local=0
    for(const s of [2,6,16])local+=(get(x,y)-(get(x-s,y)+get(x+s,y)+get(x,y-s)+get(x,y+s))*.25)/(pitch*s)
    return [slope(1,0)*1.4,slope(0,1)*1.4,local*1.47+get(x,y)/9200]
  })
}

// Repeatable small impacts. Older craters are shallower and their rims
// are partially buried when a younger one excavates the same patch.
function ejecta(n=1024){
  let seed=1253095
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const h=new Float32Array(n*n),soil=new Float32Array(n*n)
  const ix=(x,y)=>(y&(n-1))*n+(x&(n-1))
  const tau=2*Math.PI
  for(let i=0;i<8900;i++){
    const x=random()*n,y=random()*n,r=2.1+Math.pow(random(),17)*random()**11*76
    const age=random(),tilt=tau*random(),ecc=.933+random()*.11
    const depth=.12+age*.17,peak=fade(24,80,r)*.075
    const span=Math.ceil(2.2*r)
    for(let j=-span;j<=span;j++)for(let k=-span;k<=span;k++){
      const dx=(k+Math.floor(x)-x)/r,dz=(j+Math.floor(y)-y)*ecc/r
      const d2=dx*dx+dz*dz
      if(d2>4.84)continue
      const a=Math.atan2(dz,dx)+tilt
      const chop=.021*Math.sin(a*3)+.018*Math.cos(a*7)+.013*Math.sin(a*14+1.1)+.006*Math.cos(a*21)
      const d=Math.sqrt(d2)*(1+chop)
      const lip=fade(.68,1,d)*(1-fade(1,1.55,d))
      const wall=1-fade(.16+.13*age,.995,d)
      const ray=Math.pow(.5+.5*Math.cos(a*31+1.7*Math.sin(a*12)),6)
      const spray=fade(.93,1.14,d)*(1-fade(1.2,2.12,d))*(ray+.11)
      const slump=fade(.26,.52,d)*(1-fade(.58,.93,d))
      const ledge=Math.sin(42*(d+chop))*.012*slump*fade(24,60,r)
      const offset=depth*(-wall+.25*lip)+peak*(1-fade(0,.36,d))+ledge+.01*spray
      const id=ix(Math.floor(x)+k,Math.floor(y)+j)
      h[id]+=r*offset
      soil[id]=soil[id]*(1-.82*wall)+age*(.4*lip+.36*spray-.33*wall)+.05*slump
    }
  }
  save('lunaEjecta',n,(x,y)=>{
    const slope=(a,b)=>(h[ix(x+a,y+b)]-h[ix(x-a,y-b)])*.5
    return [slope(1,0),slope(0,1),soil[ix(x,y)]]
  })
}
survey()
ejecta()

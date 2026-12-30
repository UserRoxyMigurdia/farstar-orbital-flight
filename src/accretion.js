import * as T from 'three'

// Periodic 3D value noise in azimuth, log radius and height. Four correlated
// scales in one fetch keep the transfer integral affordable on mobile GPUs.
// No colour or projection is baked into the volume.
export function makeGas(){
  const w=192,h=128,d=32
  const data=new Uint8Array(w*h*d*4)
  let seed=48371
  const random=()=>((seed=seed*16807%2147483647)/2147483647)-.5
  const blend=t=>t*t*(3-2*t)
  function octave(nx,ny,nz){
    const lattice=Float32Array.from({length:nx*ny*nz},random)
    const field=new Float32Array(w*h*d)
    for(let z=0,k=0;z<d;z++){
      const c=z*nz/d,iz=c|0,tz=blend(c-iz)
      const z0=iz*ny*nx,z1=((iz+1)%nz)*ny*nx
      for(let y=0;y<h;y++){
        const b=y*ny/h,iy=b|0,ty=blend(b-iy)
        const y0=iy*nx,y1=((iy+1)%ny)*nx
        for(let x=0;x<w;x++){
          const a=x*nx/w,i=a|0,j=(i+1)%nx,tx=blend(a-i)
          const m00=lattice[z0+y0+i]*(1-tx)+lattice[z0+y0+j]*tx
          const m10=lattice[z0+y1+i]*(1-tx)+lattice[z0+y1+j]*tx
          const m01=lattice[z1+y0+i]*(1-tx)+lattice[z1+y0+j]*tx
          const m11=lattice[z1+y1+i]*(1-tx)+lattice[z1+y1+j]*tx
          field[k++]=(m00*(1-ty)+m10*ty)*(1-tz)+(m01*(1-ty)+m11*ty)*tz
        }
      }
    }
    return field
  }
  const a=octave(9,6,3),b=octave(18,13,5),c=octave(39,27,9)
  const e=octave(79,63,18),f=octave(w,h,d)
  const pack=v=>Math.max(0,Math.min(255,128+v*205))
  for(let i=0;i<a.length;i++){
    data[4*i]=pack(a[i]+.52*b[i]+.23*c[i])
    data[4*i+1]=pack(b[i]+.67*c[i]+.44*e[i]+.28*f[i])
    data[4*i+2]=pack(c[i]+.67*e[i]+.38*f[i])
    data[4*i+3]=pack(e[i]+.46*f[i])
  }
  const tex=new T.Data3DTexture(data,w,h,d)
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

export const accretion=/*glsl*/`
uniform highp sampler3D gasMap;
const float turnsPerRad=.159154943;

// Overlap two batches of eddies. In the frame rotating twice per gate
// revolution only the residual shear needs resetting. Each batch vanishes
// at its reset and both advance at the local Keplerian angular velocity.
vec4 gasField(vec3 p,float rate,float age,float cycles,float turns,float lod){
  vec2 t=fract(cycles*age+vec2(0.,.5));
  vec2 du=turns*((2.-rate)*(t+.08)/cycles-2.*age);
  p.x*=turns;
  float weight=t.x*t.x*(3.-2.*t.x);
  weight=4.*weight*(1.-weight);
  vec4 a=textureLod(gasMap,p+vec3(du.x,0.,0.),lod);
  vec4 b=textureLod(gasMap,p+vec3(du.y,.417,.52),lod);
  return (mix(b,a,weight)-.5)*inversesqrt(1.-2.*weight*(1.-weight));
}

// Short characteristic in the gas rest frame. Azimuth is measured in the
// fixed disk basis. dt is Schwarzschild coordinate time in units of Rs/c.
void transferGas(float u,float z,float azimuth,float age,float angular,
                 float receiver,float dt,float lod,inout vec3 light,inout float through){
  float r=1./u;
  float q=log(r/diskStart);
  float speed=orbitRadius*u;
  float rate=speed*sqrt(speed);
  vec4 flow=gasField(vec3(azimuth,q,z*3.7),rate,age,3.,1.,lod);
  // Displace smaller structures with the large eddies. The azimuth
  // multiplier is an integer so the cylindrical seam stays continuous.
  vec3 wake=vec3(azimuth+.0074*flow.y,3.92*q+.19*flow.x+.088*flow.y,18.*z+.135*flow.z);
  vec4 fine=gasField(wake,rate,age,9.,5.,lod*1.43);
  float level=z-.018*flow.x-.008*fine.x;
  float height=level/(.011+.006*flow.y+.004*q);
  float body=exp(-.5*height*height);
  float veil=exp(-.10*height*height)*.028*(1.-smoothstep(.046,.072,abs(z)));
  float rim=1.-smoothstep(diskEnd-1.08,diskEnd,r+.33*flow.x+.114*flow.y);
  float column=(body+veil)*rim*smoothstep(diskStart,diskStart+.18,r);
  column*=exp(2.4*flow.y+.92*flow.z+1.2*fine.y);
  // g = E_observer/E_gas. Project the photon's conserved angular
  // momentum onto the disk axis, accounting for the local latitude.
  float g=receiver*sqrt(1.-1.5*u)/(1.+angular*u*sqrt(.5*u/(1.-z*z)));
  float ds=dt*(1.-u)*receiver/g;
  float opacity=1.-exp(-column*ds*8.2);
  float x=diskStart*u;
  float flux=x*x*x*(1.-sqrt(x))*17.65;
  float heat=exp(2.28*flow.x+2.02*flow.y+1.16*fine.x+2.56*fine.y+1.62*fine.z+.74*fine.w);
  float power=flux*heat*(.08+.92*rim)*(.179+.821*body)*g*g*g*g;
  // A compressed thermal palette. Total intensity transforms as g^4.
  float temp=sqrt(sqrt(max(.00001,power)));
  vec3 tint=mix(vec3(1.,.064,.016),vec3(1.,.291,.062),smoothstep(.37,.91,temp));
  tint=mix(tint,vec3(1.,.877,.694),smoothstep(1.01,1.46,temp));
  tint=mix(tint,vec3(.85,.932,1.),smoothstep(1.5,2.21,temp));
  light+=through*opacity*tint*(power*1.02);
  through*=1.-opacity;
}
`

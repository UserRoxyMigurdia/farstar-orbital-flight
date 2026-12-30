import {Vector3,Vector4,Matrix3,Matrix4} from 'three'
import {planetList} from './system.js'
import {planetState,shipState,frameRotation,sunWorld} from './solar.js'

// Rebase distant positions in double precision. Only direction cosines,
// angular sizes and phase go to the fragment shader. A sub-pixel planet
// has a point-spread function, not a giant sphere in the flight volume.
export function solarUniforms(u){
  const discs=planetList.map(()=>new Vector4())
  const phases=planetList.map(()=>new Vector3())
  const sun=new Vector4(),space=new Matrix3(),mat=new Matrix4()
  u.discs={value:discs};u.phases={value:phases}
  u.solarDisc={value:sun};u.stellarFrame={value:space}
  return (f,camera)=>{
    if(f.deep)return
    const t=f.orbitTime
    const origin=shipState(f).p
    const basis=frameRotation(f.body,t)
    origin.add(camera.position.clone().applyQuaternion(basis))
    space.setFromMatrix4(mat.makeRotationFromQuaternion(basis))
    basis.invert()
    const star=origin.clone().negate().applyQuaternion(basis)
    const distance=star.length()
    sun.set(...star.normalize(),sunWorld.eq*1000/distance)
    for(let i=0;i<8;i++){
      const w=planetList[i]
      if(f.body===w.id){discs[i].set(0,0,0,0);continue}
      const pos=planetState(w.id,t).p
      phases[i].copy(pos).negate().normalize().applyQuaternion(basis)
      const delta=pos.sub(origin).applyQuaternion(basis)
      const r=w.eq*1000/delta.length()
      discs[i].set(...delta.normalize(),r)
    }
  }
}

export const solarGLSL=/*glsl*/`
uniform vec4 solarDisc,discs[8];
uniform vec3 phases[8];
uniform mat3 stellarFrame;
vec3 starLight(vec3 ray){
  vec3 bg=deepStars(stellarFrame*ray);
  vec3 toStar=solarDisc.xyz;
  float radius=solarDisc.w,align=dot(ray,toStar);
  if(align<0.)return bg;
  vec3 xy=ray*align-toStar;
  float d=length(xy)/radius;
  float pixel=frame.y*.00125;
  vec3 side=(ray-toStar)*cameraRotation;
  float phi=atan(side.y,side.x);
  float wings=pow(abs(cos(phi*3.+.41)),114.)+.4*pow(abs(cos(phi*5.)),180.);
  float limb=sqrt(max(0.,1.-d*d));
  vec3 n=normalize(xy/radius-ray*limb+vec3(.00001));
  float activity=noise(n.xy*12.+n.z*4.+clock*.0009);
  float grain=noise(n.yz*124.+clock*.002)+.52*noise(n.xy*370.);
  vec3 surface=mix(vec3(1.44,.47,.124),vec3(2.1,1.59,.92),pow(limb,.61));
  surface*=.77+.162*grain+.37*activity;
  float edge=max(0.,d-1.);
  float beam=min(1.,radius*425.);
  vec3 glare=vec3(1.,.702,.374)*beam*(.8*exp(-edge*.68)+.68*exp(-edge*.15)*wings+.24/(1.+.16*d));
  glare+=vec3(1.,.524,.21)*exp(-edge*17.)*(.27+.72*activity)*beam;
  return mix(bg+glare,surface,1.-smoothstep(1.-pixel/radius,1.+pixel/radius,d));
}
vec3 planetDiscs(vec3 color,vec3 ray){
  float px=frame.y*.00145;
  for(int i=0;i<8;i++){
    vec4 body=discs[i];
    float r=body.w;
    if(r<=0.||dot(ray,body.xyz)<.99)continue;
    vec3 delta=ray-body.xyz;
    float d=length(delta);
    if(d>r+px*3.)continue;
    vec3 hue=i==2?vec3(.42,.67,1.):i==3?vec3(.95,.55,.33):i>5?vec3(.34,.64,.92):vec3(1.,.845,.686);
    vec3 normal=normalize(delta-ray*sqrt(max(0.,r*r-d*d)));
    float light=.024+.95*sqrt(max(0.,dot(normal,phases[i])));
    float phase=.55-.44*dot(phases[i],body.xyz);
    float glow=exp(-.84*pow(d/px,2.))*min(1.,r*19000.)*phase;
    color=mix(color+hue*glow*1.55,hue*light,(1.-smoothstep(r-px*.51,r+px*.51,d))*min(1.,r/px));
  }
  return color;
}
`

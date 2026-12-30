import {Vector3,Vector4,Matrix3,Matrix4,MathUtils} from 'three'
import {planetList} from './system.js'
import {planetState,shipState,frameRotation,sunWorld,sphereRadius} from './solar.js'
import {fieldAcceleration} from './cruise.js'

// Seconds before the surface first resolves, with headroom for a drive
// ramp. Keep a separate release threshold when braking near the boundary.
const loadLead=24,keepLead=32

// Find the first *swept* crossing of the detail shell. A large radial
// closing rate alone can also describe a fast lateral miss. Extrapolate
// the planet's current orbital velocity and the ship's current thrust for
// this short horizon. Re-evaluate every frame, including after a turn.
function arrival(delta,velocity,acceleration,burn,range,radius,limit){
  if(range<=radius)return 0
  const firing=Math.min(limit,burn)
  const reach=velocity.length()*limit+acceleration.length()*firing*(limit-.5*firing)
  if(range-radius>reach)return Infinity
  const r=delta.clone(),step=new Vector3()
  // One second chords while firing. Once the remaining delta-v runs out,
  // the entire remaining coast is one exact line/sphere intersection.
  for(let t=0;t<limit;){
    const active=t<firing
    const dt=active?Math.min(1,firing-t):limit-t
    step.copy(velocity).multiplyScalar(dt)
    if(active)step.addScaledVector(acceleration,-.5*dt*dt)
    const closing=-r.dot(step)
    if(closing>0){
      const gap=r.lengthSq()-radius*radius
      const discriminant=closing*closing-gap*step.lengthSq()
      if(discriminant>=0){
        const u=gap/(closing+Math.sqrt(discriminant))
        if(u<=1)return t+dt*u
      }
    }
    if(!active)break
    r.add(step)
    velocity.addScaledVector(acceleration,-dt)
    t+=dt
  }
  return Infinity
}

// Rebase distant positions in double precision. Only direction cosines,
// angular sizes and phase go to the fragment shader. A sub-pixel planet
// has a point-spread function, not a giant sphere in the flight volume.
export function solarUniforms(u){
  const discs=planetList.map(()=>new Vector4())
  const phases=planetList.map(()=>new Vector3())
  const sun=new Vector4(),space=new Matrix3(),mat=new Matrix4()
  u.discs={value:discs};u.phases={value:phases}
  u.solarDisc={value:sun};u.stellarFrame={value:space}
  const acceleration=new Vector3()
  let retained='',lastNeeded=-Infinity
  return (f,camera)=>{
    if(!f.preview&&(!f.solar||f.orbitTime<lastNeeded))retained=''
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
    let near=null,burn=0
    if(f.solar){
      // The legacy field drive reports its scaled plume vector instead of
      // recording acceleration on the modern helm.
      const a=f.cruise&&!f.modern?f.burn.length()*fieldAcceleration/2.6:f.helm.acceleration
      acceleration.copy(f.burn).setLength(a).applyQuaternion(f.q)
      if(a>0)burn=f.deltaV/a
    }
    for(let i=0;i<8;i++){
      const w=planetList[i]
      if(f.body===w.id){discs[i].set(0,0,0,0);continue}
      const {p:pos,v}=planetState(w.id,t)
      phases[i].copy(pos).negate().normalize().applyQuaternion(basis)
      const delta=pos.sub(origin).applyQuaternion(basis)
      const range=delta.length(),r=w.eq*1000/range
      if(f.solar){
        // Resolve the disc between 1 and 2 mrad radius, or earlier if a
        // gravity-frame handoff will happen before that angular size.
        const sphere=sphereRadius(w.id)
        const outer=Math.max(1.25*sphere,w.eq*1e6)
        const inner=Math.max(sphere,w.eq*5e5)
        const keep=retained===w.id
        const eta=arrival(delta,v.sub(f.v),acceleration,burn,range,outer,keep?keepLead:loadLead)
        // Briefly retain a turning flyby's texture even when the predicted
        // path stops intersecting the shell. A new arrival has priority.
        if((Number.isFinite(eta)||keep&&t-lastNeeded<2)&&(!near||eta<near.eta)){
          const eye=delta.clone().negate().applyQuaternion(frameRotation(w.id,t).invert()).sub(w.radial)
          near={id:w.id,eye,eta,blend:1-MathUtils.smoothstep(range,inner,outer)}
        }
      }
      discs[i].set(...delta.normalize(),r)
    }
    retained=near?.id||''
    if(Number.isFinite(near?.eta))lastNeeded=t
    return near
  }
}

export const solarGLSL=/*glsl*/`
uniform vec4 solarDisc,discs[8];
uniform vec2 resolvedBody;
uniform vec3 phases[8];
uniform mat3 stellarFrame;
// In heliocentric space the local surface shader only has to run on a
// small cone around the approaching planet, including the outer rings.
float approachWeight(vec3 ray){
  if(resolvedBody.y<=0.)return 0.;
  vec4 disc=discs[int(resolvedBody.x)-1];
  float radius=disc.w*2.9+frame.y*.003;
  return resolvedBody.y*(1.-smoothstep(radius,radius*1.3,length(ray-disc.xyz)));
}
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

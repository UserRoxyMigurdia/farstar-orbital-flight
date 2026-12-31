import * as T from 'three'
import {sunDirection} from './solar.js'
import {atmospheres} from './atmosphere.js'

// Authored optical transitions in km, from first wisps to immersion.
// The high veil includes aerosols and dust. These are deliberately broad
// visual bands, independent of the profiles used for heating and drag.
const decks=new Map([
  [atmospheres.venus,  [107,62]],
  [atmospheres.earth,  [50,16]],
  [atmospheres.mars,   [40,9]],
  [atmospheres.jupiter,[270,90]],
  [atmospheres.saturn, [495,155]],
  [atmospheres.uranus, [210,68]],
  [atmospheres.neptune,[173,57]]
])

export function cloudDepth(a){
  if(!a)return 0
  const [top,base]=decks.get(a.profile)
  return 1-T.MathUtils.smoothstep(a.height,base,top)
}

// Tangent patch tied to the rotating atmosphere. The large scale albedo,
// rings, moon shadows and sunlight remain those of the actual world.
export function entrySky(u){
  const up=new T.Vector3()
  const paint=new T.Color(),params=new T.Vector4()
  const view=new T.Matrix3(),turn=new T.Matrix3(),m=new T.Matrix4(),skyOrigin=new T.Vector3(),skyLight=new T.Vector3()
  const sight=new T.Vector4(),point=new T.Vector3()
  const samples=matchMedia('(pointer: coarse)').matches?7:12
  for(const [name,value] of Object.entries({skyUp:up,airTint:paint,layer:params,
    skyFrame:view,skyOrigin,skyLight,sightBand:sight}))
    u[name]={value}
  return (f,camera)=>{
    const a=f.air
    params.w=0
    if(!a)return
    const w=f.world,r=point.copy(f.p).add(w.radial)
    const [top,base]=decks.get(a.profile)
    // Continue drifting with the breakup camera during slow motion.
    const t=(f.impact?.rate||0)*(f.wreckTime||0)
    r.add(camera.position).addScaledVector(a.direction,t*a.speed)
    const height=a.height+.001*(camera.position.dot(a.up)-a.descent*t)
    up.copy(a.up)
    // A rotating Cartesian field keeps the cloud volume continuous through
    // the poles and across the longitude seam. Relative units keep the fine
    // 3D samples sufficiently precise even at Jupiter's radius.
    if(w.id==='earth')view.copy(u.earthRotation.value)
    else{
      view.setFromMatrix4(m.makeRotationAxis(w.axis,w.rate*f.orbitTime)).premultiply(w.frame)
      m.makeRotationY(-2*Math.PI*(w.longitude+f.orbitTime/(86400*w.day)))
      view.premultiply(turn.setFromMatrix4(m))
    }
    skyOrigin.copy(r).applyMatrix3(view).multiplyScalar(.001/(top-base))
    paint.setHex(a.profile.sky)
    skyLight.copy(sunDirection(w.id,f.orbitTime))
    const sunlight=T.MathUtils.smoothstep(up.dot(skyLight),-.24,.52)
    const depth=T.MathUtils.smoothstep(a.profile.top-a.height,0,a.profile.top*.34)
    params.set(Math.max(.1,height),r.length()*.001-height,sunlight,depth)
    sight.set(base,top-base,cloudDepth(a),samples)
  }
}

export const entryShader=/* glsl */`
uniform vec3 skyUp,airTint;
uniform vec4 layer,sightBand;
uniform mat3 skyFrame;
uniform vec3 skyOrigin,skyLight;
// Front-to-back single scattering in the camera's actual viewing direction.
// An upper aerosol veil gives way to broken billows and finally dense cloud.
// Trace a shorter column in thick air to resolve nearby parcels as they pass.
vec3 inCloud(vec3 background,vec3 ray,float mu,float id){
  float depth=sightBand.z;
  float day=layer.z;
  float z=(layer.x-sightBand.x)/sightBand.y;
  float limit=mix(1.23,.66,depth);
  if(mu<-.01)limit=min(limit,-layer.x/(mu*sightBand.y));
  float curve=.5*(1.-mu*mu)*sightBand.y/layer.y;
  // The volume follows the same weather as the orbital cloud tops.
  // Sample in the advected frame so a camera roll cannot change the wind.
  vec3 vertical=skyFrame*skyUp;
  float phase=windPhase(id,vertical.y,layer.y,.5);
  vec3 origin=turnGround(skyOrigin,phase);
  vec3 dir=turnGround(skyFrame*ray,phase);
  vec3 sun=turnGround(skyFrame*skyLight,phase);
  vertical=turnGround(vertical,phase);
  vec3 wind=vec3(-vertical.z,0.,vertical.x);
  float shear=sin(clock*.00092)*.73;
  float weather=1.;
  if(id==3.){
    vec2 uv=spherical(vertical);
    float cover=textureLod(cloudMap,uv,1.).r;
    weather=.38+.9*smoothstep(.07,.71,cover);
  }
  float forward=pow(max(0.,dot(ray,skyLight)),5.);
  // The low contrast ice giants have different weather from the turbulent
  // Jovian belts. Dust on Mars is stretched along the surface.
  float size=id==5.?24.:id==6.?27.:id>=7.?21.:19.;
  float white=id==3.?.84:id==4.?.15:id==2.?.39:id==7.?.29:id==8.?.34:.59;
  vec3 bright=mix(airTint,vec3(1.,.96,.91),white);
  vec3 dim=mix(vec3(.04,.048,.09),airTint,id==3.?.13:.27)*.74;
  vec3 axis=vec3(1.,id==6.?2.63:id==4.?1.92:id>=5.?1.85:1.07,1.)*size;
  float opacity=id==4.?4.1:id==2.?6.3:id==7.?5.7:4.9;
  float count=sightBand.w;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float trans=1.;
  vec3 radiance=vec3(0.);
  for(int i=0;i<12;i++){
    if(float(i)>=count||trans<.024)break;
    float u=(float(i)+.489+.022*jitter)/count;
    float s=limit*u*(.34+.66*u);
    float ds=limit*(.34+1.32*u)/count;
    float altitude=z+s*(mu+s*curve);
    if(altitude>1.04)continue;
    // Anisotropy in the vertical coordinate makes filaments lie along
    // equipotential surfaces. Wind direction does not follow the camera.
    vec3 p=(origin+s*dir)*axis;
    p+=vertical*(altitude*(id==4.?48.:11.))+wind*(altitude*shear);
    float drift=dust(p.yxz*.41);
    p+=vec3(2.4,1.2,-1.7)*drift;
    float base=dust(p);
    float curls=dust(p.zxy*2.12+base*1.21);
    float grit=dust(p.yzx*5.16+curls*1.66);
    float field=.15*drift+.47*base+.25*curls+.13*grit;
    float veil=1.-smoothstep(.025,.24,abs(altitude-.67));
    float layerMass=1.-smoothstep(-.026,.76,altitude+.24*(.5-curls));
    float cloud=smoothstep(.448,.643,field);
    float density=(layerMass*(.035+1.98*cloud)+veil*(.074+.43*cloud))*weather;
    if(density<.001)continue;
    // A second density tap toward the star resolves sunlit edges and
    // leaves deeper, shadowed pockets cooler than the upper cloud faces.
    float selfShadow=dust(p+sun*.59);
    float light=clamp(.37+.56*altitude+.21*mu+1.71*(base-selfShadow)
                     +.64*(grit-.5)+.22*forward,.025,1.);
    vec3 color=mix(dim,bright,light)*(.043+.96*day);
    float absorb=1.-exp(-opacity*density*ds);
    radiance+=trans*absorb*color;
    trans*=1.-absorb;
  }
  return radiance+trans*background;
}
vec3 entering(vec3 rgb,vec3 d,float id){
  float h=layer.x,r=layer.y,day=layer.z;
  float mu=dot(d,skyUp);
  float el=limbElevation;
  float thick=id==2.?1.3:id==4.?.57:id==3.?.85:1.;
  float shimmer=exp(-abs(el)*32./thick);
  float scatter=exp(-max(el,0.)*13./thick);
  vec3 tint=airTint*(.11+.94*day);
  vec3 result=rgb;
  if(el<0.){
    // Keep the actual relief and cloud intersections in view. Only add
    // extinction here: a second latitude/longitude deck would hide parallax
    // on descent and tear at the antimeridian.
    float slant=1./max(.16,-mu);
    float aerosol=id==4.?.16:id==3.?.062:id==2.?.19:.095;
    float path=aerosol*slant*thick;
    if(id==4.){
      float horizon=el-mu;
      float distance=(r+h)*(-mu-sqrt(max(0.,mu*mu-horizon*horizon)));
      vec3 dustPoint=skyOrigin+(skyFrame*d)*(distance/sightBand.y);
      dustPoint=turnGround(dustPoint,windPhase(id,normalize(dustPoint).y,r,0.));
      path*=.41+1.21*billow(dustPoint*vec3(.64,2.7,.64));
    }
    result=mix(rgb,tint,1.-exp(-path));
  }else{
    result=mix(result,tint*.55,scatter*.73);
  }
  result=mix(result,tint*.82,.67*shimmer);
  result+=mix(tint,vec3(day),.32)*(.088*scatter+.23*shimmer);
  result*=.88;
  float depth=sightBand.z;
  if(depth>0.){
    // Extinction progressively hides the limb, stars and distant surface.
    // Leave openings between the first wisps before immersion.
    float slant=1./max(.23,abs(mu));
    float fog=1.-exp(-depth*(.53+slant*.28));
    vec3 haze=mix(tint,vec3(.83,.81,.76)*day,id==4.?.21:.42);
    result=mix(result,haze*(.65+.26*mu),fog);
    result=mix(result,inCloud(result,d,mu,id),smoothstep(0.,.51,depth));
  }
  return mix(rgb,result,layer.w);
}
`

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
  const up=new T.Vector3(),north=new T.Vector3(),east=new T.Vector3()
  const paint=new T.Color(),params=new T.Vector4(),track=new T.Vector2()
  const view=new T.Matrix3(),turn=new T.Matrix3(),m=new T.Matrix4(),skyOrigin=new T.Vector3(),skyLight=new T.Vector3()
  const sight=new T.Vector4(),point=new T.Vector3()
  const samples=matchMedia('(pointer: coarse)').matches?7:12
  for(const [name,value] of Object.entries({skyUp:up,skyEast:east,skyNorth:north,airTint:paint,layer:params,track,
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
    east.crossVectors(a.pole,up).normalize()
    north.crossVectors(up,east)
    // A rotating Cartesian field keeps the cloud volume continuous through
    // the poles and across the longitude seam. Relative units keep the fine
    // 3D samples sufficiently precise even at Jupiter's radius.
    view.setFromMatrix4(m.makeRotationAxis(w.axis,w.rate*f.orbitTime)).premultiply(w.frame)
    m.makeRotationY(-f.orbitTime*2*Math.PI/(86400*w.day))
    view.premultiply(turn.setFromMatrix4(m))
    skyOrigin.copy(r).applyMatrix3(view).multiplyScalar(.001/(top-base))
    const lon=Math.atan2(-skyOrigin.z,skyOrigin.x)
    const lat=Math.asin(T.MathUtils.clamp(skyOrigin.y/skyOrigin.length(),-1,1))
    track.set(w.eq*lon*Math.cos(lat),w.eq*lat)
    paint.setHex(a.profile.sky)
    skyLight.copy(sunDirection(w.id,f.orbitTime))
    const sunlight=T.MathUtils.smoothstep(up.dot(skyLight),-.24,.52)
    const depth=T.MathUtils.smoothstep(a.profile.top-a.height,0,a.profile.top*.34)
    params.set(Math.max(.1,height),r.length()*.001-height,sunlight,depth)
    sight.set(base,top-base,cloudDepth(a),samples)
  }
}

export const entryShader=/* glsl */`
uniform vec3 skyUp,skyNorth,skyEast,airTint;
uniform vec4 layer,sightBand;
uniform mat3 skyFrame;
uniform vec3 skyOrigin,skyLight;
uniform vec2 track;
// Share the trilinearly filtered volume used by the interstellar dust pass.
float dust(vec3 p);
float deckNoise(vec2 p){
  mat2 bend=mat2(1.57,-1.28,1.28,1.57);
  float f=noise(p)*.5;
  p=bend*p;f+=noise(p)*.254;
  p=bend*p;f+=noise(p)*.127;
  p=bend*p;f+=noise(p)*.069;
  p=bend*p;f+=noise(p)*.036;
  return f;
}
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
  vec3 dir=skyFrame*ray;
  vec3 sun=skyFrame*skyLight;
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
    vec3 p=(skyOrigin+s*dir)*axis;
    p+=skyFrame*skyUp*(altitude*(id==4.?48.:11.));
    float drift=dust(p.yxz*.41);
    p+=vec3(2.4,1.2,-1.7)*drift;
    float base=dust(p);
    float curls=dust(p.zxy*2.12+base*1.21);
    float grit=dust(p.yzx*5.16+curls*1.66);
    float field=.15*drift+.47*base+.25*curls+.13*grit;
    float veil=1.-smoothstep(.025,.24,abs(altitude-.67));
    float layerMass=1.-smoothstep(-.026,.76,altitude+.24*(.5-curls));
    float cloud=smoothstep(.448,.643,field);
    float density=layerMass*(.035+1.98*cloud)+veil*(.074+.43*cloud);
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
  float horizon=sqrt(1.-r*r/((r+h)*(r+h)));
  float el=mu+horizon;
  float thick=id==2.?1.3:id==4.?.57:id==3.?.85:1.;
  float shimmer=exp(-abs(el)*32./thick);
  float scatter=exp(-max(el,0.)*13./thick);
  vec3 tint=airTint*(.11+.94*day);
  vec3 result=rgb;
  if(el<0.){
    // Sample cloud / dust features along the actual slant range to the
    // rotating datum. Advection comes from the ship's ground track.
    float distance=(r+h)*(-mu-sqrt(max(0.,mu*mu-horizon*horizon)));
    vec2 ground=track+distance*vec2(dot(d,skyEast),dot(d,skyNorth));
    float near=1.-exp(3.8*el);
    vec2 uv=ground/(id>=5.?97.:id==4.?27.:42.);
    if(id>=5.){
      uv*=vec2(.67,1.12);
      uv.y+=.93*sin(.37*uv.x+.63*sin(.16*uv.y));
      // Sheared weather systems on the rotating cloud deck.
      vec2 warp=vec2(deckNoise(uv*.27),deckNoise(uv*.23+15.))-.5;
      uv+=warp*(id==5.?7.:3.);
    }
    float swirl=deckNoise(uv*.37);
    float f=deckNoise(uv+vec2(swirl,swirl*.55)*3.);
    float wisps=deckNoise(uv*vec2(.92,4.7)+6.3*f);
    float detail=clamp(1.6*f+.75*wisps-.64,0.,1.);
    vec3 cloud=vec3(1.,.96,.87)*(.06+.93*day);
    if(id==3.){
      float cover=smoothstep(.44,.81,detail);
      result=mix(rgb*.75,cloud*(.53+.56*wisps),.89*cover*near);
    }else if(id==4.){
      result=mix(rgb*(.58+.71*f),tint,.22+.3*wisps);
    }else{
      vec3 cream=mix(cloud,tint,id>=7.?.45:.21);
      float density=id==7.?.31:id==8.?.45:.81;
      vec3 deck=mix(rgb*(.58+.77*wisps),cream,near*detail*density);
      if(id>=5.){
        float filaments=smoothstep(.57,.8,wisps*.52+f*.48);
        vec3 vapor=cloud*(.58+.54*wisps);
        if(id<7.)vapor*=vec3(1.,.94,.84);
        deck=mix(deck,vapor,near*filaments*(id==7.?.42:.86));
        deck*=.75+.44*detail;
      }
      result=deck;
    }
    result=mix(result,tint,(.58-.45*near)*thick);
  }else{
    result=mix(result,tint*.46,scatter*.73);
  }
  result+=mix(tint,vec3(day),.32)*(.088*scatter+.345*shimmer);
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

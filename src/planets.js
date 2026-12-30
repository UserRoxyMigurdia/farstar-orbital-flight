import {frameRotation,sunDirection} from './solar.js'
import * as T from 'three'
import {harbor} from './harbor.js'
import {worlds,isOuterPort,moonPosition} from './system.js'

const V=(...a)=>new T.Vector3(...a)
const parameters=()=>({eye:V(),sun:V(),basis:new T.Matrix3(),fixedStars:new T.Matrix3(),
  figure:new T.Vector4(),moon:new T.Vector4(),phase:0})
const matrix=new T.Matrix4()
const satellite=V()
function updateOrbit(out,w,position,time){
  // Transform the actual camera relative to the orbit centre. Ray lengths are
  // in equatorial radii to retain precision on low altitude grazing rays.
  out.fixedStars.setFromMatrix4(matrix.makeRotationAxis(w.axis,w.rate*time))
  out.basis.multiplyMatrices(w.frame,out.fixedStars)
  out.eye.copy(w.radial).add(position).multiplyScalar(.001/w.eq).applyMatrix3(out.basis)
  out.sun.copy(sunDirection(w.id,time)).applyMatrix3(out.basis)
  out.fixedStars.setFromMatrix4(matrix.makeRotationFromQuaternion(frameRotation(w.id,time)))
  out.figure.set(w.index,w.eq/w.polar,.00465047/w.au,1/w.eq)
  out.phase=w.longitude+time/(86400*w.day)
  if(w.moon)out.moon.set(...moonPosition(w,time,satellite),w.moon.radius)
  else out.moon.set(0,0,0,0)
}

// Keep the live and linked worlds resident; a tour must not pin seven
// full-resolution maps in GPU memory. The offline HTML holds all sources.
export async function preparePlanets(u,loader,renderer,limit,maps){
  const ring=await loader.loadAsync(maps.rings)
  ring.minFilter=T.LinearMipmapLinearFilter
  ring.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  const cache=new Map()
  for(const [name,value] of Object.entries({ringMap:ring,liveMap:null,linkMap:null,
    livePlanet:parameters(),linkPlanet:parameters(),liveID:3,linkID:9,resolvedBody:new T.Vector2()}))u[name]={value}
  const pending=new Map(),wanted=new Set()
  const failed=new Set(),fallback=new Map()
  function load(id,explicit=true){
    if(!maps[id]||!isOuterPort(id)||cache.has(id))return Promise.resolve()
    let task=pending.get(id)
    if(!task){
      task={explicit}
      task.ready=decode(id,task).finally(()=>pending.delete(id))
      pending.set(id,task)
    }else if(explicit)task.explicit=true // A route or trial can adopt a prefetch.
    return task.ready
  }
  function preload(id){
    if(!maps[id]||cache.has(id)||pending.has(id)||failed.has(id))return
    load(id,false).catch(()=>{if(wanted.has(id))failed.add(id)})
  }
  // Keep the procedural surface lit even if an extreme-speed crossing
  // wins the race with the image decoder. Never show a black sampler.
  function texture(id){
    if(!maps[id])return null
    if(cache.has(id))return cache.get(id)
    if(!fallback.has(id)){
      const rgb=worlds[id].tint
      const t=new T.DataTexture(Uint8Array.of(rgb>>16,rgb>>8,rgb,255),1,1)
      t.needsUpdate=true
      fallback.set(id,t)
    }
    return fallback.get(id)
  }
  async function decode(id,task){
    const t=await loader.loadAsync(maps[id])
    // The pilot may have turned away or restarted while decoding. Drop the
    // stale image before resizing or allocating any GPU memory.
    if(!task.explicit&&!wanted.has(id)){t.dispose();return}
    if(t.image.width>limit){
      const canvas=document.createElement('canvas')
      canvas.width=limit;canvas.height=limit/2
      canvas.getContext('2d').drawImage(t.image,0,0,limit,limit/2)
      t.image=canvas
    }
    t.wrapS=T.RepeatWrapping
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    try{renderer.initTexture(t)}catch(error){t.dispose();throw error}
    cache.set(id,t)
    failed.delete(id)
  }
  const local=V()
  function update(f,camera,near){
    const next=f.arrival?f.body:f.destination
    const live=near?.id||f.body
    if(!f.preview){
      wanted.clear()
      wanted.add(live);wanted.add(next)
      preload(live)
      preload(next)
    }
    u.liveID.value=f.world.index
    u.linkID.value=worlds[next].index
    // Prefetching does not require a placeholder or a reflection redraw.
    u.liveMap.value=near&&!near.blend?null:texture(live)
    u.linkMap.value=texture(next)
    u.resolvedBody.value.set(near?worlds[live].index:0,near?.blend||0)
    if(f.planetary)updateOrbit(u.livePlanet.value,f.world,local.copy(f.p).add(camera.position),f.orbitTime)
    else if(near?.blend&&isOuterPort(live))updateOrbit(u.livePlanet.value,worlds[live],near.eye,f.orbitTime)
    if(isOuterPort(next))updateOrbit(u.linkPlanet.value,worlds[next],f.arrival?local:f.lowLink?harbor(f.orbitTime).exit:worlds[next].exit,f.orbitTime)
    if(f.preview)return // Keep the live flight’s loaded maps during an orbit preview.
    for(const [id,t] of cache){
      if(!wanted.has(id)){t.dispose();cache.delete(id)}
    }
    for(const [id,t] of fallback)if(!wanted.has(id)||cache.has(id)){t.dispose();fallback.delete(id)}
    for(const id of failed)if(!wanted.has(id))failed.delete(id)
  }
  return {load,update}
}

// All worlds use the same ray and log depth conventions as the local ship.
// The cloud tops of the giant planets lie on oblate spheroids. The two ring
// intersections (camera and Sun) share one radial optical-depth function.
export const planetShader=/*glsl*/`
struct Planet{
  vec3 eye;
  vec3 sun;
  mat3 basis;
  mat3 fixedStars;
  vec4 figure;
  vec4 moon;
  float phase;
};
uniform Planet livePlanet,linkPlanet;
uniform sampler2D ringMap,liveMap,linkMap;
uniform float liveID,linkID;

vec3 deepStars(vec3 d){
  vec2 s=spherical(d);
  vec2 t=s*vec2(2.,1.);
  vec3 sky=texture2D(starMap,s).rgb;
  return vec3(.0023,.004,.009)+pow(sky,vec3(1.31))*vec3(.20,.234,.32)
      +stellar(t,217.,.91,212.)*.45+stellar(t,420.,.895,154.)*.21;
}
float fineRing(float x,float pos,float halfWidth,float aa){
  return 1.-smoothstep(halfWidth,halfWidth+aa,abs(x-pos));
}
vec4 ringDepth(float id,float r,float footprint){
  if(r<1.05||r>2.85)return vec4(0.);
  float aa=clamp(footprint,.00014,.016);
  if(id==6.){
    float km=r*60268.;
    float coord=(km-66800.)/73500.;
    float lod=clamp(log2(max(1.,footprint*6250.)),0.,9.);
    vec4 tex=textureLod(ringMap,vec2(clamp(coord,0.,1.),.5),lod);
    float mainB=smoothstep(74520.,74800.,km)*(1.-smoothstep(136710.,136820.,km));
    float gap=smoothstep(117510.,117630.,km)*(1.-smoothstep(122000.,122120.,km));
    float radial=tex.a*mainB*(1.-.91*gap);
    radial*=1.-.95*fineRing(km,133590.,155.,aa*60268.);
    radial*=1.-.82*fineRing(km,136505.,30.,aa*60268.);
    radial+=.115*fineRing(km,140220.,40.,aa*60268.);
    return vec4(vec3(.82,.76,.646)*(.41+tex.r*1.24),radial);
  }
  if(id==7.){
    float x=r*25559.;
    float w=aa*25559.;
    float tau=.12*fineRing(x,51149.,53.,w)+.050*fineRing(x,48300.,17.,w)
      +.034*fineRing(x,47627.,16.,w)+.028*fineRing(x,45661.,19.,w)
      +.026*fineRing(x,44718.,13.,w)+.012*fineRing(x,42500.,170.,w);
    return vec4(.45,.48,.53,tau);
  }
  if(id==8.){
    float x=r*24764.;
    float w=aa*24764.;
    return vec4(.49,.46,.41,.045*fineRing(x,62930.,42.,w)+.014*fineRing(x,53200.,97.,w));
  }
  if(id==5.)return vec4(.43,.34,.30,.012*fineRing(r,1.77,.032,aa));
  return vec4(0.);
}
// Resolve the optically thin strands within the division as angular
// resolution improves. These fine structures are procedural, not surveyed
// positions. Filter against the radial pixel footprint at shallow angles.
float ringStrands(float km,float pixel,float azimuth){
  float wide=noise(vec2(km*.00442,7.8));
  float medium=noise(vec2(km*.038,12.1));
  float fine=noise(vec2(km*.188,81.3));
  medium=mix(medium,.5,smoothstep(6.,52.,pixel));
  fine=mix(fine,.5,smoothstep(1.6,9.,pixel));
  float density=.012+.062*pow(wide,2.)+.07*pow(medium,3.)+.026*fine;
  density*=.3+.7*smoothstep(120.,790.,abs(km-119900.));
  float aa=max(.7,pixel);
  density+=.23*fineRing(km,118028.,21.,aa)*min(1.,38./aa);
  density+=.17*fineRing(km,118812.,38.,aa)*min(1.,69./aa);
  density+=.20*fineRing(km,121463.,15.,aa)*min(1.,28./aa);
  return density*(1.-smoothstep(46.,138.,pixel))*(.9+.15*noise(vec2(km*.01,azimuth*49.)));
}
vec3 traceRings(Planet w,vec3 rd,float surfaceDistance,vec3 bg){
  if(w.figure.x<5.||abs(rd.y)<.00001)return bg;
  float hit=-w.eye.y/rd.y;
  if(hit<=0.||hit>surfaceDistance)return bg;
  vec3 p=w.eye+rd*hit;
  float r=length(p);
  float pixel=frame.y*.0012;
  float footprint=pixel*hit/max(.0015,abs(rd.y));
  vec4 section=ringDepth(w.figure.x,r,footprint);
  if(w.figure.x==6.){
    float km=r*60268.;
    float width=footprint*60268.;
    float gap=smoothstep(117600.,117710.,km)*(1.-smoothstep(121930.,122045.,km));
    if(gap>0.){
      float az=atan(p.z,p.x)+clock*.000148;
      section.a+=gap*ringStrands(km,width,az);
      section.rgb=mix(section.rgb,vec3(.652,.607,.527),gap);
    }
    float detail=(noise(vec2(km*.125,2.))-.5)*(1.-smoothstep(1.,15.,width));
    section.rgb*=1.+.31*detail;
  }
  if(w.figure.x==6.)section.a*=smoothstep(350.,2100.,hit*60268000.);
  if(section.w<.00005)return bg;
  vec3 ob=vec3(1.,w.figure.y,1.);
  vec3 pos=p*ob,light=normalize(w.sun*ob);
  float shade=length(pos-light*min(dot(pos,light),0.));
  float day=smoothstep(.996,1.004,shade);
  float alpha=1.-pow(1.-min(.999,section.w),.64/max(.13,abs(rd.y)));
  float side=w.sun.y*w.eye.y>0.?1.:.39;
  float variation=.96+.04*noise(vec2(r*2300.,r*31.));
  vec3 color=section.rgb*(.049+day*side*(.39+.66*sqrt(abs(w.sun.y))))*variation;
  if(w.figure.x==6.){
    // The dark side receives scattered sunlight, strongest in translucent
    // lanes. No light through the dense band when Saturn blocks the Sun.
    float glow=pow(max(0.,dot(rd,w.sun)),12.);
    color+=vec3(.29,.235,.143)*day*glow*(1.-section.a);
    color*=1.+.17*(noise(vec2(r*1284.,41.))-.5);
  }
  return mix(bg,color,alpha);
}
float stripes(vec2 p){
  vec2 bend=vec2(noise(p*.41),noise(p*.42+13.56))-.5;
  p+=bend*2.8;
  return .53*noise(p)+.29*noise(p*2.31+17.)+.13*noise(p*5.34)+.05*noise(p*12.86);
}
vec3 sampleWorld(bool remote,vec2 uv,vec2 dx,vec2 dy){
  return remote?textureGrad(linkMap,uv,dx,dy).rgb:textureGrad(liveMap,uv,dx,dy).rgb;
}
// Shallow bowls with a lit rim and a shadowed inner wall. The unresolved
// craters are decorative relief. They never alter the collision radius.
float craterRelief(vec2 p,vec2 sunlight){
  vec2 tile=floor(p);
  vec2 center=.5+.31*(vec2(hash(tile),hash(tile+7.17))-.5);
  vec2 delta=fract(p)-center;
  float radius=.076+.22*hash(tile-9.68);
  float span=length(delta)/radius;
  float angle=dot(delta,sunlight)/max(.0001,length(delta));
  float wall=smoothstep(.33,.88,span)*(1.-smoothstep(.88,1.02,span));
  float rim=smoothstep(.91,1.05,span)*(1.-smoothstep(1.05,1.31,span));
  return .61*(rim-wall)*angle+.19*rim-.14*(1.-smoothstep(.67,.95,span));
}
vec3 surfaceAlbedo(bool remote,Planet w,vec3 pos,float sun,float mu){
  float id=w.figure.x;
  vec2 uv=spherical(normalize(pos));
  uv.x+=w.phase;
  float lat=uv.y;
  float t=clock;
  bool gas=id>4.5;
  bool cloud=gas||id==2.;
  if(id==2.)uv.x-=t/345600.;
  if(gas){
    // Bounded shear keeps weather systems coherent over long observations.
    float jets=sin(lat*65.+.17*sin(lat*139.))*.7+.3*sin(lat*134.);
    uv.x+=.00081*jets*sin(.009*t);
  }
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
  vec3 raw=sampleWorld(remote,uv,dx,dy);
  float value=dot(raw,vec3(.28,.57,.15));
  // Approximate slant footprint in km. Cross-fade detail as the ground
  // resolves, regardless of which body the pilot has marked.
  float pixel=length(pos-w.eye)*frame.y*.00135/(w.figure.w*max(.14,mu));
  vec3 color=raw;
  if(!cloud){
    // Small relief is estimated from the local luminance gradient. It
    // strengthens existing crater rims without placing lights on the night side.
    vec2 stepUV=vec2(w.sun.z*pos.x-w.sun.x*pos.z,w.sun.y-dot(w.sun,pos)*pos.y)*vec2(.00023,.00046);
    vec3 slope=sampleWorld(remote,uv+stepUV,dx,dy)-sampleWorld(remote,uv-stepUV,dx,dy);
    float detail=dot(slope,vec3(.27,.57,.16));
    float rock=stripes(uv*vec2(8600.,4350.))-.5;
    if(id==1.)color=pow(raw,vec3(1.38))*vec3(1.18,1.115,1.055);
    else{
      color=mix(vec3(value),raw,.72)*vec3(1.11,1.04,1.09);
      float veil=smoothstep(.46,.89,stripes(uv*vec2(104.,153.)+vec2(.00034*t,0.)));
      color=mix(color,vec3(.73,.59,.46),.22*veil);
    }
    color*=clamp(1.-detail*(1.73-.77*sun)+.19*rock,.54,1.68);
    float closeUp=1.-smoothstep(.39,2.2,pixel);
    if(closeUp>0.){
      vec2 east=normalize(vec2(-pos.z,pos.x)+.000001);
      vec2 light=vec2(dot(east,w.sun.xz),w.sun.y-pos.y*sun);
      vec2 local=uv*vec2(1024.,512.);
      float bowls=craterRelief(local,light);
      float fine=1.-smoothstep(.08,.41,pixel);
      if(fine>0.)bowls+=.65*fine*craterRelief(local*5.+4.73,light);
      float ridges=noise(local*7.0)*.62+.38*noise(local*16.)-.5;
      float land=pow(max(0.,1.-pos.y*pos.y),.3);
      float rockType=id==1.?.81:.35;
      color*=1.+closeUp*land*(rockType*bowls+.34*ridges);
    }
  }else{
    vec2 base=uv*vec2(386.,id==2.?460.:830.);
    float band=stripes(base+vec2(t*.0028,0.))-.5;
    float thread=stripes(base*vec2(6.,8.)+vec2(band*3.+.006*t,band*4.))-.5;
    if(id==2.){
      color=vec3(1.,.916,.728)*(.73+(value-.69)*.97);
      color+=vec3(.085,.092,.13)*band;
    }else if(id==5.){
      color=pow(mix(vec3(value),raw,1.06),vec3(1.19))*vec3(1.01,.952,.88);
      color*=.99+.067*sin(uv.y*173.+2.*band)*smoothstep(.2,.65,value);
    }else if(id==6.){
      color=mix(vec3(value),raw,.79)*.882;
      color*=.968+.036*sin(uv.y*197.+band*.6)+.017*sin(uv.y*524.);
    }else if(id==7.){
      color=raw*vec3(.843,.894,.92);
      color*=.98+.018*sin(uv.y*83.+.42*band)+.012*sin(uv.y*122.+.53*band);
      color=mix(color,vec3(.77,.865,.824),.44*smoothstep(.63,.96,abs(pos.y)));
    }else{
      // The Voyager contrast-enhanced map is used for cloud morphology.
      // Reduce blue saturation to a pale, methane-rich cyan.
      float v=clamp((value-.20)*.94,-.1,.69);
      color=vec3(.196,.443,.573)+vec3(.664,.604,.531)*v;
      color+=vec3(.27,.29,.30)*smoothstep(.39,.64,value);
      color*=.977+.018*sin(uv.y*101.+band*.48);
    }
    float contrast=id==7.?.05:id==5.?.151:.096;
    color*=1.+(band+.72*thread)*contrast;
    float closeUp=1.-smoothstep(gas?4.:1.,gas?31.:6.,pixel);
    if(closeUp>0.){
      vec2 filaments=uv*vec2(4096.,id==6.?12288.:7168.);
      filaments+=vec2(7.*thread,4.*band);
      float crest=noise(filaments)+.46*noise(filaments*2.9)-.73;
      float detail=1.-smoothstep(gas?1.:.3,gas?8.:1.6,pixel);
      crest+=detail*.5*(noise(filaments*7.+2.81*crest)-.5);
      color*=1.+closeUp*contrast*(1.82*crest+.34*thread);
    }
  }
  float day=smoothstep(cloud?-.105:-.045,.085,sun);
  float incidence=pow(max(.00001,sun),cloud?.52:.64);
  float limb=cloud?.67+.33*pow(mu,.48):.84+.16*sqrt(mu);
  float direct=day*(.27+incidence*.96)*limb;
  if(w.moon.w>0.&&sun>0.){
    vec3 delta=w.moon.xyz-pos;
    float along=dot(delta,w.sun);
    if(along>0.){
      float offset=length(delta-along*w.sun);
      float penumbra=max(.0004,along*w.figure.z);
      float cover=1.-smoothstep(w.moon.w-penumbra,w.moon.w+penumbra,offset);
      direct*=1.-.965*cover*min(1.,pow(w.moon.w/penumbra,2.));
    }
  }
  if(id>=5.&&sun>0.&&abs(w.sun.y)>.001){
    float tHit=-pos.y/w.sun.y;
    if(tHit>0.){
      float r=length(pos+w.sun*tHit);
      // Integrate the ring shadow across the Sun's projected diameter
      // and the cloud pixel footprint to avoid flicker at grazing angles.
      float width=max(.00058,(tHit*w.figure.z+frame.y*.00082*length(w.eye-pos))/max(.15,abs(w.sun.y)));
      float tau=ringDepth(id,r,width).a;
      if(id==6.)tau=.5*tau+.25*(ringDepth(id,r-.43*width,width).a+ringDepth(id,r+.43*width,width).a);
      direct*=pow(1.-min(.995,tau),.59/max(.18,abs(w.sun.y)));
    }
  }
  vec3 tint=mix(vec3(1.14,.695,.42),vec3(1.,.994,.989),smoothstep(-.08,.32,sun));
  return color*(vec3(.009,.011,.018)+direct*tint);
}
// Distant satellites are resolved only when their true angular diameter
// permits it. Compare with the near surface first and trace the rings last.
vec3 satelliteLight(Planet w,vec3 rd,vec3 ob,inout float d,vec3 background){
  if(w.moon.w<=0.)return background;
  vec3 delta=w.moon.xyz-w.eye;
  float z=dot(delta,rd);
  if(z<=0.||z>d)return background;
  vec3 impact=rd*z-delta;
  float h=w.moon.w*w.moon.w-dot(impact,impact);
  if(h<=0.)return background;
  d=z-sqrt(h);
  vec3 normal=normalize(impact-rd*sqrt(h));
  vec3 p=w.moon.xyz*ob,light=normalize(w.sun*ob);
  float shade=length(p-light*min(dot(p,light),0.));
  float day=smoothstep(.994,1.006,shade);
  float lit=pow(max(.0,dot(normal,w.sun)),.62)*day;
  vec3 tint=w.figure.x==6.?vec3(1.,.743,.43):w.figure.x==5.?vec3(1.,.82,.52):vec3(.78,.764,.741);
  return tint*(.036+lit*.938)*(.85+.28*noise(normal.xy*4.2));
}
vec3 solarSky(vec3 ray,Planet w,bool remote){
  vec3 rd=w.basis*ray;
  float id=w.figure.x;
  vec3 ob=vec3(1.,w.figure.y,1.);
  vec3 eye=w.eye*ob,dir=rd*ob;
  float a=dot(dir,dir),b=dot(eye,dir);
  // Subtract the squared impact parameter at solar distances instead of
  // subtracting two nearly equal squared distances to the observer.
  vec3 miss=cross(eye,dir);
  float disc=a-dot(miss,miss);
  float impact=length(eye-dir*min(b/a,0.));
  float height=impact-1.;
  float d=1.e8;
  vec3 color;
  float toSunDot=dot(rd,w.sun);
  vec3 tangent=normalize(w.eye-rd*b/a);
  if(b<0.&&disc>=0.){
    d=(-b-sqrt(max(0.,disc)))/a;
    vec3 pos=w.eye+rd*d;
    vec3 n=normalize(pos*ob*ob);
    float sun=dot(n,w.sun);
    float mu=clamp(-dot(n,rd),0.,1.);
    occluded=true;
    color=surfaceAlbedo(remote,w,pos,sun,mu);
    if(id!=1.){
      vec3 scatter=id==2.?vec3(1.,.84,.59):id==4.?vec3(.95,.55,.31):
        id==5.?vec3(.70,.79,.91):id==6.?vec3(.97,.84,.65):vec3(.49,.85,1.);
      float grazing=pow(1.-mu,3.7);
      float lit=smoothstep(-.12,.3,sun);
      color=mix(color,scatter*(.018+lit*.81),grazing*(id==2.?.76:.52));
    }
  }else{
    color=deepStars(w.fixedStars*ray);
    if(toSunDot>.83){
      float delta=length(rd-w.sun);
      float r=w.figure.z;
      float x=delta/r;
      vec3 local=ray*cameraRotation;
      float angle=atan(local.y,local.x);
      float spike=.46*pow(abs(cos(angle*3.+.48)),82.)+.4*pow(abs(cos(angle*5.)),180.);
      color+=vec3(1.,.904,.77)*(min(1.,r*470.)*(.69/(.14+.39*x)+.98*exp(-x*.57)*spike)
         +1.4*(1.-smoothstep(max(0.,r-.00052),r+.00052,delta)));
    }
  }
  if(id!=1.&&b<0.){
    float haze=(id==2.?27.:id==4.?14.:id==5.?54.:id==6.?83.:49.)*w.figure.w;
    float tangentFade=smoothstep(0.,.15,-b);
    float edge=exp(-abs(height)/haze)*tangentFade;
    float day=smoothstep(-.19,.33,dot(tangent,w.sun));
    vec3 rim=id==2.?vec3(1.,.832,.51):id==4.?vec3(1.,.47,.256):id==6.?vec3(1.,.84,.6):vec3(.37,.73,1.);
    if(height>=0.)color+=rim*tangentFade*exp(-height/(haze*1.8))*(.022+.45*day);
    color+=rim*edge*(.044+.34*day);
    color+=vec3(1.,.74,.47)*edge*pow(max(toSunDot,0.),145.)*.49;
  }
  color=satelliteLight(w,rd,ob,d,color);
  return traceRings(w,rd,d,color);
}
`

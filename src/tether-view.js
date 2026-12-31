import * as T from 'three'
import {earthLimbGLSL,weatherGLSL} from './weather-glsl.js'
import {facilityState} from './earthworks.js'
import {frameRotation,sunDirection} from './solar.js'

// A compact, repeatable field is created with the terminal, before boarding.
// Each mip level represents the same density field at a different scale.
function weatherField(){
  const n=512,sum=new Float32Array(n*n)
  let seed=72153
  for(let octave=0;octave<4;octave++){
    const size=64<<octave,weight=[.52,.265,.143,.072][octave]
    const table=Float32Array.from({length:size*size},()=>((seed=seed*16807%2147483647)/2147483647))
    for(let y=0;y<n;y++){
      const v=y*size/n,row=v|0,lo=row*size,hi=((row+1)%size)*size
      const fy=(v-row)**2*(3-2*(v-row))
      for(let x=0;x<n;x++){
        const u=x*size/n,i=u|0,next=(i+1)%size
        const fx=(u-i)**2*(3-2*(u-i))
        const a=table[lo+i]*(1-fx)+table[lo+next]*fx
        const b=table[hi+i]*(1-fx)+table[hi+next]*fx
        sum[y*n+x]+=weight*(a*(1-fy)+b*fy)
      }
    }
  }
  const tex=new T.DataTexture(Uint8Array.from(sum,v=>Math.round(v*255)),n,n,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=tex.needsUpdate=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  return tex
}

// Keep the cabin and the distant island within one visual cloud envelope.
export function cloudVeil(height){
  const h=(height+22)*.001
  return Math.max(.18*Math.exp(-Math.abs(h-11)*.54),
    Math.exp(-Math.abs(h-4.2)*.97),.82*Math.exp(-Math.abs(h-1.46)*2.96))
}

// Keep the car at the origin. Trace the sea and cloud shells in kilometres
// from its actual height, so the apparent diameter grows continuously.
const fragment=/* glsl */`
varying vec2 uvScreen;
uniform mat3 chart,eye,spaceFrame;
uniform vec3 sun,observer;
uniform float clock,pixel,veil;
uniform sampler2D dayMap,nightMap,cloudMap,stars,weather;
const float R=6371.;
`+weatherGLSL+earthLimbGLSL+`
vec2 uvOf(vec3 n){
  return vec2(.5+atan(n.z,n.x)*.15915494,.5+asin(clamp(n.y,-1.,1.))*.31830989);
}
float turbulence(vec2 p){
  return textureLod(weather,p/64.,0.).r;
}
float filtered(vec2 p,float width){
  return textureLod(weather,p/64.,max(.0,log2(max(.01,width*8.)))).r;
}
vec3 airColor(vec3 rd,float high,float forwardCos){
  float zenith=max(.0,rd.y);
  vec3 haze=mix(vec3(.014,.027,.064),vec3(.68,.807,.9),smoothstep(-.18,.22,high));
  vec3 sky=mix(haze,vec3(.16,.42,.71)*smoothstep(-.14,.23,high),pow(zenith,.52)*smoothstep(.0,.09,zenith));
  sky+=vec3(.96,.37,.097)*(1.-smoothstep(.0,.23,abs(high)))*exp(-zenith*4.)*(.3+.72*forwardCos);
  return sky+vec3(1.,.79,.52)*pow(forwardCos,14.)*.41;
}
// Directional gravity waves. The wave numbers use metres, the travelling
// phase follows sqrt(g*k). Suppress crests below the pixel footprint.
vec3 swell(vec2 p,vec2 axis,float k,float steepness,float footprint,float jitter){
  float resolve=1.-smoothstep(1.,3.,k*footprint);
  float phase=k*dot(p,axis)-sqrt(9.81*k)*clock+jitter;
  return vec3(axis*cos(phase),sin(phase))*steepness*resolve;
}
// Low cumulus seen from the water. Advect the sky image and its shadow
// in the very same coordinates as the low layer below, including the wind shear.
float waterCloud(vec2 x,vec3 ray,float roughness){
  vec2 under=x+ray.xz*(1.46/max(.09,ray.y));
  vec2 cell=under*.6+clock*vec2(.0036,.0018)*1.13+25.;
  return smoothstep(.35,.7,filtered(cell,roughness));
}
vec3 sea(vec2 x,vec3 rd,float day,float distanceKm){
  float dist=length(x);
  float footprint=distanceKm*pixel*1000./max(.16,sqrt(abs(rd.y)));
  vec2 tide=vec2(.0036,.0018)*clock;
  float coast=turbulence(x*.24+20.)+.055*(turbulence(x*1.75)-.5);
  float island=smoothstep(.754,.783,coast)*smoothstep(1.3,3.4,dist);
  float shallows=smoothstep(.588,.775,coast);
  float caustic=turbulence(x*3.71+.19*tide)-.5;
  vec3 ocean=mix(vec3(.026,.221,.304),vec3(.068,.491,.498),shallows);
  ocean+=vec3(.062,.12,.138)*caustic;
  vec3 normal=vec3(0,1,0);
  float foam=0.;
  float local=1.-smoothstep(10.,32.,footprint);
  if(local>.001){
    vec2 p=x*1000.;
    // Break up the wave fronts with two decorrelated current fields.
    // The small ripples affect both Fresnel reflections and foam breakup.
    vec2 drift=vec2(-.039,.065)*clock;
    vec2 wind=mat2(.78,-.625,.625,.78)*x*vec2(23.,61.)+drift;
    float wave=filtered(wind,footprint*.042)-.5;
    float warp=filtered(x*13.+tide*.58,footprint*.013)-.5;
    float bend=filtered(wind.yx*.52+warp*.54,footprint*.031)-.5;
    vec2 current=p+vec2(warp,bend)*32.;
    vec3 field=swell(current,vec2(.6,-.8),.079,.074,footprint,warp*3.);
    field+=swell(p,vec2(.22,-.975),.167,.053,footprint,bend*5.);
    field+=swell(p,vec2(.857,.515),.315,.043,footprint,-wave*6.);
    field+=swell(p,vec2(.53,-.848),.76,.035,footprint,wave*4.);
    vec2 rough=vec2(filtered(wind*3.4+wave,footprint*.16),filtered(wind.yx*4.9+warp,footprint*.21))-.5;
    vec2 scale=x*vec2(1.46e3,618.)+drift*9.;
    vec2 capillary=vec2(filtered(scale+rough,footprint*.91),filtered(scale.yx*.87-rough,footprint*.79))-.5;
    vec2 currentSlope=vec2(wave,bend)*.25+rough*.39+capillary*.33;
    field.xy+=currentSlope;
    normal=normalize(vec3(-field.x*local,1.,-field.y*local));
    float peak=field.z+.12*wave+.24*rough.y+.13*capillary.y;
    foam=smoothstep(.184,.27,peak)*(.42+rough.x+capillary.y)*.61;
    ocean+=vec3(.054,.189,.218)*local*(.62*peak+.44*wave+.29*warp+.46*rough.x);
    // Waves striking the breakwater, and the platform's shadow at sea.
    vec2 edge=abs(p-vec2(0.,80.))-vec2(240.,220.);
    float shore=length(max(edge,0.));
    foam+=exp(-shore*.16)*clamp(.71+1.6*wave+.7*rough.x+.62*capillary.y,0.,1.);
    vec2 edgeSun=abs(p+sun.xz*(22./max(.085,sun.y))-vec2(0.,80.))-vec2(240.,220.);
    float rim=max(edgeSun.x,edgeSun.y)+10.*wave+5.*rough.x;
    float shade=1.-smoothstep(-8.,12.,rim);
    ocean*=1.-.35*shade*local;
    foam+=smoothstep(.662,.76,coast)*smoothstep(1.3,3.4,dist)*(.48+.76*wave);
  }
  vec3 reflected=reflect(rd,normal);
  float mu=clamp(mix(abs(rd.y),-dot(normal,rd),.76),0.,1.);
  float fresnel=.04+.91*pow(1.-mu,4.5);
  float glance=clamp(dot(reflected,sun),0.,1.);
  float glitter=1.16*pow(glance,mix(68.,535.,local))+.24*pow(glance,55.);
  vec3 mirror=airColor(reflected,sun.y,glance)*(.72+.25*smoothstep(-.1,.22,reflected.y));
  if(local>.001&&reflected.y>.04){
    float cloud=waterCloud(x,reflected,.11/max(.11,reflected.y));
    float amount=local*cloud*smoothstep(.04,.38,reflected.y);
    mirror=mix(mirror,vec3(.73,.79,.86)*(.065+.935*day),.49*amount);
  }
  ocean=mix(ocean*(.07+.93*day),mirror,fresnel);
  ocean+=glitter*day*vec3(1.,.86,.69);
  ocean=mix(ocean,vec3(.83,.91,.92)*(.10+.9*day),clamp(foam*local,0.,.91));
  return mix(ocean,(vec3(.112,.231,.143)+.11*caustic)*(.09+.91*day),island);
}
void main(){
  vec3 rd=normalize(eye*vec3(uvScreen,-1.));
  float h=observer.y,alt=R+h;
  float b=alt*rd.y;
  // Difference of squares in factored form avoids losing the last
  // centimetres of height near the equatorial deck.
  float disc=b*b-h*(2.*R+h);
  float tangent=length(cross(rd,vec3(0.,alt,0.)))-R;
  float forwardCos=max(0.,dot(rd,sun));
  float day=smoothstep(-.11,.25,sun.y);
  float low=1.-smoothstep(7.,115.,h);
  vec3 sky=airColor(rd,sun.y,forwardCos);
  vec3 col=sky;
  float t=1.e6;
  if(b<0.&&disc>0.){
    t=h*(2.*R+h)/(-b+sqrt(disc));
    vec3 n=normalize(vec3(0.,alt,0.)+t*rd);
    vec2 uv=uvOf(chart*n);
    float light=dot(n,sun);
    float lit=smoothstep(-.055,.14,light);
    vec3 ground=texture2D(dayMap,uv).rgb*(.7+.4*max(0.,light));
    vec3 emission=texture2D(nightMap,uv).rgb;
    col=mix(emission*vec3(1.,.82,.65)+.054*ground,ground,lit);
    col+=vec3(.036,.12,.25)*lit;
    col=mix(col,vec3(.26,.54,.94)*(.08+.92*lit),.69*pow(1.-abs(dot(n,rd)),3.));
    if(t<274.){
      vec2 q=observer.xz+t*rd.xz;
      vec3 water=sea(q,rd,day,t);
      float cloudShadow=waterCloud(q,sun,.12+t*pixel);
      water*=1.-.27*day*cloudShadow;
      col=mix(water,col,smoothstep(40.,270.,t));
      col=mix(col,sky,low*(1.-exp(-t*.045)));
    }else col=mix(col,sky,low);
  }else{
    if(low<1.)col=mix(texture2D(stars,uvOf(spaceFrame*rd)).rgb*.64,sky,low);
    if(sun.y>-.12||h>60.)col+=vec3(1.,.91,.71)*(smoothstep(.999973,.999995,forwardCos)+.26*pow(forwardCos,420.));
  }
  // Composite far to near on both legs. The orbital atlas and every
  // procedural octave are resident at the port; distance selects their
  // spatial frequencies, never whether to begin an asynchronous load.
  for(int j=0;j<3;j++){
    int i=rd.y<0.?2-j:j;
    float layer=i==0?11.:i==1?4.2:1.46;
    float dz=h-layer;
    float segment=dz*(2.*R+h+layer);
    float det=b*b-segment;
    if(det<0.||(b>=0.&&dz>=0.))continue;
    // Rearrange the quadratic near the clouds to preserve metre precision.
    float root=sqrt(det);
    float travel=dz>0.?segment/(-b+root):b>0.?-segment/(b+root):-b+root;
    if(travel<0.||travel>t)continue;
    vec3 n=normalize(vec3(0.,alt,0.)+rd*travel);
    vec3 map=chart*n;
    vec2 uv=uvOf(map);
    uv.x+=windPhase(3.,map.y,R,layer/12.);
    float footprint=travel*pixel/max(.18,sqrt(abs(dot(rd,n))));
    float mapMip=max(.0,log2(max(.01,footprint*float(textureSize(cloudMap,0).x)/40030.)));
    float mass=textureLod(cloudMap,uv,mapMip).r;
    float regional=1.-smoothstep(470.,2700.,travel);
    float local=1.-smoothstep(68.,690.,travel);
    float amount=smoothstep(.085,.85,mass)*(i==0?.24:i==1?.89:.55);
    float detail=0.;
    if(regional>.001){
      vec2 x=observer.xz+rd.xz*travel;
      vec2 flow=clock*vec2(.0036,.0018)*(.65+.24*float(i));
      vec2 zone=(x+flow*2.)*.021+float(i)*12.5;
      if(i==0)zone.x*=.33;
      float current=turbulence(zone);
      float cells=filtered(zone*4.31+current,footprint*.09);
      float breaks=.59*current+.41*cells;
      float body=smoothstep(.23,.80,.52*mass+.85*breaks);
      float density=body*(i==0?.33:i==1?.72:.5);
      detail=.42*(cells-.5)+.36*(current-turbulence(zone+sun.xz*.18));
      amount=mix(amount,density,regional);
      if(local>.001){
        vec2 cell=x*(.28+.16*float(i))+flow+float(i)*12.5;
        if(i==0)cell.x*=.33;
        float bank=filtered(cell,footprint*.57);
        float ruffle=filtered(cell*4.68+bank,footprint*2.44);
        float form=bank*.71+.24*ruffle+.05*breaks;
        float bodyClose=smoothstep(.38,.69,form+.065*mass+.17*(breaks-.5));
        float light=bank-filtered(cell+sun.xz*.21,footprint*.57);
        if(i>0&&travel<165.){
          // Several overlapping samples resolve top-lit crests and
          // displaced shadow pockets before the car enters the cloud.
          float below=1.-smoothstep(-.64,.62,dz);
          vec2 stepUV=rd.xz*(mix(.074,.128,below)/max(.17,abs(rd.y)));
          float accum=0.,rim=0.;
          for(int k=0;k<5;k++){
            float y=float(k)-2.;
            vec2 at=cell+stepUV*y;
            float edge=filtered(at*8.2+form+vec2(clock*.013,y*.24),footprint*4.3);
            float f=.58*turbulence(at+ruffle*.21)+.24*edge+.18*form;
            float threshold=.398+below*.038;
            float weight=smoothstep(threshold,.69,f+.046*mass+.1*(breaks-.5)-.019*y*y)*(1.-accum);
            rim+=weight*(.44*edge+.15*y-.16);
            accum+=weight;
          }
          float close=1.-smoothstep(30.,165.,travel);
          float wisps=filtered(cell*26.+bank+ruffle*.42,footprint*13.)-.5;
          float face=close*(.31*(ruffle-.5)+.38*wisps+.43*rim);
          light+=face-.13*below*accum*close;
          bodyClose=mix(bodyClose,accum,close);
        }
        detail=mix(detail,light+.22*(form-.5),local);
        amount=mix(amount,bodyClose*(i==0?.29:.85),local);
      }
    }
    float light=smoothstep(-.09,.24,dot(n,sun));
    vec3 cloud=mix(vec3(.033,.047,.088),vec3(.94,.96,1.),light)*(.89+detail*regional*.83);
    cloud+=vec3(.31,.076,.002)*(1.-smoothstep(.0,.19,abs(dot(n,sun))));
    float haze=.021+.086*(1.-smoothstep(.01,.26,abs(rd.y)));
    cloud=mix(cloud,sky,low*(1.-exp(-travel*haze)));
    col=mix(col,cloud,amount*smoothstep(.025,.78,abs(dz)));
  }
  if(veil>.001){
    vec2 a=rd.xz*2.+rd.y*1.6+h+clock*.0018;
    float mist=.76*turbulence(a)+.24*turbulence(a*4.+h*.75);
    col=mix(col,vec3(.82,.87,.93)*(.09+.91*day),clamp(veil*(.77+mist*.51),0.,.95));
  }
  if(low<1.&&b<0.&&tangent<280.){
    vec3 normal=normalize(vec3(0.,alt,0.)-b*rd);
    vec4 air=earthLimb(tangent,dot(normal,sun),forwardCos,-b*pixel);
    col=mix(col,col*air.a+air.rgb,1.-low);
  }
  gl_FragColor=vec4(col,1.);
}`

export function tetherSky(scene,maps){
  const m=new T.Matrix3(),v=new T.Vector3()
  const shader=new T.ShaderMaterial({
    // Draw sky after opaque geometry so early depth rejection can skip
    // the sea and cloud layers behind floors, bulkheads and the island.
    depthTest:true,depthWrite:false,toneMapped:false,
    uniforms:{
      weather:{value:weatherField()},veil:{value:0},
      dayMap:{value:maps.day},nightMap:{value:maps.night},cloudMap:{value:maps.cloud},stars:{value:maps.stars},
      eye:{value:m},chart:{value:new T.Matrix3()},spaceFrame:{value:new T.Matrix3()},
      observer:{value:v},clock:{value:0},pixel:{value:0},sun:{value:new T.Vector3()}
    },
    vertexShader:`varying vec2 uvScreen;
    void main(){uvScreen=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:fragment
  })
  const dome=new T.Mesh(new T.PlaneGeometry(2,2),shader)
  dome.frustumCulled=false;dome.renderOrder=1000
  scene.add(dome)
  const u=shader.uniforms,matrix=new T.Matrix4()
  const equator=new T.Quaternion().setFromEuler(new T.Euler(.6,.15,.25,'YXZ')).multiply(facilityState('shuangque',0).q)
  u.chart.value.setFromMatrix4(matrix.makeRotationFromQuaternion(equator))
  return (camera,height,time,pixels)=>{
    const q=facilityState('shuangque',time).q
    u.spaceFrame.value.setFromMatrix4(matrix.makeRotationFromQuaternion(frameRotation('earth',time).multiply(q)))
    u.sun.value.copy(sunDirection('earth',time)).applyQuaternion(q.invert())
    u.clock.value=time
    u.veil.value=cloudVeil(height)
    u.pixel.value=2/(pixels*camera.projectionMatrix.elements[5])
    v.copy(camera.position)
    v.y+=height+22
    v.multiplyScalar(.001)
    m.setFromMatrix4(matrix.makeRotationFromQuaternion(camera.quaternion))
    return u.sun.value
  }
}

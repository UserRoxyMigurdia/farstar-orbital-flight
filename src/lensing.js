import {accretion} from './accretion.js'
import {passage} from './passage.js'
import {lunarGateGLSL} from './lunar-gate-glsl.js'

// Schwarzschild lens in units of the horizon radius. Each camera ray is traced
// in its orbital plane. Integrate emission and absorption along the curved ray.
export const lensing=/* glsl */`
uniform float orbitRadius, deep, aperture, animation, gateRadius;
uniform vec3 gatePos, gateNormal, gateRight, gateUp;
uniform sampler2D eddies;
uniform mat3 sight;
uniform vec2 transitCentre;
uniform mat3 holeFrame;
uniform vec3 orbitOut,orbitAlong,apparentCentre,diskPole;
uniform float orbitBeta,orbitGamma,diskStart,diskEnd,orbitTurns;

// Keep the optical point spread inside the cell even at telescope magnification.
vec3 fieldStars(vec2 p,float count,float cutoff,float sharpness){
  vec2 cell=floor(p*count);
  float flux=smoothstep(cutoff,1.,hash(cell));
  vec2 center=.5+.64*(vec2(hash(cell+4.2),hash(cell+7.6))-.5);
  vec2 delta=fract(p*count)-center;
  float r2=dot(delta,delta);
  float d=r2*sharpness;
  vec3 tint=mix(vec3(.58,.75,1.),vec3(1.,.82,.59),hash(cell+2.8));
  return tint*flux*(exp(-d)+.073*exp(-d*.16))*(1.-smoothstep(.012,.032,r2));
}

// Faint background reference field in the antenna sight. A foreground
// transit in the local experiment masks the entire distant scene.
vec3 radioField(vec3 rd,vec3 background,float visible,inout float scatter){
  vec3 field=sight*rd;
  if(field.z<.90)return background;
  vec2 p=field.xy/field.z;
  float fade=1.-smoothstep(.23,.37,length(p));
  vec2 uv=mat2(.96,.28,-.28,.96)*p;
  float band=exp(-abs(uv.y-.02)*14.);
  float dust=textureLod(eddies,uv*vec2(.53,.21)+.36,1.6).r;
  float cloud=pow(.31+dust*1.5,3.)*band;
  vec3 fieldLight=vec3(.014,.019,.028)*cloud+
    fieldStars(uv+1.31,71.,.918,340.)*1.05+
    fieldStars(uv+1.85,168.,.85,115.)*(.32+cloud*.09)+
    fieldStars(uv+1.42,342.,.78,78.)*.19;
  vec2 v=p-transitCentre;
  float edge=length(vec2(v.x+.12*v.y,v.y*1.07))-.058;
  float pixel=max(.00007,frame.y*.0017);
  float pass=smoothstep(-pixel,pixel,edge);
  // Extinct light cannot feed the subsequent lens-scatter pass.
  scatter*=mix(1.,pass,fade);
  return mix(background,(background+visible*fieldLight)*pass+vec3(.008,.009,.013)*(1.-pass),fade);
}

${accretion}

vec3 blackHole(vec3 observerRay,out float scatter){
  scatter=0.;
  vec3 radial=orbitOut,disk=diskPole;
  // Inverse aberration of the direction to the source (past-directed ray).
  float along=dot(observerRay,orbitAlong);
  float invDoppler=orbitGamma*(1.-orbitBeta*along);
  vec3 rd=(observerRay+orbitAlong*((orbitGamma-1.)*along-orbitGamma*orbitBeta))/invDoppler;
  float receiver=1./(invDoppler*sqrt(1.-1./orbitRadius));
  float forward=-dot(rd,radial);
  vec3 perp=rd+forward*radial;
  float transverse=max(1.e-6,length(perp));
  vec3 tangent=perp/transverse;
  float u=1./orbitRadius;
  float b=orbitRadius*transverse*inversesqrt(1.-u);
  float v=forward/b;
  vec3 normal=cross(radial,tangent);
  float axisL=dot(normal,disk);
  vec2 latitude=vec2(dot(radial,disk),dot(tangent,disk));
  // Inertial basis for the rotating gas. Camera orientation does not
  // enter these coordinates, including when looking through a portal.
  vec3 axis=holeFrame*disk;
  vec3 ex=normalize(cross(vec3(0.,0.,1.),axis));
  vec3 ey=cross(axis,ex);
  vec3 origin=holeFrame*radial,side=holeFrame*tangent;
  mat2 basis=mat2(dot(origin,ex),dot(origin,ey),dot(side,ex),dot(side,ey));
  float node=atan(latitude.x,-latitude.y);
  // Per-pixel quadrature phase breaks up coherent stair-stepping in the
  // near, grazing layers. It does not change from frame to frame.
  float jitter=.44*(hash(gl_FragCoord.xy)-.5);
  float h=min(.094,.025*b);
  mat2 turn=mat2(cos(h),sin(h),-sin(h),cos(h));
  vec2 angle=vec2(1.,0.);
  float clockRate=turnsPerRad*inversesqrt(2.*orbitRadius*orbitRadius*orbitRadius);
  float delay=0.;
  float escaped=0.;
  vec3 light=vec3(0.);
  float transmission=1.;
  // du/dphi = v, dv/dphi = 1.5*u*u-u. Fourth-order integration avoids
  // smearing the narrow secondary image close to the unstable photon orbit.
  for(int i=0;i<112;i++){
    float v1=u*(1.5*u-1.);
    float u2=u+.5*h*v;
    float v2=u2*(1.5*u2-1.);
    float u3=u+.5*h*(v+.5*h*v1);
    float v3=u3*(1.5*u3-1.);
    float u4=u+h*(v+.5*h*v2);
    float v4=u4*(1.5*u4-1.);
    float nextU=u+h*v+h*h*(v1+v2+v3)/6.;
    float nextV=v+h*(v1+2.*v2+2.*v3+v4)/6.;
    // Use shorter intervals only inside the flared emitting annulus.
    // A grazing ray can traverse many segments, an inclined one can cut
    // through the disk several times. All use the same transfer integral.
    vec2 nextAngle=turn*angle;
    float midU=clamp(u3,.1,.86);
    float dt=h/(b*midU*midU*(1.-midU));
    if(max(u,nextU)>.999/diskEnd && min(u,nextU)<1.001/diskStart){
      float z0=dot(latitude,angle),z1=dot(latitude,nextAngle);
      if(min(z0,z1)<.074 && max(z0,z1)>-.074){
        vec2 xy=basis*(angle+nextAngle);
        float az=atan(xy.y,xy.x)*turnsPerRad;
        float slope=axisL*h*turnsPerRad;
        // Suppress subpixel structure when seeing the far side through
        // a compressed higher-order image.
        float lod=v>=0.?0.:1.78*(1.-smoothstep(2.62,4.28,b));
        // Align the sample lattice to the nearest midplane crossing.
        // Anchoring it at the camera gives a moiré pattern when the far
        // image is compressed into a few pixels. For coplanar rays the
        // crossing is undefined, so retain the midpoint rule instead.
        float crossing=node+3.14159265*floor((float(i)*h-node)*.31830989+.5);
        int steps=probePass>.5?3:10;
        float stepSize=1./float(steps);
        float offset=.5+jitter;
        if(v<0.&&length(latitude)>.09)offset=fract(crossing/(h*stepSize)+.5);
        for(int j=0;j<10;j++){
          if(j>=steps||transmission<.007)break;
          float f=(float(j)+offset)*stepSize;
          float inv=mix(u,nextU,f)-.5*h*h*f*(1.-f)*v1;
          float z=mix(z0,z1,f);
          if(abs(z)>.073||inv<1./diskEnd||inv>1./diskStart)continue;
          float age=orbitTurns-(delay+dt*f)*clockRate;
          float span=stepSize*h/(b*inv*inv*(1.-inv));
          transferGas(inv,z,az+slope*(f-.5),age,b*axisL,receiver,span,lod,light,transmission);
        }
      }
    }
    if(nextU<=0.){
      angle=mix(angle,nextAngle,u/(u-nextU));
      escaped=1.;
      break;
    }
    if(nextU>=1.||transmission<.007)break;
    v=nextV;u=nextU;angle=nextAngle;delay+=dt;
  }
  vec3 dir=radial*angle.x+tangent*angle.y;
  vec3 sky=vec3(.001,.001,.002);
  if(escaped>.5){
    vec2 s=spherical(normalize(holeFrame*dir));
    vec3 stars=texture2D(starMap,s).rgb;
    vec2 p=vec2(2.*s.x,s.y);
    sky+=vec3(.009,.011,.018)+pow(stars,vec3(1.36))*vec3(.26,.29,.4)
         +stellar(p,290.,.903,233.)*.52+stellar(p,171.,.949,260.)*.72;
    sky*=clamp(receiver*receiver,.48,1.85)*transmission;
  }
  if(probePass>.5)return light+pow(max(sky,vec3(0.)),vec3(2.2));
  scatter=light.r/(1.12+light.r);
  // Compress the exposed disk without adding light to the shadow.
  vec3 color=pow(max(light,vec3(0.))/(1.+light),vec3(.714));
  color+=vec3(.107)*smoothstep(vec3(1.8),vec3(6.2),light);
  if(deep>.5)return radioField(observerRay,sky+color,escaped*transmission,scatter);
  return sky+color;
}

${passage}
${lunarGateGLSL}
// A finite circular entrance in world space. The view on the far side is
// mapped by the local gate basis, so moving sideways changes its perspective.
vec3 gateway(inout vec3 rd,inout bool remote){
  if(selenePhase>=-1.)return seleneWindow(rd,remote);
  vec3 color=vec3(0.);
  float denom=dot(rd,gateNormal);
  if(abs(denom)<.00001)return color;
  float t=dot(gatePos,gateNormal)/denom;
  if(t<=0.)return color;
  vec3 delta=rd*t-gatePos;
  vec2 uv=vec2(dot(delta,gateRight),dot(delta,gateUp))/gateRadius;
  float radius=length(uv);
  if(radius>1.09)return color;
  float theta=atan(uv.y,uv.x+.000001);
  float phaseDistance=abs(primaryPhase-.5);
  float openArea=smoothstep(.045,.5,phaseDistance);
  float collapse=1.-openArea;
  float r=radius/max(.00001,openArea);
  float waviness=.015*(noise(uv*10.+animation*.12)-.5)+.005*sin(theta*15.-animation*.93);
  float rim=abs(r-.981+waviness*.41);
  vec3 cold=vec3(.62,.79,.97);
  if(radius<openArea||collapse>0.){
    // Project onto the view tangent plane, even when the gate is oblique.
    // A foreshortened entrance must not stretch the distant black hole.
    vec3 facing=normalize(gatePos);
    vec3 right=normalize(cross(facing,abs(dot(facing,gateUp))<.999?gateUp:gateRight));
    vec3 up=cross(right,facing);
    vec2 image=vec2(dot(delta,right),dot(delta,up))/gateRadius;
    if(collapse>0.)color+=collapse*windowSeam(radius,openArea,phaseDistance,theta,image);
    if(radius>=openArea){
      float fringe=1.-smoothstep(.02,.6,radius-openArea);
      rd=normalize(rd+delta*(.065*collapse*fringe)/(gateRadius*max(.025,radius)));
      return color;
    }
    float twist=collapse*(.74+.52*r*r);
    image=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*image/openArea;
    vec2 bend=image*((linkID==9.?1.02:.70)+.062*r*r+.38*pow(r,8.)+waviness*r);
    float approach=1.-smoothstep(5.,500.,abs(dot(gatePos,gateNormal)));
    vec2 axis=vec2(dot(rd,right),dot(rd,up));
    bend=mix(bend,axis/max(.4,dot(rd,facing)),approach*.92*openArea);
    vec3 farRay=onward(bend);
    if(aperture>0.){
      vec3 through=onward(coords*frame-vec2(0.,.088));
      farRay=normalize(mix(farRay,through,smoothstep(.015,.405,aperture)));
    }
    rd=farRay;
    remote=true;
    color+=cold*(.004+.038*pow(r,4.));
  }
  float filaments=.68+noise(vec2(theta*11.,r*32.-animation*.48));
  color+=openArea*cold*filaments*(.31+.57*aperture)*(.91*exp(-rim*98.)+.145*exp(-rim*13.));
  return color;
}

void main(){
  vec3 cameraRay=normalize(cameraRotation*vec3(coords*frame,-1.));
  vec3 rd=cameraRay;
  float enter=smoothstep(-.416,-.24,phase);
  float amount=enter*(1.-smoothstep(5.66,5.795,phase));
  // Map rays first. Trace at most ONE sky per fragment even while the
  // near and far worlds share the screen. This also keeps shader size bounded.
  bool remote=phase>=0.;
  vec3 rgb=vec3(0.);
  float coverage=1.,chromatic=0.,scatter=0.;
  if(probePass>.5){
    // Equirectangular local radiance, independent of the viewing camera.
    vec2 angle=coords*vec2(3.14159265,1.57079633);
    rd=vec3(cos(angle.x)*cos(angle.y),sin(angle.y),sin(angle.x)*cos(angle.y));
    remote=false; amount=0.;
  }
  // A nearby aperture contributes actual radiance from its destination
  // to the hull and cockpit. Distant probes sample the local sky alone.
  if((probePass<.5||probePass>1.5)&&liveID!=0.&&!remote&&amount<1.)rgb=gateway(rd,remote);
  if(amount>0.){
    vec3 ray;
    float weight;
    vec3 fog=passageLight(cameraRay,ray,weight,chromatic);
    rgb=mix(rgb,fog,amount);
    if(!remote&&amount<1.){
      coverage=abs(1.-2.*amount);
      if(amount>.5){remote=true;rd=ray;}
    }else{
      remote=true;
      rd=normalize(mix(rd,ray,amount));
      coverage=mix(1.,weight,amount);
    }
  }
  if(coverage>.0001){
    float id=remote?linkID:liveID;
    // Inbound rays can already use the local planet texture before the
    // spacecraft changes reference frame. Keep flight and optics separate.
    float resolved=id==0.?approachWeight(rd):0.;
    vec3 surfaceRay=rd;
    if(resolved>0.){
      id=resolvedBody.x;
      surfaceRay=id==3.?rd*toSpace:rd*livePlanet.fixedStars;
    }
    vec3 light;
    if(id==9.)light=blackHole(rd,scatter);
    else if(id==0.)light=starLight(rd);
    else if(id==3.)light=earthSky(surfaceRay);
    else{
      Planet w=livePlanet;
      if(remote)w=linkPlanet;
      light=solarSky(surfaceRay,w,remote);
    }
    if(resolved>0.)light=mix(planetDiscs(starLight(rd),rd),light,resolved);
    else if(!remote&&!occluded&&id!=9.)light=planetDiscs(light,rd);
    if(probePass>.5){
      // The direct sun is sampled separately by a shadow-casting light.
      if(id!=9.)light=pow(clamp(light,0.,1.),vec3(2.2));
      gl_FragColor=vec4(light+rgb,1.);
      return;
    }
    if(!remote&&layer.w>0.)light=entering(light,rd,id);
    if(remote&&id!=9.)light=stationOverlay(rd,light);
    vec3 tint=linkID==3.?vec3(.32,.52,.98):vec3(1.04,.63,.34);
    rgb+=coverage*mix(light,tint*dot(light,vec3(.4,.51,.09)),chromatic);
  }
  gl_FragColor=vec4(rgb+(hash(gl_FragCoord.xy)-.5)*.008,liveID==9.?scatter*coverage:1.);
}
`

// Correlated noise for the dust in the radio survey field.
export function turbulence(){
  const n=1024,data=new Uint8Array(n*n)
  const sum=new Float32Array(n*n)
  let seed=60717
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let level=0;level<6;level++){
    const sx=4<<level,sy=32<<level,strength=.81**level
    const field=Float32Array.from({length:sx*sy},()=>random()-.5)
    for(let y=0;y<n;y++){
      const v=y/n*sy,j=v|0,lo=j*sx,hi=((j+1)%sy)*sx
      const fy=(v-j)**2*(3-2*(v-j))
      for(let x=0;x<n;x++){
        const u=x/n*sx,i=u|0,next=(i+1)%sx
        const fx=(u-i)**2*(3-2*(u-i))
        const a=field[lo+i]*(1-fx)+field[lo+next]*fx
        const b=field[hi+i]*(1-fx)+field[hi+next]*fx
        sum[y*n+x]+=strength*(a*(1-fy)+b*fy)
      }
    }
  }
  for(let i=0;i<sum.length;i++)data[i]=Math.max(0,Math.min(255,128+128*sum[i]))
  return data
}

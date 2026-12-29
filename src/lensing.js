import {passage} from './passage.js'

// Schwarzschild lens in units of the horizon radius. Each camera ray is traced
// in its orbital plane. The thin disk contributes at successive plane crossings.
export const lensing=/* glsl */`
uniform float orbitRadius, deep, aperture, animation, gateRadius;
uniform vec3 gatePos, gateNormal, gateRight, gateUp;
uniform sampler2D eddies;
uniform mat3 sight;
uniform vec2 transitCentre;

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

// Angular coordinates fixed to the antenna. Only escaped starlight is
// occulted; the inner accretion flow and optical scatter remain in front.
vec3 radioField(vec3 rd,vec3 background){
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
  return mix(background,(background+fieldLight)*pass+vec3(.008,.009,.013)*(1.-pass),fade);
}

vec3 diskEmission(vec3 pos,float r,vec3 disk,vec3 radial,vec3 tangent,float b,float order){
  vec3 direction=normalize(cross(disk,pos));
  vec3 ex=normalize(cross(vec3(0.,0.,1.),disk));
  vec3 ey=cross(disk,ex);
  float a=atan(dot(pos,ey),dot(pos,ex))*.15915494;
  float q=log(max(r,1.));
  float rate=.014/pow(max(.91,r/3.),1.5);
  // Two overlapping generations of eddies avoid indefinitely stretching the
  // texture as neighbouring streamlines shear. Phase is continuous at wrap.
  float age=animation/46.;
  float t0=fract(age),t1=fract(age+.5);
  float weight=t0*t0*(3.-2.*t0);
  weight=4.*weight*(1.-weight);
  float turn=t0*46.*rate;
  vec2 uv=vec2(a+turn+q*.074,q*.96);
  vec2 later=uv+vec2((t1-t0)*46.*rate+.314,.468);
  // Differential rotation shears the turbulence into fine hot filaments.
  vec2 scale=vec2(3.,.23);
  float cloud=mix(textureLod(eddies,later*scale,1.2).r,textureLod(eddies,uv*scale,1.2).r,weight)-.5;
  float shear=.021*cloud+.0028*sin(6.283185*(3.*a+animation*.019)+q*11.);
  uv.y+=shear;
  later.y+=shear;
  float band=mix(textureLod(eddies,later,1.2).r,textureLod(eddies,uv,1.2).r,weight)-.5;
  vec2 drift=vec2(.052*band,.006*band);
  vec2 fine=vec2(3.,2.4);
  float streak=mix(textureLod(eddies,later*fine+drift,2.1).r,textureLod(eddies,uv*fine+drift,2.1).r,weight)-.5;
  float dust=textureLod(eddies,vec2(9.*a+animation*.073,q*5.8+shear),2.6).r-.5;
  float ribbon=.5+.5*sin(152.*(q+shear)+band*2.2+streak*1.16);
  float local=exp(1.78*band+1.14*streak+2.3*cloud+.53*dust+.14*ribbon);
  // Direction-dependent Doppler factor and radial loss of flux.
  float speed=sqrt(.5/max(1.,r-1.));
  float los=dot(direction,cross(cross(radial,tangent),pos))*b*sqrt(1.-1./r)/r;
  float gain=clamp(sqrt(max(.04,1.-1.5/r))/(1.+speed*los),.31,1.85);
  float hot=pow(3.25/r,2.67)*gain*gain;
  float temp=clamp(.68*pow(3.4/r,.61)*gain+.13+.24*(local-1.),.06,1.3);
  vec3 col=mix(vec3(1.,.13,.035),vec3(1.,.49,.201),smoothstep(.12,.65,temp));
  col=mix(col,vec3(1.,.912,.737),smoothstep(.59,1.14,temp));
  float edge=smoothstep(2.79,3.49,r)*(1.-smoothstep(7.2,11.1,r+cloud));
  return edge*col*hot*(1.1+local*2.32)*order;
}

vec3 blackHole(vec3 rd){
  vec3 radial=normalize(vec3(.17,-.009,1.));
  vec3 disk=normalize(vec3(-.14,1.,.106));
  float forward=-dot(rd,radial);
  vec3 perp=rd+forward*radial;
  float transverse=max(1.e-6,length(perp));
  vec3 tangent=perp/transverse;
  float u=1./orbitRadius;
  float b=orbitRadius*transverse*inversesqrt(1.-u);
  float v=forward/b;
  float alpha=atan(dot(radial,disk),-dot(tangent,disk));
  float phi=0.;
  float h=.096;
  float escaped=0.;
  vec3 light=vec3(0.);
  float transmission=1.;
  float ringGap=abs(b-2.59807621);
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
    if(alpha<=phi+h){
      float t=clamp((alpha-phi)/h,0.,1.);
      float inv=mix(u,nextU,t)-.5*h*h*t*(1.-t)*v1;
      if(inv>.086&&inv<.369){
        float radius=1./inv;
        vec3 hit=radial*cos(alpha)+tangent*sin(alpha);
        light+=diskEmission(hit,radius,disk,radial,tangent,b,transmission);
        transmission*=1.-.93*smoothstep(2.84,3.42,radius)*(1.-smoothstep(7.8,10.5,radius));
      }
      alpha+=3.14159265;
    }
    if(nextU<=0.){
      phi+=h*clamp(u/(u-nextU),0.,1.);
      escaped=1.;
      break;
    }
    if(nextU>=1.||transmission<.06)break;
    v=nextV;u=nextU;phi+=h;
  }
  vec3 dir=radial*cos(phi)+tangent*sin(phi);
  vec3 sky=vec3(.001,.001,.002);
  if(escaped>.5){
    vec2 s=spherical(dir);
    vec3 stars=texture2D(starMap,s).rgb;
    vec2 p=vec2(2.*s.x,s.y);
    sky+=vec3(.009,.011,.018)+pow(stars,vec3(1.36))*vec3(.26,.29,.4)
         +stellar(p,290.,.903,233.)*.52+stellar(p,171.,.949,260.)*.72;
    sky=radioField(rd,sky)*transmission;
  }
  // Unresolved higher-order images and a small optical scattering halo.
  vec3 hot=vec3(1.,.52,.193);
  float side=.83-.31*tangent.x;
  light+=hot*side*smoothstep(0.,.95,forward)*(.86*exp(-ringGap*117.)+.12*exp(-ringGap*14.)+.048*exp(-ringGap*3.1));
  float equator=abs(dot(rd,disk));
  float skyGlow=exp(-equator*10.)*exp(-b*.102)*.22;
  light+=hot*skyGlow*smoothstep(1.8,3.68,b)*max(forward,0.);
  light+=vec3(1.,.36,.098)*.105*exp(-abs(b-4.02)*1.53)*max(forward,0.)*side;
  vec3 color=1.-exp(-light*1.43);
  return sky+color;
}

${passage}
// A finite circular entrance in world space. The view on the far side is
// mapped by the local gate basis, so moving sideways changes its perspective.
vec3 gateway(inout vec3 rd,inout bool remote){
  vec3 color=vec3(0.);
  float denom=dot(rd,gateNormal);
  if(abs(denom)<.00001)return color;
  float t=dot(gatePos,gateNormal)/denom;
  if(t<=0.)return color;
  vec3 delta=rd*t-gatePos;
  vec2 uv=vec2(dot(delta,gateRight),dot(delta,gateUp))/gateRadius;
  float r=length(uv);
  if(r>1.09)return color;
  float theta=atan(uv.y,uv.x);
  float waviness=.015*(noise(uv*10.+animation*.12)-.5)+.005*sin(theta*15.-animation*.93);
  float rim=abs(r-.981+waviness*.41);
  vec3 cold=vec3(.62,.79,.97);
  if(r<1.){
    // Project onto the view tangent plane, even when the gate is oblique.
    // A foreshortened entrance must not stretch the distant black hole.
    vec3 facing=normalize(gatePos);
    vec3 right=normalize(cross(facing,gateUp));
    vec3 up=cross(right,facing);
    vec2 image=vec2(dot(delta,right),dot(delta,up))/gateRadius;
    vec2 bend=image*(.70+.062*r*r+.38*pow(r,8.)+waviness*r);
    float approach=1.-smoothstep(5.,500.,abs(dot(gatePos,gateNormal)));
    vec2 axis=vec2(dot(rd,right),dot(rd,up));
    bend=mix(bend,axis/max(.4,dot(rd,facing)),approach*.92);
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
  color+=cold*filaments*(.31+.57*aperture)*(.91*exp(-rim*98.)+.145*exp(-rim*13.));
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
  float coverage=1.,chromatic=0.;
  if(!remote&&amount<1.)rgb=gateway(rd,remote);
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
    vec3 light;
    if(id==9.)light=blackHole(rd);
    else if(id==3.)light=earthSky(rd);
    else{
      Planet w=livePlanet;
      if(remote)w=linkPlanet;
      light=solarSky(rd,w,remote);
    }
    if(remote&&id!=9.)light=stationOverlay(rd,light);
    vec3 tint=linkID==3.?vec3(.32,.52,.98):vec3(1.04,.63,.34);
    rgb+=coverage*mix(light,tint*dot(light,vec3(.4,.51,.09)),chromatic);
  }
  gl_FragColor=vec4(rgb+(hash(gl_FragCoord.xy)-.5)*.008,1.);
}
`

// A tileable correlated texture provides disk structure without external imagery.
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

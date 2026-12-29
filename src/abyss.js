import * as T from 'three'

// A periodic density field used by the ray-marched interstellar dust.
export function densityVolume(){
  const n=64,data=new Uint8Array(n**3)
  let seed=61463
  for(let i=0;i<data.length;i++){
    seed=seed*16807%2147483647
    data[i]=Math.floor(seed*256/2147483647)
  }
  const tex=new T.Data3DTexture(data,n,n,n)
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.format=T.RedFormat
  tex.unpackAlignment=1
  tex.needsUpdate=true
  return tex
}

export const abyss=/*glsl*/`
uniform highp sampler3D densityMap;

float dust(vec3 p){return textureLod(densityMap,p/64.,0.).r;}
float cloud(vec3 p){
  return .53*dust(p)+.258*dust(p.zxy*2.17)+.138*dust(p.yzx*4.46)
         +.074*dust(p*10.23);
}

// Integrate emissive gas interleaved with absorbing dust. The layers move
// by parallax as the observer passes through the plane, never with the HUD.
vec3 stellarNursery(vec3 dir,vec3 eye,float t){
  vec3 north=normalize(vec3(-.268,1.,.105));
  vec3 across=normalize(cross(north,vec3(0.,0.,1.)));
  vec3 basis=vec3(dot(dir,across),dot(dir,north),dot(dir,cross(across,north)));
  vec3 blue=vec3(.29,.56,.86), gold=vec3(1.,.56,.235);
  float cluster=exp(-abs(basis.y)*6.3);
  float exposure=.56+.44*cluster;
  vec3 gas=vec3(0.);
  float extinction=1.;
  for(int j=0;j<12;j++){
    float d=1.3+.67*float(j);
    vec3 p=eye+basis*d;
    float wave=.37*(dust(p*1.41)-.5)+.26*sin(.92*p.x+.75*p.z);
    float y=p.y+wave;
    float dist=abs(y);
    float mass=exp(-dist*2.23);
    if(mass<.008)continue;
    vec3 u=p*vec3(1.17,2.7,1.46);
    float ridges=cloud(u+vec3(.86*wave,1.06*wave,.23*wave));
    float lanes=cloud(u*3.47+2.6*ridges);
    float field=ridges*.66+lanes*.34;
    float opacity=mass*smoothstep(.35,.68,field);
    float scatter=mass*pow(max(0.,field*1.77),5.6)*(.56+.88*lanes);
    vec3 tint=mix(blue,gold,smoothstep(.19,.79,.46-.089*p.x+.18*wave+.22*y));
    vec3 emission=mix(tint,tint*vec3(1.1,1.16,1.32),lanes);
    gas+=extinction*emission*scatter*(.24+.33*abs(y));
    extinction*=exp(-opacity*(1.1+2.3*exp(-abs(y)*11.)));
  }
  vec2 st=spherical(basis);
  vec2 uv=st*vec2(2.,1.);
  vec3 milky=pow(textureLod(starMap,st,1.).rgb,vec3(1.25));
  vec3 stars=stellar(uv,97.,.971,290.)*2.7+stellar(uv,212.,.954,185.)*1.34+stellar(uv,472.,.878,136.)*.85+
             stellar(uv,760.,.794,94.)*.48;
  float grains=dust(basis*1960.)*dust(basis*910.);
  vec3 bed=vec3(.004,.008,.016)+milky*vec3(.43,.495,.61)+
           (.028+.37*cluster)*pow(grains,3.)*vec3(.66,.83,1.);
  return (bed+stars*(.75+cluster))*mix(.45,1.,extinction)+gas*exposure;
}

// The obscuring mass is off the line of travel. Grazing rays encounter
// multiple images of the same stars before the centre occludes the sky.
vec3 gulf(vec2 plane,float t,bool outbound){
  float reveal=smoothstep(.91,2.33,t);
  float fall=smoothstep(2.55,4.39,t);
  float sweep=smoothstep(.08,4.18,t);
  float hand=outbound?1.:-1.;
  float roll=hand*(.21-.39*sweep);
  mat2 spin=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
  vec2 p=spin*plane;
  vec2 center=mix(vec2(-hand*.09,.056),vec2(hand*mix(-.255,.155,sweep),.238-.126*sweep),smoothstep(.95,1.98,t));
  vec2 offset=p-center;
  float r=max(.00001,length(offset));
  vec2 n=offset/r;
  float radius=.002+.329*reveal+1.42*fall*fall*fall;
  float gap=r-radius;
  float u=max(gap,0.)/max(.002,radius);
  float edge=1.-smoothstep(-.0014,.0014,-gap);
  vec2 star=normalize(vec2(-hand*.82+.37*sweep,.76));
  float back=pow(max(0.,dot(n,star)),7.);
  float sliver=pow(max(0.,dot(n,star)),120.);
  float exposure=exp(-pow(abs(t-2.79)*2.94,2.));
  vec3 col=vec3(0.);
  if(gap>-.0014){
    float bend=radius*(1.08/(u+1.)+.17*log(1.+1./(.004+u)));
    vec2 apparent=p-bend*n;
    float a=.18*hand*sweep+.27*exp(-u*7.);
    apparent=mat2(cos(a),sin(a),-sin(a),cos(a))*apparent;
    vec3 ray=normalize(vec3(apparent+vec2(.075*hand,.045),-1.));
    vec3 eye=vec3(hand*(sweep-.5)*1.23,.1+.11*sin(t),4.15-2.1*sweep-.4*t);
    col=stellarNursery(ray,eye,t);
    float angle=atan(n.y,n.x);
    float thin=textureLod(eddies,vec2(angle*.159155-.023*t,log(.008+u)*.23),1.).r;
    float arc=exp(-u*9.2)*(.08+.21*thin)+exp(-abs(u-.082)*330.)*.19;
    float film=exp(-u*80.)*(.09+thin*.58);
    vec3 corona=mix(vec3(.31,.61,1.),vec3(1.,.599,.226),.5+.5*dot(n,star));
    col+=corona*(arc+film)*(back*2.25+.32);
    col*=edge;
  }
  float rim=exp(-abs(gap)*784.)+.26*exp(-abs(gap)*165.)+.062*exp(-abs(gap)*33.);
  vec3 light=mix(vec3(.25,.48,.74),vec3(1.3,.79,.41),back);
  col+=light*rim*(.38+1.37*back+2.6*sliver*exposure);
  vec2 caustic=p-center-star*radius;
  float d=length(caustic);
  // A grazing glint, with scattering on the lens, not a full-screen flash.
  col+=vec3(1.,.71,.46)*exposure*(.023/(.008+d)*exp(-5.*d)
       +.26*exp(-420.*abs(caustic.y)-5.*abs(caustic.x)));
  return vec3(.001,.0017,.0035)+1.-exp(-col*1.37);
}
`

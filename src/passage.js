import {abyss} from './abyss.js'

// The virtual eye tracks the real station through the return aperture.
export const passage=/* glsl */`
uniform float phase;
uniform vec3 homeward;
uniform sampler2D stationTexture;

vec3 homeSky(vec3 rd){
  vec3 color=earthSky(rd);
  float depth=dot(rd,homeward);
  if(depth<.68)return color;
  vec3 x=normalize(cross(homeward,vec3(0.,1.,0.)));
  vec3 y=cross(x,homeward);
  vec2 uv=.5+vec2(dot(rd,x),dot(rd,y))/(1.36*depth);
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return color;
  vec4 sampleColor=texture2D(stationTexture,uv);
  vec3 hull=toneMapping(sampleColor.rgb/max(.03,sampleColor.a));
  return mix(color,linearToOutputTexel(vec4(hull,1.)).rgb,sampleColor.a);
}

vec3 onward(vec2 p,bool toHole){
  vec3 forward=toHole?normalize(vec3(-.17,.009,-1.)):homeward;
  vec3 x=normalize(cross(forward,vec3(0.,1.,0.)));
  return normalize(forward+x*p.x+cross(x,forward)*p.y);
}

${abyss}

// The player's local clock continues through transfer. Compression sends
// every ray to the same vanishing point, then opens onto the new sky.
vec3 passageLight(vec3 worldRay){
  bool outbound=phase<0.?deep<.5:deep>.5;
  float t=phase;
  float collapse=smoothstep(-.21,1.14,t);
  float open=smoothstep(4.08,5.39,t);
  float settle=smoothstep(4.94,5.75,t);
  float voidWeight=collapse*(1.-open);
  vec2 p=coords*frame-vec2(0.,.088);
  vec2 viewPlane=p/max(1.,frame.y*1.25);
  float burst=exp(-pow(abs(t-.415)*4.84,2.))+.7*exp(-pow(abs(t-4.829)*5.68,2.));
  float r=length(viewPlane);
  float twilight=smoothstep(.13,1.07,t)*(1.-smoothstep(3.73,4.36,t));
  vec3 sky=vec3(.001,.0015,.002);
  if(twilight>.0001){
    sky=mix(sky,gulf(viewPlane,t,outbound),twilight);
  }
  float opening=pow(max(0.,1.-voidWeight),2.32);
  vec2 drift=vec2((outbound?-1.:1.)*.11,.068)*sin(1.14*t)*voidWeight;
  vec2 off=p-drift;
  float aperture=max(.0004,opening);
  float influence=1.-smoothstep(.83,1.38,length(off)/aperture);
  float angle=atan(off.y,off.x);
  if(influence>0.){
    float compression=length(off)/aperture;
    float shear=voidWeight*(.23*sin(angle*2.+t*1.82)+.46*compression);
    mat2 bank=mat2(cos(shear),sin(shear),-sin(shear),cos(shear));
    vec2 projected=bank*off/aperture;
    projected*=1.+voidWeight*compression*compression*.63;
    vec3 ray=onward(projected,outbound);
    ray=normalize(mix(ray,worldRay,settle));
    vec3 actual=outbound?blackHole(ray):homeSky(ray);
    vec3 farLight=mix(vec3(.32,.52,.98),vec3(1.04,.63,.34),float(outbound));
    float energy=1.-smoothstep(.76,1.,voidWeight);
    float spectrum=.5+.5*sin(angle*2.+compression*3.);
    actual=mix(actual,farLight*dot(actual,vec3(.4,.51,.09)),voidWeight*.54*spectrum);
    sky+=influence*energy*(actual-sky*(1.-smoothstep(.22,.76,voidWeight)));
  }
  float pin=length(off);
  float glimmer=exp(-abs(t-.825)*9.)+.78*exp(-abs(t-4.566)*8.);
  vec3 tint=outbound?vec3(1.08,.725,.42):vec3(.56,.79,1.);
  sky+=tint*glimmer*(.0075/(.002+pin)*exp(-11.*pin)+.24*exp(-abs(off.y)*740.-abs(off.x)*5.));
  sky+=vec3(.48,.63,.83)*burst*.072*exp(-abs(r-.43)*2.);
  return sky;
}
`

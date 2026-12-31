// The aperture pinches off *before* the remote address is changed. Keep
// the depth mask in lockstep with the radial mapping in the sky shader.
export function seleneOpening(phase){
  if(phase<0)return 1
  const q=Math.min(1,Math.max(0,(Math.abs(phase-.5)-.045)/.455))
  return q*q*(3-2*q)
}

export const lunarGateGLSL=/*glsl*/`
uniform float selenePhase,primaryPhase;

// Both gates use this caustic at the opening's edge. At closure the old
// destination is completely hidden before the linked texture changes.
vec3 windowSeam(float r,float scale,float t,float a,vec2 image){
  float clampDown=1.-scale;
  float edge=abs(r-scale);
  vec3 blue=vec3(.62,.79,.98),white=vec3(.95,.95,1.);
  vec3 emission=vec3(0.);
  float wave=noise(vec2(3.*a+animation*.13,18.*r-animation*.31));
  float filaments=.64+.51*wave;
  float seam=abs(edge-.006*(wave+.15));
  float current=.46+1.04*clampDown+.61*aperture;
  emission+=blue*filaments*current*(exp(-seam*273.)+.23*exp(-edge*64.));
  if(clampDown>0.){
    // Two steep caustics ahead of the moving seam resolve to a star-like
    // point. Absolute angular widths prevent a full-frame white flash.
    float crest=r-scale;
    float fringe=.018+.009*wave;
    float inner=exp(-abs(crest+fringe)*170.);
    float outer=exp(-abs(crest-fringe*1.58)*134.);
    emission+=clampDown*(vec3(.54,.37,.18)*inner+vec3(.13,.31,.57)*outer);
    emission+=blue*.16*clampDown*exp(-edge*14.);
    float core=1.-smoothstep(.035,.178,t);
    float spike=exp(-abs(image.y)*540.-abs(image.x)*4.);
    float pin=exp(-r*98.)*3.6+.48*exp(-r*26.)+.115*exp(-r*6.);
    emission+=core*(white*(pin+.62*spike)+blue*exp(-r*8.)*.15);
  }
  return emission;
}

// A circular throat in the rotating frame of the lunar installation. Only
// remap the incident ray here: planets, accretion disk and transit stations
// still use their own live renderers, with one sky lookup per pixel.
vec3 seleneWindow(inout vec3 rd,inout bool remote){
  float incidence=dot(rd,gateNormal);
  if(abs(incidence)<.00001)return vec3(0.);
  float d=dot(gatePos,gateNormal)/incidence;
  if(d<=0.)return vec3(0.);
  vec3 delta=(rd*d-gatePos)/gateRadius;
  vec2 p=vec2(dot(delta,gateRight),dot(delta,gateUp));
  float r=length(p);
  if(r>1.06)return vec3(0.);

  float t=abs(selenePhase-.5);
  float scale=smoothstep(.045,.5,t);
  float clampDown=1.-scale;
  float axial=abs(dot(gatePos,gateNormal))/gateRadius;
  vec3 forward=normalize(gatePos);
  vec3 vertical=abs(dot(gateUp,forward))<.999?gateUp:gateRight;
  vec3 right=normalize(cross(forward,vertical));
  vec3 up=cross(right,forward);
  vec2 image=vec2(dot(delta,right),dot(delta,up));
  float a=atan(p.y,p.x+.000001);
  float edge=abs(r-scale);
  if(r<scale){
    float u=r/scale;
    // Project onto the view plane, so a glancing view foreshortens the
    // ring but keeps the remote horizon round.
    vec2 bend=image/scale*((linkID==9.?1.02:.70)+.068*u*u+.29*pow(u,9.));
    float shear=clampDown*(.74+.52*u*u);
    bend=mat2(cos(shear),sin(shear),-sin(shear),cos(shear))*bend;
    vec2 ray=vec2(dot(rd,right),dot(rd,up));
    float nearGate=1.-smoothstep(.006,1.32,axial);
    bend=mix(bend,ray/max(.4,dot(rd,forward)),.94*nearGate*scale);
    rd=onward(bend);
    if(aperture>0.){
      vec3 through=onward(coords*frame-vec2(0.,.088));
      rd=normalize(mix(rd,through,smoothstep(.015,.405,aperture)));
    }
    remote=true;
  }else if(clampDown>0.){
    // The exposed background flexes around the closing seam.
    float bend=.065*clampDown*(1.-smoothstep(.02,.6,edge));
    rd=normalize(rd+delta*bend/max(.025,r));
  }
  return windowSeam(r,scale,t,a,image);
}
`

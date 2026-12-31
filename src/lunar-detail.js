// Slopes in the site's rotating frame, never a photograph of fixed light.
// Bind the same two maps to the sky, streamed mesh and excavated yard.
export const lunarMaps={
  lunaSurvey:{value:null},lunaEjecta:{value:null},lunaDetail:{value:0}
}

// Match the orbital handoff on both sides of the excavated shelf.
// Keep buildings visible after the ground has merged with the sky.
export function lunarOpacity(height){
  const u=Math.max(0,Math.min(1,(height-63000)/102000))
  return 1-u*u*(3-2*u)
}

export const lunarDetail=/*glsl*/`
uniform sampler2D lunaSurvey,lunaEjecta;
uniform float lunaDetail;
vec3 ejectaAt(vec2 uv){
  return (texture2D(lunaEjecta,uv).rgb-128./255.)*(255./128.);
}
// Angles of successive impact populations are deliberately unrelated.
// Transform the measured height gradient back into the local frame.
vec3 deposits(vec2 p,float pixel){
  const mat2 spin=mat2(.6,.8,-.8,.6);
  vec3 a=ejectaAt(p/49300.+vec2(.317,.572));
  vec3 b=ejectaAt(spin*p/8620.+vec2(.67,.219));
  b.xy=b.xy*spin;
  vec3 t=.69*a+.58*b;
  if(pixel<64.){
    vec3 c=ejectaAt(p/1310.+vec2(.423,.073));
    t+=c*.52*(1.-smoothstep(18.,64.,pixel));
  }
  if(pixel<8.){
    vec3 d=ejectaAt(spin*p/142.+vec2(.82,.583));
    d.xy=d.xy*spin;
    t+=d*.47*(1.-smoothstep(2.,8.,pixel));
  }
  return t;
}
vec4 lunarDebris(vec3 p,float pixel){
  vec3 w=pow(abs(normalize(p)),vec3(8.));
  w/=dot(w,vec3(1.));
  vec4 grad=vec4(0.);
  if(w.y>.001)grad.xzw+=deposits(p.xz,pixel)*w.y;
  if(w.x>.001)grad.zyw+=deposits(p.zy,pixel)*w.x;
  if(w.z>.001)grad.yxw+=deposits(p.yx,pixel)*w.z;
  // The graded deck and cuttings around the slips are kept clear.
  float grade=p.y>0.?smoothstep(460.,1850.,length(p.xz)):1.;
  return grad*grade*lunaDetail;
}
`

export const lunarOrbit=/*glsl*/`
${lunarDetail}
vec3 orbitalMoon(vec3 n,vec3 sun,float albedo,float angularSize){
  vec3 p=n*1737400.;
  float regional=p.y>0.?1.-smoothstep(94000.,250000.,length(p.xz)):0.;
  float nearView=smoothstep(.13,.83,angularSize);
  vec3 slope=vec3(0.);
  float soil=0.;
  if(nearView>0.&&lunaDetail>0.){
    float pixel=max(.1,length(fwidth(p))*.51);
    vec4 chips=lunarDebris(p,pixel);
    if(regional>0.){
      vec3 field=(texture2D(lunaSurvey,p.xz/512000.+.5).rgb-128./255.)*(255./128.);
      slope.xz=field.xy*regional*lunaDetail;
      soil=field.z*regional*lunaDetail;
    }
    // Beyond the survey extend the cratering spectrum gradually. Longitude
    // texels bunch together near the pole, so detail there stays metric.
    if(n.y>.56){
      float outer=(1.-regional)*smoothstep(.56,.84,n.y)*lunaDetail;
      vec3 basins=ejectaAt(p.xz/328900.+vec2(.482,.173));
      slope.xz+=basins.xy*outer*.71;
      soil+=basins.z*outer;
    }
    slope+=chips.xyz*(1.-smoothstep(680.,5900.,pixel))*.87;
    soil+=chips.w*.82;
  }
  // The geographic albedo has a polar singularity directly over Qianfan.
  // The surveyed region takes over locally as the lander closes in.
  float tone=mix(clamp(.96+1.42*(albedo-.57),.32,1.32),1.,smoothstep(.88,.998,n.y)*nearView);
  vec3 facet=normalize(n-nearView*1.19*(slope-dot(slope,n)*n));
  float day=dot(n,sun);
  float direct=max(0.,dot(facet,sun))*smoothstep(-.012,.025,day);
  float gain=clamp(1.+.52*soil,.38,1.4);
  vec3 dark=vec3(.069,.081,.101)*(.78+.22*tone);
  vec3 glow=vec3(.605,.594,.571)*pow(direct,.59)*tone*gain;
  return dark+glow;
}
`

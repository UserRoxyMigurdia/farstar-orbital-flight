// Shared by Earth and the other seven planets. The global maps retain the
// geographic landmarks. Local geometry and weather live in the planet-fixed
// Cartesian frame, so a longitude wrap is never a material boundary.
export const surfaceShader=/*glsl*/`
uniform sampler2D groundField;
uniform vec4 groundLOD; // planet, residency fade, texel count, radians / pixel
uniform float probePass;
float limbElevation=0.;
float dust(vec3 p);

vec3 globeMap(sampler2D atlas,vec2 uv){
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);
  dy.x-=floor(dy.x+.5);
  vec3 raw=textureGrad(atlas,uv,dx,dy).rgb;
  // All longitudes meet at the pole. Suppress pinwheel streaks from the
  // final few rows of an equirectangular photograph, even at high zoom.
  float cap=smoothstep(.946,.993,abs(uv.y*2.-1.));
  if(cap>0.){
    float level=max(0.,log2(float(textureSize(atlas,0).x))-4.);
    vec3 avg=textureLod(atlas,vec2(.25,uv.y),level).rgb;
    avg+=textureLod(atlas,vec2(.75,uv.y),level).rgb;
    raw=mix(raw,.5*avg,cap);
  }
  return raw;
}
vec3 turnGround(vec3 n,float phase){
  float c=cos(6.2831853*phase),s=sin(6.2831853*phase);
  return vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);
}
float resident(float id){
  return id==groundLOD.x&&probePass<.5?groundLOD.y:0.;
}
float scenePixel(){
  return probePass>.5?.02454:groundLOD.w;
}
vec3 faceWeights(vec3 n){
  vec3 w=n*n;
  w*=w;w*=w;
  // Fade tiny weights to zero before skipping their texture fetches.
  w=max(w-.00018,vec3(0.));
  return w/max(.0001,w.x+w.y+w.z);
}
float fieldLod(float pixel,float width){
  return max(0.,log2(max(.001,groundLOD.z*pixel/width))-.28);
}
struct Field{
  float h;
  vec3 slope;
  float mask;
};
// The three planar projections share the same height datum. Reconstruct
// the world-space derivative before projecting it into the tangent plane.
Field fieldAt(vec3 p,vec3 w,float level){
  vec4 x=w.x>0.?textureLod(groundField,p.zy+vec2(.13,.37),level):vec4(0.);
  vec4 y=w.y>0.?textureLod(groundField,p.xz+vec2(.49,.24),level):vec4(0.);
  vec4 z=w.z>0.?textureLod(groundField,p.xy,level):vec4(0.);
  vec4 f=x*w.x+y*w.y+z*w.z;
  vec2 sx=(x.gb*255.-128.)*(w.x/128.);
  vec2 sy=(y.gb*255.-128.)*(w.y/128.);
  vec2 sz=(z.gb*255.-128.)*(w.z/128.);
  return Field(f.r,vec3(sy.x+sz.x,sx.y+sz.y,sx.x+sy.y),f.a);
}
float rockWidth(float id){return id==1.?176.:id==4.?248.:305.;}
float rockWeight(float id,float pixel){
  return resident(id)*(1.-smoothstep(.55,3.7,pixel));
}
// Intersect a band around the oblate datum, including rays missing the
// reference spheroid. Walk from the high bound toward the lowest basin and
// refine the first sign change. All ray lengths are in equatorial radii.
bool reliefHit(vec3 eye,vec3 dir,float a,float b,float disc,vec2 spin,
               float id,float radius,float weight,float pixel,inout float range){
  float span=rockWidth(id),scale=span*.025*weight/radius;
  float top=disc+a*scale*(1.+scale*.25);
  if(top<=0.)return false;
  float start=(-b-sqrt(top))/a;
  float bottom=disc-a*scale*(1.-scale*.25);
  float end=(-b-sqrt(max(0.,bottom)))/a;
  float last=start,error=1.;
  float steps=groundLOD.z<300.?6.:floor(mix(12.,7.,smoothstep(0.,.2,disc)));
  float lod=fieldLod(max(pixel*.59,.22),span);
  for(int i=0;i<=12;i++){
    if(float(i)>steps)break;
    float t=mix(start,end,float(i)/steps);
    vec3 q=eye+dir*t;
    float h=(dot(q,q)-1.)/(2.*scale);
    vec3 n=normalize(vec3(spin.x*q.x-spin.y*q.z,q.y,spin.y*q.x+spin.x*q.z));
    float delta=h+.5-fieldAt(n*(radius/span),faceWeights(n),lod).h;
    if(delta<=0.){
      range=mix(last,t,error/max(error-delta,.00001));
      return true;
    }
    last=t;
    error=delta;
  }
  return false;
}
vec3 rockLight(vec3 base,vec3 n,vec3 sun,float radius,float id,float pixel,float weight){
  if(weight<.003)return base;
  float span=rockWidth(id);
  vec3 p=n*(radius/span),w=faceWeights(n);
  Field hills=fieldAt(p,w,fieldLod(pixel,span));
  Field scree=fieldAt(p*7.39+vec3(.35,.23,.61),w,fieldLod(pixel,span/7.39));
  vec3 grade=hills.slope+.83*scree.slope;
  if(pixel<.19){
    Field stones=fieldAt(p*43.71+vec3(.82,.36,.16),w,fieldLod(pixel,span/43.71));
    grade+=.55*(1.-smoothstep(.036,.19,pixel))*stones.slope;
  }
  float incidence=dot(n,sun);
  vec3 along=sun-n*incidence;
  vec3 normal=normalize(n-1.32*(grade-n*dot(n,grade)));
  float light=clamp((max(0.,dot(normal,sun))+.115)/(max(0.,incidence)+.115),.26,1.78);
  float shade=1.;
  if(incidence>0.&&incidence<.62){
    // A short sun ray catches the opposite crater wall at grazing incidence.
    float h=fieldAt(p+.008*along,w,fieldLod(pixel,span)).h;
    float ridge=fieldAt(p+.026*along,w,fieldLod(pixel,span)).h;
    float occluder=max(h-incidence*.32,ridge-incidence*1.04);
    shade-=.45*smoothstep(.008,.066,occluder-hills.h);
  }
  float grain=dust(n*(radius*3.8)+hills.h*1.4)-.5;
  float mineral=.17*grain*(1.-smoothstep(.11,.6,pixel))+.39*(hills.mask-.5)+.29*(scree.mask-.5)+.19*(hills.h-.5);
  vec3 albedo=base*(1.+mineral);
  if(id==4.)albedo+=vec3(.044,.035,.026)*smoothstep(.38,.78,hills.mask);
  return mix(base,albedo*mix(1.,light*shade,smoothstep(-.08,.07,incidence)),weight);
}

// Intersections and shadow samples for the clouds above a visible datum.
vec3 raised(vec3 p,vec3 outward,float h){
  float b=max(0.,dot(p,outward));
  float delta=h*(2.+h);
  return normalize(p+outward*(delta/(b+sqrt(b*b+dot(outward,outward)*delta))));
}
float billow(vec3 p){
  float v=dust(p);
  return .54*v+.31*dust(p.zxy*2.23+v*1.8)+.15*dust(p.yzx*5.31+v*3.);
}
// Deflect the cloud bands around the same large eddies at all heights.
vec3 advect(vec3 p){
  float u=dust(p*.82);
  float v=dust(p.zxy*1.59+u*.74);
  return p+vec3(.26*(v-.5),.24*(u-.5)+.092*(v-.5),.29*(.5-u));
}
vec3 weatherLight(vec3 base,vec3 n,vec3 toward,vec3 sun,float radius,float id,float pixel){
  float height=id==2.?12.:id==5.?66.:id==6.?102.:42.;
  float weight=resident(id)*(1.-smoothstep(.09,.35,pixel/height));
  if(weight<.003)return base;
  float width=id==2.?520.:id==5.?2360.:id==6.?2670.:1330.;
  // Long weather fronts interrupt the repeating microstructure, particularly
  // on the ice giants where bright convection is confined to isolated belts.
  float activity=billow(n*vec3(24.,id==2.?36.:93.,24.));
  float front=smoothstep(.27,.70,activity);
  weight*=mix(id>=7.?.12:.4,1.1,front);
  float strength=id==7.?.52:id==6.?.77:id==2.?.74:1.;
  float turbulenceScale=id==5.?1.:id==8.?.84:id==6.?.56:.49;
  float resolved=1.-smoothstep(.059,.28,pixel/height);
  float pitch=id==6.?2.82:id==5.?1.76:id==2.?1.18:2.08;
  vec3 scale=vec3(1.,pitch,1.)*(radius/width);
  float lod=fieldLod(pixel,width);
  vec3 s=normalize(sun);
  float incidence=dot(n,s);
  vec3 along=s-n*incidence;
  vec3 tint=id==2.?vec3(1.,.93,.75):id<7.?vec3(1.,.955,.861):vec3(.86,.965,1.);
  // Shear the high clouds relative to the lower deck. The shadow and
  // camera intersections are sampled in the same advected coordinates.
  float shear=windPhase(id,n.y,radius,1.)-windPhase(id,n.y,radius,.5);
  vec3 highWind=turnGround(n,shear);
  vec3 highView=turnGround(toward,shear);
  vec3 highSun=turnGround(sun,shear);
  vec3 origin=advect(n*scale);
  Field lower=fieldAt(origin,faceWeights(n),lod);
  Field low=fieldAt(origin*5.87+.64,faceWeights(n),lod+2.56);
  float bands=billow(origin*7.82)-.5;
  vec3 rgb=base*(.74+.32*lower.h+.17*low.mask+.25*bands-.26*dot(lower.slope,along));
  if(incidence>0.){
    vec3 shadow=raised(highWind,highSun,.61*height/radius);
    Field cover=fieldAt(advect(shadow*scale)*1.83+.41,faceWeights(shadow),lod+.69);
    rgb*=1.-.48*smoothstep(.35,.72,cover.h);
  }
  // Work down through the cloud tops. The weather field defines the height
  // of the updrafts; 3D density breaks them into smaller sunlit billows.
  // Cloud depth and shadow taps are in the rotating, oblate planet frame.
  float count=groundLOD.z<300.?3.:6.;
  float stepDepth=6.1/(count*max(.46,dot(n,toward)));
  float transmission=1.;
  float lightLevel=id>=7.?.63:id==2.?.38:.52;
  vec3 scatter=vec3(0.);
  for(int i=0;i<6;i++){
    if(float(i)>=count||transmission<.027)break;
    float z=1.-(float(i)+.5)*.82/count;
    vec3 hit=raised(highWind,highView,z*height/radius);
    vec3 p=advect(hit*scale),w=faceWeights(hit);
    Field top=fieldAt(p*1.83+.41,w,lod+.69);
    vec3 cells=hit*(radius/height+z)*2.26;
    float twist=dust(cells.yzx*.42);
    cells+=vec3(.62,.87,.29)*top.mask+vec3(2.3,.8,-1.68)*twist;
    float cloud=dust(cells);
    float curl=dust(cells.zxy*2.31+cloud*.94);
    float plume=dust(cells.yzx*5.57+curl*.62);
    float turbulence=.58*cloud+.26*curl+.16*plume-.5;
    float ceiling=.026+top.h*1.06+.21*(top.mask-.48)+.45*turbulence+.24*bands;
    float density=smoothstep(-.093,.195,ceiling-z);
    if(density<.008)continue;
    float shadow=dust(cells+highSun*.58);
    float light=.62+.43*z-.32*dot(top.slope,along)
                +turbulenceScale*(.81*(cloud-shadow)+.28*(curl-.5)+.25*(plume-.5))*resolved;
    vec3 vapor=mix(base,tint,lightLevel*z+.12)*clamp(light,.39,1.31);
    float opacity=1.-exp(-density*stepDepth);
    scatter+=transmission*opacity*vapor;
    transmission*=1.-opacity;
  }
  rgb=mix(rgb,rgb*transmission+scatter,.58+.42*resolved);
  // A detached translucent sheet of fine, wind-stretched ice crystals.
  vec3 high=raised(highWind,highView,1.12*height/radius);
  Field veil=fieldAt(advect(high*scale)*vec3(3.11,6.67,3.11),faceWeights(high),lod+2.14);
  float frost=smoothstep(.61,.86,veil.mask+.18*(veil.h-.5)+.13*bands);
  rgb=mix(rgb,tint,(id==8.?.51:.29)*frost);
  return mix(base,rgb,min(1.,weight*strength)*mix(.19,1.,smoothstep(.07,.42,dot(n,toward))));
}
`

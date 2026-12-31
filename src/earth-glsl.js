// The day and cloud charts are 8K equirectangular (4.9 km at the equator).
// Below that footprint, keep detail in planet / weather space and filter
// each octave by its projected size. Distances and pixel widths are in km.
export const earthShader=/*glsl*/`
vec3 earthWind(vec3 p){
  float drift=fract(clock*.00000079)+.0011*sin(p.y*27.)*sin(clock*.00052);
  return turnGround(p,drift);
}
// Drop subpixel octaves first. A low orbit sees detail overhead while
// looking through kilometres of unresolved weather close to the limb.
float earthBillow(vec3 p,float footprint){
  if(footprint>=1.)return .5;
  float v=dust(p);
  float shape=.54*(v-.5)*(1.-smoothstep(.38,1.,footprint));
  if(footprint<.45)shape+=.31*(dust(p.zxy*2.23+v*1.8)-.5)*(1.-smoothstep(.18,.45,footprint));
  if(footprint<.19)shape+=.15*(dust(p.yzx*5.31+v*3.)-.5)*(1.-smoothstep(.08,.19,footprint));
  return .5+shape;
}

// Evaluate the same weather at the two view-ray intersections and on the
// light ray. Thicker columns cast darker shadows, including over the ocean.
vec3 cloudCover(vec3 p,vec3 sun,float detail,float pixel){
  vec3 a=earthWind(p);
  float mass=globeMap(cloudMap,spherical(a)).r;
  float curl=earthBillow(a*121.,pixel*(121./6371.));
  float f=earthBillow(a*652.+curl*4.,pixel*(652./6371.));
  float light=0.;
  float erosion=0.;
  if(detail>.001){
    vec3 q=a*2130.+vec3(1.32,-1.16,.78)*f;
    float head=dust(q);
    vec3 u=q.yzx*2.63+head*1.78;
    float core=dust(u);
    float fine=1.-smoothstep(.17,.87,pixel);
    float crest=dust(u.zxy*2.28+core*1.3);
    float ridge=(core-.5)+fine*.42*(crest-.5);
    erosion=detail*(.29*(head-.5)+.20*ridge);
    light=detail*(.41*(head-dust(q+sun*.61))+.19*(core-dust(u+sun.yzx*.85))+.08*ridge);
  }
  float cover=mass*(.89+.50*curl+.77*(f-.5))+.15*(curl-.38);
  float bank=cover+erosion*smoothstep(.02,.31,cover);
  float broken=smoothstep(.45,.81,curl)*smoothstep(.58,.79,f+erosion)*detail;
  float density=smoothstep(.055+.052*detail,.84-.17*detail,bank);
  return vec3(max(.69*broken,density),f+erosion,light+.125*(mass-.5));
}

// The global map supplies colour and the coastline. Slopes, sediment and
// folds are pulled from the streamed field; do not generate mountains at sea.
vec3 landCover(vec3 g,vec3 sun,float pixel,out float ocean){
  vec2 uv=spherical(g);
  vec3 albedo=globeMap(earthDay,uv);
  float weight=rockWeight(3.,pixel)*(1.-smoothstep(.2,.32,albedo.b-albedo.r));
  float grade=1.;
  float nearby=weight*(1.-smoothstep(.93,.99,abs(g.y)));
  if(weight>.001){
    vec3 w=faceWeights(g),p=g*(6371./235.);
    Field hills=fieldAt(p,w,fieldLod(pixel,235.));
    Field folds=fieldAt(p*6.27+.41,w,fieldLod(pixel,37.48));
    vec3 slope=hills.slope+folds.slope;
    float silt=.49*(hills.mask-.5)+.46*(folds.mask-.5);
    if(pixel<.38){
      Field gravel=fieldAt(p*34.18+.18,w,fieldLod(pixel,6.88));
      float close=1.-smoothstep(.07,.38,pixel);
      slope+=.74*close*gravel.slope;
      silt+=.26*close*(gravel.mask-.5);
    }
    // A small bounded high pass restores contrast lost to map filtering.
    // Keep it away from the equirectangular poles, where meridians converge.
    vec2 texel=1./vec2(textureSize(earthDay,0));
    vec2 warp=vec2(hills.h-.5,folds.h-.5)+.61*vec2(folds.mask-.5,silt);
    vec2 shifted=uv+nearby*1.19*texel*warp;
    float lod=max(0.,log2(max(.001,pixel/(40030.*texel.x*max(.17,length(g.xz))))));
    vec3 local=textureLod(earthDay,shifted,lod).rgb;
    vec3 average=textureLod(earthDay,shifted,lod+1.5).rgb;
    albedo=mix(albedo,local+.63*clamp(local-average,-.1,.1),nearby);
    float incidence=max(0.,dot(g,sun));
    vec3 normal=normalize(g-2.23*(slope-g*dot(g,slope)));
    float light=(max(0.,dot(normal,sun))+.16)/(incidence+.16);
    float strata=silt+.43*(hills.h-.5)+.31*(folds.h-.5);
    grade=mix(1.,clamp((1.+strata)*light,.42,1.59),weight);
  }
  ocean=smoothstep(.02+nearby*.025,.109-nearby*.025,albedo.b-max(albedo.r,.95*albedo.g));
  vec3 land=albedo*vec3(.98,1.,1.04)*grade;
  vec3 water=vec3(.009,.041,.056)+albedo*vec3(.48,.54,.56);
  return mix(land,water,ocean);
}

vec3 earth(vec3 n,vec3 rd,float mu,float sunDot,float fresnel){
  vec3 g=earthRotation*n;
  vec3 sun=earthRotation*toSun;
  vec3 view=earthRotation*(-rd);
  float pixel=length(n-radial)*6371.*scenePixel()/max(.27,sqrt(mu));
  float fine=resident(3.)*(1.-smoothstep(.52,2.5,pixel));
  vec3 high=cloudCover(raised(g,view,9.2/6371.),sun,fine,pixel);
  vec3 low=cloudCover(raised(g,view,2.7/6371.),sun,fine,pixel);
  vec3 shadow=cloudCover(raised(g,sun,5.6/6371.),sun,fine,pixel);
  float ocean=0.;
  vec3 terrain=landCover(g,sun,pixel,ocean);
  float dif=max(0.,sunDot);
  float lit=smoothstep(-.10,.16,sunDot);
  float golden=exp(-abs(sunDot)*10.);
  vec3 sunTint=mix(vec3(1.,.985,.947),vec3(1.2,.62,.315),golden);
  vec3 direct=(.37+sqrt(dif)*.64)*sunTint*lit;
  vec3 bounce=vec3(.079,.122,.182)+lit*vec3(.04,.069,.092);
  float swell=earthBillow(g*406.,pixel*(406./6371.))-.5;
  float waves=(dust(g*5924.)-.5)*(1.-smoothstep(.3,1.16,pixel));
  float glint=pow(clamp(fresnel,0.,1.),49.)*(1.+fine*(.44*waves+.64*swell));
  float highlight=(.92*glint+.07*pow(1.-mu,3.))*ocean;
  terrain*=1.+ocean*fine*(.24*swell+.12*waves);
  vec3 base=terrain*(bounce+direct*(1.-shadow.x*.73));
  base+=highlight*sunTint*vec3(1.19,1.07,.94)*lit*(1.-shadow.x*.85);
  vec3 cities=globeMap(earthNight,spherical(g));
  float urban=billow(g*6420.);
  float city=smoothstep(.36,.88,urban);
  base+=vec3(1.41,.962,.68)*cities*(.24+2.8*city*city)*pow(1.-lit,2.);
  vec3 skyLight=direct+bounce*mix(vec3(1.),vec3(1.03,.79,.65),lit);
  vec3 lower=vec3(.81,.86,.91)*(.78+.39*(low.y-.5)+low.z)*skyLight;
  vec3 vapour=vec3(1.025,1.,.988)*(.88+.42*(high.y-.5)+high.z)*skyLight;
  vec3 result=mix(base,lower,.84*low.x);
  result=mix(result,vapour,.94*high.x);
  float grazing=pow(clamp(1.-mu,0.,1.),3.);
  vec3 haze=mix(vec3(.01,.076,.215),vec3(.067,.311,.681),lit);
  result=mix(result,haze+lit*vec3(.19,.143,.079),grazing*.77);
  result+=haze*(.059+grazing*.27);
  result+=vec3(.205,.32,.41)*pow(1.-mu,9.)*(.38+.78*lit);
  return result;
}

// This sky pass writes display values directly. Compress the brightest
// sunlit clouds, sunglint and atmospheric edge together before framebuffer
// clipping, preserving the colour ratios and all midtone / night values.
vec3 earthHighlights(vec3 rgb){
  float peak=max(rgb.r,max(rgb.g,rgb.b));
  if(peak<.705)return rgb;
  return rgb*((.994-.289*exp(-3.46*(peak-.705)))/peak);
}
`

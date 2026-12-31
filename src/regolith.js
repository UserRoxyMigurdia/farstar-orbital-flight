import * as T from 'three'
import {lunarDetail} from './lunar-detail.js'

// Generate one small, tileable relief sample for the last few metres.
// Packed brightness and height share the same filtered footprint. This
// keeps the granular highlights attached to the ground on camera motion.
let grainMap,grains
// Advance one small section of the same deterministic texture used by the
// synchronous path (e.g. a trial launched directly over the pad).
export function warmLunarDust(){
  if(grainMap)return true
  grains??=makeDust()
  if(!grains.next().done)return false
  grains=null
  return true
}
export function lunarDust(){
  while(!warmLunarDust()){}
  return grainMap
}
function* makeDust(){
  const size=256,mask=size-1
  const data=new Uint8Array(size*size*2),h=new Float32Array(size*size)
  let seed=740331
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<h.length;i++){
    if(i%8192===0)yield
    h[i]=.21*(rnd()-.5)+.085*(rnd()-.5)
  }
  // Some compacted fines, angular grains, and shallow pits with raised lips.
  for(let i=0;i<4800;i++){
    if(i%256===0)yield
    const x=rnd()*size,y=rnd()*size,cx=Math.round(x),cy=Math.round(y)
    const radius=.92+7*rnd()**6,depth=rnd()*.27+.13
    const pit=i%6===0,skew=rnd()-.5,squash=.69+.31*rnd()
    const limit=Math.ceil(radius*1.46)
    for(let b=-limit;b<=limit;b++)for(let a=-limit;a<=limit;a++){
      const v=(b+cy-y)/radius
      const u=((a+cx-x)/radius+skew*v)/squash
      const r=pit?Math.sqrt(u*u+v*v):Math.max(Math.abs(v),Math.abs(u),.76*Math.abs(u+v),.68*Math.abs(u-v))
      if(r>=1)continue
      const k=((cy+b&mask)*size)+(cx+a&mask)
      const feature=pit?-.68+T.MathUtils.smoothstep(r,.13,.61)-.32*T.MathUtils.smoothstep(r,.61,1):
        1-T.MathUtils.smoothstep(r,.22,1)
      h[k]+=depth*feature
    }
  }
  const byte=v=>Math.floor(T.MathUtils.clamp(.5+v,0,1)*255)
  for(let i=0;i<h.length;i++){
    if(i%8192===0)yield
    data[2*i]=byte(.94*h[i]+.23*(rnd()-.5))
    data[2*i+1]=byte(h[i])
  }
  grainMap=new T.DataTexture(data,size,size,T.RGFormat)
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping
  grainMap.generateMipmaps=true
  grainMap.magFilter=T.LinearFilter
  grainMap.minFilter=T.LinearMipmapLinearFilter
  grainMap.anisotropy=4
  grainMap.needsUpdate=true
}

// Shared by the graded basin and the streaming terrain. The high-frequency
// slopes are shaded in view space; all wavelengths are measured in metres.
export const regolithShader=lunarDetail+/*glsl*/`
      uniform sampler2D lunarDust;
      float regolithHash(vec3 p){
        p=fract(mod(p,256.)*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float grains(vec3 p){
        vec3 i=floor(p),t=fract(p); t=t*t*(3.-2.*t);
        vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
        return mix(mix(mix(regolithHash(i),regolithHash(i+x),t.x),
                       mix(regolithHash(i+y),regolithHash(i+x+y),t.x),t.y),
                   mix(mix(regolithHash(i+z),regolithHash(i+x+z),t.x),
                       mix(regolithHash(i+y+z),regolithHash(i+1.),t.x),t.y),t.z)-.5;
      }

// Blend the three projections at steep changes of latitude. Dust's phase
// repeats every 8192 m, so the local grid can rebase without shifting grit.
vec2 powder(vec3 p,vec3 w){
  vec2 grain=texture2D(lunarDust,p.xz).rg*w.y;
  if(w.x>.001)grain+=texture2D(lunarDust,p.zy).rg*w.x;
  if(w.z>.001)grain+=texture2D(lunarDust,p.yx).rg*w.z;
  return grain-.5;
}
vec3 regolith(vec3 coord,vec3 dust,out float relief,out vec3 chips){
  float pixel=max(.001,length(fwidth(dust))*.52);
  vec4 impacts=lunarDebris(coord,pixel);
  chips=impacts.xyz;
  float broad=grains(coord/2048.);
  float clods=grains(coord/512.+broad*.43);
  float stones=grains(dust/128.)*(1.-smoothstep(80.,400.,pixel));
  float coarse=0.,sand=0.,fine=0.,grit=0.;
  if(pixel<105.)coarse=grains(dust/32.)*(1.-smoothstep(15.,105.,pixel));
  if(pixel<19.)sand=grains(dust/4.)*(1.-smoothstep(2.,19.,pixel));
  if(pixel<2.)fine=grains(dust*2.)*(1.-smoothstep(.3,2.,pixel));
  if(pixel<.3)grit=grains(dust*16.)*(1.-smoothstep(.04,.3,pixel));
  float debris=.22*broad+.25*clods+.21*stones+.26*coarse+.38*sand+.45*fine+.54*grit;
  // Keep the amplitude of a slope below the pixel footprint in close-ups.
  relief=clods*32.*smoothstep(2.,20.,pixel)+stones*10.*smoothstep(.4,6.,pixel)
    +coarse*2.5*smoothstep(.1,1.,pixel)+sand*.34+fine*.039+grit*.0045;
  if(pixel<.38){
    vec3 w=pow(abs(normalize(coord)),vec3(6.));
    w/=dot(w,vec3(1.));
    vec2 dustChips=powder(dust*.0625,w)*(1.-smoothstep(.07,.38,pixel));
    vec2 shards=powder(dust*.25+vec3(.27,.17,.53),w)*(1.-smoothstep(.02,.14,pixel));
    vec2 grains2=powder(dust+vec3(.34,.86,.02),w)*(1.-smoothstep(.006,.04,pixel));
    debris+=.50*dustChips.r+.88*shards.r+1.19*grains2.r;
    relief+=.063*dustChips.g+.018*shards.g+.0054*grains2.g;
  }
  // Warm, dusty highland patches and cooler basalt fragments.
  vec3 stone=mix(vec3(.055,.064,.079),vec3(.078,.086,.105),
    clamp(.47+1.15*broad+.46*coarse+.51*clods,0.,1.));
  return stone*clamp(.97+debris+.86*impacts.w,.18,2.1);
}
`

export const rockNormals=/*glsl*/`
  #include <normal_fragment_maps>
  vec3 aRock=dFdx(-vViewPosition),bRock=dFdy(-vViewPosition);
  vec3 sx=cross(bRock,normal),sy=cross(normal,aRock);
  float area=dot(aRock,sx);
  float ax=dFdx(relief)+dot(chips,dFdx(coord))*1.27;
  float ay=dFdy(relief)+dot(chips,dFdy(coord))*1.27;
  vec3 grad=(ax*sx+ay*sy)*sign(area)/max(abs(area),1.e-9);
  normal=normalize(normal-grad/max(1.,length(grad)*.86));
`

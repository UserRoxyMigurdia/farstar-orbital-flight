import {earthMoon,frameRotation,sunDirection} from './solar.js'
import {solarUniforms,solarGLSL} from './solar-light.js'
import {makeGas} from './accretion.js'
import {entrySky,entryShader} from './entry-sky.js'
import {holeOrbit,beta,gamma,period as gatePeriod,radial as orbitOut,prograde,shadow,diskInner,diskOuter,diskAt,orbitMatrix} from './blackhole.js'
import * as T from 'three'
import {earthRadius,radial,axis,up,rate,portalRadius,gateCenter,earthExit} from './flight.js'
import {preparePlanets,planetShader} from './planets.js'
import {lensing,turbulence} from './lensing.js'
import {densityVolume} from './abyss.js'
import {beam,period} from './survey.js'
import day from '../assets/day.jpg'
import clouds from '../assets/cloud.jpg'
import night from '../assets/night.jpg'
import moon from '../assets/moon.jpg'
import stars from '../assets/stars.jpg'
import mercury from '../assets/mercury.jpg'
import venus from '../assets/venus.jpg'
import mars from '../assets/mars.jpg'
import jupiter from '../assets/jupiter.jpg'
import saturn from '../assets/saturn.jpg'
import uranus from '../assets/uranus.jpg'
import neptune from '../assets/neptune.jpg'
import rings from '../assets/rings.png'

const V=(...a)=>new T.Vector3(...a)
const sun0=V(-1.161,.046,-1).normalize()
const moon0=V(.298,.019,-1).normalize()
const skyFrag=/*glsl*/`
varying vec2 coords;
uniform sampler2D earthDay, earthNight, cloudMap, moonMap, starMap;
uniform vec3 toSun, toMoon, radial;
uniform vec3 passes[2];
uniform mat3 earthRotation, toSpace, cameraRotation;
uniform vec2 frame;
uniform float clock,moonSize;
vec2 spherical(vec3 v){
 return vec2(atan(v.z,v.x)*.15915494+.5,asin(clamp(v.y,-1.,1.))*.31830989+.5);
}
float hash(vec2 p) {
 vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 stellar(vec2 co,float count,float threshold,float scale){
 vec2 uv=co*count, id=floor(uv);
 vec2 p=fract(uv)-.12-.76*vec2(hash(id+5.3),hash(id-7.1));
 float b=hash(id),t=hash(id+4.4);
 float val=smoothstep(threshold,1.,b);
 vec3 col=mix(vec3(.61,.77,1.),vec3(1.,.86,.69),t);
 float d=dot(p,p)*scale;
 return (exp(-d)+.089*exp(-.068*d))*val*col;
}
vec3 deepStars(vec3 d);
bool occluded=false;
vec3 space(vec3 rd) {
 vec3 bg=deepStars(toSpace*rd);
 // Sunlight caught by two distant spacecraft. Unit angular directions are
 // updated in the local orbital frame; the background stars remain inertial.
 for(int i=0;i<2;i++){
   vec3 delta=rd-passes[i];
   float d2=dot(delta,delta);
   if(d2<.00024){
     float incidence=sin(clock*(i==0?.133:.085)+float(i)*2.9);
     float glint=pow(max(0.,incidence),38.);
     float radiance=(.34+.61*glint)*smoothstep(-.34,-.24,dot(normalize(radial),toSun));
     bg+=vec3(.92,.96,1.)*radiance*(exp(-d2*940000.)+.084*glint*exp(-d2*46000.));
   }
 }
 float md=dot(rd,toMoon);
 if(md>0.&&md*md>1.-moonSize*moonSize-.00001){
   vec3 p=rd*md-toMoon;
   float z=moonSize*moonSize-dot(p,p);
   float alpha=smoothstep(-.000006,.000006,z);
   vec3 n=normalize(p-rd*sqrt(max(z,0.)));
   float l=dot(n,toSun);
   float m=texture2D(moonMap,spherical(n.zxy)).r;
   vec3 moonColor=vec3(.026,.033,.044)+vec3(.1,.13,.17)*m
    +vec3(1.,.957,.88)*m*1.74*pow(max(0.,l),.52);
   bg=mix(bg,moonColor,alpha);
 }
 return bg;
}
vec3 earth(vec3 n,float mu,float sunDot,float fresnel,vec3 cloudN){
 vec3 g=earthRotation*n;
 vec3 sun=earthRotation*toSun;
 vec2 uv=spherical(g);
 // High clouds use their own shell intersection for parallax. The lower
 // cloud shadows move with the same wind and are projected toward the sun.
 vec2 wind=clock*vec2(.00000079+.00000057*sin(g.y*27.),.00000014);
 vec2 cloudUV=spherical(earthRotation*cloudN)+wind;
 vec2 offset=spherical(normalize(g+.0013*sun))-uv;
 float high=texture2D(cloudMap,cloudUV).r;
 float low=texture2D(cloudMap,uv+wind+offset/max(.18,sunDot)).r;
 float edge=high-texture2D(cloudMap,cloudUV+offset).r;
 vec3 terrain=texture2D(earthDay,uv).rgb;
 float ocean=smoothstep(.018,.085,terrain.b-terrain.r);
 terrain=mix(terrain*vec3(.93,.98,1.07),vec3(.025,.113,.215)+terrain*.44,ocean);
 // Add fine relief once a day-map texel spans several pixels. Evaluate the
 // relief on rotating ground coordinates so changing FOV only changes LOD.
 float footprint=length(n-radial)*6371.*frame.y*.00135/max(.15,mu);
 float detail=1.-smoothstep(.12,1.3,footprint);
 if(detail>0.){
   vec2 field=uv*vec2(18432.,9216.);
   float ridges=abs(noise(field)*2.-1.);
   float slope=noise(field*3.4+ridges*1.5)-.5;
   float granular=(noise(field*10.)-.5)*(1.-smoothstep(.045,.27,footprint));
   vec3 rock=vec3(.15,.146,.108)*max(0.,ridges+.4*slope-.64)*detail;
   terrain=mix(terrain*(1.+detail*(.35*slope+.26*granular))+rock,terrain,ocean);
   ocean*=1.+detail*(.41*slope+.25*granular);
 }
 vec3 cities=texture2D(earthNight,uv).rgb;
 float cirrus=texture2D(cloudMap,cloudUV*5.+.17+wind*2.).r;
 float wisps=texture2D(cloudMap,cloudUV*18.+.5-wind*5.).r;
 vec2 q=cloudUV*vec2(9800.,7200.);
 vec2 curl=vec2(noise(q*.073),noise(q*.089+.76));
 float fractal=.58*noise(q+curl*3.)+.3*noise(q*2.63+curl*8.)+.12*noise(q*6.1);
 high=clamp(high*(.38+.71*cirrus+.95*wisps+.91*fractal)+pow(cirrus,1.72)*.34,0.,1.);
 float dif=max(0.,sunDot);
 float lit=smoothstep(-.10,.16,sunDot);
 float golden=exp(-abs(sunDot)*10.);
 vec3 sunTint=mix(vec3(.98,.99,1.),vec3(1.2,.62,.315),golden);
 vec3 direct=(.56+sqrt(dif)*.8)*sunTint*lit;
 vec3 bounce=vec3(.079,.122,.182)+lit*vec3(.02,.06,.12);
 float highlight=pow(max(0.,fresnel),90.)*ocean;
 vec3 base=terrain*(bounce+direct*(1.-low*.66));
 base+=highlight*sunTint*lit*1.24;
 vec2 block=uv*vec2(41000.,23700.);
 float urban=noise(block*.36)*.42+.58*noise(block);
 float city=smoothstep(.36,.88,urban);
 base+=vec3(1.41,.962,.68)*cities*(.24+2.8*city*city)*pow(1.-lit,2.)*(1.-high*.76);
 vec3 vapour=(.89+clamp(edge,-.32,.27)+.36*(wisps-.18)+.22*(fractal-.5))*(direct+bounce);
 vec3 result=mix(base,vapour,high*.94);
 float grazing=pow(clamp(1.-mu,0.,1.),3.);
 vec3 haze=mix(vec3(.01,.076,.215),vec3(.067,.311,.681),lit);
 result=mix(result,haze*1.16+lit*vec3(.24,.215,.139),grazing*.77);
 result+=haze*(.088+grazing*.31);
 result+=vec3(.205,.32,.41)*pow(1.-mu,9.)*(.38+.78*lit);
 return result;
}
// Sample the sparse emission layer at 98–182 km. Along a given field line
// the green edge sits below the dim upper red fringe, with no surface glow.
vec3 airglow(vec3 rd,float b,float disc){
 if(b>=0.||disc<-.058)return vec3(0.);
 vec3 p=radial+rd*(-b-sqrt(max(0.,disc+.039)));
 float night=1.-smoothstep(-.157,-.026,dot(p,toSun));
 if(night<.005||abs((earthRotation*p).y)<.824)return vec3(0.);
 vec3 glow=vec3(0.);
 for(int j=0;j<16;j++){
   float h=float(j)/15.;
   float delta=disc+.031+.026*h;
   vec3 v=earthRotation*(radial+rd*(-b-sqrt(max(0.,delta))))*inversesqrt(1.031+.026*h);
   float a=atan(v.z,v.x);
   float phase=a*8.+clock*.026;
   float fold=.0075*sin(phase)+.0028*sin(a*51.+clock*.052)+.00081*sin(a*158.-clock*.096);
   float lat=abs(v.y)-.893+fold;
   float density=exp(-lat*lat*110000.)+.36*exp(-pow(abs(lat+.007)*371.,2.));
   float rays=.27+.73*noise(vec2(a*144.+clock*.19,clock*.054));
   vec3 tint=mix(vec3(.046,.68,.394),vec3(.194,.063,.124),smoothstep(.12,.87,h));
   glow+=tint*density*rays*exp(-h*1.8)*smoothstep(0.,.01,delta)*smoothstep(0.,.12,h);
 }
 return glow*night*.116;
}
vec3 earthSky(vec3 rd){
 float b=dot(radial,rd);
 float h=max(0.,dot(radial,radial)-1.);
 // The point-to-ray distance keeps the limb stable hundreds of radii out.
 vec3 impact=cross(radial,rd);
 float disc=1.-dot(impact,impact);
 float altitude=(b<0.?disc/max(.00001,sqrt(h)-b):-b-sqrt(h))*max(1.,sqrt(h)*2.7);
 float size=dot(rd,toSun);
 float r=length(rd-toSun);
 vec3 rgb;
 float visible=1.;
 if(altitude>0.){
    vec3 n=normalize(radial+rd*(-b-sqrt(max(0.,disc))));
    vec3 cloudN=normalize(radial+rd*(-b-sqrt(max(0.,disc+.00314))));
    rgb=earth(n,clamp(-dot(n,rd),0.,1.),dot(n,toSun),dot(reflect(rd,n),toSun),cloudN);
    visible=0.;occluded=true;
 }else{
    rgb=space(rd);
 }
 float lit=smoothstep(-.19,.23,dot(normalize(radial+rd*sqrt(h)),toSun));
 float above=min(0.,altitude);
 float atm=exp(above*72.);
 float rim=exp(-abs(altitude)*420.);
 vec3 skyTint=mix(vec3(.008,.093,.338),vec3(.094,.421,.97),lit);
 if(altitude<=0.)rgb=rgb*(1.-atm*.84)+skyTint*(atm+.14*exp(above*22.));
 rgb+=vec3(.31,.55,.85)*rim*(.51+.26*lit);
 rgb+=vec3(1.,.56,.23)*exp(-abs(altitude)*49.)*exp(-r*3.)*.79;
 rgb+=airglow(rd,b,disc);
 // Forward scattering and solar disk, expressed in angular units.
 vec3 local=(rd-toSun)*cameraRotation;
 float ang=atan(local.y,local.x);
 float streaks=pow(abs(cos(ang*3.+.7)),84.)*.57+pow(abs(cos(ang*5.-.8)),180.)*.3;
 vec3 glow=vec3(1.,.824,.602)*.064*exp(-r*3.7)/(r+.064)
         +vec3(1.,.635,.33)*.94*exp(-r*39.)
         +vec3(1.,.97,.92)*1.7*exp(-r*112.)
         +vec3(1.,.905,.794)*(streaks*.24*exp(-r*20.)+.051*exp(-abs(local.y)*760.-r*4.));
 glow+=vec3(2.)*(1.-smoothstep(.006,.0075,r));
 rgb+=glow*visible*smoothstep(-.345,-.323,dot(normalize(radial),toSun))*smoothstep(.6,.96,size);
 return rgb;
}
`+planetShader+solarGLSL+entryShader+lensing
// The sky pass stores compressed disk radiance in alpha before drawing
// the local hardware. Filter that signal, so the glow follows the actual
// lensed, partially obscured gas and never the outline of the shadow.
const scatterFragment=/*glsl*/`
varying vec2 coords;
uniform sampler2D source;
float halo(vec2 uv,float lod){
  vec2 delta=.57*exp2(lod)/vec2(textureSize(source,0));
  return .25*(textureLod(source,uv+delta,lod).a+textureLod(source,uv-delta,lod).a+
              textureLod(source,uv+vec2(delta.x,-delta.y),lod).a+
              textureLod(source,uv+vec2(-delta.x,delta.y),lod).a);
}
void main(){
  vec2 uv=coords*.5+.5;
  vec4 sample0=textureLod(source,uv,0.);
  vec3 image=sample0.rgb;
  float shift=log2(float(textureSize(source,0).y)/720.);
  // Filter high-frequency sampling noise at native pixel scale. Leave the
  // survey and background stars sharp where there is no gas.
  vec2 dx=vec2(.67,0.)/vec2(textureSize(source,0));
  vec2 dy=vec2(0.,.67)/vec2(textureSize(source,0));
  vec4 local=.25*(textureLod(source,uv+dx+dy,0.)+textureLod(source,uv-dx-dy,0.)+
                   textureLod(source,uv+dx-dy,0.)+textureLod(source,uv-dx+dy,0.));
  image=mix(image,local.rgb,.66*smoothstep(.01,.16,local.a+sample0.a));
  float core=textureLod(source,uv,1.6+shift).a;
  float middle=halo(uv,3.2+shift);
  float wide=halo(uv,5.4+shift);
  float haze=halo(uv,6.9+shift);
  vec3 glow=vec3(1.,.75,.57)*(.24*core+.246*middle)
           +vec3(1.,.521,.225)*(.371*wide+.28*haze);
  gl_FragColor=vec4(image+(1.-image)*glow,1.);
}
`
export async function makeSky(scene,renderer,stationTexture){
  const loader=new T.TextureLoader()
  const limit=Math.min(renderer.capabilities.maxTextureSize,matchMedia('(pointer: coarse)').matches?4096:8192)
  const grain=new T.DataTexture(turbulence(),1024,1024,T.RedFormat)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter
  grain.generateMipmaps=true;grain.needsUpdate=true
  const textures=await Promise.all([day,night,clouds,moon,stars].map(async url=>{
    const t=await loader.loadAsync(url)
    if(t.image.width>limit){
      const copy=document.createElement('canvas')
      copy.width=limit;copy.height=limit/2
      copy.getContext('2d').drawImage(t.image,0,0,copy.width,copy.height)
      t.image=copy
    }
    t.wrapS=T.RepeatWrapping
    t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    return t
  }))
  const u={moonSize:{value:.0045}}
  const solar=solarUniforms(u),entry=entrySky(u)
  const planetary=await preparePlanets(u,loader,renderer,limit,{mercury,venus,mars,jupiter,saturn,uranus,neptune,rings})
  const horizontal=V().crossVectors(beam,V(0,1,0)).normalize()
  const vertical=V().crossVectors(horizontal,beam)
  u.sight={value:new T.Matrix3().set(...horizontal,...vertical,...beam)}
  u.transitCentre={value:new T.Vector2()}
  u.stationTexture={value:stationTexture}
  u.densityMap={value:densityVolume()}
  u.gasMap={value:makeGas()}
  u.passes={value:[V(),V()]}
  for(const [k,val] of Object.entries({gatePos:V(),gateNormal:V(),gateRight:V(),gateUp:V(),orbitRadius:holeOrbit,
    holeFrame:new T.Matrix3(),orbitOut,orbitAlong:prograde,apparentCentre:shadow,diskPole:V(),
    orbitBeta:beta,orbitGamma:gamma,diskStart:diskInner,diskEnd:diskOuter,orbitTurns:0,
    probePass:0,deep:0,animation:0,gateRadius:portalRadius,phase:-1,homeward:gateCenter.clone().normalize().negate(),aperture:0,eddies:grain}))u[k]={value:val}
  ;['earthDay','earthNight','cloudMap','moonMap','starMap'].forEach((k,i)=>u[k]={value:textures[i]})
  for(const [key,v] of Object.entries({toSun:sun0.clone(),toMoon:moon0.clone(),radial:radial.clone(),earthRotation:new T.Matrix3(),toSpace:new T.Matrix3(),cameraRotation:new T.Matrix3(),frame:new T.Vector2(),clock:0})) u[key]={value:v}
  const surface=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,toneMapped:true,
    vertexShader:'varying vec2 coords;void main(){coords=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:skyFrag
  }))
  surface.frustumCulled=false
  surface.renderOrder=-1000
  scene.add(surface)
  // Write the physical depth of the aperture on top of the sky pass. Objects
  // between the viewer and the aperture stay visible, those beyond it do not.
  const mask=new T.Mesh(new T.CircleGeometry(portalRadius,192),
    new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}))
  mask.renderOrder=-999
  const forward=V(0,0,1)
  scene.add(mask)
  const m=new T.Matrix4()
  // Align the orbital ground track with a mid-latitude region of Earth.
  const mapFrame=new T.Matrix4().makeRotationFromEuler(new T.Euler(.6,.15,.25,'YXZ'))
  function draw(camera,flight,timeVisual){
    const time=flight.orbitTime
    camera.updateMatrixWorld()
    const size=Math.tan(camera.fov*Math.PI/360)
    u.frame.value.set(size*camera.aspect,size)
    u.clock.value=time
    const near=solar(flight,camera)
    planetary.update(flight,camera,near)
    entry(flight,camera)
    u.gateRadius.value=flight.aperture||1
    mask.scale.setScalar(flight.world.scale)
    u.animation.value=timeVisual
    u.orbitTurns.value=(time%gatePeriod)/gatePeriod
    u.holeFrame.value.setFromMatrix4(orbitMatrix(time,m))
    diskAt(time,u.diskPole.value)
    // The dark limb crosses the centre of the relay field 2.6 s after TX.
    const since=(flight.survey.phase+period/2-2.6)%period-period/2
    u.transitCentre.value.set(.021*since,.005*since)
    u.deep.value=flight.deep&&!flight.preview?1:0
    u.phase.value=flight.passageTime
    u.aperture.value=flight.field
    mask.position.copy(flight.gate).sub(flight.p)
    mask.visible=!flight.solar&&flight.field<.74&&flight.arrival===0
    if(flight.low)mask.quaternion.copy(flight.port.q)
    else mask.quaternion.setFromUnitVectors(forward,flight.normal)
    u.gatePos.value.copy(mask.position).sub(camera.position)
    u.gateNormal.value.copy(flight.normal)
    u.gateRight.value.crossVectors(V(0,1,0),flight.normal).normalize()
    u.gateUp.value.crossVectors(flight.normal,u.gateRight.value)
    const inbound=near?.id==='earth'&&near.blend>0
    if(inbound)u.toSun.value.copy(u.solarDisc.value).applyQuaternion(frameRotation('earth',time).invert())
    else if(flight.body==='earth')u.toSun.value.copy(u.solarDisc.value)
    else u.toSun.value.copy(sunDirection('earth',time))
    const eye=inbound?near.eye:flight.body==='earth'?flight.p.clone().add(camera.position):earthExit
    const relative=earthMoon(time).p.sub(eye)
    u.moonSize.value=Math.min(.99999,1737400/relative.length())
    u.toMoon.value.copy(relative).normalize()
    u.passes.value[0].set(-.39,.164,-1).normalize().applyAxisAngle(up,-.0116*time)
    u.passes.value[1].set(.237,-.092,-1).normalize().applyAxisAngle(axis,.0058*time)
    u.cameraRotation.value.setFromMatrix4(camera.matrixWorld)
    u.toSpace.value.setFromMatrix4(m.makeRotationFromQuaternion(frameRotation('earth',time)))
    m.makeRotationAxis(axis,rate*time)

    u.earthRotation.value.setFromMatrix4(m.premultiply(mapFrame).premultiply(new T.Matrix4().makeRotationY(.00007292*time)))
    u.radial.value.copy(radial).add(eye).multiplyScalar(1/earthRadius)
    return u.toSun.value
  }
  // A low resolution sky pass supplies the PBR materials with real local
  // reflections. Reuse a single filtered environment across hardware passes.
  const probe=new T.Scene()
  probe.add(surface.clone())
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const target=new T.WebGLRenderTarget(256,128,{depthBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType})
  target.texture.mapping=T.EquirectangularReflectionMapping
  target.texture.wrapS=T.RepeatWrapping
  let sampledBody='',sampledMap=null,sampledTime=-Infinity,sampledRadius=0
  draw.reflections=(camera,f)=>{
    // A fast plunge can fill the sky long before the timed probe update.
    // Refresh in angular increments, keeping unrelated prefetches invisible.
    const eye=f.body==='earth'?u.radial.value:f.planetary?u.livePlanet.value.eye:null
    const radius=eye?1/Math.max(1,eye.length()):0
    if(sampledBody!==f.body||sampledMap!==u.liveMap.value||Math.abs(radius-sampledRadius)>.2||
      Math.abs(sampledTime-f.orbitTime)>(f.preview?50:f.air?1:9)){
      sampledBody=f.body
      sampledMap=u.liveMap.value
      sampledRadius=radius
      sampledTime=f.orbitTime
      u.probePass.value=1
      renderer.setRenderTarget(target)
      renderer.render(probe,camera)
      renderer.setRenderTarget(null)
      u.probePass.value=0
      target.texture.needsPMREMUpdate=true
    }
    return target.texture
  }
  // Only allocate a screen-sized mip chain while looking out from the
  // black-hole orbit. The environment probe keeps the linear, unfiltered sky.
  const diskImage=new T.WebGLRenderTarget(1,1,{
    depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const skyMaterial=surface.material
  const optics=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:{source:{value:diskImage.texture}},
    vertexShader:skyMaterial.vertexShader,fragmentShader:scatterFragment
  })
  const pixels=new T.Vector2()
  draw.expose=camera=>{
    if(u.liveID.value!==9){
      surface.material=skyMaterial
      if(diskImage.width!==1)diskImage.setSize(1,1)
      return
    }
    renderer.getDrawingBufferSize(pixels)
    diskImage.setSize(pixels.x,pixels.y)
    renderer.setRenderTarget(diskImage)
    renderer.render(probe,camera)
    renderer.setRenderTarget(null)
    surface.material=optics
  }
  draw.load=planetary.load
  return draw
}

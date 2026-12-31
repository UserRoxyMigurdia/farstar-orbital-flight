import {primaryPhase} from './gate-switch.js'
import {seleneOpening} from './lunar-gate-glsl.js'
import {reflectionClock} from './gate-light.js'
import {gateSite,linkProgress} from './selene.js'
import {lunarRotation} from './lunar.js'
import {earthMoon,frameRotation,sunDirection} from './solar.js'
import {solarUniforms,solarGLSL} from './solar-light.js'
import {earthShader} from './earth-glsl.js'
import {earthLimbGLSL,weatherGLSL} from './weather-glsl.js'
import {surfaceShader} from './surface-glsl.js'
import {surfaceStream} from './surface-stream.js'
import {makeGas} from './accretion.js'
import {entrySky,entryShader} from './entry-sky.js'
import {holeOrbit,beta,gamma,period as gatePeriod,radial as orbitOut,prograde,shadow,diskInner,diskOuter,diskAt,orbitMatrix} from './blackhole.js'
import * as T from 'three'
import {earthRadius,radial,axis,up,rate,portalRadius,earthExit} from './flight.js'
import {preparePlanets,planetShader} from './planets.js'
import {worlds} from './system.js'
import {lensing,turbulence} from './lensing.js'
import {densityVolume} from './abyss.js'
import {beam,period} from './survey.js'
import day from '../assets/day.jpg'
import clouds from '../assets/cloud.jpg'
import night from '../assets/night.jpg'
import moon from '../assets/moon.jpg'
import survey from '../assets/lunaSurvey.png'
import ejecta from '../assets/lunaEjecta.png'
import {lunarOrbit,lunarMaps} from './lunar-detail.js'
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
uniform mat3 moonRotation, earthRotation, toSpace, cameraRotation;
uniform vec2 frame;
uniform float clock,moonSize;
vec2 spherical(vec3 v){
 float lon=dot(v.xz,v.xz)<1.e-14?0.:atan(v.z,v.x);
 return vec2(lon*.15915494+.5,asin(clamp(v.y,-1.,1.))*.31830989+.5);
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
`+weatherGLSL+surfaceShader+lunarOrbit+/*glsl*/`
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
   float edge=max(1.e-10,moonSize*min(.22*moonSize,scenePixel()));
   float alpha=smoothstep(-edge,edge,z);
   vec3 n=normalize(p-rd*sqrt(max(z,0.)));
   vec3 rock=moonRotation*n;
   float m=globeMap(moonMap,spherical(rock)).r;
   if(alpha>.5)occluded=true;
   vec3 moonColor=orbitalMoon(rock,moonRotation*toSun,m,moonSize);
   bg=mix(bg,moonColor,alpha);
 }
 return bg;
}
`+earthLimbGLSL+earthShader+/*glsl*/`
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
 limbElevation=(b+sqrt(h))/length(radial);
 // The point-to-ray distance keeps the limb stable hundreds of radii out.
 vec3 impact=cross(radial,rd);
 float disc=1.-dot(impact,impact);
 bool hit=b<0.&&disc>=0.;
 float size=dot(rd,toSun);
 float r=length(rd-toSun);
 vec3 rgb;
 float visible=1.;
 if(hit){
    vec3 n=normalize(radial+rd*(-b-sqrt(max(0.,disc))));
    rgb=earth(n,rd,clamp(-dot(n,rd),0.,1.),dot(n,toSun),dot(reflect(rd,n),toSun));
    visible=0.;occluded=true;
 }else{
    rgb=space(rd);
    if(occluded)visible=0.;
 }
 // Use kilometres on the tangent plane. The same thin scattering layers
 // are visible at the orbital port and from the geosynchronous elevator.
 vec4 air=vec4(0.,0.,0.,1.);
 if(b<0.&&abs(disc)<.055){
   float height=-6371.*disc/(1.+sqrt(max(0.,1.-disc)));
   vec3 normal=normalize(radial-rd*b);
   air=earthLimb(height,dot(normal,toSun),size,scenePixel()*6371.*sqrt(h));
 }
 air.rgb+=airglow(rd,b,disc);
 if(hit)rgb=earthHighlights(rgb+air.rgb);
 else rgb=rgb*air.a+earthHighlights(air.rgb);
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
  const u={primaryPhase:{value:-1},selenePhase:{value:-2},moonRotation:{value:new T.Matrix3()},moonSize:{value:.0045}}
  Object.assign(u,lunarMaps)
  // Warm both maps on the approach, well before their first visible mip.
  // A failed transfer still leaves the spherical Moon and live grid usable.
  let request,loadedAt
  function prepareMoon(){
    request??=Promise.all([survey,ejecta].map(url=>loader.loadAsync(url))).then(([field,rocks])=>{
      for(const map of [field,rocks]){
        map.flipY=false
        map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
        if(map===rocks)map.wrapS=map.wrapT=T.RepeatWrapping
        renderer.initTexture(map)
      }
      u.lunaSurvey.value=field
      u.lunaEjecta.value=rocks
      loadedAt=performance.now()
    }).catch(()=>{request=null})
  }
  const solar=solarUniforms(u),entry=entrySky(u)
  const detail=surfaceStream(u,matchMedia('(pointer: coarse)').matches?256:512)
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
    probePass:0,deep:0,animation:0,gateRadius:portalRadius,phase:-1,homeward:earthExit.clone().normalize().negate(),aperture:0,eddies:grain}))u[k]={value:val}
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
  function draw(camera,flight,timeVisual,gateState,address){
    const time=flight.orbitTime
    camera.updateMatrixWorld()
    const size=Math.tan(camera.fov*Math.PI/360)
    u.frame.value.set(size*camera.aspect,size)
    u.clock.value=time
    const near=solar(flight,camera)
    planetary.update(flight,camera,near,address)
    detail.update(flight,camera,near,timeVisual,2*size/Math.max(1,renderer.domElement.height))
    const phase=gateState?linkProgress(flight):primaryPhase(flight)
    u.selenePhase.value=gateState?phase:-2
    u.primaryPhase.value=gateState?-1:phase
    const opening=u.gateRadius.value=gateState?gateSite.opening:flight.aperture||1
    mask.scale.setScalar(opening/portalRadius*seleneOpening(phase))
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
    mask.position.copy(gateState?.p??flight.gate).sub(flight.p)
    mask.visible=!flight.solar&&flight.field<.74&&flight.arrival===0&&mask.scale.x>0
    u.gatePos.value.copy(mask.position).sub(camera.position)
    if(gateState){
      mask.quaternion.copy(gateState.q)
      u.gateNormal.value.copy(forward).applyQuaternion(gateState.q)
      u.gateRight.value.set(1,0,0).applyQuaternion(gateState.q)
      u.gateUp.value.set(0,1,0).applyQuaternion(gateState.q)
    }else{
      if(flight.low)mask.quaternion.copy(flight.port.q)
      else mask.quaternion.setFromUnitVectors(forward,flight.normal)
      u.gateNormal.value.copy(flight.normal)
      u.gateRight.value.crossVectors(V(0,1,0),flight.normal).normalize()
      u.gateUp.value.crossVectors(flight.normal,u.gateRight.value)
    }
    const inbound=near?.id==='earth'&&near.blend>0
    if(inbound)u.toSun.value.copy(u.solarDisc.value).applyQuaternion(frameRotation('earth',time).invert())
    else if(flight.body==='earth')u.toSun.value.copy(u.solarDisc.value)
    else u.toSun.value.copy(sunDirection('earth',time))
    const eye=inbound?near.eye:flight.body==='earth'?flight.p.clone().add(camera.position):earthExit
    const relative=earthMoon(time).p.sub(eye)
    // The low-altitude grid supplies the true silhouette. Lower the far
    // background shell below its valleys instead of filling them with a
    // second, perfectly smooth horizon at the mean radius.
    const distance=relative.length()
    if(distance<42000000||flight.autopilot&&flight.mark==='qianfan')prepareMoon()
    if(loadedAt!==undefined&&u.lunaDetail.value<1)
      u.lunaDetail.value=T.MathUtils.smoothstep(performance.now()-loadedAt,0,380)
    const relief=1-T.MathUtils.smoothstep(distance-1737400,6500,18000)
    u.moonSize.value=Math.min(.9999999,(1737400-5000*relief)/distance)
    u.moonRotation.value.setFromMatrix4(m.makeRotationFromQuaternion(lunarRotation(time).invert()))
    u.toMoon.value.copy(relative).normalize()
    u.passes.value[0].set(-.39,.164,-1).normalize().applyAxisAngle(up,-.0116*time)
    u.passes.value[1].set(.237,-.092,-1).normalize().applyAxisAngle(axis,.0058*time)
    u.cameraRotation.value.setFromMatrix4(camera.matrixWorld)
    u.toSpace.value.setFromMatrix4(m.makeRotationFromQuaternion(frameRotation('earth',time)))
    m.makeRotationAxis(axis,rate*time)

    u.earthRotation.value.setFromMatrix4(m.premultiply(mapFrame).premultiply(new T.Matrix4().makeRotationY(.00007292*time)))
    u.radial.value.copy(radial).add(eye).multiplyScalar(1/earthRadius)
    entry(flight,camera)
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
  const sample=reflectionClock()
  draw.reflections=(camera,f)=>{
    // A fast plunge can fill the sky long before the timed probe update.
    // Refresh in angular increments, keeping unrelated prefetches invisible.
    const eye=f.body==='earth'?u.radial.value:f.planetary?u.livePlanet.value.eye:null
    const radius=eye?1/Math.max(1,eye.length()):0
    const pass=sample(f,u.liveMap.value,u.linkMap.value,u.linkID.value,radius,
      mask.position,portalRadius*mask.scale.x)
    if(pass){
      // Project the remote sky from the ship. Camera motion and the screen
      // distortion during transfer must not rotate the hull's reflections.
      const eyeOffset=u.gatePos.value
      u.gatePos.value=mask.position
      u.aperture.value=0
      u.probePass.value=pass
      renderer.setRenderTarget(target)
      renderer.render(probe,camera)
      renderer.setRenderTarget(null)
      u.probePass.value=0
      u.aperture.value=f.field
      u.gatePos.value=eyeOffset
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
  draw.load=(id,{entry=false}={})=>{
    const ready=planetary.load(id)
    return entry?Promise.all([ready,detail.prepare(worlds[id].index)]):ready
  }
  draw.prepareMoon=prepareMoon
  draw.earthMaps={day:textures[0],night:textures[1],cloud:textures[2],stars:textures[4]}
  draw.moonMap=u.moonMap.value
  draw.detailReady=detail.ready
  return draw
}

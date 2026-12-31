import * as T from 'three'
import {catalog} from './catalog.js'
import {cityCenter,disposePart,initial,part,syncRadius,tilt} from './assembly.js'

const V=(...v)=>new T.Vector3(...v)
const vertexShader=/*glsl*/`
  varying vec2 coord;
  varying vec3 outward;
  void main(){
    coord=uv;
    outward=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const shared=/*glsl*/`
  uniform mat3 normalMatrix;
  uniform vec3 sun;
  varying vec2 coord;
  varying vec3 outward;
  vec3 sky(float mu,float light){
    float sunset=exp(-abs(light)*18.);
    vec3 tone=mix(vec3(.19,.56,1.),vec3(.95,.51,.28),sunset*.8);
    return tone*(.08+.92*smoothstep(-.18,.46,light));
  }
`
const fragmentShader=shared+/*glsl*/`
  uniform sampler2D daytime,weather,lights;
  void main(){
    vec3 n=normalize(outward);
    vec3 v=normalize(vec3(0.,0.,1.)*normalMatrix);
    float mu=clamp(dot(n,v),0.,1.);
    float light=dot(n,sun);
    float day=smoothstep(-.09,.18,light);
    float incidence=sqrt(max(0.,light));
    vec3 albedo=texture2D(daytime,coord).rgb;
    float sea=smoothstep(.018,.095,albedo.b-albedo.r);
    albedo=mix(albedo*vec3(.77,.81,.84),vec3(.009,.075,.16)+albedo*.47,sea);
    vec3 east=normalize(vec3(n.z,0.,-n.x));
    vec3 north=cross(n,east);
    vec2 polar=vec2(.15915/max(.15,length(n.xz)),.31831);
    vec2 offset=vec2(dot(sun,east),dot(sun,north))*polar*.0035/max(.24,light);
    float clouds=pow(smoothstep(.017,.83,texture2D(weather,coord).r),.77);
    float shade=smoothstep(.04,.83,texture2D(weather,coord+offset).r);
    vec3 cities=texture2D(lights,coord).rgb;
    float dusk=exp(-abs(light)*12.);
    vec3 key=mix(vec3(1.07,1.05,1.01),vec3(1.3,.65,.26),dusk)*day*(.41+.81*incidence);
    vec3 base=albedo*(vec3(.035,.065,.13)+key*(1.-shade*.53));
    float sparkle=pow(max(0.,dot(reflect(-sun,n),v)),38.);
    base+=vec3(.72,.69,.55)*sea*sparkle*day*.74;
    base+=vec3(.038,.135,.23)*day*(.36+.64*(1.-mu));
    base+=pow(max(vec3(0.),cities-.035),vec3(.88))*vec3(1.41,.96,.58)*(1.-day);
    vec3 vapor=vec3(.04,.068,.11)+key*(.87+.18*(clouds-shade));
    base=mix(base,vapor,clouds*(.37+.58*day));
    float rim=pow(1.-mu,3.6);
    vec3 tint=sky(mu,light);
    base=base/(1.+.23*base)*1.09;
    base=mix(base,tint,rim*.81);
    base+=tint*pow(1.-mu,13.)*.86;
    gl_FragColor=vec4(base,1.);
  }
`
const horizon=shared+/*glsl*/`
  void main(){
    vec3 n=normalize(outward);
    vec3 v=normalize(vec3(0.,0.,1.)*normalMatrix);
    float mu=dot(n,v);
    float altitude=1.065*sqrt(max(0.,1.-mu*mu))-1.;
    float illum=dot(normalize(n-v*mu),sun);
    float d=max(altitude,0.);
    vec3 rim=sky(mu,illum);
    vec3 glow=rim*(exp(-d*159.)*1.08+exp(-d*59.)*.29);
    gl_FragColor=vec4(glow,max(glow.r,max(glow.g,glow.b)))*(1.-smoothstep(.045,.064,d));
  }
`
async function loadMaps(maps,renderer){
  const loader=new T.TextureLoader()
  return Promise.all(['day','cloud','night'].map(async key=>{
    const texture=await loader.loadAsync(maps[key])
    texture.wrapS=T.RepeatWrapping
    texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    return texture
  }))
}
function stars(){
  let state=4103
  const random=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
  const p=[],c=[]
  for(let i=0;i<2600;i++){
    const b=.016+.56*random()**12
    p.push((random()-.5)*13,(random()-.5)*10,-19)
    c.push(b*.78,b*.91,b)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  const points=new T.Points(g,new T.PointsMaterial({vertexColors:true,size:1.1,transparent:true,opacity:.82,depthWrite:false}))
  points.renderOrder=-1
  return points
}
export async function createGlobe(canvas,maps,variants=initial){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const [day,cloud,night]=await loadMaps(maps,renderer)
  const camera=new T.OrthographicCamera(-2,2,1,-1,.05,65)
  const scene=new T.Scene(),frame=new T.Group(),system=new T.Group()
  scene.add(frame,camera)
  const sky=stars()
  camera.add(sky)
  frame.add(system)
  const sunVector=V(-.865,.49,.49).normalize().applyQuaternion(tilt.clone().invert())
  const key=new T.DirectionalLight(0xfff2d9,2.6)
  key.position.copy(sunVector).multiplyScalar(9)
  key.castShadow=true
  key.shadow.mapSize.setScalar(Math.min(2048,renderer.capabilities.maxTextureSize))
  Object.assign(key.shadow.camera,{left:-2.6,right:2.6,bottom:-2.6,top:2.6,near:.25,far:19})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00012
  key.shadow.normalBias=.001
  const fill=new T.DirectionalLight(0xafcfff,1.03)
  fill.position.set(.9,.24,-.4)
  system.add(key,key.target,fill,fill.target,new T.HemisphereLight(0xe1edff,0x687b9a,.86))
  const geometry=new T.SphereGeometry(1,192,112)
  const spin=-Math.PI*(.5+89/180)
  const uniforms={
    daytime:{value:day},weather:{value:cloud},lights:{value:night},
    sun:{value:sunVector.clone().applyAxisAngle(V(0,1,0),-spin)}
  }
  const ground=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}))
  ground.rotation.y=spin
  ground.castShadow=true
  ground.name='地球'
  const glow=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:horizon,
    side:T.BackSide,transparent:true,premultipliedAlpha:true,depthWrite:false,blending:T.AdditiveBlending}))
  glow.scale.setScalar(1.065)
  ground.add(glow)
  system.add(ground)
  let entries=[],distant=false,width=0,height=0,current='home'
  function install(ids,refreshPort=false){
    const previous=new Map(entries.map(item=>[item.id,item]))
    const next=[]
    for(const id of ids){
      const spec=catalog[id]
      if(previous.has(id)&&!(refreshPort&&spec.family===0)){
        next.push(previous.get(id))
        previous.delete(id)
        continue
      }
      const item=part(spec,distant)
      if(spec.family===0||spec.family===2){
        item.object.rotation.y=.15
        item.pin.applyAxisAngle(V(0,1,0),.15)
      }
      next.push({...item,id})
      system.add(item.object)
    }
    for(const item of previous.values())disposePart(item.object)
    entries=next
    renderer.shadowMap.needsUpdate=true
  }
  install(variants)
  const tall=()=>height>width*1.14
  function project(){
    const portrait=tall()
    const pair=current==='pair'
    let minH,minW
    frame.position.set(0,0,0)
    frame.quaternion.identity()
    if(pair){
      // Orbit around the actual midpoint. No mesh moves relative to Earth and
      // the exact same objects go into the GLB regardless of the viewpoint.
      const stacked=height>width
      system.position.copy(cityCenter).negate()
      frame.quaternion.copy(tilt)
      if(stacked)frame.rotateOnWorldAxis(V(0,0,1),-.41)
      else frame.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(.55,1.18,.68,'ZXY')))
      frame.position.y=stacked?0:.02
      minW=stacked?1.16:2.26
      minH=stacked?2.31:1.15
    }else{
      system.position.set(distant?(syncRadius+.04)*.5:portrait?.44:.32,0,0)
      if(current==='home'){
        frame.quaternion.copy(tilt)
        if(distant)frame.rotateOnWorldAxis(V(0,0,1),.14)
      }else if(current==='pole')frame.rotation.x=Math.PI/2
      if(portrait)frame.rotateOnWorldAxis(V(0,0,1),(current==='home'?(distant?.25:.39):0)-1.4)
      minW=distant?(portrait?4.55:11.05):(portrait?3.98:4.86)
      const compactHeight={home:3.05,pole:3.95,edge:3.42}
      minH=distant?(portrait?11.75:5.45):(portrait?5.13:compactHeight[current])
    }
    // Reserve space for the lower camera controls on short screens. At the
    // default pose the yard and the asteroid sit just above this strip.
    const availableHeight=height-Math.min(height*.25,Math.max(0,805-height),103)
    const unit=Math.max(minW/width,minH/availableHeight)
    camera.right=width*unit/2;camera.left=-camera.right
    camera.top=height*unit/2;camera.bottom=-camera.top
    camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate=true
  }
  function resize(w,h,dpr=1){
    if(!w||!h)return
    width=w;height=h
    const f=Math.min(dpr,2400/Math.max(w,h))
    renderer.setSize(Math.round(w*f),Math.round(h*f),false)
    project()
  }
  function preset(view='home',wide=false){
    if(wide!==distant){
      distant=wide
      install(entries.map(e=>e.id),true)
    }
    current=view
    camera.zoom=1
    camera.position.set(0,0,15)
    camera.up.set(0,1,0)
    camera.lookAt(0,0,0)
    if(width)project()
  }
  function draw(){
    sky.scale.set(camera.right/5.6/camera.zoom,camera.top/4.5/camera.zoom,1)
    renderer.render(scene,camera)
  }
  function pin(id){
    const entry=entries.find(e=>e.id===id)
    if(!entry&&id!==-1)return null
    const v=(entry?entry.pin.clone():V()).applyMatrix4(system.matrixWorld)
    const dir=camera.getWorldDirection(V())
    const delta=v.clone().sub(ground.getWorldPosition(V()))
    const depth=entry?delta.dot(dir):0
    if(depth>0&&delta.addScaledVector(dir,-depth).lengthSq()<1)return null
    v.project(camera)
    return {x:(1+v.x)*width/2,y:(1-v.y)*height/2}
  }
  const rays=new T.Raycaster()
  function pick(x,y){
    rays.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera)
    // The solid globe occludes facilities on its far side. Click through
    // the faint atmospheric halo, but never through the planet itself.
    const nearest=rays.intersectObjects([ground,...entries.map(e=>e.object)],true)
      .find(hit=>hit.object!==glow)
    if(!nearest||nearest.object===ground)return
    let target=nearest.object
    while(target.parent!==system)target=target.parent
    return entries.find(item=>item.object===target)?.id
  }
  // The scene file uses an ordinary day texture with cloud cover so that it
  // works in other viewers. The live view handles city lights and scattering.
  async function exportGLB(){
    const {GLTFExporter}=await import('three/examples/jsm/exporters/GLTFExporter.js')
    const mapCanvas=document.createElement('canvas')
    mapCanvas.width=2048;mapCanvas.height=1024
    const ctx=mapCanvas.getContext('2d')
    ctx.drawImage(day.image,0,0,2048,1024)
    ctx.globalCompositeOperation='screen';ctx.globalAlpha=.88
    ctx.drawImage(cloud.image,0,0,2048,1024)
    const map=new T.CanvasTexture(mapCanvas)
    map.colorSpace=T.SRGBColorSpace
    map.userData.mimeType='image/jpeg'
    const planet=new T.Mesh(geometry,new T.MeshStandardMaterial({map,roughness:1}))
    planet.name='地球'
    planet.rotation.copy(ground.rotation)
    const whole=new T.Group()
    whole.name='远星 · 地球轨道全景'
    const codes=entries.map(e=>catalog[e.id].code)
    whole.userData={codes,portOrbit:distant?'Synchronous radius':'Shortened display distance',
      note:'Illustrative structure sizes. Longest bounding box dimension 0.30 m.',
      credit:'Earth Day Map + Earth Clouds, resized and blended. © Solar System Scope, https://www.solarsystemscope.com/textures/ CC BY 4.0 https://creativecommons.org/licenses/by/4.0/'}
    whole.add(planet,...entries.map(e=>e.object.clone()))
    whole.quaternion.copy(tilt)
    const bounds=new T.Box3().setFromObject(whole,true)
    const scale=.3/Math.max(...bounds.getSize(V()).toArray())
    whole.scale.setScalar(scale)
    whole.position.copy(bounds.getCenter(V())).multiplyScalar(-scale)
    try{
      return await new GLTFExporter().parseAsync(whole,{binary:true})
    }finally{
      planet.material.dispose()
      map.dispose()
    }
  }
  preset()
  return {camera,draw,install,pin,pick,preset,resize,exportGLB}
}

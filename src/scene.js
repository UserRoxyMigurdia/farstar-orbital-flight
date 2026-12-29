import * as T from 'three'
import { makeStation,makeGate } from './hardware.js'
import { spacecraft } from './transport.js'
import { makeSky } from './sky.js'
import { up,stationFrame,earthExit } from './flight.js'
import {relay,wreck} from './survey.js'
import {makeRelay} from './relay.js'
import {makeDerelict} from './derelict.js'
import {worlds,sunDirection} from './system.js'
import {makeOrbiter} from './orbiters.js'
import {gateFittings} from './gateworks.js'
const V=(...a)=>new T.Vector3(...a)
function environment(deep=false,world=null){
  const w=world?256:512,h=w/2,pixels=new Float32Array(w*h*4)
  const sun=world?.sun||V(-1.161,.046,-1).normalize()
  const hue=world?new T.Color(world.tint):null
  for(let y=0;y<h;y++){
    const v=(y/h-.5)*Math.PI
    for(let x=0;x<w;x++){
      const u=(x/w-.5)*Math.PI*2
      const d=V(Math.cos(u)*Math.cos(v),Math.sin(v),Math.sin(u)*Math.cos(v))
      const b=d.dot(up),nd=d.dot(sun)
      const belt=Math.exp(-Math.abs(b+.32)*12),att=Math.exp((nd-1)*8)
      const day=.55+.45*nd
      let c=b<-.33?V(.24,.475,.8).multiplyScalar(day):V(.094,.135,.21)
      c.addScaledVector(V(.56,.99,1.5),belt*day)
      c.addScaledVector(V(3.25,2.35,1.22),att)
      c.addScaledVector(V(.34,.51,.84),Math.max(0,d.y*.8+d.z*.3)**3)
      if(world){
        const r=world.eq/(world.eq+world.height)
        const cosAngle=-d.dot(world.up)
        const limb=cosAngle-Math.sqrt(1-r*r)
        const flux=(.66+.29*nd)*T.MathUtils.smoothstep(limb,-.03,.04)+.26*Math.exp(-Math.abs(limb)*21)
        c.set(.031,.039,.054)
        c.addScaledVector(V(hue.r,hue.g,hue.b),flux*1.75)
        c.addScaledVector(V(2.,1.88,1.68),Math.exp((nd-1)*24))
      }
      if(deep){
        const plane=Math.abs(d.y-.14*d.x+.106*d.z)
        const alignment=Math.max(0,-.17*d.x-.986*d.z)
        const arc=Math.exp(-Math.abs(alignment-.976)*100)
        c.set(.084,.072,.077)
        c.addScaledVector(V(1.92,.86,.29),Math.exp(-plane*11)*alignment*alignment*2.4+arc)
        c.addScaledVector(V(.38,.51,.66),Math.max(0,d.y+.18*d.z)**3)
      }
      const i=(y*w+x)*4
      pixels[i]=c.x;pixels[i+1]=c.y;pixels[i+2]=c.z;pixels[i+3]=1
    }
  }
  const texture=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType)
  texture.mapping=T.EquirectangularReflectionMapping
  texture.needsUpdate=true
  return texture
}
// Separate light frusta preserve metre-scale occlusion even a kilometre away.
// The three passes share a depth buffer and the same physical viewing camera.
function installation(model,radius,pixels,centerZ,inspection=false){
  const scene=new T.Scene()
  const key=new T.DirectionalLight()
  key.castShadow=true
  const s=key.shadow
  s.mapSize.set(pixels,pixels)
  const c=s.camera
  Object.assign(c,{left:-radius,right:radius,top:radius,bottom:-radius,near:1,far:radius*2.6})
  c.updateProjectionMatrix()
  s.normalBias=radius/pixels*1.75
  s.bias=-.22/pixels
  s.radius=1.36
  const planet=new T.HemisphereLight(0x818997,0xc4d8ea,.24)
  const rim=new T.DirectionalLight()
  rim.position.set(-.92,-1,.78)
  // Warm return from the disk (or cooler reflected Earth light) catches
  // the inner lips of the coils. Intensity falls off with distance squared.
  const spill=model.name==='Transit'?new T.PointLight(0xffc18b,6850,390):null
  if(spill){
    spill.position.set(-29,-2,0)
    model.add(spill)
  }
  // Close objects catch the cool approach light at the nose of 07.
  if(inspection)scene.add(new T.PointLight(0xe6efff,1530,88))
  scene.add(model,key,key.target,planet,rim)
  return (renderer,camera,sun,env,deep)=>{
    key.target.position.copy(model.position)
    key.target.position.z+=centerZ
    key.position.copy(sun.position).setLength(radius*1.3).add(key.target.position)
    key.color.copy(sun.color)
    key.intensity=sun.intensity
    if(spill)spill.color.setHex(deep?0x96c3ff:0xffc18b)
    scene.environment=env
    scene.environmentIntensity=deep?.35:.45
    rim.color.setHex(deep?0xffbb80:0xc6daeb)
    rim.intensity=deep?.19:.58
    renderer.render(scene,camera)
  }
}
export async function createWorld(canvas,flight){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,logarithmicDepthBuffer:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.19
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const camera=new T.PerspectiveCamera(50,1,.18,18000)
  const scene=new T.Scene()
  const compact=matchMedia('(pointer: coarse)').matches
  const size=compact?704:1280
  const stationMap=new T.WebGLRenderTarget(size,size,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const load=makeSky(scene,renderer,stationMap.texture)
  const earthLight=environment(),diskLight=environment(true)
  scene.environment=earthLight
  scene.environmentIntensity=.79
  const sun=new T.DirectionalLight(0xffe5c4,8.46)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-11,right:11,bottom:-11,top:11,near:.5,far:75})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.016
  sun.shadow.bias=-.00019
  const reflected=new T.DirectionalLight(0xdbe8f7,.69)
  reflected.position.set(3,6,2)
  const bounce=new T.HemisphereLight(0xe8f3ff,0x77adff,.28)
  scene.add(sun,sun.target,bounce,reflected)
  const craft=spacecraft(),station=makeStation(),gate=makeGate()
  const dressGate=gateFittings(gate)
  const beacon=makeRelay(),lost=makeDerelict(craft)
  const renderBeacon=installation(beacon,16,1024,0,true)
  const renderLost=installation(lost,16,1024,0,true)
  const portalCamera=new T.PerspectiveCamera(2*Math.atan(.68)*180/Math.PI,1,.5,18000)
  portalCamera.lookAt(earthExit.clone().negate())
  const probeSun=new T.DirectionalLight(0xffe5c4)
  const renderStation=installation(station,462,compact?1536:3072,-stationFrame.depth+22)
  const renderGate=installation(gate,338,compact?1024:2048,0)
  scene.add(craft)
  const sky=await load
  const ports=new Map()
  function port(w){
    if(!ports.has(w.id)){
      const satellite=makeOrbiter(w)
      ports.set(w.id,{satellite,env:w.id==='earth'?earthLight:environment(false,w),
        render:installation(satellite,w.span*.69,compact?768:1280,0,true)})
    }
    return ports.get(w.id)
  }
  function renderOrbiter(w,origin,eye,light){
    const item=port(w)
    item.satellite.position.copy(w.site).sub(origin)
    item.satellite.animate(flight.orbitTime,w===flight.world&&flight.link>0)
    item.render(renderer,eye,light,item.env,false)
  }
  const view={yaw:.312,pitch:0,zoom:1,first:false,limb:false,drag:false,optics:false}
  let framing=0,prior=0,limbProgress=0
  const pick=new T.Raycaster()
  const plane=new T.Plane()
  function pointsAtGate(x,y){
    if(flight.arrival>.4)return false
    pick.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    plane.setFromNormalAndCoplanarPoint(flight.normal,gate.position)
    const hit=pick.ray.intersectPlane(plane,V())
    return !!hit&&hit.distanceTo(gate.position)<flight.aperture*1.26
  }
  function pickContact(x,y){
    if(flight.arrival||flight.jumping)return 0
    pick.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    if(!flight.deep){
      const target=flight.world.site.clone().sub(flight.p)
      return pick.ray.distanceToPoint(target)<Math.max(flight.world.span*.53,camera.position.distanceTo(target)*.019)?'probe':0
    }
    for(const [model,id] of [[beacon,1],[lost,3]]){
      const d=camera.position.distanceTo(model.position)
      if(pick.ray.distanceToPoint(model.position)<Math.max(12,d*.022))return id
    }
    return 0
  }
  let scale=1
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(Math.max(1.36,devicePixelRatio),1.9,Math.sqrt(3630000/(innerWidth*innerHeight)))*scale)
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize()
  window.addEventListener('resize',resize)
  const target=V(),camRotation=new T.Quaternion(),orbit=new T.Quaternion(), screen=V()
  const {smoothstep,lerp}=T.MathUtils
  const horizonMatrix=new T.Matrix4(),horizonQ=new T.Quaternion()
  const nadir=V(),toward=V(),zenith=V(),origin=V()
  // An independent tracking camera can sight along a limb while 07 coasts.
  // The planet retains its physical angular diameter at the current altitude.
  function horizon(f,time){
    const w=f.world
    nadir.copy(w.radial).add(f.p).negate()
    const angle=Math.asin(w.eq*1000/nadir.length())
    nadir.normalize()
    const azimuth=[-.09,.19,.13,-.19,-.211,.045,-.19,.23][w.index-1]
    toward.set(-.304,-.188,-.934).normalize().projectOnPlane(nadir).normalize()
      .applyAxisAngle(nadir,azimuth+.139*Math.sin(time*.033))
    const altitude=angle-(w.index>=5?.158:.205)+.032*Math.sin(time*.044)
    toward.multiplyScalar(Math.sin(altitude)).addScaledVector(nadir,Math.cos(altitude))
    zenith.copy(nadir).negate().projectOnPlane(toward).normalize()
    zenith.applyAxisAngle(toward,w.id==='saturn'?-.36:-.171-.085*Math.sin(.023*time))
    horizonMatrix.lookAt(origin,toward,zenith)
    horizonQ.setFromRotationMatrix(horizonMatrix)
  }
  const sweep=new T.PointLight(0xb2d8ff,0,32)
  craft.add(sweep)
  const daylight=new T.Color(0xffe5c4),amber=new T.Color(0xffbb7c)
  const lights=[new T.DirectionalLight(),new T.DirectionalLight()]
  // Camera gain compresses the range of irradiances. Eclipse geometry is
  // evaluated before exposure, so reflected light remains on the dark side.
  function illuminate(out,w,seconds){
    if(w.id==='hole'){
      out.position.set(-.69,.28,-.94).normalize()
      out.color.copy(amber)
      out.intensity=6.4*(1+.018*Math.sin(seconds*.66)+.012*Math.sin(seconds*.932+.8))
      return
    }
    out.position.copy(sunDirection(w,flight.orbitTime))
    const limb=-Math.sqrt(1-(w.eq*1000/w.distance)**2)
    const day=smoothstep(w.up.dot(out.position),limb-.009,limb+.009)
    out.intensity=8.46*Math.pow(w.au,-.285)*day
    out.color.setHex(w.id==='earth'?0xffe5c4:0xfff4de)
  }
  function draw(time){
    const f=flight
    const elapsed=Math.max(0,time-prior)
    prior=time
    const t=f.passageTime
    const travel=smoothstep(t,-.56,.66)*(1-smoothstep(t,4.46,5.69))
    const gulf=smoothstep(t,.14,1.78)*(1-smoothstep(t,4.18,5.45))
    const spring=Math.exp(-(((t-5.29)/.19)**2))
    const sweepPower=Math.exp(-(((t-.09)/.245)**2))
    const approach=t<0?1:smoothstep(t,4.44,4.97)
    framing=T.MathUtils.damp(framing,f.jumping?1:0,(t<0?3.2:6.4)*approach,elapsed)
    const source=f.arrival?worlds[f.departure.body]:f.world
    const destination=f.arrival?f.world:worlds[f.destination]
    const region=lerp(Number(source.id==='hole'),Number(f.deep),smoothstep(t,1.18,4.36))
    station.position.copy(f.p).negate()
    gate.position.copy(f.gate).sub(f.p)
    gate.quaternion.setFromUnitVectors(V(0,0,1),f.normal)
    const trailing=f.departure&&t>=0&&t<.68
    const gateWorld=trailing?source:f.world
    dressGate(gateWorld)
    gate.scale.setScalar(gateWorld.scale)
    if(trailing){
      const d=f.departure
      gate.position.copy(d.center).addScaledVector(d.motion,-t).applyQuaternion(f.q)
      gate.position.addScaledVector(V(0,0,1).applyQuaternion(f.q),540*t*t)
      gate.quaternion.copy(f.q).multiply(d.rotation)
    }
    craft.quaternion.copy(f.q)
    craft.visible=!view.first
    const narrow=T.MathUtils.smoothstep(camera.aspect,.35,1.32)
    if(f.deep||view.first||f.jumping||f.arrival)view.limb=false
    limbProgress=f.deep||view.first?0:T.MathUtils.clamp(limbProgress+elapsed*(view.limb?.49:-1.15),0,1)
    const limbMix=smoothstep(limbProgress,0,1)
    const giant=f.planetary&&f.world.index>=5
    const vista=f.planetary&&!view.first?smoothstep(t,4.71,5.64)+(t<0?1:0):0
    const overviewScale=vista*(1.-framing)*(f.world.index>=5?1:.59)
    const pitch=view.first?0:lerp(lerp(.153+.038*narrow,.118,region),.088,framing)
    const bias=view.first?0:lerp(lerp(.059+lerp(.077,.129,region)*narrow,.212,gulf)+overviewScale*.068,.115,limbMix)
    // Keep both destinations in frame on tall displays, without changing the
    // calibrated angular scale of the forward docking camera.
    const overview=!view.first&&view.yaw!==0
    const factor=overview?lerp(Math.max(1,1.112/camera.aspect),1,Math.max(region,vista*.59)):1
    const widen=1+(view.first?0:.316*travel-.043*spring)
    const inspecting=view.first&&(f.survey.hold||f.observing)
    const optics=inspecting&&f.survey.locked
    // The magnetometer booms have a larger vertical envelope than the bus.
    const spanFit=f.observing?(f.body==='jupiter'?1.29:f.body==='uranus'?1.22:1):1
    const fit=inspecting?Math.max(spanFit,(f.survey.id===3?1.55:f.observing?1.36:1.12)/camera.aspect):1
    const standard=lerp(factor*widen*Math.tan(25*Math.PI/180),lerp(.49,giant?.265:.357,narrow),limbMix)
    const focal=optics ? .146*Math.max(1,.88/camera.aspect) : inspecting?Math.min(1.65,standard*fit):standard
    const fov=2*Math.atan(focal)*180/Math.PI
    view.optics=optics
    view.focal=innerHeight*.5/focal
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    const distance=lerp(Math.max(25,32/camera.aspect)/factor*(1+.24*travel+1.33*gulf+.88*overviewScale),
      Math.max(giant?151:86,66/camera.aspect),limbMix)*view.zoom
    const floatBy=view.first||view.drag?0:.0025
    const offset=lerp(.094*(1-narrow),.047+.095*(1-narrow),region)*(view.first||view.yaw===0?0:1)
    const bank=view.first?0:.131*travel*Math.sin(1.12*t-.26)
    orbit.setFromEuler(new T.Euler(-pitch+(view.first?0:view.pitch)+floatBy*(Math.sin(.38*time)+2*spring),
      (view.first?0:view.yaw-offset)*(1-.84*framing)+floatBy*Math.sin(.29*time)+gulf*.37,bank,'YXZ'))
    camRotation.setFromEuler(new T.Euler(f.pitch,f.yaw,f.roll*.28,'YXZ')).multiply(orbit)
    if(limbMix>0){
      horizon(f,time)
      camRotation.slerp(horizonQ,limbMix)
    }
    camera.quaternion.copy(camRotation)
    if(inspecting&&!optics){
      // Frame the damaged wing and clear the lower instruments in portrait.
      if(!f.observing)camera.rotateY(-.074*(1-narrow))
      camera.rotateX(-.17*(1-narrow))
    }
    if(view.first)camera.position.set(0,0,-6.68).applyQuaternion(f.q)
    else camera.position.set(0,Math.sin(bias)*distance,Math.cos(bias)*distance).applyQuaternion(camRotation)
    sky(camera,f,time)
    const mix=smoothstep(t,.35,4.24)
    illuminate(lights[0],source,time)
    illuminate(lights[1],f.world,time)
    sun.position.copy(lights[0].position).lerp(lights[1].position,mix).setLength(36)
    const dim=1-.985*smoothstep(t,.48,1.08)*(1-smoothstep(t,4.47,5.24))
    const limb=Math.exp(-(((t-2.79)/.42)**2))
    sun.intensity=lerp(lights[0].intensity,lights[1].intensity,mix)*dim+limb*3.9
    sun.color.copy(lights[0].color).lerp(lights[1].color,mix)
    const lightWorld=mix<.5?source:f.world
    const nearPlanet=lightWorld.id!=='earth'&&lightWorld.id!=='hole'
    reflected.color.setHex(nearPlanet?lightWorld.tint:f.deep?0xffdfc3:0xdbe8f7)
    if(nearPlanet)reflected.position.copy(lightWorld.up).negate()
    else reflected.position.set(3,6,2)
    reflected.intensity=(lerp(nearPlanet?1.9:.69,.47,region)+travel*.68)*dim+spring*1.52
    scene.environment=lightWorld.id==='hole'?diskLight:port(lightWorld).env
    scene.environmentIntensity=lerp(nearPlanet?.96:.79,.91,region)*(1-.85*sweepPower)*dim+.072*gulf
    bounce.intensity=(nearPlanet?.38:.28)*dim
    bounce.groundColor.setHex(nearPlanet?lightWorld.tint:f.deep?0xb05225:0x77adff)
    sweep.position.set(-4.8+2.8*t,4.4,(t-.018)*36)
    sweep.intensity=335*sweepPower
    craft.animate(time,f.burn,f.spin)
    const remoteView=destination.id!=='hole'&&(f.arrival>0||
      gate.position.clone().sub(camera.position).dot(camera.getWorldDirection(V()))>-f.aperture)
    if(f.body==='earth'||destination.id==='earth')station.animate(f.orbitTime)
    if(remoteView){
      const home=destination.id==='earth'
      const emerge=f.arrival?smoothstep(t,4.43,5.72):0
      const eye=home?earthExit.clone().setLength(2300):destination.exit.clone().multiplyScalar(.51)
      if(f.arrival)eye.lerp(f.p.clone().add(camera.position),emerge)
      portalCamera.lookAt(home?earthExit.clone().negate():V(0,0,-1))
      illuminate(probeSun,destination,time)
      renderer.setRenderTarget(stationMap)
      renderer.setClearAlpha(0)
      if(home){
        station.position.copy(eye).negate()
        renderStation(renderer,portalCamera,probeSun,earthLight,false)
      }else renderOrbiter(destination,eye,portalCamera,probeSun)
      renderer.setRenderTarget(null)
      renderer.setClearAlpha(1)
      station.position.copy(f.p).negate()
    }
    gate.animate(time,trailing||f.jumping?.64:f.field,gateWorld)
    renderer.render(scene,camera)
    renderer.autoClear=false
    if(f.body==='earth'&&!f.arrival)renderStation(renderer,camera,sun,scene.environment,false)
    if(!f.deep&&!f.arrival)renderOrbiter(f.world,f.p,camera,sun)
    if(!f.arrival||t>5.65||trailing)renderGate(renderer,camera,sun,scene.environment,gateWorld.id==='hole')
    if(f.deep&&!f.arrival){
      const s=f.survey
      beacon.position.copy(relay).sub(f.p)
      lost.position.copy(wreck).sub(f.p)
      beacon.animate(s.elapsed,s.pointing,s.tx,s.rx)
      lost.animate(s.elapsed)
      renderBeacon(renderer,camera,sun,diskLight,true)
      renderLost(renderer,camera,sun,diskLight,true)
    }
    renderer.autoClear=true
    const aim=f.target.clone().sub(f.p)
    target.copy(aim).sub(camera.position).applyQuaternion(camRotation.clone().invert())
    screen.copy(aim).project(camera)
    return {x:(1+screen.x)*innerWidth/2,y:(1-screen.y)*innerHeight/2,behind:target.z>=0,
      size:camera.projectionMatrix.elements[5]*innerHeight*.5/Math.max(.1,-target.z+86),raw:target}
  }
  return {draw,view,renderer,load:sky.load,pointsAtGate,pickContact,reset(){framing=prior=limbProgress=0;Object.assign(view,{yaw:.312,pitch:0,zoom:1,first:false,limb:false,drag:false,optics:false})},
    reduce(){if(scale>.78){scale-=.14;resize()}}}
}

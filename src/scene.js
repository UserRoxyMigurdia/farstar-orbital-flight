import {makeLunarGate} from './lunar-gate-mesh.js'
import {primaryPhase,primaryAddress,primaryLow} from './gate-switch.js'
import {seleneOpening} from './lunar-gate-glsl.js'
import {gateBlackout} from './gate-light.js'
import {seleneNear,gateSite,remoteAddress,linkProgress,seleneExit} from './selene.js'
import {makeBeacons} from './beacons.js'
import {makeLifeboat} from './lifeboat.js'
import {flightFeel} from './flight-feel.js'
import {pilotDistance} from './deck-layout.js'
import {cabinModel} from './cabin-model.js'
import {polarAxis} from './cruise.js'
import {makeFracture} from './fracture.js'
import {makeShedding} from './shedding.js'
import {cloudDepth} from './entry-sky.js'
import {entryCamera,entryEffects} from './entry-fx.js'
import {AU,sunDirection,frameRotation,earthMoon} from './solar.js'
import {makeRingMesh} from './ring-mesh.js'
import * as T from 'three'
import { makeStation,makeGate } from './hardware.js'
import { makeSky } from './sky.js'
import {diskAt,shadow,radial,prograde,phaseAt} from './blackhole.js'
import { Flight,up,stationFrame,earthExit } from './flight.js'
import {relay,wreck} from './survey.js'
import {aimVector} from './instruments.js'
import {makeRelay} from './relay.js'
import {makeDerelict} from './derelict.js'
import {worlds,gateFactor} from './system.js'
import {buildHull} from './fleet-models.js'
import {AssetCache,modelResources,detailedProbe} from './residency.js'
import {distantOrbiter,makeOrbiter} from './orbiters.js'
import {gateFittings} from './gateworks.js'
import {facility,facilityState,facilityVisible} from './earthworks.js'
import {lunarSurface} from './lunar-surface.js'
import {createEVA} from './eva-scene.js'
import {landingGear} from './landing-gear.js'
import {gravityDoor} from './eva-lift.js'
import {nearMoon,lunarState,luna,cameraClearance} from './lunar.js'
import {makeFacilities} from './facility-mesh.js'
const V=(...a)=>new T.Vector3(...a)
// Static, low-cost stand-in used only for distant scenes beyond an aperture.
function environment(world=null){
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
  key.castShadow=pixels>0
  const s=key.shadow
  pixels=Math.max(1,pixels)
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
  const spill=model.name==='Transit'?new T.PointLight(0xffc18b,6850*gateFactor**2,390*gateFactor):null
  if(spill){
    spill.position.set(-29,-2,0)
    model.add(spill)
  }
  // Close objects catch the cool approach light at the nose of 07.
  if(inspection)scene.add(new T.PointLight(0xe6efff,1530,88))
  scene.add(model,key,key.target,planet,rim)
  const render=(renderer,camera,sun,env,deep,shadowScale=1)=>{
    // Distant structures are uniformly scaled about the eye. Keep their
    // shadow texels registered to the same physical area on the hull.
    if(key.castShadow&&c.zoom!==1/shadowScale){
      c.zoom=1/shadowScale
      c.updateProjectionMatrix()
      s.normalBias=radius*shadowScale/pixels*1.75
      s.bias=-.22*shadowScale/pixels
    }
    key.target.position.copy(model.position)
    key.target.position.z+=centerZ
    key.position.copy(sun.position).setLength(radius*1.3).add(key.target.position)
    key.color.copy(sun.color)
    key.intensity=sun.intensity
    if(spill)spill.color.setHex(deep?0x96c3ff:0xffc18b)
    scene.environment=env
    if(sun.probeRotation)scene.environmentRotation.setFromQuaternion(sun.probeRotation)
    scene.environmentIntensity=(deep?1.22:2.14)*(sun.probeGain??1)
    // Soft interreflection from sunlit hulls and service lighting.
    planet.intensity=deep?.12:.38+.039*sun.intensity
    rim.color.setHex(deep?0xffa259:0x9bcaff)
    if(deep)rim.position.copy(shadow).addScaledVector(prograde,.52)
    else rim.position.copy(sun.reflection||up).negate().addScaledVector(V(0,0,1),.67)
    rim.intensity=deep?.26:.102*sun.intensity
    renderer.render(scene,camera)
  }
  render.dispose=()=>{scene.environment=null;s.dispose();scene.clear()}
  return render
}
export async function createWorld(canvas,flight){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,logarithmicDepthBuffer:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.19
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const camera=new T.PerspectiveCamera(50,1,.18,18000)
  const feel=flightFeel(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const scene=new T.Scene()
  const compact=matchMedia('(pointer: coarse)').matches
  const size=compact?704:1280
  const stationMap=new T.WebGLRenderTarget(size,size,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const load=makeSky(scene,renderer,stationMap.texture)
  const earthLight=environment()
  scene.environment=earthLight
  scene.environmentIntensity=.79
  const sun=new T.DirectionalLight(0xffe5c4,8.46)
  sun.probeRotation=new T.Quaternion()
  const entryFrame=new T.Quaternion(),poleOfLight=V()
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-13,right:13,bottom:-13,top:13,near:.5,far:75})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.016
  sun.shadow.bias=-.00019
  const reflected=new T.DirectionalLight(0xdbe8f7,.69)
  reflected.position.set(3,6,2)
  const bounce=new T.HemisphereLight(0xe8f3ff,0x77adff,.28)
  // Inspection and zoom move the camera only. The hull shares the local
  // sun, planetary bounce and environment with the rest of the scene.
  scene.add(sun,sun.target,bounce,reflected)
  const craft=new T.Group()
  const landing=landingGear(craft)
  const transfer=gravityDoor(craft)
  const retain=modelResources()
  const ships=new AssetCache(2,id=>{
    const model=buildHull(id)
    return {model,dispose:retain(model)}
  })
  let mounted
  const fracture=makeFracture(scene)
  const shedding=makeShedding(scene)
  const plasma=entryEffects(scene,compact)
  const renderIce=makeRingMesh(scene,compact)
  let lunarGate,drawLunarGate,lunarVisible=false
  const station=makeStation(),gate=makeGate()
  const dressGate=gateFittings(gate)
  // The permanent structures share surface maps and finishes with vessels.
  retain(station);retain(gate)
  let contacts,lifeboat,salvage,signals
  function deepContacts(){
    const beacon=makeRelay(),lost=makeDerelict(buildHull('transport'))
    const renderBeacon=installation(beacon,16,1024,0,true)
    const renderLost=installation(lost,16,1024,0,true)
    const releaseBeacon=retain(beacon),releaseLost=retain(lost)
    return {beacon,lost,renderBeacon,renderLost,dispose(){
      releaseBeacon();releaseLost();renderBeacon.dispose();renderLost.dispose()
    }}
  }
  const portalCamera=new T.PerspectiveCamera(2*Math.atan(.68)*180/Math.PI,1,.5,18000)
  portalCamera.lookAt(earthExit.clone().negate())
  const probeSun=new T.DirectionalLight(0xffe5c4)
  const renderStation=installation(station,462,compact?1536:3072,-stationFrame.depth+22)
  const renderGate=installation(gate,338*gateFactor,compact?1024:2048,0)
  const facilities=makeFacilities(installation,retain,compact,buildHull)
  scene.add(craft)
  const sky=await load
  const regolith=lunarSurface(scene,compact,sky.moonMap)
  const ports=new AssetCache(2,w=>{
    let env,detail=false
    const levels=new Map()
    return {
      draw(origin,eye,light){
        const position=w.site.clone().sub(origin)
        const focal=(eye===camera?canvas.height:size)*eye.projectionMatrix.elements[5]*.5
        detail=detailedProbe(w.span,position.distanceTo(eye.position),focal,detail)
        if(!levels.has(detail)){
          const satellite=detail?makeOrbiter(w):distantOrbiter(w)
          const pixels=detail?(compact?768:1280):0
          const render=installation(satellite,w.span*.69,pixels,0,detail)
          levels.set(detail,{satellite,render,release:retain(satellite)})
        }
        const {satellite,render}=levels.get(detail)
        satellite.position.copy(position)
        if(eye===camera&&flight.impact?.kind==='contactImpact')recoil(satellite)
        satellite.animate(flight.orbitTime,w===flight.world&&flight.link>0)
        if(eye!==camera)env??=w.id==='earth'?earthLight:environment(w)
        render(renderer,eye,light,eye===camera?scene.environment:env,false)
      },
      dispose(){
        for(const {render,release} of levels.values()){release();render.dispose()}
        if(env&&env!==earthLight)env.dispose()
      }
    }
  })
  function recoil(model){
    const hit=flight.impact
    if(hit?.recoil)model.position.addScaledVector(hit.recoil,flight.wreckTime*hit.rate)
  }
  const preview=Object.assign(new Flight(),{body:'hole',destination:'earth',preview:true,p:V()})
  const previewView={yaw:0,pitch:0,zoom:1,limb:true}
  const defaultView=()=>({apron:0,headYaw:0,headPitch:0,headLook:false,follow:false,yaw:flight.variant?.yaw??flight.explorer?.yaw??(flight.heavy?.72:flight.keel?.475:.312),pitch:0,zoom:1,first:false,limb:false,drag:false,optics:false})
  const liveView=defaultView()
  let cockpit,eva
  liveView.cabinLight=true
  function cabinControl(x,y){
    if(!liveView.first||liveView.headLook||liveView.optics||flight.arrival||flight.impact)return ''
    return cockpit?.pickControl(x,y)||''
  }
  let framing=0,prior=0,limbProgress=0
  const pick=new T.Raycaster()
  const plane=new T.Plane()
  function pointsAtGate(x,y){
    if(flight.solar||flight.arrival>.4)return false
    pick.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    plane.setFromNormalAndCoplanarPoint(flight.normal,gate.position)
    const hit=pick.ray.intersectPlane(plane,V())
    return !!hit&&hit.distanceTo(gate.position)<flight.aperture*1.26
  }
  function pickContact(x,y){
    if(flight.solar||flight.arrival)return 0
    pick.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    if(!flight.deep){
      const target=flight.world.site.clone().sub(flight.p)
      if(pick.ray.distanceToPoint(target)<Math.max(flight.world.span*.53,camera.position.distanceTo(target)*.019))return 'probe'
      if(!flight.planetary&&pick.ray.distanceToPoint(station.position)<Math.max(30,camera.position.distanceTo(station.position)*.04))return 'port'
      if(flight.body!=='earth')return 0
      if(lunarVisible){
        plane.setFromNormalAndCoplanarPoint(V(0,0,1).applyQuaternion(lunarGate.quaternion),lunarGate.position)
        const point=pick.ray.intersectPlane(plane,V())
        if(point&&point.distanceTo(lunarGate.position)<gateSite.span*.5)return 'selene'
      }
      const hit=facilities.pick(pick)
      if(hit)return hit
      const centre=earthMoon(flight.orbitTime).p.sub(flight.p)
      const tolerance=Math.max(luna.radius,centre.distanceTo(camera.position)*.009)
      if(!flight.landed&&pick.ray.distanceToPoint(centre)<tolerance&&
        facilityVisible(flight,'moon',camera.position))return 'moon'
      return 0
    }
    if(!contacts)return 0
    for(const [model,id] of [[contacts.beacon,1],[contacts.lost,3]]){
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
  const trackQ=new T.Quaternion(),trackV=V(),trackR=V()
  // Keep the rotating ground in view during high angular-rate flybys.
  function groundPass(f){
    if(f.deep||f.solar||f.air||f.arrival||f.mark!=='world'||f.course!==f.body)return 0
    const w=f.world,r=trackR.copy(f.p).add(w.radial),distance=r.length()
    const ratio=w.eq*1000/distance
    if(ratio<.24)return 0
    const spin=polarAxis(w,f.orbitTime).multiplyScalar(-2*Math.PI/(86400*w.day)).add(w.omega)
    trackV.crossVectors(spin,r).add(f.v).projectOnPlane(r)
    const sweep=trackV.length()/Math.max(1,distance-w.eq*1000)
    const amount=smoothstep(ratio,.24,.82)*smoothstep(sweep,.006,.11)
    if(amount>0){
      const angle=Math.asin(Math.min(1,ratio))-.095
      r.normalize()
      trackV.setLength(Math.sin(angle)).addScaledVector(r,-Math.cos(angle))
      horizonMatrix.lookAt(origin,trackV,r)
      trackQ.setFromRotationMatrix(horizonMatrix)
    }
    return amount
  }
  // An independent tracking camera can sight along a limb while 07 coasts.
  // The planet retains its physical angular diameter at the current altitude.
  function horizon(f,time,site,field){
    const w=f.world
    if(f.mark==='moon'){
      toward.copy(f.target).sub(f.p).normalize()
      const inertial=frameRotation(f.body,f.orbitTime).invert()
      zenith.set(0,1,0).applyQuaternion(inertial)
      if(Math.abs(zenith.dot(toward))>.995)zenith.set(1,0,0).applyQuaternion(inertial)
      horizonMatrix.lookAt(origin,toward,zenith)
      horizonQ.setFromRotationMatrix(horizonMatrix)
      horizonQ.multiply(new T.Quaternion().setFromEuler(new T.Euler(-.21*field,.15*field,0)))
      return
    }
    if(site){
      const {p,q}=facilityState(site.id,f.orbitTime)
      toward.copy(p).sub(f.p)
      if(site.lunar){
        // Transition from the pad to the main assembly bay. At touchdown
        // the pad is directly below us, an ill-defined look-at direction.
        const blend=1-smoothstep(toward.length(),900,16000)
        toward.addScaledVector(V(0,610,-2900).applyQuaternion(q),blend)
      }
      zenith.set(0,1,0).applyQuaternion(q)
      horizonMatrix.lookAt(origin,toward,zenith)
      horizonQ.setFromRotationMatrix(horizonMatrix)
      // Leave room for the chase ship below the projected hull. On narrow
      // screens the target sits higher and uses the full width of the shot.
      const wide=smoothstep(camera.aspect,.67,1.33)
      const dip=site.id==='chawan'?.132:site.id==='qianfan'?.097:.021
      const pitch=lerp(-.194,-dip,smoothstep(camera.aspect,.46,.95))
      horizonQ.multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,.086*wide,0)))
      return
    }
    if(f.mark==='world'||facility(f.mark)||f.solar){
      toward.copy(f.target).sub(f.p).normalize()
      // Keep the body in the shot on approach, then move the sight
      // smoothly towards its true limb as it fills the field of view.
      const basis=frameRotation(f.body,f.orbitTime).invert()
      zenith.set(0,1,0).applyQuaternion(basis)
      if(Math.abs(zenith.dot(toward))>.98)zenith.set(1,0,0).applyQuaternion(basis)
      zenith.projectOnPlane(toward).normalize()
      const size=Math.asin(Math.min(1,f.courseWorld.eq*1000/Math.max(1,f.distance)))
      const near=smoothstep(size,.035,.72)
      const offset=lerp(Math.min(.293,.257*camera.aspect),size-.042,near)
      const tilt=lerp(-.43,.88,near)
      const slope=V().crossVectors(toward,zenith).multiplyScalar(Math.cos(tilt)).addScaledVector(zenith,Math.sin(tilt))
      toward.multiplyScalar(Math.cos(offset)).addScaledVector(slope,Math.sin(offset))
      horizonMatrix.lookAt(origin,toward,zenith)
      horizonQ.setFromRotationMatrix(horizonMatrix)
      return
    }
    nadir.copy(w.radial).add(f.p).negate()
    const angle=Math.asin(Math.min(1,w.eq*1000/nadir.length()))
    nadir.normalize()
    if(f.mark==='ring'){
      // Keep Saturn to one side and the actual ring horizon in frame.
      // Changes only the exterior observation camera, never the vessel.
      const n=polarAxis(w,f.orbitTime)
      const latitude=-Math.asin(nadir.dot(n))
      const crossing=1-smoothstep(latitude,-.013,.23)
      const azimuth=f.low&&!f.trial?.64+.105*Math.tanh(latitude*2.3e6):-.45-.13*Math.sin(Math.PI*crossing)
      toward.copy(nadir).projectOnPlane(n).normalize().applyAxisAngle(n,azimuth)
      const pitch=f.low?.034+.205*Math.tanh(latitude*1.46e6):.12+.85*latitude
      toward.addScaledVector(n,-pitch).normalize()
      zenith.copy(n).projectOnPlane(toward).normalize().applyAxisAngle(toward,-.17+.35*crossing)
      horizonMatrix.lookAt(origin,toward,zenith)
      horizonQ.setFromRotationMatrix(horizonMatrix)
      return
    }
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
  const diskNormal=V(),hotLimb=V()
  const lights=[new T.DirectionalLight(),new T.DirectionalLight()]
  // Camera gain compresses the range of irradiances. Eclipse geometry is
  // evaluated before exposure, so reflected light remains on the dark side.
  function illuminate(out,w,seconds){
    if(w.id==='sun'){
      out.position.copy(flight.p).negate().normalize()
      out.color.setHex(0xfff4de)
      out.intensity=8.46*Math.pow(Math.max(.08,flight.p.length()/AU),-.285)
      return
    }
    if(w.id==='hole'){
      // One shadow map approximates the brightest approaching arc. The
      // extended source and its multiple images are in the radiance probe.
      diskAt(seconds,diskNormal)
      hotLimb.crossVectors(radial,diskNormal).normalize()
      const tilt=radial.dot(diskNormal)
      out.position.copy(shadow).addScaledVector(hotLimb,.63).addScaledVector(diskNormal,-tilt*.86).normalize()
      out.color.setHex(0xffcc94)
      out.intensity=3.1+8.4*Math.abs(tilt)
      return
    }
    out.reflection=w.up
    out.position.copy(sunDirection(w.id,seconds))
    // A long transfer can put the hull in shadow despite a sunlit gate.
    const position=w===flight.world?w.radial.clone().add(flight.p):w.radial.clone()
    const limb=-Math.sqrt(Math.max(0,1-(w.eq*1000/position.length())**2))
    const day=smoothstep(position.normalize().dot(out.position),limb-.009,limb+.009)
    out.intensity=8.46*Math.pow(w.au,-.285)*day
    out.color.setHex(w.id==='earth'?0xffe5c4:0xfff4de)
  }
  let followed=false,autoMoonCamera=false
  function draw(time,forecast=null,hangar=null,walk=null){
    const projecting=forecast!==null
    const f=projecting?preview:hangar?Object.assign(Object.create(flight),{hull:hangar.hull}):flight
    const outside=!!(walk?.outside&&f.landed)
    const view=projecting?previewView:hangar?{yaw:hangar.yaw,pitch:f.variant?(innerHeight>innerWidth?.055:-.185):-.11,zoom:1}:
      walk||f.unattended?{...liveView,first:true,optics:false,headYaw:walk?.yaw??0,headPitch:walk?.pitch??0}:liveView
    if(projecting)time=f.orbitTime=forecast
    const elapsed=projecting?0:Math.max(0,time-prior)
    if(!projecting)prior=time
    const t=f.passageTime
    const travel=smoothstep(t,-.56,.66)*(1-smoothstep(t,4.46,5.69))
    const gulf=smoothstep(t,.14,1.78)*(1-smoothstep(t,4.18,5.45))
    const spring=Math.exp(-(((t-5.29)/.19)**2))
    const sweepPower=Math.exp(-(((t-.09)/.245)**2))
    const approach=t<0?1:smoothstep(t,4.44,4.97)
    framing=T.MathUtils.damp(framing,f.field,(t<0?3.2:6.4)*approach,elapsed)
    const source=f.arrival?worlds[f.departure.body]:f.world
    const event=seleneNear(f,4000000)
    const lunar=event&&facilityVisible(f,'selene',null,event.p)?event:null
    const address=lunar?remoteAddress(f):null
    const destination=f.arrival?f.world:worlds[address??primaryAddress(f)]
    const region=lerp(Number(source.id==='hole'),Number(f.deep),smoothstep(t,1.18,4.36))
    station.position.copy(f.p).negate()
    gate.position.copy(f.gate).sub(f.p)
    if(f.low)gate.quaternion.copy(f.port.q)
    else gate.quaternion.setFromUnitVectors(V(0,0,1),f.normal)
    const trailing=f.departure&&t>=0&&t<.68
    const gateWorld=trailing?source:f.world
    if(!f.solar)dressGate(gateWorld)
    gate.scale.setScalar(gateWorld.scale)
    if(trailing){
      const d=f.departure
      gate.position.copy(d.center).addScaledVector(d.motion,-t).applyQuaternion(f.q)
      gate.position.addScaledVector(V(0,0,1).applyQuaternion(f.q),540*t*t)
      gate.quaternion.copy(f.q).multiply(d.rotation)
    }
    const fromSelene=trailing&&f.departure.selene
    lunarVisible=!!lunar
    if(lunar||fromSelene){
      if(!lunarGate){
        lunarGate=makeLunarGate()
        retain(lunarGate)
        drawLunarGate=installation(lunarGate,3400,compact?1024:2048,0)
      }
      if(lunar){
        lunarGate.position.copy(lunar.p).sub(f.p)
        lunarGate.quaternion.copy(lunar.q)
      }else{
        lunarGate.position.copy(gate.position)
        lunarGate.quaternion.copy(gate.quaternion)
      }
      lunarGate.animate(time,lunar?linkProgress(f):-1,fromSelene?.64:f.field)
    }
    craft.quaternion.copy(f.q)
    craft.visible=outside||!view.first&&!projecting
    const narrow=T.MathUtils.smoothstep(camera.aspect,.35,1.32)
    // Enter the long-lens observer once when tracking starts. V and C
    // remain manual overrides and a cockpit pilot keeps the cockpit.
    if(!projecting&&!hangar&&!walk){
      const tracking=f.mark==='moon'&&f.aligning
      if(tracking!==followed){
        if(!tracking&&autoMoonCamera&&!f.autopilot)view.limb=false
        autoMoonCamera=tracking&&!view.limb&&!view.first&&!view.follow&&!view.drag
        if(autoMoonCamera)view.limb=true
        followed=tracking
      }
    }
    if(view.first||f.arrival)view.limb=false
    const gateCam=f.deep&&view.limb
    const wide=f.deep&&!view.follow&&!view.first&&!gateCam
    const establishing=wide?(f.arrival?smoothstep(t,4.78,5.77):1):0
    if(!projecting)limbProgress=f.deep||view.first?0:T.MathUtils.clamp(limbProgress+elapsed*(view.limb?.49:-1.15),0,1)
    const watching=f.mark==='ring'
    if(f.trial&&!f.started)limbProgress=view.limb?1:0
    const limbMix=projecting?0:smoothstep(limbProgress,0,1)
    const site=limbMix>0&&f.body==='earth'&&facility(f.mark)
    const pass=limbMix>0?groundPass(f):0
    const giant=f.planetary&&f.world.index>=5
    const vista=f.planetary&&!view.first?smoothstep(t,4.71,5.64)+(t<0?1:0):0
    const overviewScale=(watching?.18:vista)*(1.-framing)*(f.world.index>=5?1:.59)
    const pitch=view.first?0:lerp(lerp(.153+.038*narrow,.118,region),.088,framing)
    const spread=f.sail?(hangar?1:f.rig.spread):0
    const correction=f.hull==='tower'?.214:f.hull==='halo'?.06:f.hull==='cargo'?.066:spread*.074
    const bias=view.first?0:-correction*(1-limbMix)+(f.modern&&view.yaw&&!view.follow?.115*(1-narrow)*(1-limbMix):0)+lerp(lerp(.059+lerp(.077,.129,region)*narrow,.212,gulf)+overviewScale*.068,watching?.058:.115,limbMix)
    // Keep both destinations in frame on tall displays, without changing the
    // calibrated angular scale of the forward docking camera.
    const overview=!view.first&&view.yaw!==0
    const factor=overview?lerp(Math.max(1,1.112/camera.aspect),1,Math.max(region,vista*.59)):1
    const widen=1+(view.first?0:.316*travel-.043*spring)
    const optics=view.first&&view.optics
    const seated=view.first&&!optics&&!f.impact&&!outside
    const moonView=f.mark==='moon'&&limbMix>0
    const moonField=moonView?T.MathUtils.clamp(2.2*luna.radius/f.distance,.084,.62)*Math.max(1,.86/camera.aspect):0
    const field=moonView?moonField:site?Math.max(.407,.431/camera.aspect):watching?Math.max(.591,.53/camera.aspect):lerp(.49,giant?.265:.357,narrow)
    const standard=lerp(factor*widen*Math.tan(25*Math.PI/180),field,limbMix)
    const angularScale=Math.max(1,(gateCam?1.18:.94)/camera.aspect)
    const focal=f.air&&view.limb?.44:gateCam?.62*angularScale:optics?.146*Math.max(1,.88/camera.aspect):
      outside?Math.max(.575,.42/camera.aspect):walk?.732:seated?.606:lerp(standard,.549*angularScale,establishing)*(1+.14*pass*limbMix)
    const fov=2*Math.atan(focal)*180/Math.PI
    view.focal=innerHeight*.5/focal
    // Keep the yard, rolling terrain and hull in the same logarithmic depth
    // range. Scaling the yard alone causes distant ridges to show through it.
    const moon=!projecting&&!hangar&&nearMoon(f)?lunarState(f):null
    const far=lunar?4100000:moon?900000:18000
    if(camera.fov!==fov||camera.far!==far){camera.fov=fov;camera.far=far;camera.updateProjectionMatrix()}
    const inspect=f.sail?64+spread*(hangar?76:f.explorer.view-64):f.variant?.view??f.explorer?.view
    const nearDistance=inspect??(f.heavy?73:f.keel?36:f.fast?24:25)
    const tallDistance=inspect??(f.heavy?74:f.keel?30:f.fast?19:32)
    const distant=watching?(inspect??(f.heavy?78:f.keel?37:28)):
      Math.max(inspect?inspect*1.56:f.heavy?104:giant?151:86,(inspect??(f.heavy?78:66))/camera.aspect)
    const distance=lerp(Math.max(nearDistance,tallDistance/camera.aspect)/factor*(1+.24*travel+1.33*gulf+.88*overviewScale),
      distant,limbMix)*view.zoom
    const floatBy=view.first||view.drag?0:.0025
    const offset=lerp(f.sail||f.hull==='halo'?-.041*(1-narrow):.094*(1-narrow),.047+.095*(1-narrow),region)*(view.first||view.yaw===0?0:1)
    const bank=view.first?0:.131*travel*Math.sin(1.12*t-.26)
    orbit.setFromEuler(new T.Euler(-pitch+(view.first?0:view.pitch)+floatBy*(Math.sin(.38*time)+2*spring),
      (view.first?0:view.yaw-offset)*(1-.84*framing)+floatBy*Math.sin(.29*time)+gulf*.37,bank,'YXZ'))
    if(seated)orbit.setFromEuler(new T.Euler(view.headPitch,view.headYaw,0,'YXZ'))
    if(walk?.frame)orbit.premultiply(walk.frame)
    if(f.modern||seated)camRotation.copy(f.q).multiply(orbit)
    else camRotation.setFromEuler(new T.Euler(f.pitch,f.yaw,view.first?f.roll:f.roll*.28,'YXZ')).multiply(orbit)
    // As the approach ends, frame the whole parked hull down to the pad.
    // The tower's mass centre sits far above the middle of its silhouette.
    const park=site?.lunar&&f.variant?.hover&&moon?1-smoothstep(moon.height,90,1250):0
    if(limbMix>0){
      horizon(f,time,site,field)
      if(pass>0)horizonQ.slerp(trackQ,pass)
      if(park){
        orbit.setFromEuler(new T.Euler(-.15,f.hull==='tower'?-1.17:-.61,0,'YXZ'))
        horizonQ.slerp(orbit.premultiply(f.q),park)
      }
      camRotation.slerp(horizonQ,limbMix)
    }
    // Overview cameras rotate with the gate, independent of spacecraft
    // attitude. Only the nose optics are used for calibrated observations.
    if(wide){
      horizonQ.setFromEuler(new T.Euler(-.154+view.pitch,.074+view.yaw-.312,0,'YXZ'))
      camRotation.slerp(horizonQ,establishing)
    }
    // Close-up with parallax around the gate aperture. The diagram
    // shows the orbital radius independently of this virtual camera.
    const phase=phaseAt(f.orbitTime)
    const az=Math.cos(phase),el=Math.sin(phase)
    if(gateCam)camRotation.setFromEuler(new T.Euler(-.04+.216*el,.075-.202*az,-.053,'YXZ'))
    camera.quaternion.copy(camRotation)
    if(gateCam){
      // Leave the enlarged rim clear of the scrubber at both poles.
      // Narrow screens need less horizontal travel at quadrature.
      const depth=(803+55*az+180*el*el)*gateFactor/2
      const swing=.26+.19*T.MathUtils.smoothstep(camera.aspect,1.18,1.6)
      camera.position.set(-swing*az,.044-.235*el-.06*el*el,1).multiplyScalar(depth)
        .applyQuaternion(camRotation).add(gate.position)
    }
    else if(hangar){
      const portrait=innerWidth<700&&innerHeight>innerWidth
      const profile=f.hull==='tower'?(portrait?.81:.86):f.variant&&portrait?.96:portrait?1.18:1
      const d=(inspect?inspect*profile:f.heavy?78:f.keel?36:f.fast?27:34)*Math.max(1,1.1/camera.aspect)/factor
      const offset=f.hull==='tower'?-16*f.variant.scale:f.hull==='cargo'?6:0
      camera.position.set(portrait?0:d*focal*camera.aspect*.31,(portrait?-d*focal*.395:0)+offset,d).applyQuaternion(camRotation)
    }
    else if(view.first)camera.position.set(0,0,-pilotDistance(f)).applyQuaternion(f.q)
    else camera.position.set(watching?(f.low&&!f.trial?.222:-.222)*narrow*distance*limbMix:
        (f.fast&&overview&&!view.follow&&!wide&&!f.arrival?.123*distance*narrow*(1.-limbMix):0),lerp(Math.sin(bias)*distance,10.1*view.zoom,establishing),
      lerp(Math.cos(bias)*distance,(inspect??(f.heavy?76:37))*view.zoom,establishing)).applyQuaternion(camRotation)
    if(moonView&&!view.first&&!hangar){
      const arm=nearDistance*1.03*view.zoom/Math.min(field,field*camera.aspect)
      const boom=V(.42*field*camera.aspect,.31*field,1)
      camera.position.lerp(boom.multiplyScalar(arm).applyQuaternion(camRotation),limbMix)
    }
    if(site&&!view.first&&!hangar){
      const d=(inspect??nearDistance)*lerp(2.15,2.62,narrow)*view.zoom
      const boom=V(.54*Math.min(1.05,field*camera.aspect),lerp(.28,.326,narrow)*field,1)
      boom.multiplyScalar(d)
      if(park){
        const {length,hover,keel}=f.variant
        const tower=f.hull==='tower',top=tower?length-keel:keel
        const screenHeight=lerp(.30,.58,smoothstep(camera.aspect,.51,1.1))
        const span=Math.max((top+hover)/screenHeight,length*(tower?.81:1)/(.79*camera.aspect))
        const range=.5*span*view.zoom/field
        const y=.5*(top-hover)+lerp(.04,-.11,narrow)*range*field
        boom.lerp(V(0,y,range),park)
      }
      camera.position.lerp(boom.applyQuaternion(camRotation),limbMix)
      if(site.id==='shuangque'&&f.distance<850){
        // Look across the seal instead of aiming down the bore. This also
        // keeps the tower's trailing radiator in view during final approach.
        const k=limbMix*(1-smoothstep(f.distance,410,850))
        const r=Math.max(82,nearDistance*.97)*view.zoom
        const look=V(0,f.hull==='tower'?-23:0,-f.dockMin*.64).applyQuaternion(f.q)
        const side=V(.95,.25,.43).setLength(r).applyQuaternion(f.q).add(look)
        camera.position.lerp(side,k)
        horizonMatrix.lookAt(side,look,V(0,1,0).applyQuaternion(f.q))
        horizonQ.setFromRotationMatrix(horizonMatrix)
        camRotation.slerp(horizonQ,k)
        camera.quaternion.copy(camRotation)
      }
    }
    // A first look across the parked fleet. Keep the active launch circle
    // in the foreground, then ease back to the ship as it lifts off.
    if(view.apron&&!walk&&!hangar&&!projecting&&moon&&!view.first){
      if(!f.landed||view.limb||view.follow)view.apron=Math.max(0,view.apron-elapsed*.86)
      const mix=smoothstep(view.apron,0,1)
      const scale=Math.max(1,.78/camera.aspect)
      const eye=V(26,113,206).multiplyScalar(view.zoom*scale)
      const focus=V(0,38,-131)
      const {q}=moon.pose
      eye.sub(moon.local).applyQuaternion(q)
      focus.sub(moon.local).applyQuaternion(q)
      horizonMatrix.lookAt(eye,focus,moon.up)
      camera.quaternion.slerp(horizonQ.setFromRotationMatrix(horizonMatrix),mix)
      camRotation.copy(camera.quaternion)
      camera.position.lerp(eye,mix)
    }
    if(outside)eva??=createEVA(craft)
    eva?.update(f,outside?walk:null,camera)
    if(outside)camRotation.copy(camera.quaternion)
    else if(walk)camera.position.add(V().copy(walk.eye).applyQuaternion(f.q))
    if(view.follow&&!f.impact&&f.job?.pod&&f.job.phase===2){
      // Move the chase camera clear of the engines so the pilot can watch
      // the lines spool in. This camera only tracks after physical attachment.
      const q=f.q,r=f.contactRadius,delta=f.job.pod.clone().sub(f.p)
      const mix=smoothstep(f.time-f.job.attached,0,2.4)
      const up=V(0,1,0).applyQuaternion(q)
      const side=V().crossVectors(delta,up).normalize()
      const d=Math.max(2.6*r,delta.length())
      const wide=smoothstep(camera.aspect,.78,1.42)
      const eye=delta.clone().multiplyScalar(lerp(-.69,-.44,wide))
        .addScaledVector(side,lerp(.17,.73,wide)*d*view.zoom)
        .addScaledVector(up,lerp(.72,.27,wide)*d)
      const target=delta.multiplyScalar(lerp(.35,.43,wide))
      camera.position.lerp(eye,mix)
      horizonMatrix.lookAt(eye,target,up)
      horizonQ.setFromRotationMatrix(horizonMatrix)
      camera.quaternion.slerp(horizonQ,mix)
      camRotation.copy(camera.quaternion)
    }
    const motion=feel.state
    if(!projecting&&!hangar&&!walk&&!optics&&!f.impact&&!f.arrival){
      const gain=seated?1:view.follow?.38:.19
      camera.rotateX(motion.pitch*gain)
      camera.rotateY(motion.yaw*gain)
      camera.rotateZ(motion.roll*gain)
      camRotation.copy(camera.quaternion)
    }
    const cloud=cloudDepth(f.air)
    if(f.air&&!hangar&&!projecting){
      if(view.limb)entryCamera(f,camera,view.zoom,cloud)
      const ring=f.shed.length?Math.exp(-5*(f.time-f.shed.at(-1).time)):0
      const shake=.003*Math.min(f.air.load,1)+.00068*f.air.glow+.0022*ring+.0016*cloud
      camera.rotateX(shake*(.6*Math.sin(time*42)+.4*Math.sin(time*113)))
      camera.rotateY(shake*Math.sin(time*58))
      camRotation.copy(camera.quaternion)
    }
    regolith(moon,outside?camera.position:null)
    landing(f,moon)
    transfer.update(f,moon,outside?walk:null)
    if(moon&&!view.first){
      const gap=cameraClearance(moon,camera.position)
      if(gap<2)camera.position.addScaledVector(moon.up,2-gap)
    }
    const ship=ships.get(projecting?flight.hull:f.hull).model
    if(mounted!==ship){
      mounted?.removeFromParent()
      craft.add(ship)
      mounted=ship
    }
    if(!projecting){
      if(f.explorer)ship.animate(time,f.burn,f.spin,spread)
      else ship.animate(time,f.burn,f.modern?f.helm.torque:f.spin,f.cruise,f.helm.preparing,f.helm.progress,
        moon&&f.variant?.hover&&(f.landed||f.capturing)?1:0)
    }
    shedding(f,ship,camera,view.first)
    if(fracture(f,ship,camera,f.wreckTime||0)){
      craft.visible=false
      camRotation.copy(camera.quaternion)
    }
    plasma(f,camera,view.first&&!f.impact,time,cloud)
    sky(camera,f,time,lunar,address)
    // Physics changes frames at t=0. The camera still sees the entrance
    // until the throat closes, so transport the lighting by the same
    // rotation as the ship, including a backwards passage through a gate.
    const mix=smoothstep(t,gateBlackout,4.08)
    const entering=f.arrival&&t<gateBlackout
    entryFrame.identity()
    if(f.arrival&&f.departure.orientation)
      entryFrame.copy(f.departure.orientation).invert().premultiply(f.q)
    if(entering)sun.probeRotation.copy(entryFrame)
    else sun.probeRotation.identity()
    scene.environmentRotation.setFromQuaternion(sun.probeRotation)
    const localLight=sky.reflections(camera,f)
    illuminate(lights[0],source,f.orbitTime)
    lights[0].position.applyQuaternion(entryFrame)
    illuminate(lights[1],f.world,f.orbitTime)
    const hullHalf=f.variant?f.variant.extent+3:inspect?58:f.heavy?29:13
    const half=outside?Math.max(38,hullHalf+13):hullHalf
    sun.position.copy(lights[0].position).lerp(lights[1].position,mix).setLength(outside||inspect?2*half:f.heavy?58:36)
    if(sun.shadow.camera.right!==half){
      Object.assign(sun.shadow.camera,{left:-half,right:half,bottom:-half,top:half,far:outside||inspect?4*half+3:f.heavy?120:75})
      sun.shadow.camera.updateProjectionMatrix()
    }
    const dim=1-.985*smoothstep(t,.48,gateBlackout)*(1-smoothstep(t,4.08,5.39))
    sun.probeGain=dim
    const limb=Math.exp(-(((t-2.79)/.42)**2))
    sun.intensity=lerp(lights[0].intensity,lights[1].intensity,mix)*dim+limb*3.9
    sun.color.copy(lights[0].color).lerp(lights[1].color,mix)
    const lightWorld=mix<.5?source:f.world
    const deep=lightWorld.id==='hole'
    // The R-17 orbit uses the relativistic local frame, with its own
    // outward radial direction instead of a planet's observation vector.
    sun.reflection=poleOfLight.copy(deep?radial:lightWorld.up)
    if(mix<.5)poleOfLight.applyQuaternion(entryFrame)
    reflected.color.setHex(deep?0xff9b57:lightWorld.id==='earth'?0x9dccff:lightWorld.tint)
    if(deep){
      reflected.position.copy(shadow).addScaledVector(prograde,.52)
      if(mix<.5)reflected.position.applyQuaternion(entryFrame)
    }else reflected.position.copy(poleOfLight).negate()
    reflected.intensity=f.solar?0:((deep?.26:.93*smoothstep(poleOfLight.dot(sun.position)/sun.position.length(),-.58,.4))+travel*.68)*dim+spring*1.52
    scene.environment=localLight
    scene.environmentIntensity=(deep?1.35:2.05)*(f.fast?1.23:1)*(1-.85*sweepPower)*dim+.072*gulf
    bounce.intensity=f.solar?.11:(deep?.18:.34+.028*sun.intensity)*(f.fast?1.46:1)*dim
    if(moon){
      const horizon=-Math.sqrt(Math.max(0,1-(1737400/(1737400+moon.altitude))**2))
      sun.intensity*=smoothstep(moon.up.dot(sun.position.clone().normalize()),horizon-.005,horizon+.005)
      reflected.color.setHex(0xbdb8ac)
      reflected.position.copy(moon.up).negate()
      reflected.intensity=.08*sun.intensity
    }
    if(f.air){
      // External camera adapts to the much brighter bow shock.
      const gain=1-.58*f.air.glow**2
      sun.intensity*=gain*(1-.83*cloud)
      bounce.intensity*=gain*(1+1.6*cloud)
      reflected.intensity*=gain*(1-.46*cloud)
      scene.environmentIntensity*=gain
    }
    bounce.groundColor.setHex(deep?0xb05225:0x77adff)
    sweep.position.set(-4.8+2.8*t,4.4,(t-.018)*36)
    sweep.intensity=335*sweepPower
    const localGate=!f.solar&&(f.arrival||gate.position.length()<20000)
    const nearLink=lunar&&lunarGate.position.length()<180000
    const remoteView=(localGate||nearLink)&&destination.id!=='hole'&&(f.arrival>0||
      (lunar?lunarGate:gate).position.clone().sub(camera.position).dot(camera.getWorldDirection(V()))>-(lunar?gateSite.opening:f.aperture))
    if(f.body==='earth'||destination.id==='earth')station.animate(f.orbitTime)
    if(remoteView){
      const home=destination.id==='earth'
      const emerge=f.arrival?smoothstep(t,4.43,5.72):0
      const offset=lunar||f.arrival&&f.departure.selene
      const eye=home?earthExit.clone().setLength(2300):offset?seleneExit(destination,f.clearance):destination.exit.clone().multiplyScalar(.51)
      if(f.arrival)eye.lerp(f.p.clone().add(camera.position),emerge)
      portalCamera.lookAt(home?earthExit.clone().negate():V(0,0,-1))
      illuminate(probeSun,destination,f.orbitTime)
      renderer.setRenderTarget(stationMap)
      renderer.setClearAlpha(0)
      if(home){
        station.position.copy(eye).negate()
        renderStation(renderer,portalCamera,probeSun,earthLight,false)
      }else if(lunar||!primaryLow(f)&&!f.low)ports.get(destination).draw(eye,portalCamera,probeSun)
      else renderer.clear()
      renderer.setRenderTarget(null)
      renderer.setClearAlpha(1)
      station.position.copy(f.p).negate()
    }
    if(localGate){
      const current=1-seleneOpening(primaryPhase(f))
      gate.animate(time,trailing?.64:f.field+current*.76,gateWorld)
    }
    sky.expose(camera)
    renderIce(f,camera,canvas.height)
    const scan=f.job?.contract?.kind==='scan',cargo=!!f.job?.wreck
    if(lifeboat&&(!f.job?.pod||scan||lifeboat.cargo!==cargo)){
      lifeboat.dispose();lifeboat=null
    }
    if(f.job?.pod&&!scan){
      lifeboat??=makeLifeboat(scene,retain,cargo)
      lifeboat.draw(f)
    }
    if(cargo){
      if(!salvage){
        const hull=makeDerelict(buildHull('transport'))
        hull.scale.setScalar(1.85)
        scene.add(hull)
        salvage={hull,dispose:retain(hull)}
      }
      salvage.hull.position.subVectors(f.job.wreck,f.p)
      if(f.impact?.kind==='contactImpact'&&f.impact.recoil)
        salvage.hull.position.addScaledVector(f.impact.recoil,f.wreckTime*f.impact.rate)
      salvage.hull.animate(f.time)
    }else if(salvage){salvage.dispose();salvage=null}
    if(scan){
      signals??=makeBeacons(scene,retain)
      signals.draw(f)
    }else if(signals){signals.dispose();signals=null}
    if(outside)eva.light(sun,walk)
    renderer.render(scene,camera)
    renderer.autoClear=false
    if(outside){
      // The yard derives a direction from sun.position. Pass the original
      // direction after the local shadow map has been rendered.
      sun.position.sub(sun.target.position)
      sun.target.position.setScalar(0)
    }
    facilities.draw(f,renderer,camera,sun,scene.environment,canvas.height,moon,walk?.apron)
    transfer.finish(renderer,camera)
    if(outside)eva.finish(renderer,camera)
    if(f.body==='earth'&&!f.arrival&&f.p.length()<20000)renderStation(renderer,camera,sun,scene.environment,false)
    if(!f.deep&&!f.solar&&!f.arrival&&f.p.length()<20000)ports.get(f.world).draw(f.p,camera,sun)
    if(lunar||fromSelene)drawLunarGate(renderer,camera,sun,scene.environment,false)
    else if(localGate&&(!f.arrival||t>5.65||trailing))renderGate(renderer,camera,sun,scene.environment,gateWorld.id==='hole')
    if(f.deep&&!f.arrival&&!projecting){
      contacts??=deepContacts()
      const {beacon,lost,renderBeacon,renderLost}=contacts
      const s=f.survey
      beacon.position.copy(relay).sub(f.p)
      lost.position.copy(wreck).sub(f.p)
      if(f.impact?.kind==='contactImpact')recoil(beacon.position.lengthSq()<lost.position.lengthSq()?beacon:lost)
      beacon.animate(s.elapsed,s.pointing,s.tx,s.rx)
      lost.animate(s.elapsed)
      renderBeacon(renderer,camera,sun,localLight,true)
      renderLost(renderer,camera,sun,localLight,true)
    }else if(contacts&&!projecting){
      contacts.dispose();contacts=null
    }
    ships.trim(flight.hull)
    ports.trim()
    if(seated){
      cockpit??=cabinModel(compact)
      cockpit.draw(renderer,camera,f,time,sun,localLight,view.cabinLight,walk,motion.offset)
    }
    renderer.autoClear=true
    const aim=aimVector(f)
    target.copy(aim).sub(camera.position).applyQuaternion(camRotation.clone().invert())
    screen.copy(aim).project(camera)
    return {x:(1+screen.x)*innerWidth/2,y:(1-screen.y)*innerHeight/2,behind:target.z>=0,
      size:camera.projectionMatrix.elements[5]*innerHeight*.5/Math.max(.1,-target.z+86),raw:target}
  }
  return {draw,feel,cabinControl,view:liveView,renderer,load:sky.load,prepareYard(){sky.prepareMoon();return facilities.prepareYard()},pointsAtGate,pickContact,reset(){feel.reset();autoMoonCamera=false;followed=flight.mark==='moon'&&flight.aligning;framing=prior=limbProgress=0;Object.assign(liveView,defaultView())},
    earthMaps:sky.earthMaps,
    get resolutionScale(){return scale},
    resolution(value){scale=value;resize()},
    get residency(){return {ships:ships.size,ports:ports.size,contacts:!!contacts}}}
}

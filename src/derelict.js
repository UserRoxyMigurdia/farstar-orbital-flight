import * as T from 'three'
import {kit,glow} from './hardware.js'
import {finish as skin} from './surfaces.js'
import {paint} from './canvas.js'

const tau=Math.PI*2
const v=(...p)=>new T.Vector3(...p)
const normal=v(Math.cos(.8),Math.sin(.8),0)
const tangent=v(-normal.y,normal.x,0)
const forward=v(0,0,-1)
const portZ=-2.01
const paintwork=()=>paint(1024,(ctx,w)=>{
  ctx.textAlign='center'
  ctx.fillStyle='#202125'
  ctx.font='bold 278px Arial'
  ctx.fillText('YX-04',w/2,572)
  ctx.fillRect(95,617,834,14)
  ctx.font='bold 85px Microsoft YaHei'
  ctx.fillText('远  星    /    轨 道 运 输',w/2,768)
  ctx.fillStyle='#81230f'
  ctx.fillRect(95,224,223,46)
  ctx.fillRect(336,224,46,46)
  ctx.fillStyle='#202125'
  ctx.font='bold 50px Arial'
  ctx.fillText('ORBITAL  TRANSFER',661,266)
  let seed=53487
  const random=()=>((seed=16807*seed%2147483647)/2147483647)
  ctx.globalCompositeOperation='destination-out'
  for(let i=0;i<3600;i++)ctx.fillRect(w*random(),w*random(),1+random()**5*19,.6+random()*4.3)
})

// Open the existing starboard service hatch in both the colour and depth
// passes. Keep the transport's AO shader, but never modify its material.
function openPort(material,original){
  material.onBeforeCompile=(shader,renderer)=>{
    if(original)original.onBeforeCompile.call(material,shader,renderer)
    const varying='varying vec3 lockSpace;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lockSpace=vec3(${portZ}-position.z,
        dot(position.xy,vec2(${tangent.x},${tangent.y})),
        dot(position.xy,vec2(${normal.x},${normal.y})));
    `)
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if (lockSpace.z>1.42 && lockSpace.z<2.35 && dot(lockSpace.xy,lockSpace.xy)<.502) discard;
    `)
  }
  material.customProgramCacheKey=()=>original?'YX-04-hull':'YX-04-shadow'
  return material
}

function salvage(body,craft){
  const depth=openPort(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}))
  for(const part of craft.children){
    // Excludes the engine core, the instanced exhaust and all light sources.
    if(!part.isMesh||!part.material.isMeshStandardMaterial)continue
    const original=part.material
    const m=openPort(original.clone(),original)
    m.aoVolume=original.aoVolume
    if(original.map===skin.ink.map)m.map=paintwork()
    else{
      m.color.multiply(new T.Color(.84,.78,.71))
      m.roughness=Math.min(.96,m.roughness+.097)
    }
    const hull=new T.Mesh(part.geometry,m)
    hull.castShadow=hull.receiveShadow=true
    hull.customDepthMaterial=depth
    body.add(hull)
  }
}

// Local +Z is the normal of the airlock, +X runs towards the nose.
function airlock(body){
  const port=new T.Group()
  port.name='EVA-04'
  port.position.copy(normal).multiplyScalar(2.1)
  port.position.z=portZ
  port.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(forward,tangent,normal))
  body.add(port)
  const black=new T.MeshStandardMaterial({color:0x040508,roughness:.98})
  const ceramic=skin.tile.clone(),nickel=skin.nickel.clone(),steel=skin.alloy.clone()
  const rails=skin.rails.clone(),dark=skin.graphite.clone(),stripe=skin.stripe.clone()
  ceramic.color.setHex(0xc2b9a8)
  const kh=kit(port)
  // The tunnel has actual depth, a shadowed liner and a second pressure seal.
  const sleeve=(m,r,z,h)=>{
    const g=new T.CylinderGeometry(r,r,h,64,1,true).rotateX(Math.PI/2)
    kh.add(m,g,0,0,z)
  }
  const wall=black.clone()
  wall.side=T.BackSide
  sleeve(steel,.755,-.013,.354)
  sleeve(wall,.573,-.39,1.13)
  kh.cyl(black,0,0,-.945,.58,.049)
  for(const z of [.112,-.012,-.32,-.68])kh.ring(z>-.5?dark:black,0,0,z,.55,.027,56)
  for(let k=0;k<3;k++)kh.line(dark,.024,[-.31,-.409,-.22-k*.259],[.31,-.409,-.22-k*.259])
  for(const [m,inner,outer,z] of [
    [dark,.543,.754,.164],[ceramic,.621,.745,.17],[steel,.571,.604,.174],[nickel,.548,.568,.179]
  ])kh.add(m,new T.RingGeometry(inner,outer,72),0,0,z)
  kh.ring(nickel,0,0,.17,.75,.019,72)
  kh.ring(rails,0,0,.18,.614,.009,72)
  for(let i=0;i<24;i++){
    const a=tau*(i+.5)/24,c=Math.cos(a),s=Math.sin(a)
    kh.cyl(dark,.696*c,.696*s,.179,.015,.022,.015,6)
    if(i%3)continue
    kh.box(steel,.617*c,.617*s,.211,.13,.079,.062,.007,0,0,a)
    kh.box(stripe,.675*c,.675*s,.214,.032,.067,.067,0,0,0,a)
    kh.line(dark,.015,[.51*c,.51*s,-.14],[.51*c,.51*s,-.88])
  }
  for(const s of [-1,1]){
    kh.box(dark,.245*s,.697,.214,.135,.12,.157,.012)
    kh.line(nickel,.057,[.142*s,.748,.29],[.34*s,.748,.29])
    kh.line(steel,.018,[.151*s,-.669,.186],[.151*s,-.669,.31])
  }
  kh.line(rails,.019,[-.151,-.669,.31],[.151,-.669,.31])

  // Hinge the lid away from the seat. The underside faces the approaching ship.
  const cover=new T.Group()
  const hinge=new T.Group()
  port.add(hinge)
  hinge.position.set(0,.748,.29)
  hinge.rotation.x=-2.31
  hinge.add(cover)
  cover.position.y=-.748
  const lid=kit(cover)
  lid.cyl(dark,0,0,0,.67,.128,.67,64)
  lid.cyl(ceramic,0,0,.047,.647,.132,.65,64)
  lid.cyl(steel,0,0,-.062,.595,.061,.56,64)
  lid.cyl(ceramic,0,0,-.091,.477,.044,.477,48)
  lid.ring(nickel,0,0,-.059,.645,.015,64)
  lid.ring(dark,0,0,-.11,.51,.019,64)
  lid.ring(steel,0,0,.115,.539,.016,64)
  lid.ring(rails,0,0,-.204,.206,.021,40)
  lid.cyl(dark,0,0,-.155,.112,.113,.119,20)
  for(let i=0;i<6;i++){
    const a=i*tau/6,c=Math.cos(a),s=Math.sin(a)
    lid.box(steel,.33*c,.33*s,-.12,.249,.042,.031,0,0,0,a)
    lid.box(dark,.563*c,.563*s,-.091,.128,.085,.056,.01,0,0,a)
    if(i%2)lid.line(rails,.016,[0,0,-.2],[.205*c,.205*s,-.2])
  }
  for(const s of [-1,1]){
    lid.box(steel,.245*s,.626,0,.106,.292,.083,.014)
    const p=v(.416*s,.36,-.06).add(cover.position).applyQuaternion(hinge.quaternion).add(hinge.position)
    const q=v(.503*s,.499,.17)
    kh.line(nickel,.022,q.toArray(),p.toArray())
    kh.line(dark,.035,q.toArray(),q.lerp(p,.52).toArray())
  }
  lid.finish()
  kh.finish()
  return port
}

// The coil drifts in free fall. Transport each link of the rest curve with
// a small moving bend, preserving segment length and the fixed attachment.
function tether(port){
  const rest=new T.CatmullRomCurve3([
    [.148,-.669,.307],[.365,-.763,.57],[.61,-.728,1.07],
    [1.52,-.319,1.482],[2.52,.116,1.393],[3.21,.092,1.64],
    [3.395,-.427,1.752],[3.149,-.953,1.911],[2.677,-1.494,2.014],
    [2.809,-1.982,2.172],[3.298,-2.223,2.352]
  ].map(p=>v(...p))).getSpacedPoints(72)
  const links=rest.slice(1).map((p,i)=>p.clone().sub(rest[i]))
  const fabric=skin.wrap.clone()
  fabric.color.setHex(0xc7b989)
  const cable=new T.InstancedMesh(new T.CylinderGeometry(.015,.015,1,7,1,true),fabric,links.length)
  const clip=new T.Group()
  const k=kit(clip)
  k.cyl(skin.graphite.clone(),0,.037,0,.032,.123,.03,12,0)
  k.ring(skin.nickel.clone(),0,.143,0,.079,.014,20)
  k.line(skin.stripe.clone(),.018,[.065,.077,0],[.073,.17,0])
  k.finish()
  cable.frustumCulled=false
  port.add(cable,clip)
  const step=new T.Object3D(),cursor=v(),delta=v(),yAxis=v(0,1,0)
  const stripe=new T.Color(0xa1411e),plain=new T.Color(0xffffff)
  for(let i=0;i<links.length;i++){
    cable.setColorAt(i,i%14<2?stripe:plain)
  }
  return t=>{
    cursor.copy(rest[0])
    for(let i=0;i<links.length;i++){
      const u=i/links.length
      delta.copy(links[i]).applyAxisAngle(forward,u*.123*Math.sin(.35*t+u*4.3))
        .applyAxisAngle(yAxis,u*.216*Math.sin(.27*t+u*5.8))
      step.position.copy(cursor).addScaledVector(delta,.5)
      step.scale.y=delta.length()+.004
      cursor.add(delta)
      step.quaternion.setFromUnitVectors(yAxis,delta.normalize())
      step.updateMatrix()
      cable.setMatrixAt(i,step.matrix)
    }
    cable.instanceMatrix.needsUpdate=true
    clip.position.copy(cursor)
    clip.quaternion.copy(step.quaternion)
  }
}

export function makeDerelict(craft){
  const target=new T.Group(),body=new T.Group()
  target.name='YX-04'
  target.add(body)
  salvage(body,craft)
  const moveTether=tether(airlock(body))
  const indicators=kit(body)
  const lamp=new T.MeshBasicMaterial({color:0xff6031,toneMapped:false})
  indicators.box(skin.graphite.clone(),.244,2.304,2.49,.206,.22,.168,.035)
  indicators.cyl(lamp,.244,2.452,2.49,.046,.091,.06,12,0)
  indicators.finish()
  const flare=glow(body,.244,2.51,2.49,.89,0xff411c,0)
  target.animate=t=>{
    body.rotation.set(.092+.043*Math.sin(t*.072),-.756+.078*Math.sin(t*.045),-.448+.106*Math.sin(t*.082),'YXZ')
    moveTether(t)
    const u=t%5.3
    const pulse=Math.exp(-(((u-.56)/.102)**2))+.57*Math.exp(-(((u-.939)/.075)**2))
    lamp.color.setRGB(.026+pulse,.006+pulse*.13,.006+pulse*.019)
    flare.material.opacity=pulse*1.11
  }
  target.animate(0)
  return target
}

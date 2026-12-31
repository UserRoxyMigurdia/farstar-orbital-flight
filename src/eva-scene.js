import * as T from 'three'
import {animateSuit,pressureSuit} from './crew.js'
import {createLift} from './eva-lift.js'
import {apronRadius} from './lunar-layout.js'
import {renderRocks} from './lunar-rocks.js'

const V=(...v)=>new T.Vector3(...v)
const up=V(0,1,0),turn=new T.Quaternion(),tilt=new T.Quaternion(),point=V(),matrix=new T.Matrix4()

// A broad, rapidly fading expansion outside the throat. The rigid bells
// pivot with the requested acceleration, leaving the suit free to lean.
function jetPack(player,scene){
  const rig=player.getObjectByName('jets'),chest=rig.parent
  rig.visible=true
  const cone=new T.CylinderGeometry(.042,.208,1,24,14,true).translate(0,-.5,0)
  const colors=[],position=cone.attributes.position
  for(let i=0;i<position.count;i++){
    const d=-position.getY(i),hot=Math.exp(-14*d)
    colors.push(.24+.76*hot,.55+.45*hot,1,hot*.65+.34*(1-d)**3)
  }
  cone.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const gas=new T.MeshBasicMaterial({transparent:true,vertexColors:true,toneMapped:false,
    blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  gas.forceSinglePass=true
  // Approximate the gas column along each sightline. A grazing ray
  // crosses almost no exhaust, so the edge dissolves into the background.
  gas.onBeforeCompile=shader=>{
    const prefix='varying float columnDepth;\n'
    shader.vertexShader=prefix+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      columnDepth=dot(normalize(normalMatrix*normal),normalize(mvPosition.xyz));
    `)
    shader.fragmentShader=prefix+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.a*=1.32*columnDepth*columnDepth;
    `)
  }
  const pair=[-1,1].map(s=>{
    const bell=rig.getObjectByName('bell'+s),plume=new T.Mesh(cone,gas)
    plume.position.y=-.105
    // The yard renders after the suit, so translucent exhaust belongs
    // with the dust in the final shared-depth pass.
    plume.matrixWorldAutoUpdate=false
    scene.add(plume)
    return {s,bell,plume}
  })
  const aim=V(),inverse=new T.Quaternion()
  function update(p){
    const flow=Math.sqrt(p.thrust)
    if(flow){
      aim.set(p.jetX,Math.sqrt(1-p.jetX*p.jetX-p.jetZ*p.jetZ),p.jetZ)
        .applyAxisAngle(up,-p.facing).applyQuaternion(inverse.copy(chest.quaternion).invert())
      gas.opacity=flow
    }
    for(const {s,bell,plume} of pair){
      plume.visible=p.visible&&flow>0
      plume.scale.y=flow*(.88+.045*Math.sin(p.clock*78+s))
      if(flow)bell.quaternion.setFromUnitVectors(up,aim)
      else bell.quaternion.identity()
      bell.rotateZ(s*.14)
    }
  }
  function finish(){
    for(const {bell,plume} of pair)if(plume.visible){
      plume.updateMatrix()
      plume.matrixWorld.multiplyMatrices(bell.matrixWorld,plume.matrix)
    }
  }
  return {update,finish}
}

// Eight transverse bars match the physical outsole, with dust flowing
// back into the arch. Multiplicative blending keeps prints in shadow dark.
function footprint(){
  const w=96,h=160,bytes=new Uint8Array(w*h*4)
  let seed=771
  for(let i=0;i<w*h;i++){
    const x=((i%w)/w-.5)*.246,y=(Math.floor(i/w)/h-.5)*.41
    seed=Math.imul(seed,1664525)+1013904223>>>0
    const grit=seed/4294967296-.5
    const arch=1-T.MathUtils.smoothstep(Math.abs(y+.023),0,.042)
    const edge=Math.hypot(Math.max(0,Math.abs(x)-.046+.008*arch),Math.max(0,Math.abs(y)-.111))-.045
    const rim=1-T.MathUtils.smoothstep(edge+grit*.016,-.014,.009)
    const bar=Math.abs(y/.037-Math.round(y/.037-.5)-.5)
    const groove=1-T.MathUtils.smoothstep(bar+.13*grit,.223,.367)
    const pressed=(.23+.39*groove+.16*grit)*(1-.26*arch)
    const shade=Math.floor(255*(1-pressed*rim))
    bytes.set([shade,shade,shade,255],i*4)
  }
  const map=new T.DataTexture(bytes,w,h)
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.colorSpace=T.SRGBColorSpace
  map.needsUpdate=true
  return map
}

// Six paired chevrons per strip, matched to the mesh wheel cleats.
function wheelMarks(){
  const w=64,h=96,bytes=new Uint8Array(w*h*4)
  for(let i=0;i<w*h;i++){
    const x=Math.abs((i%w)/w-.5),v=Math.floor(i/w)/h
    const grit=Math.sin(i*196.4)*Math.cos(i*37.93)
    const rim=1-T.MathUtils.smoothstep(x+.035*grit,.36,.5)
    const grooves=Math.cos((v*6+x*.92)*2*Math.PI)
    const shade=Math.floor(255*(1-(.21+.098*grooves+.058*grit)*rim))
    bytes.set([shade,shade,shade,255],4*i)
  }
  const map=new T.DataTexture(bytes,w,h)
  map.generateMipmaps=map.needsUpdate=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.colorSpace=T.SRGBColorSpace
  const marks=new T.InstancedMesh(new T.PlaneGeometry(.51,.64).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,transparent:true,blending:T.MultiplyBlending,
      premultipliedAlpha:true,toneMapped:false,depthWrite:false}),400)
  marks.frustumCulled=false
  return marks
}

// Stamp the boot tread only in loose regolith. The main ship and the yard
// use separate lighting passes. Render these decals against both depths.
function bootTrail(){
  const scene=new T.Scene(),scale=V()
  const tread=new T.InstancedMesh(new T.PlaneGeometry(.246,.41).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:footprint(),transparent:true,premultipliedAlpha:true,blending:T.MultiplyBlending,
      toneMapped:false,depthWrite:false}),110)
  tread.frustumCulled=false
  const grain=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({color:0x827b72}),512)
  grain.frustumCulled=false
  // A little contact occlusion under the boots is still visible in the
  // ship's shadow. Fade and widen the patch as the wearer leaves the ground.
  const patch=new T.PlaneGeometry(1.24,1.08,12,12).rotateX(-Math.PI/2)
  const colors=[],uv=patch.attributes.uv
  for(let i=0;i<uv.count;i++){
    const r=Math.hypot(uv.getX(i)-.5,uv.getY(i)-.5)
    colors.push(0,0,0,1-T.MathUtils.smoothstep(r,.04,.5))
  }
  patch.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const contact=new T.Mesh(patch,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
  const tracks=wheelMarks(),rotation=new T.Euler(0,0,0,'YXZ')
  let lastMark
  scene.add(tread,grain,contact,tracks)
  const heel=V(),axis=V(),normal=V()
  let last,current
  function update(p,f){
    scene.quaternion.multiplyQuaternions(f.q,p.frame)
    contact.visible=p.stage==='walk'
    if(contact.visible){
      const gap=Math.max(0,p.floor-p.groundHeight)
      contact.position.set(p.x,p.groundHeight+.012,p.z)
      contact.quaternion.setFromUnitVectors(up,normal.set(-p.slopeX,1,-p.slopeZ).normalize())
      contact.material.opacity=.62/(1+gap*6)
      contact.scale.setScalar(1+gap*.7)
    }
    const soil=p.prints
    if(current!==soil||last!==p.foot){
      last=p.foot;current=soil
      tread.count=0
      for(const a of soil){
        heel.set(a.x,a.y,a.z)
        const local=point.copy(heel).applyQuaternion(p.frame).applyQuaternion(f.landed.orientation).add(f.landed.offset)
        if(local.y>0&&Math.hypot(local.x,local.z)<apronRadius)continue
        normal.set(-a.slopeX,1,-a.slopeZ).normalize()
        heel.addScaledVector(normal,.009)
        tilt.setFromUnitVectors(up,normal).multiply(turn.setFromAxisAngle(up,a.angle))
        axis.set(0,0,1).applyQuaternion(tilt)
        point.copy(heel).addScaledVector(axis,.046)
        scale.set(1,1,a.impact?1.12:1)
        tread.setMatrixAt(tread.count++,matrix.compose(point,tilt,scale))
      }
      tread.instanceMatrix.needsUpdate=true
    }
    // A small fan of independent ballistic grains, without an atmosphere.
    grain.count=0
    for(let j=soil.length-1;j>=0;j--){
      const a=soil[j],t=p.clock-a.t
      if(t>1.65)break
      point.set(a.x,a.y,a.z).applyQuaternion(p.frame).applyQuaternion(f.landed.orientation).add(f.landed.offset)
      if(point.y>0&&Math.hypot(point.x,point.z)<apronRadius)continue
      const n=a.impact?75:26
      for(let k=0;k<n&&grain.count<216;k++){
        const seed=a.t*223+k
        const angle=a.angle+Math.PI+(a.impact?3.14:1.24)*Math.sin(seed*43.9)
        const r=(.16+.67*(.5+.5*Math.cos(seed*7.35)))*t
        const dx=Math.sin(angle)*r,dz=Math.cos(angle)*r
        const y=(a.impact?1.22:.63)*(.63+.37*Math.sin(seed*2.45))*t-.81*t*t
        if(y<a.slopeX*dx+a.slopeZ*dz)continue
        point.set(a.x+dx,a.y+.012+y,a.z+dz)
        scale.setScalar(.0028+.009*(.5+.5*Math.cos(seed*11.92))**3)
        grain.setMatrixAt(grain.count++,matrix.compose(point,turn.setFromAxisAngle(up,angle),scale))
      }
    }
    // Spray entrained by the exhaust is faster and flatter than a boot
    // strike. Each burst stays at its point of origin as the pilot drifts.
    for(let j=p.jetDust.length-1;j>=0;j--){
      const a=p.jetDust[j],t=p.clock-a.t
      if(t>1.6)break
      point.set(a.x,a.y,a.z).applyQuaternion(p.frame).applyQuaternion(f.landed.orientation).add(f.landed.offset)
      if(point.y>0&&Math.hypot(point.x,point.z)<apronRadius)continue
      for(let k=0;k<36*a.force&&grain.count<512;k++){
        const angle=k*2.4+78*a.t,seed=k*46+a.t*200
        const r=(1.9+1.3*Math.sin(seed))*t
        const dx=r*Math.sin(angle),dz=r*Math.cos(angle)
        const y=t*(.74+.47*Math.cos(seed*3.3)-.81*t)
        if(y<a.slopeX*dx+a.slopeZ*dz)continue
        point.set(a.x+dx,a.y+.02+y,a.z+dz)
        scale.setScalar(.005+.003*Math.cos(seed*6.4))
        grain.setMatrixAt(grain.count++,matrix.compose(point,turn.setFromAxisAngle(up,angle),scale))
      }
    }
    const trail=p.tracks
    tracks.visible=!!trail?.length
    if(tracks.visible&&lastMark!==trail.at(-1)){
      lastMark=trail.at(-1)
      tracks.count=0
      for(const mark of trail){
        tilt.setFromEuler(rotation.set(mark.pitch,mark.yaw,mark.roll))
        heel.set(mark.x,mark.y+.016,mark.z)
        tracks.setMatrixAt(tracks.count++,matrix.compose(heel,tilt,scale.setScalar(1)))
      }
      tracks.instanceMatrix.needsUpdate=true
    }
    // Grains fan out in short ballistic arcs. There is no suspended cloud.
    for(let j=(trail?.length??0)-1;j>=0&&grain.count<500;j--){
      const a=trail[j],t=p.clock-a.t
      if(t>1.4)break
      const c=Math.cos(a.yaw),s=Math.sin(a.yaw),speed=Math.min(a.speed*.09,1)
      for(let i=0;i<10;i++){
        const seed=a.t*497+i*17
        const side=a.side*(.18+.64*Math.abs(Math.sin(seed)))*t*speed
        const back=a.dir*(.4+.69*Math.sin(seed*3))*t*speed
        const y=t*(speed*(.71+.38*Math.sin(seed*7))-.81*t)
        if(y<=0)continue
        point.set(a.x+side*c+back*s,a.y+y+.017,a.z+back*c-side*s)
        scale.setScalar(.005+.01*Math.abs(Math.cos(seed*5)))
        grain.setMatrixAt(grain.count++,matrix.compose(point,turn,scale))
      }
    }
    grain.instanceMatrix.needsUpdate=grain.count>0
  }
  return {scene,update}
}

// The rotating ship is the origin of the exterior scene. Only ships
// with a mechanical hoist need the cable and platform geometry.
export function createEVA(craft){
  const surface=new T.Group(),trail=bootTrail()
  let lift
  const stones=renderRocks(surface)
  const {player}=pressureSuit(),pose=animateSuit(player),jet=jetPack(player,trail.scene)
  // Render the same articulated silhouette in the shadow pass when the
  // helmet camera is active. Cabin crew share the original materials.
  const shadowOnly=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
  const suit=[]
  let visible=true
  player.traverse(m=>{
    if(!m.isMesh)return
    suit.push([m,m.material])
    if(!m.material.transparent)m.castShadow=m.receiveShadow=true
  })
  const lamp=new T.SpotLight(0xecf4ff,0,19,.56,.51,2)
  surface.add(player,lamp,lamp.target)
  craft.add(surface)
  return {
    update(f,p,camera){
      surface.visible=!!p
      if(lift)lift.root.visible=!!p&&!p.site.field
      if(!p)return
      surface.quaternion.copy(p.frame)
      if(!p.site.field){
        if(!lift){lift=createLift();craft.add(lift.root)}
        lift.update(f,p.site,p.base,p.height)
      }
      player.visible=!p.car
      if(!p.car)pose(p)
      jet.update(p)
      stones(p.rocks)
      if(visible!==p.visible){
        visible=p.visible
        for(const [mesh,material] of suit)mesh.material=visible?material:shadowOnly
      }
      lamp.position.set(p.x,p.floor+1.77,p.z)
      lamp.target.position.set(-Math.sin(p.yaw),Math.sin(p.pitch-.21),-Math.cos(p.yaw)).add(lamp.position)
      camera.position.copy(p.eye).applyQuaternion(p.frame).applyQuaternion(f.q)
      if(p.driveView)camera.quaternion.copy(p.driveView)
      else camera.quaternion.setFromEuler(new T.Euler(p.pitch,p.yaw,0,'YXZ'))
      camera.quaternion.premultiply(p.frame).premultiply(f.q)
      trail.update(p,f)
    },
    light(sun,p){
      lamp.intensity=!p.car&&sun.intensity<1?46:0
      // Keep both the hull and boots within the shadow map as the pilot
      // walks away. Ease back to the pilot as the ship recedes behind.
      const mix=.5+.5*T.MathUtils.smoothstep(p.range,46,105)
      sun.target.position.set(p.x,p.floor+1,p.z).multiplyScalar(mix).applyQuaternion(p.frame).applyQuaternion(craft.quaternion)
      sun.position.add(sun.target.position)
    },
    finish(renderer,camera){
      jet.finish()
      renderer.render(trail.scene,camera)
    }
  }
}

import * as T from 'three'
import {skidHeight} from './lunar.js'

const V=(...a)=>new T.Vector3(...a)
const vertical=V(0,1,0),fore=V(0,0,1)
// Main trunnion width, fore/aft stations and outboard shoe width.
// The footprint is shared with the suit's obstacle checks.
export const legs={
  heavy:[4,13,11],cargo:[5,13,12],
  keel:[2.6,4.8,7.3],falcon:[2,3,4.6],transport:[2,3,5.4],
  torch:[4.5,24,16],sail:[2.3,8,7]
}

// Forward and aft hardpoints (half beam, depth below the centreline).
const mounts={
  heavy:[[4.25,4.1],[5,6.35]],
  cargo:[[5.25,9.95],[5.25,9.95]],
  keel:[[1.6,1.12],[1.65,1.1]],falcon:[[1.8,.39],[2,.88]],
  transport:[[1.85,1.87],[1.85,1.87]],torch:[[2.3,1.5],[4.4,3.3]],
  sail:[[2,2],[1.35,1.35]]
}
const steel=0x696d70,alloy=0xbab9ae,dark=0x323941,joint=0x484c50
const rubber=0x202328,chrome=0xdddcd6,brass=0xac7038

// Each pair of equal-length links counter-rotates about parallel pins.
// The folded envelope, including the shoe, remains on the ship in flight.
// The locked position has a small knee angle so it can be unlocked under load.
function linkage(f,sx,sz){
  const h=skidHeight(f),[,z,span]=legs[f.hull]
  const [x,depth]=mounts[f.hull][sz<0?0:1]
  const r=T.MathUtils.clamp(.029*h,.12,.68)
  const base=V(sx*x,-depth,sz*z)
  const line=V(sx*span,-h+2*r,sz*z*1.3).sub(base)
  const locked=.285,length=line.length()/2/Math.cos(locked)
  const stowed=Math.acos(Math.min(.55,1.92*r/length))
  line.normalize()
  const fold=V(0,0,-sz).projectOnPlane(line).normalize()
  const axis=V().crossVectors(line,fold).normalize()
  const knee=V(),heel=V()
  return {r,axis,points:[base,knee,heel],pose(amount){
    const angle=T.MathUtils.lerp(stowed,locked,amount)
    const advance=length*Math.cos(angle)
    knee.copy(base).addScaledVector(line,advance).addScaledVector(fold,length*Math.sin(angle))
    heel.copy(base).addScaledVector(line,2*advance)
  }}
}

export function landingGear(parent){
  const material=new T.MeshStandardMaterial({metalness:.58,roughness:.52})
  const color=new T.Color(),matrix=new T.Matrix4(),turn=new T.Quaternion()
  const delta=V(),middle=V(),scale=V(),normal=V(),across=V()
  function batch(geometry,capacity,name){
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    parent.add(mesh)
    return mesh
  }
  const rods=batch(new T.CylinderGeometry(1,1,1,12),120,'Landing gear / pivots')
  const boxes=batch(new T.BoxGeometry(),68,'Landing gear / spars')
  let hull,arms,amount,previous,repaint
  function part(mesh,tone){
    matrix.compose(middle,turn,scale)
    if(repaint)mesh.setColorAt(mesh.count,color.set(tone))
    mesh.setMatrixAt(mesh.count++,matrix)
  }
  function pin(center,axis,r,length,tone){
    turn.setFromUnitVectors(vertical,axis)
    middle.copy(center)
    scale.set(r,length,r)
    part(rods,tone)
  }
  function rod(a,b,r,tone){
    delta.subVectors(b,a)
    const length=delta.length()
    middle.lerpVectors(a,b,.5)
    pin(middle,delta.normalize(),r,length,tone)
  }
  function spar(a,b,axis,width,depth,tone){
    delta.subVectors(b,a)
    const length=delta.length()
    delta.normalize()
    normal.crossVectors(axis,delta).normalize()
    across.crossVectors(delta,normal)
    turn.setFromRotationMatrix(matrix.makeBasis(across,delta,normal))
    middle.lerpVectors(a,b,.5)
    scale.set(width,length,depth)
    part(boxes,tone)
  }
  const a=V(),b=V(),c=V(),d=V()
  function leg(arm){
    const {r,points,axis}=arm,base=points[0],heel=points.at(-1)
    // Boxed cross-member, split lugs and pivot caps.
    a.set(base.x*.22,base.y*.43,base.z)
    spar(a,base,fore,r*3.4,r*2.7,dark)
    for(const [i,p] of points.entries()){
      const width=i===0?4.2:i===1?5:3
      pin(p,axis,1.24*r,width*r,joint)
      pin(p,axis,.81*r,(width+.3)*r,alloy)
      pin(p,axis,.46*r,(width+.5)*r,dark)
    }
    // Twin rails carry the load around the central shock cartridge. The
    // barrel and piston have fixed lengths, including during retraction.
    for(let i=1;i<points.length;i++){
      const start=points[i-1],end=points[i]
      for(const side of [-1,1]){
        a.copy(start).addScaledVector(axis,side*r)
        b.copy(end).addScaledVector(axis,side*r)
        spar(a,b,axis,.6*r,1.4*r,i%2?alloy:steel)
        c.lerpVectors(a,b,.18)
        d.lerpVectors(a,b,.29)
        spar(c,d,axis,.66*r,1.51*r,brass)
      }
      a.lerpVectors(start,end,.55)
      b.lerpVectors(start,end,.63)
      rod(start,a,.68*r,dark)
      rod(a,b,.73*r,steel)
      rod(b,end,.42*r,chrome)
    }
    // Offset the knee rams to either side of the clevis. The piston
    // slides inside its sleeve; neither half ever changes length.
    const knee=points[1],stroke=.524*base.distanceTo(knee)
    for(const side of [-1,1]){
      a.lerpVectors(base,knee,.22).addScaledVector(axis,side*1.89*r)
      b.lerpVectors(knee,heel,.21).addScaledVector(axis,side*1.89*r)
      c.subVectors(b,a).setLength(stroke).add(a)
      d.subVectors(a,b).setLength(stroke).add(b)
      rod(a,c,.44*r,joint)
      rod(d,b,.25*r,chrome)
      d.lerpVectors(a,c,.83)
      rod(d,c,.49*r,brass)
      for(const p of [a,b]){
        d.copy(p).addScaledVector(axis,-side*.63*r)
        pin(d,axis,.55*r,1.96*r,steel)
      }
    }
    // Swivel post and a ribbed, flanged shoe. The sole meets the same
    // datum as skidHeight in the flight and EVA collision solvers.
    const disc=(drop,radius,depth,tone)=>pin(a.copy(heel).addScaledVector(vertical,-drop*r),
      vertical,radius*r,depth*r,tone)
    disc(.88,1.25,1.2,dark)
    disc(1.26,2.1,.38,steel)
    disc(1.60,4.2,.34,joint)
    disc(1.79,4.42,.17,alloy)
    disc(1.936,4.25,.128,rubber)
    for(let j=0;j<8;j++){
      const t=Math.PI*j/4
      a.set(Math.cos(t),0,Math.sin(t))
      b.copy(heel).addScaledVector(vertical,-.75*r).addScaledVector(a,r)
      c.copy(heel).addScaledVector(vertical,-1.49*r).addScaledVector(a,3.8*r)
      d.crossVectors(vertical,a)
      spar(b,c,d,.29*r,.36*r,j%4===0?brass:steel)
    }
  }
  return (f,moon)=>{
    const active=!!mounts[f.hull]&&!f.impact
    boxes.visible=rods.visible=active
    if(!active){hull=null;return}
    repaint=hull!==f.hull
    if(repaint){
      hull=f.hull
      arms=[]
      for(const x of [-1,1])for(const z of [-1,1])arms.push(linkage(f,x,z))
    }
    const target=moon?1-T.MathUtils.smoothstep(moon.height,45,620):0
    // Even a field-drive liftoff can only wind the hinges in at motor
    // speed. Use simulation time, so pausing also freezes the hardware.
    const now=f.time??0
    const next=repaint||now<previous?target:Math.max(target,amount-(now-previous)/3.6)
    previous=now
    if(!repaint&&next===amount)return
    amount=next
    boxes.count=rods.count=0
    for(const arm of arms){arm.pose(amount);leg(arm)}
    for(const mesh of [boxes,rods]){
      mesh.instanceMatrix.needsUpdate=true
      if(repaint)mesh.instanceColor.needsUpdate=true
    }
  }
}

// The yard and the ship render in separate depth ranges. Reuse the actual
// hull shadow map on the pad instead of baking a fixed contact silhouette.
export function padShadow(floor){
  const material=floor.material,draw=material.onBeforeCompile
  const projector={value:new T.Matrix4()},depth={value:null},gain={value:0}
  material.onBeforeCompile=shader=>{
    draw(shader)
    Object.assign(shader.uniforms,{landerProjector:projector,landerMap:depth,landerGain:gain})
    const varying='varying vec3 landingCoord;\n'
    shader.vertexShader=varying+'uniform mat4 landerProjector;\n'+shader.vertexShader.replace(
      '#include <project_vertex>','#include <project_vertex>\n landingCoord=(landerProjector*modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=varying+'uniform highp sampler2DShadow landerMap; uniform float landerGain;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      if(landerGain>0. && max(abs(landingCoord.x-.5),abs(landingCoord.y-.5))<.5){
        float sh=texture(landerMap,vec3(landingCoord.xy,min(.99999,landingCoord.z-.0003)));
        outgoingLight*=1.-landerGain*(1.-sh);
      }
      #include <opaque_fragment>`)
  }
  return (sun,f,range)=>{
    depth.value=sun.shadow.map?.depthTexture
    projector.value.copy(sun.shadow.matrix)
    gain.value=depth.value&&sun.intensity>1&&!f.impact?
      .88*(1-T.MathUtils.smoothstep(range,600,1300)):0
  }
}

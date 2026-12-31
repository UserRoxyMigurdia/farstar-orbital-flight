import * as T from 'three'
import {heavyEngine,keelEngine} from './thrusters.js'
import {prototypes} from './prototypes.js'
import {wakeDebris} from './entry-debris.js'
import {explorers} from './explorers.js'

const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion()
const lengths={transport:14,falcon:16,keel:22,heavy:54,sail:44,torch:103}
for(const [hull,profile] of Object.entries(prototypes))lengths[hull]=profile.length
const random=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
function direction(rand){
  const a=2*Math.PI*rand(),z=2*rand()-1,r=Math.sqrt(1-z*z)
  return V(r*Math.cos(a),r*Math.sin(a),z)
}
const cross=(a,b)=>V().crossVectors(a,b)
function sum(parts,key){
  const total=V()
  for(const p of parts)total.addScaledVector(p[key],p.mass)
  return total
}

// An aggregate of rigid fragments, each with an isotropic estimate of its
// intrinsic moment. Parallel-axis terms retain the shape of the actual hull.
function assembly(pieces,mass){
  const factor=mass/pieces.reduce((s,p)=>s+p.weight,0)
  for(const p of pieces){
    p.mass=factor*p.weight
    p.moment=.4*p.mass*p.radius**2
  }
  const center=sum(pieces,'origin').divideScalar(mass)
  let xx=0,yy=0,zz=0,xy=0,yz=0,xz=0
  for(const p of pieces){
    const {x,y,z}=p.arm=p.origin.clone().sub(center)
    const {mass:m,moment:j}=p
    xx+=j+m*(y*y+z*z);yy+=j+m*(x*x+z*z);zz+=j+m*(x*x+y*y)
    xy-=m*x*y;yz-=m*y*z;xz-=m*x*z
  }
  const inertia=new T.Matrix3().set(xx,xy,xz,xy,yy,yz,xz,yz,zz)
  return {pieces,mass,center,inertia,inverse:inertia.clone().invert()}
}

// Only the component of the ejecta field orthogonal to the six bulk
// motions can be funded by the fracture energy. Project these modes out,
// then rescale the remaining translation and spin to the energy budget.
function eject(body,velocity,spin,energy,source,rand){
  const {pieces,mass,inverse}=body
  const angular=V()
  for(const p of pieces){
    const away=p.origin.clone().sub(source).normalize()
    p.velocity=direction(rand).multiplyScalar(.55).addScaledVector(p.arm.clone().normalize(),.93)
      .addScaledVector(away,.47).multiplyScalar((.42+rand())*Math.min(2.6,1/Math.sqrt(p.radius)))
    p.spin=direction(rand).multiplyScalar((rand()-.5)*1.8/p.radius)
  }
  const mean=sum(pieces,'velocity').divideScalar(mass)
  for(const p of pieces){
    p.velocity.sub(mean)
    angular.addScaledVector(cross(p.arm,p.velocity),p.mass).addScaledVector(p.spin,p.moment)
  }
  const rotation=angular.applyMatrix3(inverse)
  let raw=0
  for(const p of pieces){
    p.velocity.sub(cross(rotation,p.arm))
    p.spin.sub(rotation)
    raw+=.5*(p.mass*p.velocity.lengthSq()+p.moment*p.spin.lengthSq())
  }
  const gain=raw>0?Math.sqrt(energy/raw):0
  for(const p of pieces){
    p.velocity.multiplyScalar(gain).add(velocity).add(cross(spin,p.arm))
    p.spin.multiplyScalar(gain).add(spin)
  }
  body.velocity=velocity
  body.spin=spin
  body.energy=energy
}

// Coordinates are metres in the local target frame. Internal failure uses
// the intact ship's rest frame, so uniform orbital velocity cannot scatter
// the hull. For external hits, finite target mass and the off-axis contact
// term change both recoil and energy available for fragmentation.
export function breakBodies(f,pieces,ice=[],rand=random(74)){
  const hit=f.impact,kind=hit.kind||f.result
  const internal=kind==='breakup'||kind==='entryBreakup'||f.result==='breakup'
  const frozen=ice.length>0
  const dry=f.hull==='heavy'?heavyEngine.dry:prototypes[f.hull]?.dry??explorers[f.hull]?.dry??keelEngine.dry
  const mass=f.mass??(dry+(f.fuel||0)-(f.shedMass||0))
  const ship=assembly(pieces,mass)
  const length=lengths[f.hull]||20
  const radius=hit.radius||2
  const otherMass=hit.otherMass>0?hit.otherMass:frozen?4*Math.PI*radius**3*910/3:1e12
  const velocity=internal?V():hit.velocity.clone()
  const n=hit.normal?.clone()||V()
  if(!n.lengthSq())n.copy(velocity).negate()
  n.normalize()
  const spin=((hit.spin||f.spin)?.clone()||V()).applyQuaternion(f.q)
  const axial=V(0,0,1).applyQuaternion(f.q)
  const arm=hit.contact?hit.contact.clone().sub(ship.center):
    n.clone().multiplyScalar(-.145*length).addScaledVector(axial,-.3*length*axial.dot(n))
  const contact=internal?ship.center.clone():ship.center.clone().add(arm)
  const lever=cross(arm,n)
  const angularResponse=lever.clone().applyMatrix3(ship.inverse)
  const inverseMass=1/mass+1/otherMass+lever.dot(angularResponse)
  const closing=internal?0:Math.max(0,-velocity.dot(n)-spin.dot(lever))
  const restitution=frozen?.18:.075
  const impulse=(1+restitution)*closing/inverseMass
  const energyLoss=.5*(1-restitution**2)*closing**2/inverseMass
  const recoil=n.clone().multiplyScalar(-impulse/otherMass)
  const out=velocity.clone().addScaledVector(n,impulse/mass)
  const tumble=spin.clone().addScaledVector(angularResponse,impulse)
  // Pressurised equipment and ruptured tanks provide internal work.
  // Inelastic losses also pay for heating, crushing and vaporisation.
  const stored=hit.storedEnergy??mass*(kind==='entryBreakup'?180:internal?34:9)
  const released=stored+energyLoss*(frozen?.16:.11)
  const iceEnergy=frozen?energyLoss*.055:0
  eject(ship,out,tumble,released-iceEnergy,contact,rand)
  const target=contact.clone().addScaledVector(n,-radius)
  let cloud=null
  if(frozen){
    cloud=assembly(ice,otherMass)
    const delta=target.clone().sub(cloud.center)
    for(const p of ice)p.origin.add(delta)
    cloud.center.copy(target)
    eject(cloud,recoil,V(),iceEnergy,contact,rand)
  }
  // Clock scaling is strictly a presentation choice; neither impulse nor
  // relative velocities are capped to accommodate a limited camera frustum.
  let variance=0
  for(const p of pieces)variance+=p.mass*p.velocity.distanceToSquared(out)
  const spread=Math.sqrt(variance/mass)
  const airRate=kind==='entryBreakup'?Math.min(.68,Math.sqrt(1230/Math.max(1,hit.pressure))):1
  const rate=Math.min(airRate,(5+length*.18)/Math.max(.01,spread))
  Object.assign(hit,{impulse,recoil,released,rate,fragments:pieces.length+ice.length})
  return {ship,cloud,velocity,spin,otherMass,recoil,normal:n,contact,length,spread,rate,energyLoss,stored}
}

// Kit geometry is batched by finish. Split its original triangles at
// bulkheads and around the axis, retaining UVs, normals, seams and paints.
// A per-impact attribute copy is shared across that finish's shards, so
// disposing the replay never invalidates the live craft or hangar geometry.
export function separateHull(model,hull,q){
  const length=lengths[hull]||20
  const zones=new Map(),materials=new Map()
  const cells=hull==='torch'?16:prototypes[hull]?13:hull==='heavy'?10:7
  const origin=V(),a=V(),b=V(),c=V(),ab=V(),ac=V()
  function split(mesh,matrix){
    const geometry=mesh.geometry
    const positions=geometry.attributes.position
    if(!positions||mesh.material.isShaderMaterial||mesh.material.transparent||
      mesh.isInstancedMesh||geometry.isInstancedBufferGeometry||Array.isArray(mesh.material))return
    // An indexed view of the remaining hull excludes pieces already
    // torn free. Respect its live triangle range in the final breakup.
    const index=geometry.index,{start,count}=geometry.drawRange
    const end=Math.min(index?index.count:positions.count,start+count)
    if(end<=start)return
    const subset=new Map()
    for(let j=start;j<end;j+=3){
      const u=index?index.getX(j):j,v=index?index.getX(j+1):j+1,w=index?index.getX(j+2):j+2
      a.fromBufferAttribute(positions,u).applyMatrix4(matrix)
      b.fromBufferAttribute(positions,v).applyMatrix4(matrix)
      c.fromBufferAttribute(positions,w).applyMatrix4(matrix)
      origin.copy(a).add(b).add(c).multiplyScalar(1/3)
      const z=Math.floor((origin.z/length+.5)*cells)
      const shell=origin.x**2+origin.y**2>(length*.084)**2
      const angle=Math.atan2(origin.y,origin.x)+(z%2)*.28
      const key=hull==='tower'?Math.floor(origin.y/(7*model.scale.y))*12+z:hull==='halo'&&shell?
        500+Math.floor((angle+Math.PI)*18/(2*Math.PI)):z*8+(shell?1+Math.floor((angle+7)*6/(2*Math.PI))%6:0)
      if(!zones.has(key))zones.set(key,{group:new T.Group(),area:0,center:V(),radius2:0})
      const part=zones.get(key)
      const area=Math.max(1e-10,.5*ab.subVectors(b,a).cross(ac.subVectors(c,a)).length())
      part.center.addScaledVector(origin,area)
      part.radius2+=area*origin.lengthSq()
      part.area+=area
      if(!subset.has(key))subset.set(key,[])
      subset.get(key).push(u,v,w)
    }
    if(!materials.has(mesh.material)){
      const mat=mesh.material.clone()
      mat.side=T.DoubleSide
      materials.set(mesh.material,mat)
    }
    const attributes={}
    for(const [name,attr] of Object.entries(geometry.attributes))attributes[name]=attr.clone()
    for(const [key,indices] of subset){
      const part=new T.BufferGeometry()
      for(const [name,attr] of Object.entries(attributes))part.setAttribute(name,attr)
      part.setIndex(indices)
      const piece=new T.Mesh(part,materials.get(mesh.material))
      piece.matrixAutoUpdate=false
      piece.matrix.copy(matrix)
      piece.frustumCulled=false
      zones.get(key).group.add(piece)
    }
  }
  function visit(node,frame){
    if(node.matrixAutoUpdate)node.updateMatrix()
    const matrix=frame.clone().multiply(node.matrix)
    if(node.isMesh)split(node,matrix)
    for(const child of node.children)visit(child,matrix)
  }
  const root=new T.Matrix4().makeScale(model.scale.x,model.scale.y,model.scale.z)
  for(const node of model.children)visit(node,root)
  const chunks=[]
  for(const part of zones.values()){
    const center=part.center.divideScalar(part.area)
    for(const child of part.group.children)child.matrix.setPosition(origin.setFromMatrixPosition(child.matrix).sub(center))
    const radius=Math.max(.15,Math.sqrt(Math.abs(part.radius2/part.area-center.lengthSq())))
    chunks.push({group:part.group,origin:center.applyQuaternion(q),rotation:q.clone(),
      weight:part.area**.83,radius})
  }
  return chunks
}

function hardware(parts,parent,length,rand){
  // A small fraction of the ship mass is in insulation, tank liners and
  // service runs. This mass is deducted from the main chunks by assembly().
  const count=parts.length
  const total=parts.reduce((s,p)=>s+p.weight,0)
  const scale=length/22
  const plate=new T.BoxGeometry(1,1,1)
  const tube=new T.CylinderGeometry(.5,.5,1,7)
  const tank=new T.CapsuleGeometry(.5,1.35,3,12)
  const stock=[0x75808b,0x292c32,0xbdbdb2,0xb78553,0xd1d0c8].map(color=>
    new T.MeshStandardMaterial({color,roughness:.56,metalness:.67}))
  for(let i=0;i<76;i++){
    const carrier=parts[Math.floor(rand()*count)]
    const r=scale*(.12+rand()*.46),canister=i<5,pipe=i>=5&&i<27
    const group=new T.Mesh(canister?tank:pipe?tube:plate,stock[i%stock.length])
    if(canister)group.scale.setScalar(.47*scale)
    else if(pipe)group.scale.set(.106*scale,3.7*r,.106*scale)
    else group.scale.set(1.62*r,.86*r,.038*scale)
    const rotation=Q().setFromAxisAngle(direction(rand),rand()*6.28)
    const origin=carrier.origin.clone().multiplyScalar(.75).addScaledVector(direction(rand),r)
    parent.add(group)
    parts.push({group,origin,rotation,radius:r*(pipe?1.82:1),weight:total*(canister?.0024:.00035)})
  }
}
function frozenDebris(f,parent,rand){
  const ice=[]
  if(!/ice/i.test(f.impact.kind||f.result))return ice
  const size=Math.max(.2,Math.min(14,f.impact.radius||2))
  const shade=new T.MeshStandardMaterial({color:0xa7b9cb,roughness:.46})
  for(let i=0;i<27;i++){
    const radius=size*(i<4?.25+.12*rand():.063+.095*rand())
    const geo=new T.IcosahedronGeometry(radius,1)
    const attr=geo.attributes.position
    for(let j=0;j<attr.count;j++){
      const x=attr.getX(j)/radius,y=attr.getY(j)/radius,z=attr.getZ(j)/radius
      const d=Math.min(1,.75+.17*Math.sin(3*x-4*y)+.13*Math.cos(8*y+z))*radius
      attr.setXYZ(j,x*d,y*d*.85,z*d)
    }
    geo.computeVertexNormals()
    const group=new T.Mesh(geo,shade)
    parent.add(group)
    ice.push({group,origin:direction(rand).multiplyScalar(size*rand()),rotation:Q(),
      radius,weight:radius**3})
  }
  return ice
}

function lightBurst(parent,event,rand){
  const {contact,normal,length,spread,cloud,rate}=event
  const ice=!!cloud
  const flash=new T.PointLight(ice?0xbae4ff:0xffae60,1,5*length)
  parent.add(flash)
  const n=64,pixels=new Uint8Array(4*n*n)
  for(let i=0;i<n*n;i++){
    const d2=((i%n+.5-n/2)**2+(Math.floor(i/n)+.5-n/2)**2)*4/n**2
    const power=Math.min(1,Math.exp(-51*d2)+.43*Math.exp(-8*d2)+.09*Math.exp(-4*d2))
    pixels.set([255,255,255,Math.round(255*power)],i*4)
  }
  const texture=new T.DataTexture(pixels,n,n)
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,color:ice?0xe6f4ff:0xffcb91,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}))
  parent.add(sprite)
  // A brief lens response remains visible even when the source lies
  // behind the pressure skin. The main burst itself is depth tested.
  const glare=new T.Sprite(sprite.material.clone())
  glare.material.depthTest=false
  glare.material.color.setHex(ice?0xe7f6ff:0xffdfa0)
  glare.renderOrder=20
  parent.add(glare)
  const count=ice?452:326
  const geom=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(6*count),3).setUsage(T.DynamicDrawUsage)
  const color=new T.BufferAttribute(new Float32Array(6*count),3).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position',position)
  geom.setAttribute('color',color)
  const rays=new T.LineSegments(geom,new T.LineBasicMaterial({vertexColors:true,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
  rays.frustumCulled=false
  parent.add(rays)
  const velocity=[],locations=[],life=[]
  for(let i=0;i<count;i++){
    const speed=(1.6+rand()**2*8)*Math.max(4,spread)
    velocity.push(direction(rand).addScaledVector(normal,rand()*.72).setLength(speed))
    locations.push(contact.clone().addScaledVector(direction(rand),rand()*length*.069))
    life.push(.26+rand()**2*2.67)
  }
  return (age,drift)=>{
    const t=rate*age
    const heat=Math.exp(-age*6)*(.68+.28*Math.cos(21*age))+.23*Math.exp(-age*1.7)
    sprite.position.copy(contact).add(drift)
    sprite.scale.setScalar(length*(1.15+age*.93))
    sprite.material.opacity=Math.min(1,heat*1.65)
    flash.position.copy(sprite.position).addScaledVector(normal,.046*length)
    flash.intensity=length**2*6.2*heat
    sprite.visible=age<2.45
    glare.visible=age<1.42
    glare.position.copy(sprite.position)
    glare.scale.setScalar(length*(.52+age*.81))
    glare.material.opacity=Math.min(.83,heat*1.11)
    rays.visible=age<3
    if(!rays.visible)return
    const p=V()
    for(let i=0;i<count;i++){
      const fade=Math.max(0,1-age/life[i])**1.55
      const v=velocity[i]
      p.copy(locations[i]).add(drift).addScaledVector(v,t)
      position.setXYZ(i*2,p.x,p.y,p.z)
      p.addScaledVector(v,-Math.min(t,rate*(.023+.016*fade)))
      position.setXYZ(i*2+1,p.x,p.y,p.z)
      color.setXYZ(2*i,fade*(ice?.73:1),fade*(ice?.88:.72),fade*(ice?1:.35))
      color.setXYZ(2*i+1,fade*(ice?.085:.36),fade*.1,fade*(ice?.22:.04))
    }
    position.needsUpdate=color.needsUpdate=true
  }
}

function animation(f,model,scene,camera){
  const group=new T.Group()
  group.name='Fracture / inertial fragments'
  const rand=random(6728+Math.floor(f.time*120))
  const parts=separateHull(model,f.hull,f.q)
  for(const p of parts)group.add(p.group)
  hardware(parts,group,lengths[f.hull]||20,rand)
  const ice=frozenDebris(f,group,rand)
  const event=breakBodies(f,parts,ice,rand)
  const flash=lightBurst(group,event,rand)
  const {ship,normal,spread,length,rate}=event
  const pieces=parts.concat(ice)
  const wake=f.result==='entryBreakup'?wakeDebris(f,group,pieces,event,rand):null
  const drift=V(),look=V(),view=V(),axis=V(),rotation=Q()
  const up=V(0,1,0).applyQuaternion(f.q)
  const side=V(1,0,0).applyQuaternion(f.q)
  const facing=V(.76,.26,1).normalize().applyQuaternion(f.q)
  const initial=camera.position.clone()
  // An internal failure has no preferred contact side. A surface strike
  // is observed from the free side of the contact tangent plane.
  if(f.result==='entryBreakup'){
    facing.set(1,.36,-.16).normalize().applyQuaternion(f.q)
    if(initial.length()>.8*length)facing.copy(initial).normalize()
  }else if(normal.lengthSq()&&f.result!=='breakup'){
    facing.projectOnPlane(normal)
    if(facing.lengthSq()<.022)facing.copy(side).projectOnPlane(normal)
    facing.normalize().addScaledVector(normal,1.17).normalize()
  }
  if(initial.length()<length*.87||initial.length()>length*6)initial.copy(facing)
  initial.normalize()
  if(initial.dot(facing)<.22)initial.copy(facing)
  if(Math.abs(up.dot(facing))>.92)up.copy(side)
  scene.add(group)
  return {
    pose(camera,age){
      const t=age*rate
      // Track net translation separately from ballistic separation. Switch
      // to a moving origin at large distances to keep sub-metre precision.
      drift.copy(ship.velocity).multiplyScalar(t).clampLength(0,2500)
      for(const p of pieces){
        p.group.position.copy(p.velocity).sub(ship.velocity).multiplyScalar(t).add(p.origin).add(drift)
        axis.copy(p.spin).normalize()
        rotation.setFromAxisAngle(axis,p.spin.length()*t)
        p.group.quaternion.copy(rotation).multiply(p.rotation)
      }
      flash(age,drift)
      if(wake)look.copy(wake(camera,age,t))
      else look.copy(ship.center).add(drift)
      view.copy(initial).lerp(facing,1-Math.exp(-age*2.06)).normalize()
        .applyAxisAngle(up,.078*age)
      const size=.78*length+1.17*spread*t+(wake?.11*length*age:0)
      const fov=54
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      const distance=size/Math.tan(fov*Math.PI/360)/Math.min(1,camera.aspect)
      camera.position.copy(look).addScaledVector(view,distance)
      camera.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(camera.position,look,up))
    },
    dispose(){
      scene.remove(group)
      const geometries=new Set(),materials=new Set(),textures=new Set()
      group.traverse(node=>{
        if(node.geometry&&!node.isSprite)geometries.add(node.geometry)
        if(node.material)materials.add(node.material)
        if(node.isSprite)textures.add(node.material.map)
      })
      for(const geometry of geometries)geometry.dispose()
      for(const material of materials)material.dispose()
      for(const texture of textures)texture.dispose()
    }
  }
}

// Each physical impact has one unique event object. Rendering depends on
// elapsed time, not frame count, so a dropped frame cannot change a trajectory.
export function makeFracture(scene){
  let active,replay
  return (f,model,camera,elapsed=0)=>{
    const hit=f.impact
    if(active!==hit){
      replay?.dispose()
      active=hit
      replay=hit?animation(f,model,scene,camera):null
    }
    if(!replay)return false
    replay.pose(camera,Math.max(0,elapsed))
    return true
  }
}

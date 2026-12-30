import * as T from 'three'
import {fireTrails,gasLag} from './entry-debris.js'

const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion()
const clamp=T.MathUtils.clamp

// The ship builders combine whole components by material. Keep that draw
// batching. Only once something tears do we need the old component boundaries.
function catalogue(model){
  const stock=[],bounds=new T.Box3(),box=new T.Box3()
  const a=V(),b=V(),c=V()
  function visit(node,parent){
    if(node.matrixAutoUpdate)node.updateMatrix()
    const frame=parent.clone().multiply(node.matrix)
    const source=node.geometry,sizes=source?.userData.partSizes
    if(sizes&&node.isMesh&&!source.index&&!node.material.transparent){
      const owner={node,source,frame,parts:[]}
      const p=source.attributes.position
      let first=0
      for(const count of sizes){
        box.makeEmpty()
        let area=0
        for(let i=first;i<first+count;i+=3){
          a.fromBufferAttribute(p,i).applyMatrix4(frame)
          b.fromBufferAttribute(p,i+1).applyMatrix4(frame)
          c.fromBufferAttribute(p,i+2).applyMatrix4(frame)
          box.expandByPoint(a).expandByPoint(b).expandByPoint(c)
          // Mean projected area of a tumbling convex body is one quarter
          // of its surface. Take the two-sided sheet limit for the sail.
          area+=b.sub(a).cross(c.sub(a)).length()*(node.name==='film'?.25:.125)
        }
        const center=box.getCenter(V()),span=box.getSize(V()).length()
        const item={owner,first,count,center,span,area,r:Math.hypot(center.x,center.y)}
        bounds.union(box)
        owner.parts.push(item)
        stock.push(item)
        first+=count
      }
    }
    for(const child of node.children)visit(child,frame)
  }
  visit(model,new T.Matrix4())
  const extent=bounds.getSize(V())
  const scale=Math.max(extent.x,extent.y,extent.z)
  const radius=Math.max(...stock.map(p=>p.r),.01)
  // Never pull out centreline tanks, complete hoops or the main keel.
  const fittings=stock.filter(p=>p.r>radius*.15&&p.span<.38*scale&&p.area>1e-5)
  return {fittings,scale,radius}
}

// Index-only views share the model's original vertex buffers and textures.
// Even the derelict using the same transport geometry remains untouched.
function view(geometry,count){
  const copy=new T.BufferGeometry()
  copy.attributes={...geometry.attributes}
  const Index=geometry.attributes.position.count>=65535?Uint32Array:Uint16Array
  copy.setIndex(new T.BufferAttribute(new Index(count),1))
  return copy
}
function fill(geo,items){
  const indices=geo.index.array
  let n=0
  for(const p of items)for(let j=p.first;j<p.first+p.count;j++)indices[n++]=j
  geo.setDrawRange(0,n)
  geo.index.needsUpdate=true
}
function releaseView(geo){
  // Dispose only the private index buffer and VAO. Source attributes
  // still belong to the original geometry after a retry or a hull change.
  geo.attributes={}
  geo.dispose()
}
function cut(patch,owners){
  const sections=new Map()
  for(const part of patch){
    part.gone=true
    if(!sections.has(part.owner))sections.set(part.owner,[])
    sections.get(part.owner).push(part)
  }
  const group=new T.Group(),center=V()
  let area=0
  for(const p of patch){
    area+=p.area
    center.addScaledVector(p.center,p.area)
  }
  center.divideScalar(area)
  for(const [owner,items] of sections){
    const {source,node,frame}=owner
    if(!owner.live){
      node.geometry=owner.live=view(source,source.attributes.position.count)
      owners.add(owner)
    }
    const part=view(source,items.reduce((s,p)=>s+p.count,0))
    fill(part,items)
    const mat=node.material.clone()
    mat.side=T.DoubleSide
    const piece=new T.Mesh(part,mat)
    piece.matrixAutoUpdate=false
    piece.matrix.copy(frame).setPosition(V().setFromMatrixPosition(frame).sub(center))
    piece.frustumCulled=false
    group.add(piece)
  }
  // Overlapping layers of plating and service lines shadow each other.
  area=Math.min(area,patch[0].span**2*.58)
  return {group,center,area,radius:patch[0].span*.5}
}

// Progressive failures start with exposed fittings. Later cracks propagate
// through the fasteners of larger panels and take neighbouring hardware too.
function detach(stock,event,wave,owners){
  const {scale,radius,fittings}=stock
  const wind=event.direction.clone().applyQuaternion(event.q.clone().invert())
  const parts=[]
  let total=0
  for(let n=0;n<5;n++){
    const phase=((wave*5+n)*.618034+.173)%1
    const angle=(wave*2.4+n*2.1+.73)
    const target=scale*(.071+wave*.025)*[1,.46,.7,.34,.92][n]
    let lead,best=-Infinity
    for(const p of fittings){
      if(p.gone||p.owner.node.material.isMeshBasicMaterial)continue
      const around=(p.center.x*Math.cos(angle)+p.center.y*Math.sin(angle))/p.r
      const exposure=p.r/radius+.66*p.center.dot(wind)/scale
      const score=exposure+.72*around-.82*Math.abs(Math.log(p.span/target))+
        .15*Math.log(p.area/p.span**2)
      if(score>best){best=score;lead=p}
    }
    if(!lead)break
    const patch=fittings.filter(p=>!p.gone&&p.span<=lead.span*1.09&&
      p.center.distanceTo(lead.center)<lead.span*.38)
    const piece=cut([lead,...patch.filter(p=>p!==lead)],owners)
    piece.phase=phase
    piece.weight=piece.area**.76*(.55+phase)
    total+=piece.weight
    parts.push(piece)
  }
  for(const owner of owners)fill(owner.live,owner.parts.filter(p=>!p.gone))
  for(const p of parts)p.mass=event.mass*p.weight/total
  return parts
}

// The first fraction of a second is a peeling joint, then a free rigid
// body. Keep release poses in the event's inertial frame, independent of
// later turns, camera cuts and render frame rate.
function motion(p,event,n){
  const {speed,pressure,spin,q,drag}=event
  const axis=event.direction.lengthSq()?event.direction:V(0,0,-1).applyQuaternion(q)
  const {group,phase,radius,mass,area}=p
  const origin=p.center.clone().applyQuaternion(q)
  const outward=origin.clone().projectOnPlane(axis).normalize()
  if(outward.lengthSq()<.5){
    const normal=Math.abs(axis.x)<.9?V(1,0,0):V(0,1,0)
    outward.copy(normal).projectOnPlane(axis).normalize()
  }
  const hinge=V().crossVectors(axis,outward).normalize()
  const omega=spin.clone().applyQuaternion(q)
  const turn=omega.clone().normalize()
  const lever=Math.max(.04,radius*.63)
  const pivot=origin.clone().addScaledVector(axis,-lever)
  const delay=n*(.151+.04*phase)
  const dragArea=area*1.22/mass
  const load=pressure*dragArea
  const peel=(.46+.38*phase)*clamp(1.08/(1+Math.sqrt(load)*.003),.52,1)
  const angle=.69+.52*phase
  const initialSpin=angle*1.65/peel
  const body=Q(),fold=Q(),arm=V(),launch=V(),tumble=Q(),lift=V()
  const rot=hinge.clone().multiplyScalar(initialSpin).add(omega)
    .addScaledVector(outward,.15*Math.sqrt(load/lever)*(phase-.5))
  const rate=rot.length()
  rot.normalize()
  return (age,rupture)=>{
    // Abrupt terminal failure also breaks any fastener still holding.
    const t=Math.max(0,age-Math.min(rupture,delay+peel))
    const u=clamp((age-t-delay)/peel,0,1)
    const progress=u**1.65
    body.setFromAxisAngle(turn,omega.length()*(age-t))
    fold.setFromAxisAngle(hinge,angle*progress)
    arm.copy(axis).multiplyScalar(lever).applyQuaternion(fold)
    group.position.copy(pivot).add(arm).applyQuaternion(body)
    group.quaternion.copy(body).multiply(fold).multiply(q)
    if(t>0){
      launch.crossVectors(hinge,arm).multiplyScalar(initialSpin).applyQuaternion(body)
      launch.add(lift.crossVectors(omega,group.position))
      // Both objects are decelerating. Use the difference of two quadratic
      // drag trajectories at the release density, not the full orbital speed.
      const lag=gasLag(speed,pressure,dragArea,t)
      const ship=gasLag(speed,pressure,drag/Math.max(pressure,1e-8),t)
      group.position.addScaledVector(launch,t).addScaledVector(axis,ship-lag)
        .addScaledVector(outward,(.07+.19*phase)*lag)
      group.quaternion.premultiply(tumble.setFromAxisAngle(rot,rate*t))
    }
    return Math.max(progress,Math.min(1,t*10))
  }
}

// Heat concentrates at the exposed edge and falls off over the sheltered
// face. Evaluate in view space so a tumbling dark panel stays readable.
function hotEdge(p,direction){
  const flow=new T.Vector4(...direction.toArray(),1/Math.max(.01,p.radius))
  for(const {material} of p.group.children){
    if(!material.isMeshStandardMaterial)continue
    material.onBeforeCompile=shader=>{
      shader.uniforms.panelFlow={value:flow}
      shader.uniforms.panelCentre={value:p.group.position}
      shader.fragmentShader='uniform vec3 panelCentre;\nuniform vec4 panelFlow;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          vec3 airDir=mat3(viewMatrix)*panelFlow.xyz;
          vec3 arm=-vViewPosition-(viewMatrix*vec4(panelCentre,1.)).xyz;
          float edge=smoothstep(.08,.81,dot(arm,airDir)*panelFlow.w);
          totalEmissiveRadiance*=.061+.12*abs(dot(normal,airDir))+.91*edge*edge;
        `)
    }
  }
}

function burst(parent,event,parts,color){
  const group=new T.Group()
  parent.add(group)
  const side=V()
  const trails=fireTrails(group,color,parts)
  const pose=parts.map((p,i)=>{
    group.add(p.group)
    hotEdge(p,event.direction)
    return motion(p,event,i)
  })
  return {
    event,group,
    update(camera,age,rupture){
      const axis=event.direction
      side.crossVectors(axis,camera.position).normalize()
      const light=event.glow*Math.exp(-.4*age)
      for(let i=0;i<parts.length;i++){
        const p=parts[i],opened=pose[i](age,rupture)
        // A failing joint heats immediately. In a hypersonic skim there
        // may be very little physical time for the loose edge to travel.
        const flash=(.32+.42*p.phase)*Math.exp(-age*4)
        const heat=light*Math.max(flash,Math.sqrt(opened))*(.77+.22*Math.cos(age*26+i))
        for(const obj of p.group.children)obj.material.emissive?.setRGB(heat*.97,heat*.071,heat*.008)
        const width=(.11+p.radius*.43)*Math.sqrt(opened)
        trails.set(i,p.group.position,axis,side,width,width*(7+14*p.phase))
      }
      trails.update(age,1.52*light)
    },
    dispose(){
      parent.remove(group)
      group.traverse(o=>{
        if(!o.isMesh)return
        if(o.material.isShaderMaterial)o.geometry.dispose()
        else releaseView(o.geometry)
        o.material.dispose()
      })
    }
  }
}

export function makeShedding(scene){
  let current,stock,model,next=0
  const owners=new Set(),active=new Set()
  return (f,ship,camera,first)=>{
    if(current!==f.shed||model!==ship||next>current?.length){
      for(const b of active)b.dispose()
      active.clear()
      for(const owner of owners){
        owner.node.geometry=owner.source
        releaseView(owner.live)
      }
      owners.clear()
      current=f.shed;model=ship;stock=null;next=0
    }
    if(!current?.length)return
    stock??=catalogue(ship)
    const time=f.time+(f.wreckTime||0)*(f.impact?.rate||0)
    while(next<current.length){
      const event=current[next]
      const parts=detach(stock,event,next++,owners)
      if(parts.length)active.add(burst(scene,event,parts,f.air?.profile.plasma??0xff7134))
    }
    for(const b of active){
      const age=time-b.event.time
      if(age>4.5){
        b.dispose()
        active.delete(b)
      }else{
        b.group.visible=!first||!!f.impact
        b.update(camera,age,f.impact?f.time-b.event.time:Infinity)
      }
    }
  }
}

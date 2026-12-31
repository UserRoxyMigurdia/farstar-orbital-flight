import * as T from 'three'
import {scanIce} from './ring-space.js'
import {polarAxis} from './cruise.js'

const V=(...args)=>new T.Vector3(...args)
const tau=2*Math.PI
const variants=6

// Wind-sculpted looking edges would be inappropriate here. Intersect several
// fracture planes with an irregular ellipsoid, then roughen the broken faces.
// The same shape, orientation and surface colour recur across levels of detail.
function shard(type,detail){
  const g=new T.IcosahedronGeometry(1,detail)
  const p=g.attributes.position
  const tint=[]
  const n=type+1
  const a=V(),u=V(),v=V()
  const cuts=Array.from({length:9},(_,j)=>{
    const angle=n*1.13+j*2.4
    const axis=V(Math.sin(angle),j/4-1,Math.cos(angle)).normalize()
    return [axis,.52+.25*Math.cos(j*1.2+n)**2]
  })
  for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i)
    const {x,y,z}=a
    const ridges=Math.sin(4*x+5*z+n)*Math.sin(7*y-2*z+n)
    const pits=Math.sin(21*x-5*y)*Math.sin(24*z+n)
    let radius=1+.13*ridges
    for(const [axis,d] of cuts){
      const dot=a.dot(axis)
      if(dot>.35)radius=Math.min(radius,d/dot)
    }
    radius*=1+.062*pits+.047*Math.cos(x*12+z*4+n)*Math.sin(y*9)
    p.setXYZ(i,x*radius,y*radius*(.72+.2*Math.sin(n*2)),z*radius*(.76+.16*Math.cos(n*3)))
    const c=.58+.26*radius+.094*ridges+.081*pits
    tint.push(c,c*.984,c*.968)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.computeVertexNormals()
  // Blend the facets at close range, retaining sharp ice cleavage planes.
  const normal=g.attributes.normal
  for(let i=0;i<p.count;i++){
    u.fromBufferAttribute(p,i).normalize()
    v.fromBufferAttribute(normal,i).lerp(u,.19).normalize()
    normal.setXYZ(i,v.x,v.y,v.z)
  }
  return g
}

// Periodic detail on a physical surface. No screen-space noise or camera
// particles, even at high relative speed.
function iceSurface(){
  const n=128,bytes=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=tau*i/n,v=tau*j/n,offset=4*(j*n+i)
    const frost=Math.sin(5*u+1.8*Math.cos(8*v))+Math.cos(11*v+4*Math.sin(3*u))
    const grit=Math.sin(27*u+7*Math.sin(21*v))*Math.sin(49*v+Math.cos(13*u))
    const crack=Math.exp(-23*Math.abs(Math.sin(2*u+4*v+.3*frost)))
    const rough=178+17*frost+31*grit-82*crack
    bytes.set([rough,rough,rough,255],offset)
  }
  const texture=new T.DataTexture(bytes,n,n)
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.repeat.set(3,2)
  texture.needsUpdate=true
  return new T.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.016,
    vertexColors:true,metalness:0,roughness:.73})
}

function batches(group,compact){
  const material=iceSurface()
  return Array.from({length:variants},(_,type)=>[7,2,0].map((detail,lod)=>{
    const count=(compact?[32,96,950]:[64,196,2240])[lod]
    const mesh=new T.InstancedMesh(shard(type,detail),material,count)
    mesh.count=0
    mesh.frustumCulled=false // individual particles are culled while scanning
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }))
}

export function makeRingMesh(scene,compact=false){
  const group=new T.Group()
  group.name='Saturn / resolved ring ice'
  scene.add(group)
  // A second population represents optically unresolved grains. Their
  // positions follow the local orbital streams, with the same depth test
  // as the resolved ice. Individual grains have no collision volume.
  const maxGrains=compact?5800:16400
  const grains=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(maxGrains*3),3)
  const hues=new T.BufferAttribute(new Float32Array(maxGrains*4),4)
  grains.setAttribute('position',points.setUsage(T.DynamicDrawUsage))
  grains.setAttribute('color',hues.setUsage(T.DynamicDrawUsage))
  const veil=new T.Points(grains,new T.PointsMaterial({
    size:.104,vertexColors:true,transparent:true,opacity:.68,depthWrite:false
  }))
  veil.frustumCulled=false
  group.add(veil)
  let pool,meshes,used,shattered
  const normal=V(),radial=V(),along=V()
  const rotation=new T.Quaternion(),matrix=new T.Matrix4()
  const eye=V(),forward=V(),pos=V(),scale=V(),axis=V(),color=new T.Color()
  const limit=compact?1420:2080
  let time=0,focal=0,cosine=0
  function draw(x,y,z,size,id){
    if(id===shattered)return
    pos.set(x,y,z).sub(eye)
    const d=pos.length()
    if(pos.dot(forward)+size*1.4<cosine*d||d>=limit)return
    if(d>45&&used<maxGrains){
      let seed=id
      const count=d<650?10:4
      const fade=T.MathUtils.smoothstep(d,45,100)*(1-T.MathUtils.smoothstep(d,limit*.57,limit))
      for(let j=0;j<count&&used<maxGrains;j++){
        seed=(Math.imul(1664525,seed)+1013904223)>>>0
        const a=((seed&255)-127)*.054,b=(((seed>>8)&255)-127)*.033,c=(((seed>>16)&255)-127)*.206
        const light=(.22+(seed>>>24)/255)*.47
        points.setXYZ(used,x+a*radial.x+b*normal.x+c*along.x,
          y+a*radial.y+b*normal.y+c*along.y,z+a*radial.z+b*normal.z+c*along.z)
        hues.setXYZW(used,light*.83,light*.91,light,fade)
        used++
      }
    }
    const pixels=size*focal/Math.max(d,1)
    if(pixels<.26)return
    const lod=pixels>11?0:pixels>3?1:2
    const levels=pool[id%variants]
    let mesh=levels[lod]
    if(mesh.count>=mesh.instanceMatrix.count)mesh=levels[2]
    if(mesh.count>=mesh.instanceMatrix.count)return
    const index=mesh.count++
    pos.set(x,y,z)
    axis.set((id&255)-127,(id>>8&255)-127,(id>>16&255)-127).normalize()
    rotation.setFromAxisAngle(axis,(id>>>24)*tau/256+time*(.023+.12*((id>>>12)&31)/31)/(size+.45))
    scale.setScalar(size*(1-T.MathUtils.smoothstep(d,.73*limit,limit)))
    matrix.compose(pos,rotation,scale)
    mesh.setMatrixAt(index,matrix)
    const brightness=.38+.53*((id>>>16)&63)/63
    const impurities=((id>>>5)&31)/31
    color.setRGB(brightness*(.83+.17*impurities),brightness*.91,brightness*(1-.21*impurities))
    mesh.setColorAt(index,color)
  }
  return (f,camera,height)=>{
    group.visible=false
    if(f.body!=='saturn'||(f.arrival&&f.passageTime<5.5))return
    const center=f.p.clone().add(f.world.radial)
    normal.copy(polarAxis(f.world,f.orbitTime))
    if(Math.abs(center.dot(normal))>limit+camera.position.length()+16)return
    radial.copy(center).projectOnPlane(normal).normalize()
    along.crossVectors(normal,radial)
    if(!pool){
      pool=batches(group,compact)
      meshes=pool.flat()
    }
    group.visible=true
    used=0
    for(const m of meshes)m.count=0
    shattered=f.impact?.iceId
    time=f.orbitTime
    eye.copy(camera.position)
    forward.set(0,0,-1).applyQuaternion(camera.quaternion)
    const tan=Math.tan(.5*camera.fov*Math.PI/180)
    cosine=1/Math.sqrt(1+tan*tan*(1+camera.aspect**2))
    focal=Math.min(height*.5,compact?380:670)/tan
    scanIce(f.p,time,limit+eye.length(),draw)
    grains.setDrawRange(0,used)
    points.needsUpdate=hues.needsUpdate=true
    for(const m of meshes){
      m.visible=m.count>0
      if(!m.visible)continue
      for(const attr of [m.instanceMatrix,m.instanceColor]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,m.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
}

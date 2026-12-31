import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Ship coordinates in metres. A panel's +Z face carries the switches.
// Bake the fixed hardware into shared buffers once, including its decals.
const V=(...p)=>new T.Vector3(...p)
export const origin=new T.Matrix4()
export function frame(parent,x=0,y=0,z=0,ax=0,ay=0,az=0){
  const local=new T.Matrix4().makeRotationFromEuler(new T.Euler(ax,ay,az,'YXZ'))
  return local.setPosition(x,y,z).premultiply(parent)
}
export function meshAt(scene,transform,shape,material){
  const mesh=new T.Mesh(shape,material)
  transform.decompose(mesh.position,mesh.quaternion,mesh.scale)
  scene.add(mesh)
  return mesh
}
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
// Hammered paint, fine machining marks and occasional exposed substrate.
// Map in metres so the same finish works on a bulkhead and a small latch.
function finish(){
  let seed=375
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const c=canvas(512,512),img=c.createImageData(512,512)
  for(let i=0;i<img.data.length;i+=4){
    const v=185+54*random()
    img.data.set([v,v,v,255],i)
  }
  c.putImageData(img,0,0)
  for(let i=0;i<4100;i++){
    const x=random()*512,y=random()*512,d=random()**6*86+1
    c.strokeStyle=random()<.44?'rgba(23,23,23,.24)':'rgba(255,255,255,.59)'
    c.lineWidth=random()**3*1.2+.24
    const a=i%4===0?random()*6.28:random()*.048
    c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);c.stroke()
  }
  for(let i=0;i<145;i++){
    const x=random()*512,y=random()*512,r=random()**3*50+4
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'#1e1e1e26');g.addColorStop(1,'#1e1e1e00')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  const map=new T.CanvasTexture(c.canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}
export function cabinKit(scene,modular=false){
  const map=finish()
  // Reuse the unit box for the large prefabricated cabin sections.
  const cube=modular?new T.BoxGeometry():null
  const paint=(metalness,roughness)=>new T.MeshStandardMaterial({
    vertexColors:true,map,metalness,roughness,bumpMap:map,bumpScale:.00031,roughnessMap:map})
  const enamel=paint(.36,.77),metal=paint(.84,.44),rubber=paint(.08,1)
  const lamp=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  let stamps,ink,left,top,rowHeight
  const pages=new Set()
  function newSheet(){
    stamps=canvas(2048,1024)
    const inkMap=new T.CanvasTexture(stamps.canvas)
    inkMap.colorSpace=T.SRGBColorSpace;inkMap.anisotropy=4
    ink=new T.MeshStandardMaterial({map:inkMap,transparent:true,depthWrite:false,
      vertexColors:true,metalness:.12,roughness:.74,emissiveMap:inkMap,emissive:0x464644})
    pages.add(ink)
    left=top=rowHeight=0
  }
  const labels=new Map()
  let batches=new Map()
  const color=new T.Color(),pt=V(),n=V(),normal=new T.Matrix3()
  function part(m,geo,hex,material=enamel,uv=null){
    if(!batches.has(material))batches.set(material,{position:[],normal:[],color:[],uv:[],index:[]})
    const b=batches.get(material),base=b.position.length/3
    const {position:p,normal:ns,uv:tex}=geo.attributes
    color.setHex(hex)
    normal.getNormalMatrix(m)
    for(let i=0;i<p.count;i++){
      pt.fromBufferAttribute(p,i).applyMatrix4(m)
      n.fromBufferAttribute(ns,i).applyMatrix3(normal).normalize()
      b.position.push(pt.x,pt.y,pt.z)
      b.normal.push(n.x,n.y,n.z)
      // Brighter paint on radiused edges where hands rub through the coating.
      const k=material===enamel&&Math.max(Math.abs(ns.getX(i)),Math.abs(ns.getY(i)),Math.abs(ns.getZ(i)))<.985?1.5:1
      b.color.push(color.r*k,color.g*k,color.b*k)
      if(uv)b.uv.push(uv.x+tex.getX(i)*uv.w,uv.y+tex.getY(i)*uv.h)
      else if(modular){
        const x=Math.abs(n.x),y=Math.abs(n.y),z=Math.abs(n.z)
        if(y>=x&&y>=z)b.uv.push(pt.x,pt.z)
        else b.uv.push(x>z?pt.z:pt.x,pt.y)
      }else b.uv.push(pt.x*3.5+pt.z*2.1,pt.y*3.5+pt.z*1.7)
    }
    if(geo.index)for(const value of geo.index.array)b.index.push(base+value)
    else for(let i=0;i<p.count;i++)b.index.push(base+i)
  }
  function box(m,x,y,z,w,h,d,hex,r=0,mat){
    if(cube&&!r&&w>0&&h>0&&d>0)return part(frame(m,x,y,z).scale(V(w,h,d)),cube,hex,mat)
    part(frame(m,x,y,z),r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),hex,mat)
  }
  const discs=new Map()
  function disk(m,x,y,z,r,d,hex,mat=metal,sides=16){
    if(!discs.has(sides))discs.set(sides,new T.CylinderGeometry(1,1,1,sides).rotateX(Math.PI/2))
    part(frame(m,x,y,z).scale(V(r,r,d)),discs.get(sides),hex,mat)
  }
  function tube(m,points,r,hex,mat=metal,smooth=2){
    const line=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    part(m,new T.TubeGeometry(line,Math.max(2,points.length*smooth),r,9,false),hex,mat)
  }
  function fastener(m,x,y,z,r=.005){
    disk(m,x,y,z,r*1.35,.0016,0x171a1e,rubber,12)
    disk(m,x,y,z+.0014,r,.0028,0xa6a4a1,metal,10)
    disk(m,x,y,z+.0029,r*.51,.0004,0x171818,rubber,6)
  }
  function plate(m,x,y,z,w,h,hex=0x30363b,r=.003){
    box(m,x,y,z-.004,w,h,.008,hex,r)
    for(const i of [-1,1])for(const j of [-1,1])
      fastener(m,x+(w/2-.009)*i,y+(h/2-.009)*j,z,.0035)
  }
  function label(m,x,y,z,w,h,text,color='#dedcce',bg=''){
    const key=text+color+bg+Math.round(100*w/h)
    if(!labels.has(key)){
      const H=h>.8?160:h>.2?80:40,W=Math.min(2044,Math.max(24,Math.round(H*w/h)))
      if(!ink)newSheet()
      if(left+W+4>2048){top+=rowHeight+4;left=rowHeight=0}
      if(top+H+4>1024)newSheet()
      const x0=left+2,y0=top+2
      if(bg){stamps.fillStyle=bg;stamps.fillRect(x0,y0,W,H)}
      stamps.fillStyle=color
      stamps.textAlign='center';stamps.textBaseline='middle'
      stamps.font='bold '+Math.round(H*.85)+'px Consolas,"Microsoft YaHei",sans-serif'
      stamps.fillText(text,x0+W/2,y0+H*.54,W-4)
      labels.set(key,{ink,x:x0/2048,y:1-(y0+H)/1024,w:W/2048,h:H/1024})
      left+=W+4;rowHeight=Math.max(rowHeight,H)
    }
    const tile=labels.get(key)
    part(frame(m,x,y,z),new T.PlaneGeometry(w,h),0xffffff,tile.ink,tile)
  }
  function joint(m,construct){
    const parent=batches,group=new T.Group()
    batches=new Map()
    m.decompose(group.position,group.quaternion,group.scale)
    construct()
    build(group)
    scene.add(group)
    batches=parent
    return group
  }
  function build(container=scene){
    for(const [material,b] of batches){
      const g=new T.BufferGeometry()
      for(const name of ['position','normal','color','uv'])
        g.setAttribute(name,new T.Float32BufferAttribute(b[name],name==='uv'?2:3))
      g.setIndex(b.index)
      const mesh=new T.Mesh(g,material)
      const decal=pages.has(material)
      mesh.castShadow=mesh.receiveShadow=!decal&&material!==lamp&&!(modular&&(material.transparent||material.isMeshBasicMaterial))
      mesh.renderOrder=decal?2:0
      container.add(mesh)
    }
    batches.clear()
  }
  return {part,box,disk,tube,fastener,plate,label,metal,rubber,lamp,joint,build,enamel}
}

import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Right-handed hull coordinates. +X forward, +Y dorsal. All dimensions in metres.
// All ships use the same matte clay. Tone changes only separate skins and recesses.
export const pi=Math.PI,tau=2*pi,V=(...p)=>new T.Vector3(...p),sym=[-1,1]
export const polar=(x,r,a,t=0)=>[x,r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a)]
export const lerp=(a,b,t)=>a+(b-a)*t
export const span=(n,fn)=>{for(let i=0;i<n;i++)fn(i,i/Math.max(n-1,1))}
export const circle=(n,fn,off=0)=>span(n,i=>fn(off+tau*i/n,i))
const zero=[0,0,0],mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.035,side:T.DoubleSide})
function attach(g,m,p=zero,r=zero){
  m.position.set(...p)
  if(Array.isArray(r))m.rotation.set(...r)
  else m.quaternion.copy(r)
  g.add(m)
  return m
}
export function group(g,p,r){return attach(g,new T.Group(),p,r)}
function piece(g,geo,tone,p,r){
  const m=attach(g,new T.Mesh(geo,mat),p,r)
  m.userData.tone=tone??1
  return m
}
export function box(g,p,size,tone=1,b=0,r){
  return piece(g,b?new RoundedBoxGeometry(...size,1,b):new T.BoxGeometry(...size),tone,p,r)
}
export function orb(g,p,size,tone=1,segs=36){
  const o=piece(g,new T.SphereGeometry(1,segs,Math.ceil(segs*.62)),tone,p)
  if(Array.isArray(size))o.scale.set(...size)
  else o.scale.setScalar(size)
  return o
}
export function rod(g,A,B,ra,rb=ra,tone=1,n=10,open=false){
  const a=V(...A),b=V(...B),v=b.clone().sub(a)
  if(v.length()<1e-5)return
  const geo=new T.CylinderGeometry(rb,ra,v.length(),n,1,open)
  if(n<=10)geo.computeVertexNormals()
  return piece(g,geo,tone,a.lerp(b,.5).toArray(),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
}
export function tube(g,p,len,r,tone=1,end=r,n=40,open=false){
  const [x,y,z]=p
  return rod(g,[x-len*.5,y,z],[x+len*.5,y,z],r,end,tone,n,open)
}
export function hoop(g,p,r,w,tone=1,n=72){
  return piece(g,new T.TorusGeometry(r,w,8,n),tone,p,[0,pi/2,0])
}
export function pipe(g,pts,r,tone=1){
  const c=new T.CatmullRomCurve3(pts.map(p=>V(...p)))
  return piece(g,new T.TubeGeometry(c,pts.length*5,r,7),tone)
}
export function slab(g,points,depth,p=zero,tone=1,bevel=0,r){
  const shp=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const b=Math.min(depth*.44,bevel)
  const geo=new T.ExtrudeGeometry(shp,{depth:depth-2*b,bevelEnabled:b>0,bevelSegments:1,bevelThickness:b,bevelSize:b,curveSegments:5})
  geo.translate(0,0,b-depth/2)
  return piece(g,geo,tone,p,r)
}
export function deck(g,points,depth,p=zero,tone=1,b=.11){
  return slab(g,points,depth,p,tone,b,[pi/2,0,0])
}
export function sector(g,x,r,R,a,b,d,tone=1,edge=0,n=Math.max(3,Math.ceil((b-a)*16))){
  const poly=[]
  span(n+1,(_,t)=>{const h=lerp(a,b,t);poly.push([-R*Math.sin(h),R*Math.cos(h)])})
  span(n+1,(_,t)=>{const h=lerp(b,a,t);poly.push([-r*Math.sin(h),r*Math.cos(h)])})
  return slab(g,poly,d,[x,0,0],tone,edge,[0,pi/2,0])
}
// Parametric skins. The second coordinate may wrap around a closed section.
export function skin(g,fn,n,m,tone=1,wrap=false,flat=false){
  const geo=new T.BufferGeometry(),points=[],tri=[]
  const stride=wrap?m:m+1
  for(let i=0;i<=n;i++)for(let j=0;j<stride;j++){
    points.push(...fn(i/n,j/m))
    if(i===n||j>=m)continue
    const a=i*stride+j,b=i*stride+(j+1)%stride
    tri.push(a,b,a+stride,b,b+stride,a+stride)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(tri)
  const res=flat?geo.toNonIndexed():geo
  res.computeVertexNormals()
  return piece(g,res,tone)
}
const section=[[1,0],[.66,.79],[.23,1],[-.43,.91],[-1,.52],[-1,-.52],[-.43,-.91],[.23,-1],[.66,-.79]]
const oct=[[1,.63],[.56,1],[-.59,1],[-1,.57],[-1,-.57],[-.59,-1],[.56,-1],[1,-.63]]
export function loft(g,stations,tone=1,shape=section){
  const rings=stations.map(([x,h,w,y=0,z=0])=>shape.map(([a,b])=>[x,y+a*h,z+b*w]))
  const end=([x,h,w,y=0,z=0])=>shape.map(()=>[x,y,z])
  rings.unshift(end(stations[0]));rings.push(end(stations.at(-1)))
  return skin(g,(u,v)=>rings[Math.round(u*(rings.length-1))][Math.round(v*shape.length)],rings.length-1,shape.length,tone,true,true)
}
export function chamfer(g,stations,tone){
  return loft(g,stations,tone,oct)
}
export function vent(g,p,l,w,count=8,angle=0){
  const h=group(g,p,[0,angle,0])
  box(h,zero,[l,.13,w],.29)
  span(count,(i,t)=>box(h,[(t-.5)*l*.92,.105,0],[l*.57/count,.17,w*.94],.81,0,[0,0,-.26]))
}
export function nozzle(g,p,r,rot=zero){
  const h=group(g,p,rot)
  h.scale.setScalar(r)
  h.userData.jet='main'
  tube(h,[.2,0,0],.56,1.12,.89,1.04,32)
  tube(h,[-.19,0,0],.38,.67,.68,.9,32)
  tube(h,[-.91,0,0],1.15,1,.83,.63,40,true)
  tube(h,[-.9,0,0],1.13,.92,.45,.56,40,true)
  tube(h,[-.365,0,0],.065,.57,.18)
  hoop(h,[-1.48,0,0],.96,.052,.94,40)
  hoop(h,[-.37,0,0],.68,.066,.95,40)
  circle(10,a=>rod(h,polar(-.45,.713,a),polar(-1.33,.964,a),.023,.034,.96,5))
  return h
}
export function ribs(g,x,r,n,len,w,tone=1){
  circle(n,a=>box(g,polar(x,r,a),[len,w*.42,w],tone,0,[a,0,0]))
}
// Flatten every assembly into a single indexed mesh for the gallery and GLB.
export function finish(root){
  root.updateMatrixWorld(true)
  let nv=0,ni=0
  root.traverse(o=>{if(o.isMesh){
    const g=o.geometry
    nv+=g.attributes.position.count
    ni+=g.index?.count||g.attributes.position.count
  }})
  const pos=new Float32Array(nv*3),norm=new Float32Array(nv*3),color=new Uint8Array(nv*3)
  const faces=nv>65535?new Uint32Array(ni):new Uint16Array(ni)
  const point=V(),normalMatrix=new T.Matrix3()
  nv=0;ni=0
  root.traverse(o=>{
    if(!o.isMesh)return
    const geo=o.geometry,{position,normal}=geo.attributes
    const shade=Math.round(225*o.userData.tone)
    normalMatrix.getNormalMatrix(o.matrixWorld)
    const reverse=o.matrixWorld.determinant()<0
    const count=geo.index?.count||position.count
    for(let j=0;j<count;j++){
      const k=reverse?j+(j%3===0?0:j%3===1?1:-1):j
      faces[ni++]=nv+(geo.index?geo.index.getX(k):k)
    }
    for(let i=0;i<position.count;i++,nv++){
      point.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld).toArray(pos,3*nv)
      point.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(norm,3*nv)
      color.fill(shade,nv*3,nv*3+3)
    }
    geo.dispose()
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(norm,3))
  geo.setAttribute('color',new T.BufferAttribute(color,3,true))
  geo.setIndex(new T.BufferAttribute(faces,1))
  geo.center()
  geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,mat)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

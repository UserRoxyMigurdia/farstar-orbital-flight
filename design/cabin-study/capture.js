import * as T from 'three'
import {buildHull} from '../../src/fleet-models.js'
import {cabinModel} from '../../src/cabin-model.js'
import {deck} from '../../src/deck-walk.js'
import {pilotDistance} from '../../src/deck-layout.js'
import {X,Z,theta,step,sectors,ringPlane,spokeA,spokeB,turn,radius,floor} from '../../src/halo-layout.js'
import {hold} from '../../src/cargo-layout.js'
import {pressureSuit,animateSuit} from '../../src/crew.js'
import {Flight} from '../../src/flight.js'
import {fleet} from '../../src/harbor.js'

const V=(...p)=>new T.Vector3(...p)
const dir=[V(-1,0,0),V(0,1,0),V(0,0,-1)]
const up=[V(0,1,0),V(1,0,0),V(0,1,0)]
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setClearColor(0,0)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.34
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap

function bounds(root){
  root.updateMatrixWorld(true)
  const bb=new T.Box3()
  root.traverseVisible(o=>{
    if(!o.isMesh||o.material.isShaderMaterial||o.material.transparent&&!o.material.depthWrite)return
    bb.expandByObject(o,true)
  })
  return bb
}
function wrap(object){
  const scene=new T.Scene()
  const main=new T.DirectionalLight(0xfff4e8,3.8)
  const edge=new T.DirectionalLight(0xd7ecff,2.2)
  const fill=new T.HemisphereLight(0xe4f2ff,0x95a7ba,1.36)
  main.position.set(-4,7,-4)
  edge.position.set(4,1,4)
  scene.add(object,main,edge,fill)
  return scene
}

function cabin(f){
  let scene
  // Get the actual scene assembled by the current game, including the
  // optional aft room and operator. No proxy volume or replacement shell.
  const player={visible:true,x:.12,z:7.3,floor:deck.floor,level:0,
    distance:0,stride:0,clock:0,facing:Math.PI,eye:V(0,.4,4)}
  const sun=new T.DirectionalLight(0xfff9e8,3.2)
  sun.position.set(-2,3,-5)
  cabinModel(false).draw({clearDepth(){},render(s){scene=s}},new T.PerspectiveCamera(),
    f,0,sun,null,true,f.heavy?player:null)
  scene.traverse(o=>{
    if(o.isMesh&&o.material.isShaderMaterial)o.visible=false
    if(o.isLight)o.castShadow=false
  })
  const sample=new T.DirectionalLight(0xfff1dd,2.6)
  sample.position.set(-3,5,1)
  scene.add(sample,new T.HemisphereLight(0xe1f7ff,0xf5dbc6,1.1))
  if(f.hull==='halo'){
    const face=new T.DirectionalLight(0xceeeff,5.5)
    face.position.set(2,3,-8)
    scene.add(face)
  }
  return scene
}

function picture(scene,bb,id,cut=false,hull=false,section){
  const center=bb.getCenter(V()),extent=bb.getSize(V())
  const z=id===2?extent.x:extent.z,y=id===1?extent.x:extent.y
  const mpp=Math.max(z,y)/(hull?2000:cut?(extent.y>3?1780:850):270)
  const w=Math.ceil(z/mpp)+16,h=Math.ceil(y/mpp)+16
  // Taking a section at a fixed world coordinate preserves x/y/z
  // correspondence with the separately rendered hull silhouette.
  // Looking aft from the bow, slice 1.4 m above the ring floor.
  const plane=section??[.53,extent.y>3?2.17:.16,1.4-ringPlane][id]
  const camera=new T.OrthographicCamera(-w*mpp/2,w*mpp/2,h*mpp/2,-h*mpp/2,
    cut?500+center.dot(dir[id])-plane:.2,1000)
  camera.position.copy(center).addScaledVector(dir[id],500)
  camera.up.copy(up[id])
  camera.lookAt(center)
  renderer.setSize(w,h)
  renderer.render(scene,camera)
  const data=renderer.domElement.toDataURL('image/webp',hull?.94:.972)
  const right=up[id].clone().cross(dir[id])
  return {x:center.dot(right)-w*mpp/2,y:center.dot(up[id])+h*mpp/2,w:w*mpp,h:h*mpp,data}
}
function release(o){
  o.traverse(node=>{
    node.geometry?.dispose()
    if(node.material){
      const list=Array.isArray(node.material)?node.material:[node.material]
      for(const mat of list){
        for(const v of Object.values(mat))if(v?.isTexture)v.dispose()
        mat.dispose()
      }
    }
  })
}
const dim=bb=>({lo:bb.min.toArray(),hi:bb.max.toArray(),size:bb.getSize(V()).toArray()})
window.build=id=>{
  const f=new Flight(undefined,id)
  const nose=pilotDistance(f)
  const ship=buildHull(id)
  if(f.explorer)ship.animate(0,f.burn,f.spin,f.rig?.spread||0)
  else ship.animate(0,f.burn,f.modern?f.helm.torque:f.spin)
  const room=cabin(f)
  const ext=wrap(ship)
  const hb=bounds(ship),ib=bounds(room)
  const record={id,name:fleet[id].name,code:f.callsign,nose,
    heavy:f.heavy,hull:dim(hb),cabin:dim(ib)}
  console.log(id,JSON.stringify(record,(k,v)=>typeof v==='number'?+v.toFixed(2):v))
  if(id==='halo'){
    record.ring={X,Z,theta,step,sectors,spokeA,spokeB,turn,radius,floor}
    // The full side section includes both distant edges of the ring.
    // Render the axial route separately so its quarter turn stays legible.
    const axis=ib.clone()
    axis.min.y=floor-1
    axis.max.y=spokeA.z+1
    record.axis=picture(room,axis,0,true)
  }
  if(id==='cargo'){
    // Slice just inside the starboard well wall to expose the locked
    // containers. The main side comparison still cuts through the aisle.
    record.hold=hold
    record.axis=picture(room,ib,0,true,false,-hold.aisle-.19)
  }
  const views=record.ring?[0,1,2]:[0,1]
  record.shell=views.map(i=>picture(ext,hb,i,false,true))
  record.cut=views.map(i=>picture(room,ib,i,true))
  release(ext);release(room)
  renderer.renderLists.dispose()
  return record
}
window.crew=()=>{
  const {player}=pressureSuit()
  animateSuit(player)({visible:true,x:0,z:0,floor:0,distance:0,stride:0,clock:0,facing:Math.PI})
  const actor=wrap(player),bb=bounds(player)
  return {height:bb.getSize(V()).y,img:picture(actor,bb,0)}
}

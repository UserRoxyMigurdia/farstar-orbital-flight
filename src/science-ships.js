import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {sail,truss} from '../design/expeditions.js'
import {sym,pi,circle,polar,group,box,rod,tube,hoop,nozzle} from '../design/form.js'
import {finish} from './surfaces.js'
import {paint} from './canvas.js'
import {exhaust} from './transport.js'

const V=(...a)=>new T.Vector3(...a)
const detail=(item,name)=>{item.userData.surface=name;return item}
const metal=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
function film(){
  // Shallow seams in the aluminised membrane. World-space grain follows
  // each petal in the deployed configuration, including the rib transitions.
  const map=paint(512,(c,w)=>{
    c.fillStyle='#f1d6a6'
    c.fillRect(0,0,w,w)
    for(let i=0;i<8;i++){
      c.fillStyle=i%2?'#b3885919':'#fff5d412'
      c.fillRect(0,64*i,w,64)
      c.fillStyle='#645947'
      c.fillRect(0,64*i,w,1)
      c.fillStyle='#fff9e8'
      c.fillRect(0,64*i+1,w,2)
    }
    for(let i=0;i<4;i++){
      c.fillStyle='#77573788'
      c.fillRect(128*i,0,2,w)
      c.fillStyle='#fffce4'
      c.fillRect(128*i+2,0,2,w)
    }
  })
  return new T.MeshStandardMaterial({color:0xfff9ef,map,side:T.DoubleSide,
    metalness:.64,roughness:.31,normalMap:finish.foil.normalMap,normalScale:new T.Vector2(.125,.125)})
}

function surface(node){
  if(node.userData.surface)return node.userData.surface
  const geo=node.geometry,t=node.userData.tone
  if(node.parent.userData.radiator)return geo.type==='BoxGeometry'?'carbon':geo.type==='ExtrudeGeometry'?'dark':'alloy'
  if(geo.type==='SphereGeometry')return t===.99?'wrap':t===.84?'foil':'nickel'
  if(geo.type==='TorusGeometry')return t<.6?'dark':t<.8?'rails':'nickel'
  if(geo.type==='TubeGeometry')return t<.75?'nickel':t<.95?'rails':'tile'
  if(geo.type==='CylinderGeometry'){
    if(geo.parameters.openEnded)return t<.6?'dark':'burnt'
    if(geo.parameters.radiusTop<.165)return 'nickel'
    if(t===.87||t===.8||t===.92)return 'alloy'
    if(t===.99||t===.84)return 'foil'
    if(t===.9||t===.88)return 'silver'
    if(t===.96||t>=1)return 'tile'
    if(t===.97)return 'wrap'
    return t<.4?'dark':t<.7?'graphite':'alloy'
  }
  return t===.94?'rails':t>.97?'tile':'nickel'
}

// Only two rigid batches are needed. Keep the retractable rig separate
// from the hub so the same transforms are available to the fracture system.
export function batch(target,model,paints,resolve=surface,prepare=null){
  model.updateMatrixWorld(true)
  const bins=new Map()
  model.traverse(node=>{
    if(!node.isMesh)return
    const name=resolve(node)
    const geo=node.geometry
    geo.applyMatrix4(node.matrixWorld)
    if(name==='film'){
      const p=geo.attributes.position,uv=[]
      for(let i=0;i<p.count;i++)uv.push(p.getX(i)/17,p.getY(i)/17)
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    }
    if(!bins.has(name))bins.set(name,[])
    const part=geo.index?geo.toNonIndexed():geo
    if(prepare)prepare(part,name,node)
    bins.get(name).push(part)
    if(geo.index)geo.dispose()
  })
  for(const [name,geos] of bins){
    const mesh=new T.Mesh(mergeGeometries(geos),paints[name])
    mesh.geometry.userData.partSizes=geos.map(g=>g.attributes.position.count)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    target.add(mesh)
    for(const geo of geos)geo.dispose()
  }
}

function torchDetails(core){
  // Two parallel coolant circuits, aft heat exchangers and tank service collars.
  circle(4,a=>{
    const q=group(core,[0,0,0],[a,0,0])
    detail(tube(q,[0,1.32,0],57,.21,1,.21,8),'rails')
    for(let x=-27;x<=26;x+=6.42){
      detail(box(q,[x,1.67,0],[.41,1.04,2.55]),'graphite')
      detail(box(q,[x,2.2,0],[.62,.4,.68]),'silver')
    }
    const pods=group(q,[0,0,0],[.12,0,0])
    for(const x of [-24.64,-15.03]){
      for(const k of sym){
        detail(hoop(pods,[x+2.43*k,8.56,0],3.87,.117),'alloy')
        detail(hoop(pods,[x+2.77*k,8.56,0],3.67,.081),'rails')
      }
      detail(box(pods,[x,13.06,0],[1.18,.45,1.26],1,.08),'graphite')
      detail(box(pods,[x,13.35,0],[.88,.18,.9]),'foil')
    }
    detail(rod(pods,[-29.2,13.37,0],[-10.52,13.37,0],.11,.11),'burnt')
    detail(rod(pods,[-10.52,13.37,0],[-9.5,2.5,0],.115,.115),'nickel')
    detail(rod(pods,[-29.2,13.37,0],[-30.5,4.83,0],.12,.12),'rails')
    for(const x of [28,31,34,37]){
      detail(box(q,[x,5.79,0],[2.64,.72,3.8],1,.16),'wrap')
      detail(box(q,[x,6.18,0],[1.86,.19,3.05]),'graphite')
    }
  })
  for(const x of [27.27,39.5,42.1])detail(hoop(core,[x,0,0],5.86,.44),'rails')
  for(const x of [44.7,45.41])detail(hoop(core,[x,0,0],13.63,.21),'burnt')
  circle(18,a=>{
    const pod=group(core,polar(43.5,12.75,a),[a,0,0])
    detail(box(pod,[0,0,0],[1.79,1.08,2.36],1,.17),'tile')
    detail(box(pod,[0,.56,0],[.53,.26,2.26]),'graphite')
  })
  for(const x of [-43.17,-42.37,-40.5])detail(hoop(core,[x,0,0],6.87,.25),'graphite')
  circle(3,a=>{
    const h=group(core,undefined,[a,0,0])
    for(let i=0;i<9;i++){
      for(const s of sym)detail(box(h,[-35,6+13*i/8,s*.54],[11.9,.21,.14]),'burnt')
    }
    for(const x of [-40.3,-30.34])detail(rod(h,[x,6,0],[x-1.15,19.6,0],.18,.18),'rails')
  },.5)
}

function sailDetails(core){
  for(const x of [-15,-12,-6,4,6,8]){
    detail(tube(core,[x,0,0],1.55,x<0?1.75:3.19,1,x<0?1.75:3.19,16),'foil')
    detail(hoop(core,[x-.79,0,0],x<0?1.6:3.11,.16),'alloy')
  }
  circle(8,a=>{
    const rack=group(core,undefined,[a,0,0])
    detail(box(rack,[.49,5.56,0],[5.29,1.07,2.72],1,.19),'graphite')
    detail(box(rack,[.58,6.14,0],[3.2,.55,2.49],1,.16),'tile')
    detail(box(rack,[.58,6.43,0],[1.13,.12,2.48]),'stripe')
    detail(rod(rack,[-17.3,2.02,0],[-1.36,4.72,0],.13,.19),'nickel')
    detail(rod(rack,[-17.3,1.08,.82],[-1.36,2.7,.82],.09,.14),'rails')
    detail(box(rack,[12.25,2.84,0],[2.27,.61,1.74],1,.11),'glass')
  },pi/8)
}

export function scienceShip(id){
  const isSail=id==='sail',ship=new T.Group(),hub=new T.Group(),spars=new T.Group()
  const jets=[],paints={...finish,carbon:metal(0x30363b,.39,.59)}
  const design=Array(8).fill(0)
  const rig=isSail?sail(hub,design):truss(hub,design)
  if(isSail){
    paints.film=film()
    hub.remove(rig)
    rig.rotation.y=pi/2
    batch(spars,rig,paints)
    ship.add(spars)
    sailDetails(hub)
  }else torchDetails(hub)
  // Convert design +X to flight -Z. Thruster coordinates below are already
  // in flight space so the vapour and the physical controls share axes.
  hub.rotation.y=pi/2
  const r=isSail?.57:1.04,front=isSail?18.5:46.7,y=isSail?2.67:9.71
  jets.push({mode:'main',axis:V(0,0,1),tip:V(0,0,isSail?21.3:52.2),radius:isSail?2.08:5.72,reach:isSail?21:43})
  circle(4,a=>{
    const nose=group(hub,undefined,[a,0,0])
    detail(tube(nose,[front-.74,y,0],2.6*r,1.37*r),'graphite')
    nozzle(nose,[front,y,0],r,[0,pi,0])
    jets.push({mode:'retro',axis:V(0,0,-1),tip:V(y*Math.sin(a),y*Math.cos(a),-front-r*1.52),radius:r,reach:11*r})
    for(const x of isSail?[-15.88,12.5]:[-40.52,43.7]){
      const m=isSail?(x<0?2.22:3.47):(x<0?7.24:13.64)
      detail(box(nose,[x,m,0],[r*2.8,1.53*r,r*2.4],1,.17),'alloy')
      detail(rod(nose,[x,m,0],[x,m+r,0],.38*r,.59*r),'dark')
      jets.push({mode:'rcs',axis:V(Math.sin(a),Math.cos(a),0),tip:V((m+r)*Math.sin(a),(m+r)*Math.cos(a),-x),radius:.59*r,reach:7*r})
    }
  })
  batch(ship,hub,paints)
  const fire=exhaust(ship,jets)
  ship.animate=(time,burn,spin,spread)=>{
    if(isSail)spars.scale.set(.1+.9*spread,.1+.9*spread,1)
    fire(time,burn,spin)
  }
  return ship
}

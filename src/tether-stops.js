import * as T from 'three'
import {unzlibSync} from 'three/addons/libs/fflate.module.js'
import packed from './tether-stops.json' with {type:'json'}
import {flatten,root} from '../design/earthworks/kit.js'
import {catapult} from '../design/transit/stations.js'
import {tetherStops} from './earthworks.js'

// These static meshes are shared by the flight and lift cameras. Keep the
// flattened B-series surfaces from design/bake-stops.mjs without creating
// thousands of individual BoxGeometry instances as each station flies by.
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.035,side:T.DoubleSide})
const geometries=new Map()
function bytes(text){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text)
  const raw=atob(text),data=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i)
  return data
}

function* unpack({vertices,indices,sphere,chunks}){
  const size=vertices*3,buffer=new ArrayBuffer(size*9+indices*2)
  let offset=0
  for(const chunk of chunks){
    const decoded=unzlibSync(bytes(chunk),{out:new Uint8Array(buffer,offset)})
    offset+=decoded.length
    yield
  }
  const faces=new Uint16Array(buffer,size*8,indices)
  for(let i=1;i<faces.length;i++)faces[i]+=faces[i-1]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(buffer,0,size),3))
  g.setAttribute('normal',new T.BufferAttribute(new Float32Array(buffer,size*4,size),3))
  g.setAttribute('color',new T.BufferAttribute(new Uint8Array(buffer,size*8+indices*2,size),3,true))
  g.setIndex(new T.BufferAttribute(faces,1))
  g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(sphere),sphere[3])
  return g
}

function prepare(key,oneBlock=false){
  let item=geometries.get(key)
  if(!item){
    item={stream:unpack(packed[key])}
    geometries.set(key,item)
  }
  while(!item.geometry){
    item.geometry=item.stream.next().value
    if(oneBlock)break
  }
  return item.geometry
}

export function stopAssembly(stop){
  const station=new T.Mesh(prepare(stop.code),material)
  station.position.z=stop.z
  station.name=stop.code+' '+stop.name
  return root().add(station,new T.Mesh(prepare('bypass'),material))
}
export function apex(){
  const g=root()
  catapult(g)
  const m=flatten(g)
  m.castShadow=m.receiveShadow=false
  return m
}
export function wayside(scene,warm){
  const sites=new Map()
  function install(stop){
    if(sites.has(stop))return
    const g=stopAssembly(stop)
    g.visible=false
    // Stations and their bypass share one shader variant.
    if(!sites.size)warm?.(g)
    sites.set(stop,g)
    scene.add(g)
  }
  // Start as soon as the port is in use. Even at high time compression
  // the passenger must first cross the boarding bridge and call the lift.
  // One 96 KiB output block per draw, ordered from geostationary to ground.
  const pending=['bypass',...tetherStops.map(s=>s.code).reverse()]
  return altitude=>{
    if(pending.length&&prepare(pending[0],true)){
      const code=pending.shift()
      if(code!=='bypass')install(tetherStops.find(stop=>stop.code===code))
    }
    for(const stop of tetherStops){
      const dy=stop.height-altitude,show=Math.abs(dy)<160000
      if(show)install(stop)
      const g=sites.get(stop)
      if(g){g.visible=show;g.position.y=dy}
    }
  }
}

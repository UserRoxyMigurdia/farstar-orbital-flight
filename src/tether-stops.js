import {flatten,root,group,box,pi,girder,copper} from '../design/earthworks/kit.js'
import {clover} from '../design/transit/hardware.js'
import {rack,sling,catapult} from '../design/transit/stations.js'
import {tetherStops} from './earthworks.js'

// The selected B maquettes use metre units. Recenter the asymmetric
// stations before adding the bypass so the bridge aligns with the cable.
const forms={'B02-2':clover,'B03-3':rack,'B04-3':sling}
function structure(recipe){
  const g=root()
  recipe(g)
  const m=flatten(g)
  m.castShadow=m.receiveShadow=false
  return m
}
export function stopAssembly(stop){
  const station=structure(forms[stop.code])
  station.position.z=stop.z
  station.name=stop.code+' '+stop.name
  const support=root()
  for(const z of [12,-149])girder(support,30,0,z,64,7,7,8,.67)
  const lateral=group(support,[60,0,-69],[0,pi/2,0])
  girder(lateral,0,0,0,162,8,8,20,.71)
  box(lateral,[0,-1,0],[162,2.5,4],.47)
  for(let i=-4;i<=4;i++)box(lateral,[i*19,0,0],[2,9,9],i%2?.74:copper)
  const brace=flatten(support,true)
  brace.castShadow=brace.receiveShadow=false
  const all=root()
  all.add(station,brace)
  return all
}
export const apex=()=>structure(catapult)
export function wayside(scene){
  const sites=new Map()
  return altitude=>{
    for(const stop of tetherStops){
      const dy=stop.height-altitude,show=Math.abs(dy)<160000
      if(show&&!sites.has(stop)){
        const g=stopAssembly(stop)
        sites.set(stop,g);scene.add(g)
      }
      const g=sites.get(stop)
      if(g){g.visible=show;g.position.y=dy}
    }
  }
}

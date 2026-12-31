import * as T from 'three'
import {beam,box,copper,flatten,group,pi,root,sym,tube} from './kit.js'
import {confirmed,catalog,modelOf} from './catalog.js'

// One model unit is Earth's mean radius. Only the Earth-to-port distance
// in the long view is dimensional. Use the same Earth constants as src/system.js.
const radius=6371,mu=398600.4418,spin=2*pi/(.99726968*86400)
export const syncRadius=Math.cbrt(mu/(spin*spin))/radius
export const ringRadius=1.345
export const initial=catalog.filter(s=>confirmed.includes(s.code)).map(s=>s.id)

// Each city has its own mooring. The other three families each occupy one
// site, so changing a variant there replaces just that structure.
export const isCity=id=>catalog[id]?.family===1
export function validLayout(ids){
  if(!Array.isArray(ids)||ids.some((id,i)=>!Number.isInteger(id)||!catalog[id]||i>0&&id<=ids[i-1]))return false
  const count=[0,0,0,0]
  for(const id of ids)count[catalog[id].family]++
  return count[0]===1&&count[1]>=1&&count[2]===1&&count[3]===1
}
export function preview(ids,id,show=true){
  if(!show){
    if(!isCity(id)||ids.filter(isCity).length<2)return ids
    return ids.filter(n=>n!==id)
  }
  if(ids.includes(id))return ids
  const keep=isCity(id)?ids:ids.filter(n=>catalog[n].family!==catalog[id].family)
  return [...keep,id].sort((a,b)=>a-b)
}
export const tilt=new T.Quaternion().setFromEuler(new T.Euler(.55,0,-.39,'ZXY'))
const V=(...v)=>new T.Vector3(...v)
const home=(...v)=>V(...v).applyQuaternion(tilt.clone().invert())
const gap=pi-.36
const point=(a,r=ringRadius,y=0)=>[Math.cos(a)*r,y,Math.sin(a)*r]

function lift(spec,long){
  const g=root(),r=long?syncRadius:1.94,tip=long?syncRadius+1.56:2.55
  const scale=.65/124
  const port=group(g,[-r,0,0],[0,0,pi/2])
  port.scale.setScalar(scale)
  spec.build(port)

  // The ribbon bundles continue straight out through the gap in the track.
  // Match each individual port's cable spacing, including the two shafts.
  const anchor=1
  tube(g,[-anchor,0,0],.057,.046,.65,.039,14)
  tube(g,[-anchor-.031,0,0],.013,.045,copper,.045,14)
  tube(g,[-anchor-.052,0,0],.03,.028,.86,.037,14)
  for(const shaft of spec.id===1?[-24,24]:[0]){
    const y=shaft*scale
    const s=group(g,[0,y,0])
    const spread=[2.05,2.6,1.55][spec.id]*scale
    for(const k of sym){
      const j=spread*k
      for(const b of sym){
        for(const [lo,hi,dy] of [[anchor,r-.324,-y],[r+.324,tip,0]]){
          beam(s,[-lo,j+dy,b*spread*.64],[-hi,j,b*spread*.64],.0035,b>0?.85:.45,.0041)
        }
      }
    }
    // Even the twin port branches from a single equatorial anchor.
    const pos=1+(r-1)*(shaft>0?.26:.47)
    const incline=Math.atan2(y,r-.324-anchor)
    const car=group(s,[-pos,(pos-anchor)*Math.tan(incline)-y,0],[0,0,-incline])
    box(car,[0,0,0],[.055,.032,.032],.26)
    for(const k of sym)box(car,[.023*k,0,0],[.012,.039,.04],.95)
    tube(s,[-tip,0,0],.086,.053,.58,.041,14)
    for(const k of sym)tube(s,[-tip+k*.038,0,0],.012,.058,.89,.058,14)
    tube(s,[-tip-.062,0,0],.034,.026,copper,.026,14)
  }
  const object=flatten(g,true)
  return {object,pin:V(-r,0,0)}
}

// Wrap a flat or locally curved construction study onto the equatorial
// centerline. Preserve the radial and transverse detail independently.
function wrap(mesh,bend){
  const g=mesh.geometry,p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const [a,h,z]=bend(p.getX(i),p.getY(i),p.getZ(i))
    p.setXYZ(i,...point(a,ringRadius+h,z))
  }
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return mesh
}
function wall(spec){
  const g=root()
  if(spec.id===6){
    spec.build(g,0)
    const object=wrap(flatten(g,true),(x,y,z)=>[
      Math.atan2(x,49+y), (Math.hypot(x,49+y)-49)*.009, z*.009
    ])
    return {object,pin:V(...point(.65))}
  }
  if(spec.id===7){
    // Five viaduct spans meet at their bridge joints. The remaining gap
    // around the negative X axis is kept clear of all tether variants.
    spec.build(g)
    const chunk=wrap(flatten(g,true),(x,y,z)=>[
      Math.atan2(x,109+y)*(gap/5/.61),(Math.hypot(x,109+y)-109)*.0038,z*.004
    ])
    const object=root()
    for(let i=-2;i<=2;i++){
      const span=chunk.clone()
      span.rotation.y=-i*gap*2/5
      object.add(span)
    }
    return {object,pin:V(...point(.91,ringRadius+.09))}
  }
  // Forked tracks terminate at an unfinished front span. Build the shared
  // trunk to meet both sets of rail endpoints, including a return worksite.
  const object=root(),angle=.935,slope=.0065
  spec.build(g)
  const fork=wrap(flatten(g,true),(x,y,z)=>[
    angle+x*slope,(y-3+x*x*.0019)*.005,z*.0045
  ])
  const reverse=fork.clone()
  reverse.rotation.z=pi
  object.add(fork,reverse)
  const trunk=root(),joint=angle-62*slope
  for(const [start,end,steps] of [[joint,-gap,48],[pi-joint,gap,3]])for(const k of sym){
    for(let i=0;i<steps;i++){
      const a=start+(end-start)*i/steps,b=a+(end-start)/steps
      const p=(theta,d=0,h=0)=>point(theta,ringRadius+h,k*.022+d)
      beam(trunk,p(a),p(b),.029,i%5?.69:.4,.023)
      for(const s of sym)beam(trunk,p(a,.013*s,.012),p(b,.013*s,.012),.005,.95)
      if(i%4===0||i===steps-1){
        const node=group(trunk,p(a),[0,-a,0])
        box(node,[0,0,0],[.052,.048,.045],.72)
        box(node,[0,.033*k,0],[.022,.041,.06],.33)
        box(node,[.028,0,0],[.012,.025,.038],copper)
      }
    }
  }
  object.add(flatten(trunk,true))
  return {object,pin:V(...point(angle))}
}

// Fixed positions in the initial three-quarter projection keep both city
// silhouettes clear of the equatorial works and of each other at any zoom.
const citySites={
  'A02-4':{size:.63,position:home(-.76,1.12,.56)},
  'A02-5':{size:.74,position:home(1.12,.96,-.19),rotation:new T.Euler(.1,-.19,-.18,'ZXY')},
  'A02-6':{size:.626,position:home(1.72,-.205,.695),rotation:new T.Euler(-.22,.37,-.24,'ZXY')}
}
export const cityPair=initial.filter(isCity)
export const cityCenter=cityPair.reduce((sum,id)=>sum.add(citySites[catalog[id].code].position),V()).divideScalar(cityPair.length)
const yardSite={size:.71,position:home(-1.26,-.88,.76)}
function freeFlier(spec){
  const site=spec.family===1?citySites[spec.code]:yardSite
  const object=modelOf(spec)
  const size=object.geometry.boundingBox.getSize(V())
  object.scale.setScalar(site.size/Math.max(...size.toArray()))
  object.position.copy(site.position)
  // Face the urban districts and the open sides of the slips toward the
  // three-quarter viewing direction without billboarding them to the camera.
  const local=new T.Matrix4().lookAt(V(...spec.eye),V(),V(0,1,0))
  object.quaternion.copy(tilt).invert()
  if(site.rotation)object.quaternion.multiply(new T.Quaternion().setFromEuler(site.rotation))
  object.quaternion.multiply(new T.Quaternion().setFromRotationMatrix(local).invert())
  return {object,pin:object.position.clone()}
}
export function part(spec,long=false){
  const result=spec.family===0?lift(spec,long):spec.family===2?wall(spec):freeFlier(spec)
  result.object.name=spec.code+' '+spec.name
  result.object.userData.code=spec.code
  return result
}
export function disposePart(object){
  object.removeFromParent()
  const geometries=new Set()
  object.traverse(o=>{if(o.isMesh)geometries.add(o.geometry)})
  for(const g of geometries)g.dispose()
}

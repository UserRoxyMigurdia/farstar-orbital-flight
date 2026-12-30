// Inspect component bounds before batching. Disjoint islands signal floating parts.
// This is a conservative visual check, not a validated watertightness test.
import {Box3,Vector3} from 'three'
import {assembly} from './ships.js'
import {branch} from './lineage.js'

function islands(spec){
  const root=assembly(spec)
  root.updateMatrixWorld(true)
  const parts=[]
  root.traverse(o=>{
    if(!o.isMesh)return
    const box=new Box3().setFromObject(o,true).expandByScalar(.06)
    const c=box.getCenter(new Vector3()).toArray().map(v=>+v.toFixed(1))
    parts.push({box,tag:[o.geometry.type.replace('Geometry',''),...c].join(' ')})
    o.geometry.dispose()
  })
  const sets=[]
  for(const p of parts){
    const neighbors=sets.filter(group=>group.some(q=>q.box.intersectsBox(p.box)))
    if(!neighbors.length){sets.push([p]);continue}
    neighbors[0].push(p)
    for(const group of neighbors.slice(1)){
      sets.splice(sets.indexOf(group),1);neighbors[0].push(...group)
    }
  }
  return sets.sort((a,b)=>b.length-a.length).slice(1).map(s=>s[0].tag)
}
let failures=0
const halo=process.argv.includes('--halo')
for(const origin of halo?branch([branch()[1]],1,true):branch()){
  const variants=branch([origin],1)
  const set=[origin,...variants]
  if(process.argv.includes('--deep'))for(const s of variants)set.push(...branch([s],2))
  for(const spec of set){
    const floating=islands(spec)
    if(floating.length){
      failures++
      console.log(spec.path,floating.length,floating.slice(0,2).join(' | '))
    }
  }
}
if(failures)process.exitCode=1
else console.log('All assemblies connected at bounding-box resolution')

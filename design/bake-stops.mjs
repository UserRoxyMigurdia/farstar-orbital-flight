// Rebuild the three pass-by stations and their shared bypass after editing
// the B-series studies: node design/bake-stops.mjs
import {writeFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {flatten,root,group,box,pi,girder,copper} from './earthworks/kit.js'
import {clover} from './transit/hardware.js'
import {rack,sling} from './transit/stations.js'

function bypass(support){
  for(const z of [12,-149])girder(support,30,0,z,64,7,7,8,.67)
  const lateral=group(support,[60,0,-69],[0,pi/2,0])
  girder(lateral,0,0,0,162,8,8,20,.71)
  box(lateral,[0,-1,0],[162,2.5,4],.47)
  for(let i=-4;i<=4;i++)box(lateral,[i*19,0,0],[2,9,9],i%2?.74:copper)
}

// Preserve the original float positions, normals, face order and colours.
// Delta coding the 16-bit indices turns repeated trusses into short runs.
const recipes={bypass,'B02-2':clover,'B03-3':rack,'B04-3':sling}
const result={}
for(const [key,recipe] of Object.entries(recipes)){
  const assembly=root()
  recipe(assembly)
  const {geometry}=flatten(assembly,key==='bypass')
  const {position,normal,color}=geometry.attributes
  const index=geometry.index.array
  if(!(index instanceof Uint16Array))throw Error(key+' exceeds the 16-bit vertex budget')
  const delta=index.map((v,i)=>i?v-index[i-1]:v)
  const raw=Buffer.concat([position.array,normal.array,delta,color.array].map(a=>
    Buffer.from(a.buffer,a.byteOffset,a.byteLength)))
  const chunks=[],size=96*1024
  for(let i=0;i<raw.length;i+=size)
    chunks.push(deflateSync(raw.subarray(i,i+size),{level:9}).toString('base64'))
  const {center,radius}=geometry.boundingSphere
  result[key]={vertices:position.count,indices:index.length,sphere:[...center,radius],chunks}
  console.log(key,position.count,'vertices,',chunks.length,'blocks')
}
writeFileSync(new URL('../src/tether-stops.json',import.meta.url),JSON.stringify(result)+'\n')

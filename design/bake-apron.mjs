// Rebuild the static parked fleet after editing a ship. See lunar-fleet.js.
// Bake the actual stopped poses, furled sail and locked landing linkages.
// Each low-detail hull is one draw with vertex colours and no live lights.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {deflateSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

function bake(T,buildHull,landingGear,{hull,y}){
  const model=buildHull(hull),root=new T.Group(),zero=new T.Vector3()
  model.animate(0,zero,zero,false,false,0,hull==='tower'||hull==='halo'?1:0)
  root.add(model)
  landingGear(root)({hull,time:0},{height:0})
  root.updateMatrixWorld(true)
  const buckets=new Map(),seen=new Set(),points=[],faces=[],colors=[]
  const cell=1.36*{keel:.19,transport:.16,falcon:.152,torch:.51,sail:.26,heavy:.46,cargo:.58,tower:.87,halo:1.15}[hull]
  const samples=new Map()
  function sample(map,uv){
    if(!map.image?.width||map.image.data)return null
    if(!samples.has(map)){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=128
      const ctx=canvas.getContext('2d')
      ctx.drawImage(map.image,0,0,128,128)
      samples.set(map,ctx.getImageData(0,0,128,128).data)
      map.updateMatrix()
    }
    const data=samples.get(map)
    map.transformUv(uv)
    const i=4*(Math.min(127,Math.floor(128*uv.x))+128*Math.min(127,Math.floor(128*uv.y)))
    return new T.Color().setRGB(data[i]/255,data[i+1]/255,data[i+2]/255,T.SRGBColorSpace)
  }
  const v=new T.Vector3(),diffuse=new T.Color(),uv=new T.Vector2(),matrix=new T.Matrix4()
  function capture(geo,material,world,tint){
    const {position,color,uv:tex}=geo.attributes,index=geo.index?.array
    const ids=new Uint32Array(position.count)
    for(let i=0;i<ids.length;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(world)
      const key=Math.round(v.x/cell)+2048*Math.round(v.y/cell)+4194304*Math.round(v.z/cell)
      let id=buckets.get(key)
      if(id===undefined){
        id=points.length
        buckets.set(key,id)
        points.push({p:v.clone(),n:1})
      }else{points[id].p.add(v);points[id].n++}
      ids[i]=id
    }
    for(let i=0;i<(index?.length??position.count);i+=3){
      const a=index?index[i]:i,b=index?index[i+1]:i+1,c=index?index[i+2]:i+2
      const x=ids[a],y=ids[b],z=ids[c]
      if(x===y||x===z||y===z)continue
      const lo=Math.min(x,y,z),hi=Math.max(x,y,z)
      const tag=lo+65536*(x+y+z-lo-hi+65536*hi)
      if(seen.has(tag))continue
      seen.add(tag)
      faces.push(x,y,z)
      diffuse.copy(material.color)
      if(tint)diffuse.multiply(tint)
      if(material.vertexColors&&color)diffuse.multiply(new T.Color().fromBufferAttribute(color,a))
      if(material.map&&tex){
        uv.set((tex.getX(a)+tex.getX(b)+tex.getX(c))/3,(tex.getY(a)+tex.getY(b)+tex.getY(c))/3)
        const col=sample(material.map,uv)
        if(col)diffuse.multiply(col)
      }
      const hex=diffuse.getHex()
      colors.push(hex>>16,hex>>8&255,hex&255)
    }
  }
  root.traverseVisible(o=>{
    if(!o.isMesh||!o.material.color||o.material.transparent&&!o.material.depthWrite)return
    if(o.isInstancedMesh){
      const tint=new T.Color()
      for(let j=0;j<o.count;j++){
        o.getMatrixAt(j,matrix)
        o.getColorAt(j,tint)
        capture(o.geometry,o.material,matrix.premultiply(o.matrixWorld),tint)
      }
    }else capture(o.geometry,o.material,o.matrixWorld)
  })
  const vertices=[]
  for(const {p,n} of points){
    p.divideScalar(n)
    vertices.push(Math.round(p.x*128),Math.round(Math.max(-y,p.y)*128),Math.round(p.z*128))
  }
  return {vertices,faces,colors}
}

const base=new URL('../',import.meta.url)
const script=(await build({stdin:{contents:`
  import * as T from 'three'
  import {buildHull} from './src/fleet-models.js'
  import {landingGear} from './src/landing-gear.js'
  import {berths} from './src/lunar-berths.js'
  window.render=key=>(${bake.toString()})(T,buildHull,landingGear,berths.find(b=>b.hull===key))
  window.list=berths.map(b=>b.hull)
`,resolveDir:fileURLToPath(base)},bundle:true,write:false,minify:true})).outputFiles[0].text
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
  const page=await browser.newPage({offline:true})
  await page.addScriptTag({content:script})
  const models={}
  for(const id of await page.evaluate(()=>window.list)){
    const {vertices,faces,colors}=await page.evaluate(id=>window.render(id),id)
    if(vertices.length>65535*3||vertices.some(n=>Math.abs(n)>32767))throw Error('Hull overflow '+id)
    const bytes=Buffer.concat([Buffer.from(new Uint32Array([vertices.length,faces.length]).buffer),
      Buffer.from(new Int16Array(vertices).buffer),Buffer.from(new Uint16Array(faces).buffer),Buffer.from(colors)])
    models[id]=deflateSync(bytes,{level:9}).toString('base64')
    console.log(id,vertices.length/3,faces.length/3,models[id].length)
  }
  writeFileSync(new URL('src/lunar-fleet.json',base),JSON.stringify(models,null,2)+'\n')
}finally{await browser.close()}

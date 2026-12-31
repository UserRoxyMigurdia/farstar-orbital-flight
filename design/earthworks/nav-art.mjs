// Render a single transparent strip from the same meshes used in flight.
// Keep the offline game independent of the full-size selection gallery.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import {here} from './bake.mjs'

const {outputFiles}=await build({stdin:{resolveDir:here,contents:`
  import {catalog,confirmed,modelOf,pose} from './catalog.js'
  import {studio,footprint} from '../studio.js'
  const draw=studio(2),c=document.createElement('canvas')
  c.width=710;c.height=430*confirmed.length
  const ctx=c.getContext('2d')
  confirmed.forEach((code,index)=>{
    const spec=catalog.find(r=>r.code===code),mesh=modelOf(spec),q=pose(spec)
    const fit=footprint(mesh,q)
    ctx.drawImage(draw(mesh,q,1420,860,{fit,padding:.95}),0,430*index,710,430)
    mesh.geometry.dispose()
  })
  window.atlas=c.toDataURL('image/webp',.93).split(',')[1]
`},bundle:true,platform:'browser',minify:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true})
  page.on('pageerror',console.error)
  await page.addScriptTag({content:outputFiles[0].text})
  const data=await page.evaluate(()=>window.atlas)
  writeFileSync(new URL('../../assets/facilities.webp',import.meta.url),Buffer.from(data,'base64'))
}finally{await browser.close()}

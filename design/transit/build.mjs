import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const base=fileURLToPath(new URL('.',import.meta.url))
const path=p=>resolve(base,p)
const read=p=>readFileSync(path(p),'utf8')
const bundle=async(src)=>(await build({stdin:{contents:src,resolveDir:base},bundle:true,target:'es2022',platform:'browser',minify:true,write:false})).outputFiles[0].text
const cache=path('../../dist/transit-previews.json')
mkdirSync(path('../../dist'),{recursive:true})
if(!process.argv.includes('--reuse')||!existsSync(cache)){
  const html=await bundle(`
    import {catalog,model,pose} from './catalog.js'
    import {studio,dimensions} from '../studio.js'
    const render=studio(2)
    window.plates=()=>catalog.map(i=>{
      const m=model(i)
      const src=render(m,pose(i),1080,690,{padding:.86}).toDataURL('image/webp',.952)
      const size=dimensions(m)
      if(!size.every(n=>n>0))throw Error(i.code)
      m.geometry.dispose()
      return {src,size}
    })`)
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const p=await b.newPage({offline:true})
    p.on('pageerror',e=>console.error(e.message))
    await p.addScriptTag({content:html})
    const plates=await p.evaluate(()=>window.plates())
    writeFileSync(cache,JSON.stringify(plates))
    console.log('Baked',plates.length,'white models')
  }finally{await b.close()}
}
if(!process.argv.includes('--plates')){
  const script=await bundle("import './app.js'")
  const doc=read('page.html').replace('/*CSS*/',()=>read('page.css')).replace('/*PLATES*/[]',()=>readFileSync(cache,'utf8'))
    .replace('/*JS*/',()=>script.replace(/<\/script/gi,'<\\/script'))
    .replace('<head>',()=>'<head>\n<!-- Three.js and addons\n'+read('../../node_modules/three/LICENSE')+'\n-->')
  writeFileSync(path('../../双阙电梯白模选型-B期.html'),doc)
  console.log('双阙电梯白模选型-B期.html',(Buffer.byteLength(doc)/1048576).toFixed(2),'MiB')
}

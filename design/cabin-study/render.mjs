import {build} from 'esbuild'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
export let plates
const path=x=>fileURLToPath(new URL(x,import.meta.url))
const script=(await build({entryPoints:[path('capture.js')],bundle:true,minify:true,write:false})).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true})
  p.on('console',m=>console.log(m.text().slice(0,660)))
  p.on('pageerror',e=>console.log(e.message))
  await p.addScriptTag({content:script})
  const records=[]
  for(const h of ['halo','cargo','heavy','tower','keel','falcon','transport','sail','torch']){
    records.push(await p.evaluate(id=>window.build(id),h))
  }
  const crew=await p.evaluate(()=>window.crew())
  plates=JSON.stringify({records,crew})
}finally{await browser.close()}

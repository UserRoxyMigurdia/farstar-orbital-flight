// Standalone edition. No imports, server or remote resources at runtime.
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {bake,here} from './bake.mjs'
const read=file=>readFileSync(resolve(here,file),'utf8')
const code=(await build({entryPoints:[resolve(here,'workbench.js')],bundle:true,platform:'browser',target:'es2022',minify:true,
  format:'iife',write:false,legalComments:'inline'})).outputFiles[0].text
const models=process.argv.includes('--quick')?[]:await bake({save:false})
const halo=process.argv.includes('--halo')
if(halo&&models.length)models.push(...await bake({parent:2,save:false}))
const filename=halo?'星舰白模选型-第二轮.html':'星舰白模选型.html'
const template=read('outline.html')
const output=(halo?template.replace('<body>','<body data-halo>').replaceAll('星舰白模选型','回环 · 第二轮选型'):template).replace('<head>',()=>'<head>\n<!-- Three.js and addons\n'+read('../node_modules/three/LICENSE')+'\n-->')
  .replace('/*STYLES*/',()=>read('sheet.css'))
  .replace('/*BAKED*/[]',()=>JSON.stringify(models))
  .replace('/*APP*/',()=>code.replace(/<\/script/gi,'<\\/script'))
writeFileSync(resolve(here,'../'+filename),output)
console.log(filename+'  '+(Buffer.byteLength(output)/1048576).toFixed(2)+' MiB')

import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const bundle=await build({
  entryPoints:['src/main.js'],
  bundle:true,format:'iife',platform:'browser',target:'es2021',minify:true,
  loader:{'.jpg':'dataurl'},write:false,legalComments:'inline'
})
const source=p=>readFileSync('src/'+p,'utf8')
const attribution=`<!--
Earth Day Map, Earth Night Map, Earth Clouds, Moon and Stars + Milky Way
© Solar System Scope — https://www.solarsystemscope.com/textures/
Creative Commons Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/
Rendered with procedural lighting, color grading and detail enhancement.

Three.js and its addons
${readFileSync('node_modules/three/LICENSE','utf8')}
-->`
const out=source('shell.html').replace('/*STYLE*/',()=>source('hud.css'))
  .replace('<head>','<head>\n'+attribution)
  .replace(/\r\n/g,'\n')
  .replace('/*CODE*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
writeFileSync('index.html',out)
console.log('Built offline game ('+(Buffer.byteLength(out)/1048576).toFixed(1)+' MiB)')

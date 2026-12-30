import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const bundle=await build({
  entryPoints:['src/main.js'],
  bundle:true,format:'iife',platform:'browser',target:'es2021',minify:true,
  loader:{'.jpg':'dataurl','.png':'dataurl'},write:false,legalComments:'inline'
})
const source=p=>readFileSync('src/'+p,'utf8')
const attribution=`<!--
Mercury, Venus Atmosphere, Earth Day, Night and Clouds, Moon, Mars, Jupiter,
Saturn, Saturn Ring, Uranus, Neptune and Stars + Milky Way
© Solar System Scope — https://www.solarsystemscope.com/textures/
Creative Commons Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/
Rendered with procedural lighting, color grading, atmospheric detail and ring opacity.
Planetary data: https://ssd.jpl.nasa.gov/planets/phys_par.html
https://ssd.jpl.nasa.gov/astro_par.html
https://ssd.jpl.nasa.gov/sats/phys_par/
https://ssd.jpl.nasa.gov/sats/elem/
https://pds-atmospheres.nmsu.edu/data_and_services/atmospheres_data/Cassini/sci-rings.html

Three.js and its addons
${readFileSync('node_modules/three/LICENSE','utf8')}
-->`
const out=source('shell.html').replace('/*STYLE*/',()=>source('hud.css')+'\n'+source('solar-nav.css'))
  .replace('<head>','<head>\n'+attribution)
  .replace(/\r\n/g,'\n')
  .replace('/*CODE*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
writeFileSync('index.html',out)
console.log('Built offline game ('+(Buffer.byteLength(out)/1048576).toFixed(1)+' MiB)')

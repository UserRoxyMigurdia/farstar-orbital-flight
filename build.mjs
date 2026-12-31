import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const web=process.argv.includes('--web')
const imageLoader=web?'file':'dataurl'
const worker=await build({
  entryPoints:['src/sim-worker.js'],bundle:true,format:'iife',platform:'browser',
  target:'es2021',minify:true,write:false,legalComments:'none'
})
const bundle=await build({
  define:{__FLIGHT_WORKER__:JSON.stringify(worker.outputFiles[0].text)},
  entryPoints:['src/main.js'],
  bundle:true,format:'iife',platform:'browser',target:'es2021',minify:true,
  loader:{'.jpg':imageLoader,'.png':imageLoader,'.webp':imageLoader},
  ...(web?{outfile:'dist/web/game.js',assetNames:'assets/[name]-[hash]'}:{}),
  write:web,legalComments:'inline'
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
const page=source('shell.html').replace('/*STYLE*/',()=>source('hud.css')+'\n'+source('solar-nav.css')+'\n'+source('track.css')+'\n'+source('station.css')+'\n'+source('gate-console.css')+'\n'+source('elevator.css'))
  .replace('<head>','<head>\n'+attribution)
  .replace(/\r\n/g,'\n')
if(web){
  writeFileSync('dist/web/index.html',page.replace('<script>/*CODE*/</script>','<script src="game.js"></script>'))
  console.log('Built static site in dist/web')
}else{
  const out=page.replace('/*CODE*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
  writeFileSync('index.html',out)
  console.log('Built offline game ('+(Buffer.byteLength(out)/1048576).toFixed(1)+' MiB)')
}

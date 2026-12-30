// Regenerate the fixed navigation portrait using the game's sky renderer.
// Run with --save to update assets/lens.jpg before building the offline file.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {outputFiles}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {makeSky} from './src/sky.js'
    import {Flight} from './src/flight.js'
    import {period,shadow} from './src/blackhole.js'
    import {beam,echoDelay} from './src/survey.js'
    async function init(){
      const scene=new T.Scene()
      const renderer=new T.WebGLRenderer({antialias:false})
      const w=960,h=566
      renderer.setSize(w*2,h*2)
      const camera=new T.PerspectiveCamera(85,w/h,.1,9000)
      camera.lookAt(shadow)
      // No local gate in the navigation portrait.
      const f=Object.assign(new Flight(),{body:'hole',destination:'earth',preview:true,p:new T.Vector3()})
      camera.position.copy(f.gate).addScaledVector(shadow,1e3)
      const sky=await makeSky(scene,renderer,null)
      const canvas=document.createElement('canvas')
      canvas.width=w;canvas.height=h
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      return function render(turn,occulted){
        if(occulted!==undefined){
          camera.position.set(0,0,0)
          camera.lookAt(beam)
          camera.position.copy(f.gate).addScaledVector(beam,1e3)
          camera.fov=17
          camera.updateProjectionMatrix()
          f.preview=false
          f.survey.elapsed=occulted?26+echoDelay:0
        }
        f.orbitTime=turn*period
        sky(camera,f,f.orbitTime)
        sky.expose(camera)
        renderer.render(scene,camera)
        ctx.drawImage(renderer.domElement,0,0,w,h)
        const slit=ctx.getImageData(w/2,h/2-80,1,160).data
        const red=Array.from({length:160},(_,i)=>slit[4*i])
        return {photo:canvas.toDataURL('image/jpeg',.94).split(',')[1],
          thickness:red.filter(x=>x>32).length,centre:red[80],peak:Math.max(...red)}
      }
    }
    window.renderPortrait=init()
  `},
  bundle:true,write:false,format:'iife',minify:true,loader:{'.jpg':'dataurl','.png':'dataurl'}
})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await page.addScriptTag({content:outputFiles[0].text})
  const photos=await page.evaluate(async()=>{
    const frame=await window.renderPortrait
    return [frame(0),frame(.25),frame(.5),frame(1),frame(.05,false),frame(.05,true)]
  })
  assert.deepEqual(errors,[])
  const names=['lens','node','underside','loop','field','occulted']
  // From above the disk the shadow centre is dark. At the node, rays
  // through it cross a resolved column of gas between us and the shadow.
  assert.ok(photos[0].centre<22,'The shadow should stay dark')
  assert.ok(photos[1].centre>40&&photos[1].thickness>14,'Disk must remain visible edge on')
  assert.ok(photos[0].photo===photos[3].photo,'The gas must return seamlessly after one orbit')
  for(const [i,{photo}] of photos.entries()){
    writeFileSync('qa/plate-'+names[i]+'.jpg',Buffer.from(photo,'base64'))
  }
  assert.ok(photos[4].peak>70&&photos[5].peak<34,
    'Occultation must mask the gas and its radiance before scattering '+[photos[4].peak,photos[5].peak])
  if(process.argv.includes('--save'))writeFileSync('assets/lens.jpg',Buffer.from(photos[0].photo,'base64'))
  console.log('Lensed sky, shadow, volume and orbital loop PASS',photos.map(({thickness,centre})=>({thickness,centre})))
}finally{await browser.close()}

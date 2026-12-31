// node qa/lift-benchmark.mjs [--warm]
// --warm spends 100 frames at the port before a finer descent sweep.
// BENCH_RIG may point to a saved copy of the JS bundle for the same rig.
// Fixed-size offline comparison. Read back one pixel to drain queued WebGL
// work. These timings include synchronization; they are not in-game FPS.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const code=process.env.BENCH_RIG?readFileSync(process.env.BENCH_RIG,'utf8'):(await build({
  stdin:{resolveDir:root,contents:`
    import * as T from 'three'
    import {buildTerminals} from './src/transit-hall.js'
    import {Flight} from './src/flight.js'
    import {tetherStops} from './src/earthworks.js'
    import {freightManifest,travel} from './src/lift-motion.js'
    window.rig={T,buildTerminals,Flight,tetherStops,freightManifest,travel}
  `},bundle:true,format:'iife',platform:'browser',target:'es2021',minify:true,write:false,
  loader:{'.jpg':'dataurl','.png':'dataurl','.webp':'dataurl'}
})).outputFiles[0].text
const maps=Object.fromEntries(['day','night','cloud','stars'].map(name=>[
  name,'data:image/jpeg;base64,'+readFileSync(new URL('../assets/'+name+'.jpg',import.meta.url),'base64')
]))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:512,height:288}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',msg=>{
    if(msg.type()==='log')console.log(msg.text())
    if(msg.type()==='error')errors.push(msg.text())
  })
  await p.addScriptTag({content:code})
  await p.evaluate(async ({maps,warm})=>{
    const {T,buildTerminals,Flight,tetherStops,freightManifest,travel}=window.rig
    const renderer=new T.WebGLRenderer({antialias:true,alpha:false,logarithmicDepthBuffer:true})
    renderer.setSize(innerWidth,innerHeight)
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.19
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.info.autoReset=false
    const gl=renderer.getContext(),pixel=new Uint8Array(4)
    const loader=new T.TextureLoader(),earthMaps={}
    await Promise.all(Object.entries(maps).map(async ([key,url])=>{
      const tex=await loader.loadAsync(url)
      tex.wrapS=T.RepeatWrapping
      tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
      earthMaps[key]=tex
    }))
    const flight=new Flight(undefined,'heavy')
    const model=buildTerminals({renderer,earthMaps},flight,{latch(){}})
    const player={...model.prepare('port'),floor:0,stride:0,distance:0,clock:8,freight:freightManifest(),
      x:0,z:0,facing:Math.PI,yaw:0,pitch:-.13}
    const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
    async function sample(h,mode,n=9){
      const station=mode==='port'?'port':null
      model.external(mode==='exterior')
      const timings=[],calls=[],triangles=[],cpu=[]
      let first,firstSubmit
      for(let i=0;i<=n;i++){
        // Give asynchronous loading and compilation a frame between draws.
        await new Promise(requestAnimationFrame)
        renderer.info.reset()
        player.height=station?h:h-i*.2
        player.clock+=1/60
        const start=performance.now()
        model.draw(player,station,station?1:0,mode!=='walk'&&!station,false,43200+player.clock,1/60)
        const submitted=performance.now()-start
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        const ms=performance.now()-start
        if(!i){first=ms;firstSubmit=submitted;continue}
        calls.push(renderer.info.render.calls);triangles.push(renderer.info.render.triangles)
        timings.push(ms);cpu.push(submitted)
      }
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL draw failed')
      const times=[first,median(cpu),median(timings),Math.max(...timings),Math.max(...cpu),firstSubmit]
      console.log([mode,Math.round(h),median(calls),median(triangles),...times.map(t=>t.toFixed(1))].join(' '))
    }
    console.log('mode height_m calls triangles first_ms submit_ms sync_ms peak_sync_ms peak_submit_ms first_submit_ms')
    await sample(travel,'port',warm?99:3)
    if(warm){
      for(const h of [18e6,...tetherStops.map(s=>s.height).reverse(),120e3,42e3,10e3,8e3,6e3,4200,3000,2000,1200,600,480,250,175,165,125,85,42,20,8,1])
        await sample(h,'lookout',3)
      return
    }
    for(const h of [18e6,...tetherStops.map(s=>s.height).reverse(),120e3,42e3,4200,600,85]){
      await sample(h,'lookout')
      if([18e6,4200].includes(h)){
        await sample(h,'walk')
        await sample(h,'exterior')
      }
    }
  },{maps,warm:process.argv.includes('--warm')})
  if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}

// node qa/interior-views.mjs [--touch] [--baseline] [halo|lift|halo-ring|lift-galley ...]
// Use the actual flight camera, deck transforms, terminal and lighting. The
// final pass excludes the orbital scene but includes cockpit glass and shadows.
// --baseline gets just the interior modules from HEAD without checking them out.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
import {basename} from 'node:path'
import {writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const root=fileURLToPath(new URL('../',import.meta.url))
const touch=process.argv.includes('--touch')
const baseline=process.argv.includes('--baseline')
const names=process.argv.slice(2).filter(n=>!n.startsWith('--'))
const {outputFiles}=await build({
  stdin:{resolveDir:root,contents:`
    import {Flight} from './src/flight.js'
    import {createWorld} from './src/scene.js'
    import {buildTerminals} from './src/transit-hall.js'
    import {haloLayout,spokeA,X,Z,theta,step} from './src/halo-layout.js'
    import {freightManifest,walkable,rideTime,itinerary} from './src/lift-motion.js'
    window.rig={Flight,createWorld,buildTerminals,haloLayout,spokeA,X,Z,theta,step,freightManifest,walkable,rideTime,itinerary}
  `},outfile:'rig.js',bundle:true,platform:'browser',target:'es2021',write:false,
  publicPath:'https://interior.invalid/',minify:true,
  plugins:baseline?[{name:'old-interior',setup(plugin){
    plugin.onLoad({filter:/[\\/]src[\\/](halo-deck|elevator-car|ship-decks|ship-passage|transit-hall|cabin-kit)\.js$/},({path})=>({
      contents:execFileSync('git',['show','HEAD:src/'+basename(path)],{cwd:root,windowsHide:true})
    }))
  }}]:[],
  loader:{'.jpg':'file','.png':'file','.webp':'file'}
})
const bundle=new Map(outputFiles.map(file=>[basename(file.path),Buffer.from(file.contents)]))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  // Serve the in-memory bundle locally without writing or replacing a build.
  await page.setContent('<canvas></canvas>')
  await page.route('https://interior.invalid/**',route=>{
    const path=new URL(route.request().url()).pathname.slice(1)
    const body=bundle.get(path)
    if(!body)throw Error('Missing bundled asset '+path)
    const contentType='image/'+path.split('.').pop().replace('jpg','jpeg')
    return route.fulfill({body,contentType,headers:{'Access-Control-Allow-Origin':'*'}})
  })
  await page.addScriptTag({content:bundle.get('rig.js').toString()})
  const views=await page.evaluate(async names=>{
    const {Flight,createWorld,buildTerminals,haloLayout,spokeA,X,Z,theta,step,freightManifest,walkable,rideTime,itinerary}=window.rig
    const flight=new Flight(undefined,'halo')
    const world=await createWorld(document.querySelector('canvas'),flight)
    const {renderer}=world
    renderer.setPixelRatio(1)
    renderer.info.autoReset=false
    const frame=renderer.info.render,render=renderer.render.bind(renderer)
    let finalCalls,finalTriangles
    renderer.render=(...args)=>{
      const {calls,triangles}=frame
      render(...args)
      finalCalls=frame.calls-calls
      finalTriangles=frame.triangles-triangles
    }
    const gl=renderer.getContext(),pixel=new Uint8Array(4),views=new Map()
    function halo(name,x,z,yaw,pitch=-.09,level=0){
      if(!haloLayout.allows(x,z,.34,level))throw Error('Invalid deck position: '+name)
      const {position:eye,quaternion:frame}=haloLayout.map(x,z,1.64,level)
      const walk={eye,frame,x,z,yaw,pitch,level,visible:false,first:true,clock:8}
      views.set('halo-'+name,()=>world.draw(8,null,null,walk))
    }
    const pi=Math.PI
    halo('nose',0,2.35,pi)
    halo('console',-.4,9.65,1.99,-.14)
    halo('bend',0,40,pi,-.04)
    halo('hub',-.7,4.35,3.88,-.06,1)
    halo('spoke',spokeA.x+spokeA.dx*9,spokeA.z+spokeA.dz*9,spokeA.yaw+pi,-.07,1)
    for(const [name,i] of [['directory',0],['directory-b',16]]){
      const a=theta+i*step,az=Math.atan2(Z*Math.sin(a),X*Math.cos(a)),u=Math.cos(step*.5)
      const offset=innerWidth<innerHeight?-1.26:1.44
      halo(name,X*Math.sin(a)*u+offset*Math.sin(az),Z*Math.cos(a)*u+offset*Math.cos(az),pi+az,.078,1)
    }
    // Positive tangent is the direction of increasing station numbers.
    function bay(name,i,rake=.44){
      const a=theta+i*step,normal=Math.atan2(Z*Math.sin(a),X*Math.cos(a))
      const x=X*Math.sin(a)-.6*Math.sin(normal),z=Z*Math.cos(a)-.6*Math.cos(normal)
      halo(name,x,z,normal+pi+rake,-.13,1)
    }
    bay('ring',1,1.49)
    bay('lounge',3,-.35)
    bay('eco',12)
    bay('stores',23)
    bay('berth',34)
    bay('hydro',45)
    bay('med',54)
    bay('rest',67)
    bay('power',73)
    let terminal,passenger
    function lift(name,x,z,yaw,pitch=-.12,height=120000){
      if(!walkable(x,z,null,[]))throw Error('Invalid car position: '+name)
      let low=0,high=rideTime
      for(let i=0;i<32;i++){
        const t=(low+high)/2
        if(itinerary(t,true).height>height)low=t
        else high=t
      }
      const {seconds,speed:velocity}=itinerary(high,true)
      views.set('lift-'+name,()=>{
        if(!terminal){
          terminal=buildTerminals(world,new Flight(undefined,'heavy'),{latch(){}})
          passenger={...terminal.prepare('port'),floor:0,stride:0,distance:0,clock:8,freight:freightManifest()}
        }
        Object.assign(passenger,{x,z,yaw,pitch,facing:yaw+pi,height,clock:8+high,ride:{down:true,velocity,seconds}})
        terminal.draw(passenger,null,0,false,true,43208,1/60)
      })
    }
    lift('cabin',0,4.3,0)
    lift('floor',0,1.3,0,-.85)
    lift('orbit',0,-2.71,0,-1.508,18000000)
    lift('screen',3.55,-3.67,-.05,-.119,18000000)
    lift('return',0,-2,pi,-.03)
    lift('corridor',8,3,-pi/2)
    lift('hangar',25.5,-3,0,.08)
    lift('galley',15.65,3.42,-.08,-.06)
    lift('mess',24.7,3.22,.32,-.2)
    lift('bunk',33.2,3.91,.28,-.08)
    lift('wash',41.16,3.94,-.03,-.07)
    lift('cargo',-25.5,-3,0,.03)
    // The dock bridge uses the same ring model in a different reference
    // frame. Cross the ship threshold before viewing the port-side map.
    let dock,crew
    views.set('berthed-ring',()=>{
      if(!dock){
        dock=buildTerminals(world,flight,{latch(){}})
        crew={...dock.prepare('port'),floor:0,stride:0,distance:0,clock:8,freight:freightManifest(),
          gait:0,walkSpeed:0,runBlend:0,pace:.66,height:itinerary(0,true).height}
        crew.z+=2
        const a=theta,az=Math.atan2(Z*Math.sin(a),X*Math.cos(a))
        crew.yaw=pi+az;crew.pitch=.06;crew.facing=az
        if(!dock.walkDeck(crew,0,0,0,false))throw Error('Failed to enter berthed ship')
        Object.assign(crew.deck.pose,{x:X*Math.sin(a),z:Z*Math.cos(a),level:1})
        dock.walkDeck(crew,0,0,0,false)
      }
      dock.draw(crew,'port',1,false,true,43208,1/60)
    })
    window.renderView=async name=>{
      const draw=views.get(name)
      draw()
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      await new Promise(requestAnimationFrame)
      renderer.info.reset()
      draw()
      const {calls,triangles}=renderer.info.render
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL error in '+name)
      if(!finalTriangles)throw Error('Empty interior: '+name)
      return {calls,triangles,finalCalls,finalTriangles,png:renderer.domElement.toDataURL().split(',')[1]}
    }
    return [...views.keys()].filter(k=>!names.length||names.some(n=>k===n||k.startsWith(n+'-')))
  },names)
  if(!views.length)throw Error('No views matched')
  console.log('view calls triangles interior_calls interior_triangles')
  for(const name of views){
    const {calls,triangles,finalCalls,finalTriangles,png}=await page.evaluate(name=>window.renderView(name),name)
      .catch(error=>{throw errors.length?new Error(errors.join('\n'),{cause:error}):error})
    console.log(name,calls,triangles,finalCalls,finalTriangles)
    writeFileSync(new URL('./interior-'+(baseline?'before-':'')+(touch?'phone-':'')+name+'.png',import.meta.url),Buffer.from(png,'base64'))
    if(errors.length)throw Error(errors.join('\n'))
  }
}finally{await browser.close()}

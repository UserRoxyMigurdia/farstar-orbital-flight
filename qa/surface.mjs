// Fixed, sunlit, low-orbit cameras. Use the actual WebGL sky, offline.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
const {outputFiles}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {makeSky} from './src/sky.js'
    import {Flight} from './src/flight.js'
    import {surfaceRadius,airForces} from './src/atmosphere.js'
    import {worlds} from './src/system.js'
    import {sunDirection} from './src/solar.js'
    import {polarAxis} from './src/cruise.js'
    async function init(){
      const renderer=new T.WebGLRenderer(),scene=new T.Scene()
      const W=864,H=486
      renderer.setSize(W,H)
      const sky=await makeSky(scene,renderer,null)
      const camera=new T.PerspectiveCamera(58,W/H,.1,9000)
      const canvas=Object.assign(document.createElement('canvas'),{width:W,height:H})
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      return async function(id,h,mode='limb',angle=0){
        const f=Object.assign(new Flight(),{started:true,body:id,destination:id==='earth'?'hole':'earth'})
        const w=worlds[id],sun=sunDirection(id,0),pole=polarAxis(w,0)
        const up=w.up.clone().projectOnPlane(sun).normalize().applyAxisAngle(sun,angle)
          .addScaledVector(sun,.51).normalize()
        const tangent=sun.clone().projectOnPlane(up).normalize().applyAxisAngle(up,1.65)
        let dip=Math.acos(w.eq/(w.eq+h))+.18
        if(mode==='down')dip=1.22
        if(Array.isArray(angle)){
          const [lon,lat]=angle.map(a=>a*Math.PI/180)
          const inverse=new T.Euler(-.6,-.15,-.25,'ZXY')
          up.set(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon)).applyEuler(inverse)
          tangent.set(0,1,0).applyEuler(inverse).projectOnPlane(up).normalize()
          dip=Math.PI/2
        }
        if(mode==='seam'||mode==='pole'||mode==='meridian'){
          up.set(-1,0,0)
          if(mode==='pole')up.set(0,1,0)
          if(id==='earth')up.applyEuler(new T.Euler(-.6,-.15,-.25,'ZXY'))
          else up.applyMatrix3(w.frame.clone().transpose())
          tangent.copy(pole).projectOnPlane(up).normalize()
          if(mode==='meridian')tangent.set(0,1,0).applyEuler(new T.Euler(-.6,-.15,-.25,'ZXY'))
          if(mode==='pole')tangent.copy(sun).projectOnPlane(up).normalize()
          dip=Math.PI/2
        }
        f.p.copy(up).multiplyScalar((surfaceRadius(w,up,pole)+h)*1e3).sub(w.radial)
        if(mode==='entry')airForces(f,new T.Vector3(),0)
        const look=tangent.clone().multiplyScalar(Math.cos(dip)).addScaledVector(up,-Math.sin(dip))
        camera.up.copy(tangent).multiplyScalar(Math.sin(dip)).addScaledVector(up,Math.cos(dip))
        camera.lookAt(look)
        await sky.load(id)
        sky(camera,f,0)
        await sky.detailReady()
        sky(camera,f,2)
        sky.expose(camera)
        renderer.render(scene,camera)
        ctx.drawImage(renderer.domElement,0,0)
        const pix=ctx.getImageData(0,0,W,H).data
        const uniforms=scene.children.find(m=>m.material.uniforms?.groundLOD).material.uniforms
        const field=uniforms.groundLOD.value
        if(mode==='limb'){
          // Freeze the observer, chart, Sun, rotation and terrain. Only
          // the weather clock changes. Compare rays through the near surface.
          uniforms.clock.value+=900
          renderer.render(scene,camera)
          ctx.drawImage(renderer.domElement,0,0)
          const later=ctx.getImageData(0,0,W,H).data
          let delta=0
          for(let i=W*H*3;i<pix.length;i+=4)delta+=Math.abs(later[i+1]-pix[i+1])
          delta/=W*H/4
          if(id==='mercury'?delta>0:delta<.1)throw Error('Unexpected weather motion '+id+' '+delta)
          uniforms.clock.value-=900
        }
        if(mode==='meridian'){
          // The actual longitude seam runs vertically between the centre pixels.
          let jump=0,typical=0
          for(let y=0;y<H;y++){
            const k=4*(y*W+W/2)+1
            jump+=Math.abs(pix[k]-pix[k-4])
            typical+=Math.abs(pix[k+44]-pix[k+40])+Math.abs(pix[k-48]-pix[k-44])
          }
          if(jump>typical+H)throw Error('Meridian discontinuity '+jump/H)
        }
        if(field.x!==w.index||field.y<(mode==='orbit'?.01:.99))throw Error('Missing surface data '+id)
        let peak=0,mean=0,contrast=0,clipped=0
        for(let i=0;i<pix.length;i+=4){
          if(Math.max(pix[i],pix[i+1],pix[i+2])===255)clipped++
        }
        for(let i=W*H*2;i<pix.length;i+=4){
          const value=Math.max(pix[i],pix[i+1],pix[i+2])
          peak=Math.max(peak,value)
          mean+=value
          contrast+=Math.abs(pix[i+1]-pix[i-3])
        }
        return {size:field.z,photo:canvas.toDataURL('image/jpeg',.96).split(',')[1],peak,clipped:clipped/(W*H),
          mean:Math.round(2*mean/W/H),contrast:+(2*contrast/W/H).toFixed(2)}
      }
    }
    window.ready=init()
  `},bundle:true,write:false,format:'iife',minify:true,loader:{'.jpg':'dataurl','.png':'dataurl'}
})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const touch=process.argv.includes('--touch')
  const page=await browser.newPage({offline:true,hasTouch:touch}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))})
  await page.evaluate(()=>{
    const Native=window.Worker
    window.fields=0
    window.Worker=class extends Native{
      constructor(url,options){
        super(url,options)
        if(options?.name==='farstar-surface')this.addEventListener('message',()=>window.fields++)
      }
    }
  })
  await page.addScriptTag({content:outputFiles[0].text})
  const group=touch?'touch':'after'
  const cases=[['mercury',27],['mars',54],['earth',180],['venus',164],['jupiter',590],
    ['saturn',830],['uranus',360],['neptune',340],['earth',250,'down',2.5],
    ['earth',145,'coast',[-120,36]],['earth',360,'glint',[-148,14]],
    ['earth',410,'stratus',[-128,44]],['earth',3200,'day',[-120,29]],
    ['mars',35,'down'],['earth',370,'seam'],['jupiter',420,'pole'],['venus',132,'entry'],
    ['earth',31,'entry'],['mars',67,'entry',2.9],['saturn',549,'entry'],['neptune',305,'entry'],
    ['mercury',7,'near',2.2],['jupiter',13000,'far',1.6],['earth',370,'meridian'],['uranus',8520,'orbit'],['neptune',7790,'orbit']]
  for(const args of cases){
    const name=args[0]+(args[2]?'-'+args[2]:'')
    if(process.argv.slice(2).some(s=>!s.startsWith('--'))&&!process.argv.includes(name))continue
    const {photo,...stats}=await page.evaluate(async a=>(await window.ready)(...a),args)
    assert.deepEqual(errors,[])
    writeFileSync('qa/'+group+'-'+name+'.jpg',Buffer.from(photo,'base64'))
    console.log(name,stats)
    assert.equal(stats.size,touch?256:512)
    assert.ok(stats.peak>20&&stats.mean>4,'Unexpected darkness on '+name)
    if(args[0]==='earth'&&(args[2]==='down'||Array.isArray(args[3]))){
      // These rays cross the lit surface, never the Sun or a gate. Watch
      // the raw RGB values before JPEG, including single-channel clipping.
      assert.ok(stats.clipped<.002,'Daylight highlight clipping on '+name)
      assert.ok(stats.peak>180&&stats.mean>70,'Dull daylight on '+name)
      assert.ok(stats.contrast>2,'Lost near-surface detail on '+name)
    }
  }
  assert.ok(await page.evaluate(()=>window.fields>0),'No surface field returned by the background worker')
}finally{await browser.close()}

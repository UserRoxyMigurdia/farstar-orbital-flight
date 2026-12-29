// Capture the unmodified offline game's WebGL canvas at fixed time steps.
// Deliver frames and render the game's Web Audio graph on the same clock.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {solarTour} from './solar-tour.mjs'

const fps=30,width=1600,height=900
const remix=process.argv.includes('--remix')
const solar=process.argv.includes('--solar')
const silent=solar?'qa/solar-silent.mp4':'qa/passage-silent.mp4'
const file=solar?'dist/远星-太阳系巡航.mp4':'orbit.mp4'
if(solar)mkdirSync('dist',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width,height}})
await page.addInitScript(duration=>{
  const queue=[]
  window.requestAnimationFrame=callback=>queue.push(callback)
  let seconds=0
  function syncStart(node){
    const start=node.start.bind(node)
    node.start=(when=seconds,...args)=>start(when,...args)
    return node
  }
  window.AudioContext=class extends OfflineAudioContext{
    constructor(){super(1,48000*duration,48000);window.cabin=this}
    get currentTime(){return seconds}
    createOscillator(){return syncStart(super.createOscillator())}
    createBufferSource(){return syncStart(super.createBufferSource())}
    async resume(){}
  }
  window.finishAudio=async()=>{
    const samples=(await window.cabin.startRendering()).getChannelData(0)
    if(seconds>duration+.001)throw Error('Exceeded recording capacity')
    const raw=new Uint8Array(samples.buffer,0,4*Math.round(seconds*48000))
    let out=''
    for(let i=0;i<raw.length;i+=8192)out+=String.fromCharCode(...raw.subarray(i,i+8192))
    return btoa(out)
  }
  let now
  const buffer=document.createElement('canvas')
  buffer.width=innerWidth;buffer.height=innerHeight
  const ctx=buffer.getContext('2d',{alpha:false})
  ctx.imageSmoothingQuality='high'
  window.grab=({dt,remix,skip,caption,shade})=>{
    now=(now??performance.now())+dt
    const current=queue.splice(0)
    current.forEach(cb=>cb(now))
    if(skip)return
    seconds+=dt/1000
    if(remix)return
    const source=document.querySelector('#world')
    ctx.drawImage(source,0,0,buffer.width,buffer.height)
    if(caption){
      const {title,detail,opacity}=caption
      ctx.save()
      ctx.globalAlpha=opacity
      const gradient=ctx.createRadialGradient(86,820,0,86,820,394)
      gradient.addColorStop(0,'rgba(0,4,10,.62)')
      gradient.addColorStop(1,'rgba(0,4,10,0)')
      ctx.fillStyle=gradient
      ctx.fillRect(0,400,510,500)
      ctx.shadowColor='#000b';ctx.shadowBlur=4
      ctx.fillStyle='#c7ad89';ctx.fillRect(68,780,2,62)
      ctx.font='500 27px "Microsoft YaHei UI",sans-serif'
      ctx.fillStyle='#f2f4f6';ctx.fillText(title,88,805)
      ctx.font='17px Consolas, "Microsoft YaHei UI",monospace'
      ctx.fillStyle='#d5e0e7';ctx.fillText(detail,89,838)
      ctx.restore()
    }
    if(shade){
      ctx.fillStyle='rgba(0,0,0,'+shade+')'
      ctx.fillRect(0,0,buffer.width,buffer.height)
    }
    return buffer.toDataURL('image/jpeg',.962).split(',')[1]
  }
},solar?110:32)
page.on('pageerror',e=>console.error(e.message))
let ff
try{
  await page.goto(pathToFileURL(resolve('index.html')).href,{timeout:60000})
  await page.waitForFunction(()=>document.body.dataset.ready==='1',null,{polling:100,timeout:120000})
  if(!remix)ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','veryfast','-crf','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-an',silent],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=ff&&once(ff,'close')
  let frames=0
  async function capture(caption,shade=0){
    const data=await page.evaluate(args=>window.grab(args),{dt:1000/fps,remix,caption,shade})
    if(ff&&!ff.stdin.write(Buffer.from(data,'base64')))await once(ff.stdin,'drain')
    frames++
  }
  if(solar)await solarTour(page,fps,capture)
  else for(let frame=0;frame<32*fps;frame++){
    if(frame===20){await page.keyboard.down('d');await page.keyboard.down('e')}
    if(frame===45)await page.keyboard.down('w')
    if(frame===79){
      for(const key of ['d','e','w'])await page.keyboard.up(key)
      await page.keyboard.down('Space')
    }
    if(frame===144)await page.keyboard.up('Space')
    if(frame===610)assert.equal(await page.getAttribute('body','data-region'),'hole')
    if(frame===153||frame===610)await page.keyboard.press('g')
    await capture()
    if(frame%(5*fps)===0)console.log(frame/fps,await page.getAttribute('body','data-region'))
  }
  if(ff){
    ff.stdin.end()
    const [status]=await done
    assert.equal(status,0)
  }
  assert.equal(await page.getAttribute('body','data-region'),'earth')
  const audio=Buffer.from(await page.evaluate(()=>window.finishAudio()),'base64')
  const mux=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',silent,
    '-f','f32le','-ar','48000','-ac','1','-i','pipe:0','-af','afade=t=out:st='+(frames/fps-.4)+':d=0.4',
    '-c:v','copy','-c:a','aac','-b:a','144k','-movflags','+faststart',file],
    {stdio:['pipe','ignore','inherit'],windowsHide:true})
  const finish=once(mux,'close')
  mux.stdin.end(audio)
  assert.equal((await finish)[0],0)
  console.log('Round-trip preview with cabin audio PASS')
}finally{
  if(ff&&!ff.stdin.writableEnded)ff.stdin.end()
  await browser.close()
}

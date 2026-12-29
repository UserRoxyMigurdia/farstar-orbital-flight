// Capture the unmodified offline game's WebGL canvas at fixed time steps.
// Deliver frames and render the game's Web Audio graph on the same clock.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const fps=30,width=1600,height=900
const remix=process.argv.includes('--remix')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width,height}})
await page.addInitScript(()=>{
  const queue=[]
  window.requestAnimationFrame=callback=>queue.push(callback)
  let seconds=0
  function syncStart(node){
    const start=node.start.bind(node)
    node.start=(when=seconds,...args)=>start(when,...args)
    return node
  }
  window.AudioContext=class extends OfflineAudioContext{
    constructor(){super(1,48000*32,48000);window.cabin=this}
    get currentTime(){return seconds}
    createOscillator(){return syncStart(super.createOscillator())}
    createBufferSource(){return syncStart(super.createBufferSource())}
    async resume(){}
  }
  window.finishAudio=async()=>{
    const samples=(await window.cabin.startRendering()).getChannelData(0)
    const raw=new Uint8Array(samples.buffer)
    let out=''
    for(let i=0;i<raw.length;i+=8192)out+=String.fromCharCode(...raw.subarray(i,i+8192))
    return btoa(out)
  }
  let now
  const buffer=document.createElement('canvas')
  buffer.width=innerWidth;buffer.height=innerHeight
  const ctx=buffer.getContext('2d',{alpha:false})
  ctx.imageSmoothingQuality='high'
  window.grab=({dt,remix})=>{
    now=(now??performance.now())+dt
    const current=queue.splice(0)
    current.forEach(cb=>cb(now))
    seconds+=dt/1000
    if(remix)return
    const source=document.querySelector('#world')
    ctx.drawImage(source,0,0,buffer.width,buffer.height)
    return buffer.toDataURL('image/jpeg',.962).split(',')[1]
  }
})
page.on('pageerror',e=>console.error(e.message))
let ff
try{
  await page.goto(pathToFileURL(resolve('index.html')).href,{timeout:60000})
  await page.waitForFunction(()=>document.body.dataset.ready==='1',null,{polling:100,timeout:50000})
  if(!remix)ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','veryfast','-crf','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-an','qa/passage-silent.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=ff&&once(ff,'close')
  for(let frame=0;frame<32*fps;frame++){
    if(frame===20){await page.keyboard.down('d');await page.keyboard.down('e')}
    if(frame===45)await page.keyboard.down('w')
    if(frame===79){
      for(const key of ['d','e','w'])await page.keyboard.up(key)
      await page.keyboard.down('Space')
    }
    if(frame===144)await page.keyboard.up('Space')
    if(frame===610)assert.equal(await page.getAttribute('body','data-region'),'hole')
    if(frame===153||frame===610)await page.keyboard.press('g')
    const data=await page.evaluate(args=>window.grab(args),{dt:1000/fps,remix})
    if(ff&&!ff.stdin.write(Buffer.from(data,'base64')))await once(ff.stdin,'drain')
    if(frame%(5*fps)===0)console.log(frame/fps,await page.getAttribute('body','data-region'))
  }
  if(ff){
    ff.stdin.end()
    const [status]=await done
    assert.equal(status,0)
  }
  assert.equal(await page.getAttribute('body','data-region'),'earth')
  const audio=Buffer.from(await page.evaluate(()=>window.finishAudio()),'base64')
  const mux=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-i','qa/passage-silent.mp4',
    '-f','f32le','-ar','48000','-ac','1','-i','pipe:0','-af','afade=t=out:st=31.6:d=0.4',
    '-c:v','copy','-c:a','aac','-b:a','144k','-movflags','+faststart','orbit.mp4'],
    {stdio:['pipe','ignore','inherit'],windowsHide:true})
  const finish=once(mux,'close')
  mux.stdin.end(audio)
  assert.equal((await finish)[0],0)
  console.log('Round-trip preview with cabin audio PASS')
}finally{
  if(ff&&!ff.stdin.writableEnded)ff.stdin.end()
  await browser.close()
}

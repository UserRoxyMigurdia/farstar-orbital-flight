// Continuous 1x flight from the Earth aperture to the orbiting fragments.
// No save loads or state changes other than ordinary game input.
import {runKeel as run} from './browser.mjs'
import {approach} from './keel-inputs.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const fps=24,dest='dist/远星-鹰隼进入土星环.mp4'
mkdirSync('dist',{recursive:true})
await run(async({p,chart,key,ticks,region,val,play})=>{
  await chart('saturn')
  await key('u')
  await key('g')
  await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
  await key('h')
  await play(approach.slice(0,-1))
  await ticks(approach.at(-1)[0]-1200)
  const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
    '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-vf','scale=1280:720:flags=lanczos,setsar=1','-an','-c:v','libx264','-threads','4','-crf','15','-preset','veryfast','-pix_fmt','yuv420p',
    '-metadata','title=远星 · 鹰隼进入土星环 / 实机 1×',
    '-metadata','comment=Game capture. Textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).',
    '-movflags','+faststart',dest],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finished=once(encoder,'close')
  let frames=0
  async function film(seconds){
    for(let j=0;j<seconds*fps;j++){
      const jpg=await p.evaluate(async step=>{
        await window.ticks(step)
        return document.querySelector('#world').toDataURL('image/jpeg',.975).split(',')[1]
      },120/fps)
      if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain')
      frames++
      if(frames%120===0)console.log(frames,await val('measurement'))
      if([40,239,330,400,460,490,510,525,540,552,566,580,600].includes(frames))
        await p.screenshot({path:'qa/ice-'+frames+'.png'})
    }
  }
  try{
    await film(10)
    assert.equal(await region(),'saturn')
    await key('v')
    await p.keyboard.down('q')
    await film(6)
    await p.keyboard.up('q')
    await film(10)
    assert.match(await val('signal'),/穿越卡西尼缝/)
    console.log(await val('measurement'),await val('signal'))
  }finally{encoder.stdin.end()}
  const [status]=await finished
  assert.equal(status,0)
  console.log(dest,frames,'frames')
},{width:1280,height:720,touch:false})

// One orbit from the in-game preview. Capture the rendered canvas on the
// 120× clock, without overlays, frame interpolation or changes to flight.
import {runKeel as run} from './browser.mjs'
import {period} from '../src/blackhole.js'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const fps=25,frames=Math.round(period*fps/120)
const dest='dist/远星-黑洞星门绕行.mp4'
mkdirSync('dist',{recursive:true})
await run(async({p,key,val,ticks})=>{
  await key('o')
  await ticks(0)
  await key('Space')
  const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
    '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-vf','scale=1280:720:flags=lanczos,setsar=1','-an','-c:v','libx264','-threads','4','-crf','16','-preset','veryfast','-pix_fmt','yuv420p',
    '-metadata','title=远星 · 黑洞星门近距绕拍 / 120×',
    '-metadata','comment=In-game render. Textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).',
    '-movflags','+faststart',dest],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finished=once(encoder,'close')
  try{
    for(let i=0;i<frames;i++){
      const raw=await p.evaluate(async step=>{
        await window.ticks(step)
        return document.querySelector('#world').toDataURL('image/jpeg',.96).split(',')[1]
      },period/frames)
      if(!encoder.stdin.write(Buffer.from(raw,'base64')))await once(encoder.stdin,'drain')
      if(i%100===0)console.log('frame',i,'/',frames,await val('orbitPhase'))
    }
  }finally{encoder.stdin.end()}
  const [status]=await finished
  assert.equal(status,0)
  assert.equal(await val('clockValue'),'00:00:00')
  console.log(dest,frames,'frames')
},{width:960,height:540,touch:false})

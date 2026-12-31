import {run} from './browser.mjs'
import {mainBurn,trimBurns} from './transfer.js'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const fps=24,dest='dist/远星-玄鲸远轨试飞与解体.mp4'
mkdirSync('dist',{recursive:true})
await run(async({p,chart,key,ticks,val,play})=>{
  await chart('earth')
  await key('k')
  await key('x')
  await ticks(18000)
  await play([[mainBurn,'w']])
  await p.keyboard.down('s')
  await ticks(mainBurn-120*36)
  const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
    '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-vf','scale=1280:720:flags=lanczos,setsar=1','-an','-c:v','libx264','-threads','4','-crf','15','-preset','veryfast','-pix_fmt','yuv420p',
    '-metadata','title=远星 · 玄鲸远轨试飞与解体 / 实机试飞剪辑',
    '-metadata','comment=Game capture. Textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).',
    '-movflags','+faststart',dest],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finished=once(encoder,'close')
  let frames=0
  async function film(seconds,speed=1){
    for(let j=0;j<seconds*fps;j++){
      const jpg=await p.evaluate(async step=>{
        await window.ticks(step)
        return document.querySelector('#world').toDataURL('image/jpeg',.975).split(',')[1]
      },speed*120/fps)
      if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain')
      frames++
      if(frames%120===0)console.log(frames,await val('measurement'))
    }
  }
  try{
    // Final 36 s of manual retro thrust: 24 s at 4x then 12 s at 1x.
    await film(6,4)
    await film(12)
    await p.keyboard.up('s')
    for(const [n,...keys] of trimBurns){
      for(const k of keys)await p.keyboard.down(k)
      await film(Math.floor(n/5)/fps)
      await ticks(n%5)
      for(const k of keys)await p.keyboard.up(k)
    }
    assert.match(await val('measurement'),/421\.3 km/)
    await film(1)
    // Deliberately overload an energised coil by turning under full thrust.
    await p.keyboard.down('ArrowLeft')
    await p.keyboard.down('s')
    await film(11)
    assert.match(await val('replay'),/解体/)
  }finally{encoder.stdin.end()}
  const [status]=await finished
  assert.equal(status,0)
  console.log(dest,frames,'frames')
},{width:1280,height:720,touch:false})

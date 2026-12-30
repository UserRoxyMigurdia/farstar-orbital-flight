import {run} from './browser.mjs'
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
  await ticks(15600)
  await play([[8728,'w']])
  await p.keyboard.down('s')
  await ticks(8728-120*36)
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
      const jpg=await p.evaluate(step=>{
        window.ticks(step)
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
    await p.keyboard.down('ShiftLeft')
    await film(1)
    await ticks(62)
    await p.keyboard.down('z')
    await ticks(56)
    await p.keyboard.up('ShiftLeft')
    await p.keyboard.down('w')
    await ticks(31)
    await p.keyboard.up('w')
    await p.keyboard.up('z')
    assert.match(await val('measurement'),/422\.7 km/)
    await film(1)
    // Deliberately overload an energised coil by turning under full thrust.
    await p.keyboard.down('a')
    await p.keyboard.down('w')
    await film(7)
    assert.match(await val('replay'),/解体/)
  }finally{encoder.stdin.end()}
  const [status]=await finished
  assert.equal(status,0)
  console.log(dest,frames,'frames')
},{width:1280,height:720,touch:false})

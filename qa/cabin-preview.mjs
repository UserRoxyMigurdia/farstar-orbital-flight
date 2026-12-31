import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {run} from './browser.mjs'
import {cabinAudio} from './cabin-audio.mjs'
import {Flight} from '../src/flight.js'

const fps=24,rate=48000,dest='dist/远星-玄鲸驾驶舱实录.mp4'
const shots=[
  {mode:'look',frames:155,step:5},
  {mode:'lock',from:2*120,frames:88,step:20},
  {mode:'fill',from:37*120,frames:100,step:20},
  {mode:'entry',from:14*120,frames:69,step:5},
  {mode:'entry',from:31*120,frames:143,step:5}
]
// Choose cuts on the 120 Hz flight clock. The pressure sequence is
// played at 4x. Head motion, atmospheric entry and replay are real time.
const track=[],ship=new Flight(undefined,'heavy'),empty=new Set()
ship.startEntry('earth')
let cursor=0
for(const {mode,from=0,step,frames} of shots){
  for(let i=0;i<frames;i++){
    const tick=from+(i+1)*step
    if(mode==='entry'){
      while(cursor<tick-step){ship.advance(empty);cursor++}
      const before=ship.shed.length,alive=!ship.impact
      for(let j=0;j<step&&!ship.impact;j++){ship.advance(empty);cursor++}
      track.push({buffet:ship.air.buffet,tear:ship.shed.length>before?ship.shed.length:0,
        hit:alive&&!!ship.impact,age:(tick-cursor)/120})
    }else{
      const pressure=mode==='look'?0:tick/120
      track.push({pressure,latch:pressure===15})
    }
  }
}
assert.ok(ship.impact)
mkdirSync('dist',{recursive:true})
await run(async({p,key,ticks,chart,val})=>{
  const pcm='dist/pressure-'+process.pid+'.pcm'
  writeFileSync(pcm,await cabinAudio(p,track,fps,rate),{flag:'wx'})
  const ff=spawn(process.env.FFMPEG||'ffmpeg',[
    '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-f','s16le','-ac','1','-ar',String(rate),'-i',pcm,'-c:a','aac','-b:a','128k',
    '-vf','scale=1280:720:flags=lanczos,setsar=1','-c:v','libx264','-threads','4',
    '-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
    '-metadata','title=远星 · 玄鲸驾驶舱 / 游戏实录',
    '-metadata','comment=In-game capture, pressure cycle shown at 4x. Textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).',dest],
    {windowsHide:true,stdio:['pipe','ignore','inherit']})
  const completed=once(ff,'close')
  async function advance(n){for(;n>0;n-=720)await ticks(Math.min(n,720))}
  const curve=(i,a,b)=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(i-a)/(b-a))))
  try{
    await key('c');await ticks(1)
    await p.mouse.move(640,360)
    await p.mouse.down({button:'middle'})
    let now=0,entry=false
    for(const {mode,from=0,frames,step} of shots){
      if(mode==='lock'){
        await p.mouse.up({button:'middle'})
        await key('x')
      }
      if(mode==='entry'&&!entry){
        await key('r');await ticks(1)
        await chart('earth');await key('e')
        await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
        await key('c');await key('c')
        now=0;entry=true
      }
      await advance(from-now)
      for(let i=0;i<frames;i++){
        if(mode==='look'){
          const port=curve(i,12,53)-curve(i,64,107)
          const dip=curve(i,70,112)-curve(i,119,151)
          await p.mouse.move(640-251*port,360+26*port+134*dip)
        }
        const jpg=await p.evaluate(async n=>{
          await window.ticks(n)
          return document.querySelector('#world').toDataURL('image/jpeg',.964).split(',')[1]
        },step)
        if(!ff.stdin.write(Buffer.from(jpg,'base64')))await once(ff.stdin,'drain')
      }
      now=from+frames*step
      console.log(mode,frames,await val('cameraMode'),await val('pressurePhase'))
    }
    assert.match(await val('replay'),/入气解体/)
  }finally{
    ff.stdin.end()
    const [code]=await completed
    unlinkSync(pcm)
    assert.equal(code,0)
  }
},{width:1280,height:720,touch:false})

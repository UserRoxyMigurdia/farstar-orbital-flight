import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {run} from './browser.mjs'
import {cabinAudio} from './cabin-audio.mjs'
import {walker,stepLength} from '../src/deck-walk.js'


const fps=24,rate=48000,frames=893,dest='dist/远星-重型舰舱内漫游.mp4'
const curve=(i,a,b)=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(i-a)/(b-a))))
const walking=i=>i>=198&&i<302||i>=462&&i<508||i>=741&&i<797
const reverse=i=>i>=609&&i<697
const mouse=i=>({
  yaw:-1.52*(curve(i,494,537)-curve(i,567,607))+1.57*(curve(i,696,734)-curve(i,799,852)),
  pitch:.112*(curve(i,493,539)-curve(i,571,612))+.268*curve(i,792,850)
})
// Only the 30 s pump cycle is accelerated (4x). Capture the actual HUD
// before switching to the game's clean view for the upper-deck walkthrough.
const audio=[],w=walker()
for(let i=0;i<frames;i++){
  const prev=Math.floor(w.pose.distance/stepLength),rung=Math.floor(w.pose.rung)
  if(i===315)assert.ok(w.climb())
  w.clear()
  if(walking(i))w.held.add('KeyW')
  if(reverse(i))w.held.add('KeyS')
  if(i>=490)w.look(mouse(i).yaw-mouse(i-1).yaw,mouse(i).pitch-mouse(i-1).pitch)
  w.update(1/fps)
  const step=Math.floor(w.pose.distance/stepLength)
  audio.push({pressure:i<180?42:0,latch:i===180,
    step:w.pose.climb?(Math.floor(w.pose.rung)!==rung?rung+1:0):step!==prev?step:0})
}
assert.ok(w.pose.upper&&Math.abs(w.pose.x)<.3&&Math.abs(w.pose.z-13.38)<.37)
mkdirSync('dist',{recursive:true})
await run(async({p,key,ticks})=>{
  const pcm='dist/steps-'+process.pid+'.pcm'
  writeFileSync(pcm,await cabinAudio(p,audio,fps,rate),{flag:'wx'})
  const ff=spawn(process.env.FFMPEG||'ffmpeg',[
    '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-f','s16le','-ac','1','-ar',String(rate),'-i',pcm,'-c:a','aac','-b:a','128k',
    '-vf','scale=1280:720:flags=lanczos,setsar=1','-c:v','libx264','-threads','4',
    '-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
    '-metadata','title=远星 · 玄鲸指挥舱漫游',
    '-metadata','comment=In-game capture, 4x recovery cycle followed by real-time coasting. Textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).',dest],
    {windowsHide:true,stdio:['pipe','ignore','inherit']})
  const completed=once(ff,'close')
  try{
    await key('x')
    for(let j=0;j<12;j++)await ticks(720)
    await p.keyboard.down('KeyW');await ticks(187);await p.keyboard.up('KeyW')
    await key('F4')
    await ticks(0)
    assert.ok(await p.isVisible('#walkRecovery'))
    for(let i=0;i<frames;i++){
      if(i===180)assert.ok(await p.isHidden('#walkRecovery'))
      if(i===315){
        assert.ok(await p.isVisible('#walkLadder'))
        await key('e')
      }
      if(i===316||i===862)await key('h')
      if(i===456)assert.match(await p.textContent('#walkShip'),/检修廊/)
      if(i===510)await key('c')
      if(i===490){await p.mouse.move(640,360);await p.mouse.down()}
      if(i>=490)await p.mouse.move(640+mouse(i).yaw/.0048,360+mouse(i).pitch/.0048)
      if(walking(i)!==walking(i-1))await p.keyboard[walking(i)?'down':'up']('KeyW')
      if(reverse(i)!==reverse(i-1))await p.keyboard[reverse(i)?'down':'up']('KeyS')
      const step=i<180?20:5
      let image
      if(i<316||i>=862){
        await ticks(step)
        image=await p.screenshot({type:'jpeg',quality:95})
      }else{
        const jpg=await p.evaluate(async n=>{
          await window.ticks(n)
          return document.querySelector('#world').toDataURL('image/jpeg',.961).split(',')[1]
        },step)
        image=Buffer.from(jpg,'base64')
      }
      if(!ff.stdin.write(image))await once(ff.stdin,'drain')
      if(i%48===0)console.log(i,frames)
    }
  }finally{
    ff.stdin.end()
    const [code]=await completed
    unlinkSync(pcm)
    assert.equal(code,0)
  }
  console.log(dest,frames/fps,'s')
},{width:1280,height:720,touch:false})

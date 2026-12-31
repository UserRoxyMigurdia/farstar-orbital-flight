// Capture a real gate crossing and manual burn from ordinary keyboard inputs.
// Only the film is sped up (four rendered frames per encoded frame).
import {runLegacy as run} from './browser.mjs'
import {travel,keyboardCodes as codes} from './inputs.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const fps=30,dest='dist/远星-游隼穿越土星环.mp4'
mkdirSync('dist',{recursive:true})
await run(async({p,connect,key,val,ticks,region})=>{
  await connect('saturn')
  await key('[')
  await key('h')
  const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
    '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-vf','scale=1280:720:flags=lanczos,setsar=1','-an','-c:v','libx264','-threads','4','-crf','15','-preset','veryfast','-pix_fmt','yuv420p',
    '-metadata','title=远星 · 游隼穿越土星环 / 实机 4×',
    '-metadata','comment=In-game render. Textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).',
    '-movflags','+faststart',dest],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finished=once(encoder,'close')
  let held='',frames=0
  async function command(chars){
    for(const c of held)if(!chars.includes(c))await p.keyboard.up(codes[c])
    for(const c of chars)if(!held.includes(c))await p.keyboard.down(codes[c])
    held=chars
  }
  async function film(count){
    for(let j=0;j<count;j++){
      const jpeg=await p.evaluate(async ()=>{
        for(let sample=0;sample<4;sample++)await window.ticks(4)
        return document.querySelector('#world').toDataURL('image/jpeg',.97).split(',')[1]
      })
      if(!encoder.stdin.write(Buffer.from(jpeg,'base64')))await once(encoder.stdin,'drain')
      frames++
      if(frames%150===0)console.log(frames,await val('velocity'))
      if([153,319,419,590,705,767].includes(frames))await p.screenshot({path:'qa/skiff-'+frames+'.png'})
    }
  }
  try{
    // Omit most of the conventional approach, keep the crossing uncut.
    for(const [n,keys] of travel['earth-hole'].slice(0,-1)){
      await command(keys);await ticks(n)
    }
    await command('')
    await ticks(5735-81*16)
    await film(81)
    assert.equal(await region(),'saturn')
    await key('4')
    await key('v')
    await command('rbk');await film(3)
    await ticks(1)
    await command('bk');await film(6);await ticks(6)
    await command('k');await film(10);await ticks(8)
    await command('');await film(4)
    await key(']')
    await key('x')
    await command('w')
    await film(375)
    await command('s')
    await film(375)
    await command('')
    await film(30)
    assert.match(await val('measurement'),/已穿越卡西尼缝.*达标/)
    console.log(await val('measurement'),await val('signal'))
    await key('h')
    await ticks(0)
    await p.screenshot({path:'qa/skiff-crossed.png'})
  }finally{encoder.stdin.end()}
  const [status]=await finished
  assert.equal(status,0)
  console.log(dest,frames,'frames')
},{width:1280,height:720,touch:false})

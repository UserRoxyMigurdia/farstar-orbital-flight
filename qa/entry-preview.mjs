import {cabinAudio} from './cabin-audio.mjs'
import {run} from './browser.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {Flight} from '../src/flight.js'
import {atmospheres} from '../src/atmosphere.js'

const fps=24,dest='dist/远星-深入大气与渐进解体.mp4'
const rate=48000
const shots=[],track=[]
// Use the same fixed steps as the browser and the actual threshold
// crossings to choose the cut points. Each shot runs at game speed.
for(const [id,wave] of [['venus',5],['mars',6],['jupiter',5],['saturn',6],['uranus',6],['neptune',7],['earth',3]]){
  const f=new Flight(undefined,'heavy'),none=new Set(),air=[]
  f.startEntry(id)
  while(!f.result&&air.length<7300){
    f.advance(none)
    air.push({buffet:f.air.buffet,shed:f.shed.length,hit:!!f.impact})
  }
  if(!f.impact)throw Error('Expected a breakup at '+id)
  const lead=Math.round(120*f.shed[wave].time)-(id==='earth'?280:76)
  const count=id==='earth'?Math.floor((air.length-lead+586)/5):68
  shots.push({id,lead,count})
  let prior=air[lead-1]
  for(let i=1;i<=count;i++){
    const tick=lead+5*i
    const state=air[Math.min(tick,air.length)-1]
    track.push({buffet:state.buffet,tear:state.shed>prior.shed?state.shed:0,hit:state.hit&&!prior.hit,
      age:Math.max(0,(tick-air.length)/120)})
    prior=state
  }
}
mkdirSync('dist',{recursive:true})
await run(async({p,chart,key,ticks})=>{
  const pcm='dist/cabin-'+process.pid+'.pcm'
  writeFileSync(pcm,await cabinAudio(p,track,fps,rate),{flag:'wx'})
  const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
    '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-f','s16le','-ac','1','-ar',String(rate),'-i',pcm,'-c:a','aac','-b:a','128k',
    '-vf','scale=1280:720:flags=lanczos,setsar=1','-c:v','libx264','-threads','4',
    '-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
    '-metadata','title=远星 · 七颗行星入气与解体 / 游戏实录',
    '-metadata','comment=Game capture. Textures adapted from Solar System Scope https://www.solarsystemscope.com/textures/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).',dest],
    {windowsHide:true,stdio:['pipe','ignore','inherit']})
  const completed=once(encoder,'close')
  let frames=0
  async function shoot(id,n){
    const jpg=await p.evaluate(async ({n,name,id})=>{
      await window.ticks(n)
      const source=document.querySelector('#world')
      const film=window.frameCanvas??=document.createElement('canvas')
      film.width=1280;film.height=720
      const c=film.getContext('2d')
      c.drawImage(source,0,0,1280,720)
      const grad=c.createLinearGradient(0,519,0,720)
      grad.addColorStop(0,'#04060b00');grad.addColorStop(1,'#04060bc4')
      c.fillStyle=grad;c.fillRect(0,519,1280,201)
      const label=document.getElementById('replay').hidden?document.getElementById('distance').textContent+' km':'结构解体'
      c.fillStyle='#f2f2ee';c.font='24px "Microsoft YaHei",sans-serif'
      c.fillText(name,55,646)
      c.fillStyle='#c5c8cb';c.font='16px Consolas,monospace'
      c.fillText(id.toUpperCase()+'    /    '+label,56,672)
      const loss=document.querySelector('#signal').textContent.split('已脱落 ')[1]
      if(loss&&document.querySelector('#replay').hidden){
        c.textAlign='right';c.font='19px "Microsoft YaHei",sans-serif'
        c.fillText('构件脱落  '+loss,1224,661)
      }
      return film.toDataURL('image/jpeg',.966).split(',')[1]
    },{n,name:atmospheres[id].name,id})
    if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain')
    frames++
  }
  try{
    for(const {id,lead,count} of shots){
      await chart(id);await key('e')
      await p.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:60})
      let remaining=lead
      while(remaining>0){const n=Math.min(remaining,900);await ticks(n);remaining-=n}
      for(let i=0;i<count;i++){
        if(id==='earth'&&i===130){await key('c');await key('c')}
        if(id==='earth'&&i===171)await key('v')
        await shoot(id,5)
      }
      console.log(id,frames)
    }
  }finally{
    encoder.stdin.end()
    const [code]=await completed
    unlinkSync(pcm)
    if(code)throw Error('FFmpeg exited '+code)
  }
},{width:944,height:531,touch:false})

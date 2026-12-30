import {readFileSync} from 'node:fs'

export async function cabinAudio(p,track,fps,rate){
  const page=await p.context().browser().newPage({offline:true})
  try{
    const source=readFileSync(new URL('../src/sound.js',import.meta.url),'base64')
    const data=await page.evaluate(async({source,track,fps,rate})=>{
      const {Cabin}=await import('data:text/javascript;base64,'+source)
      let now=0
      window.AudioContext=class extends OfflineAudioContext{
        constructor(){super(1,track.length*rate/fps,rate)}
        get currentTime(){return now}
      }
      const c=new Cabin()
      c.unlock()
      for(const [i,s] of track.entries()){
        now=i/fps
        c.update(0,false,-1,0,false,s.buffet,s.age,s.pressure)
        if(s.step)c.footfall(s.step)
        if(s.latch)c.latch()
        if(s.tear)c.tear(s.tear)
        if(s.hit)c.click(84,.48)
      }
      const pcm=(await c.ctx.startRendering()).getChannelData(0)
      const peak=pcm.reduce((n,x)=>Math.max(n,Math.abs(x)),0)
      if(!Number.isFinite(peak)||peak<.01)throw Error('Invalid audio')
      const samples=Int16Array.from(pcm,(x,i)=>x*28672/peak*Math.min(1,i/4800,(pcm.length-i)/9600))
      const bytes=new Uint8Array(samples.buffer)
      let out=''
      for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return btoa(out)
    },{source,track,fps,rate})
    return Buffer.from(data,'base64')
  }finally{await page.close()}
}

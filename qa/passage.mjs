import {runLegacy as run} from './browser.mjs'
import {travel} from './inputs.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

await run(async({p,key,play,region})=>{
  if(process.argv.includes('--first'))await key('c')
  await key('[')
  for(const [route,tape] of Object.entries(travel)){
    const dest=route.split('-')[1]
    if(route!=='earth-hole')await key('g')
    await play(tape.slice(0,-1))
    const shots=await p.evaluate(async total=>{
      const copy=document.createElement('canvas')
      copy.width=innerWidth;copy.height=innerHeight
      const ctx=copy.getContext('2d',{alpha:false})
      const images=[]
      const offsets=[-84,-56,-36,-20,-8,-4,0,12,28,48,68,88,108,132,168,216,276,332,384,416,444,468,488,512,532,552,564,580,600,620,640,664,696]
      let last=0
      for(const offset of offsets){
        const tick=total-696+offset
        await window.ticks(tick-last)
        last=tick
        ctx.drawImage(document.querySelector('#world'),0,0,copy.width,copy.height)
        images.push(copy.toDataURL('image/jpeg',.94).split(',')[1])
      }
      await window.ticks(total-last)
      return images
    },tape.at(-1)[0])
    assert.equal(await region(),dest)
    shots.forEach((data,i)=>writeFileSync('qa/'+dest+'-'+String(i).padStart(2,'0')+'.jpg',Buffer.from(data,'base64')))
  }
  console.log('Both passage sequences PASS')
},{width:1152,height:648})

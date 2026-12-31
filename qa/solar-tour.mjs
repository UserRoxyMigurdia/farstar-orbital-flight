// Replay the same physical input as the browser tests. Long unedited coasts
// are excluded from the movie clock. Each cut is a whole number of ticks.
import assert from 'node:assert/strict'
import {worlds} from '../src/system.js'
import {keyboardCodes as codes,solar,travel} from './inputs.mjs'

export async function solarTour(page,fps,capture,full=true){
  const key=k=>page.keyboard.press(k)
  const region=()=>page.getAttribute('body','data-region')
  const step=120/fps
  const skip=n=>page.evaluate(n=>{
    while(n>0){
      const d=Math.min(30,n)
      window.grab({dt:1000*d/120,skip:true})
      n-=d
    }
  },n)
  async function record(n,label){
    const frames=Math.floor(n/step)
    for(let i=0;i<frames;i++){
      const opacity=Math.min(1,Math.min(i,frames-1-i)/10)
      await capture(label?{title:label.name+'轨道',detail:label.satellite+'   /   '+label.code,opacity}:null)
    }
    if(n%step)await skip(n%step)
  }
  await key('b');await key('2');await key('Enter')
  await key('[')
  if(full)await key('t')
  await record(300,full?worlds.earth:null)
  for(const [leg,tape] of Object.entries(full?solar:travel)){
    const id=leg.split('-')[1]
    if(id){
      await key('n')
      await key(String(worlds[id].index))
      await key('g')
      await page.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:50,timeout:30000})
    }
    const total=tape.reduce((sum,[n])=>sum+n,0)
    let remaining=total
    for(const [n,held] of tape){
      for(const k of held)await page.keyboard.down(codes[k])
      let keep
      if(!full)keep=leg==='earth-hole'?remaining-1296:remaining-1260
      else keep=remaining-(leg==='earth-jupiter'?1080:id?216:324)
      const cut=Math.min(n,Math.max(0,keep))
      await skip(cut)
      if(cut<n)await record(n-cut,full&&!id&&leg!=='dock'?worlds[leg]:null)
      remaining-=n
      for(const k of held)await page.keyboard.up(codes[k])
    }
    if(id)assert.equal(await region(),id)
    if(leg!=='dock')assert.ok(await page.locator('#veil').isHidden())
    console.log(leg,await region())
  }
  if(full)assert.match(await page.textContent('#archive'),/8 \/ 8/)
}

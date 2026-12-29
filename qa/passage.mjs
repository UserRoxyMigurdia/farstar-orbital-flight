import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width:1152,height:648}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,620));console.log(m.text().slice(0,620))}})
await page.addInitScript(()=>{
  const queue=[]
  window.requestAnimationFrame=fn=>queue.push(fn)
  let now
  const copy=document.createElement('canvas')
  copy.width=innerWidth;copy.height=innerHeight
  const ctx=copy.getContext('2d',{alpha:false})
  const forward=ms=>{
    now=(now??performance.now())+ms
    queue.splice(0).forEach(cb=>cb(now))
  }
  window.transit=()=>{
    const previous=document.body.dataset.region
    const before=[],after=[]
    function grab(){
      ctx.drawImage(document.querySelector('#world'),0,0,copy.width,copy.height)
      return copy.toDataURL('image/jpeg',.94).split(',')[1]
    }
    for(let i=0;i<120 && Number(document.getElementById('distance').innerText)>136;i++)forward(100)
    for(let i=0;i<120;i++){
      forward(1000/30)
      if(document.body.dataset.region!==previous)break
      before.push(grab())
    }
    after.push(grab())
    for(let i=0;i<189;i++){
      forward(1000/30)
      if([3,7,12,17,22,27,33,42,54,69,83,96,104,111,117,122,128,133,138,141,145,150,155,160,166,174,186].includes(i))after.push(grab())
    }
    return {shots:[...[-21,-14,-9,-5,-2,-1].map(j=>before.at(j)),...after],dest:document.body.dataset.region}
  }
})
try{
 await page.goto(pathToFileURL(resolve('index.html')).href,{timeout:60000})
 await page.waitForFunction(()=>document.body.dataset.ready==='1',null,{polling:100,timeout:50000})
 if(process.argv.includes('--first')){await page.keyboard.press('c');await page.keyboard.press('c')}
 for(const dest of ['hole','earth']){
   await page.keyboard.press('g')
   const result=await page.evaluate(()=>window.transit())
   assert.equal(result.dest,dest)
   result.shots.forEach((data,i)=>writeFileSync('qa/'+dest+'-'+String(i).padStart(2,'0')+'.jpg',Buffer.from(data,'base64')))
 }
 assert.deepEqual(errors,[])
 console.log('Both passage sequences PASS')
}finally{await browser.close()}

import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360))})
const key=k=>page.keyboard.press(k)
const snap=async name=>(await page.screenshot({path:'qa/'+name+'.png'})).toString('base64')
async function sample(name,rectangles){
  const a=await snap(name+'A')
  await page.waitForTimeout(4700)
  const b=await snap(name+'B')
  const stats=await page.evaluate(async ({a,b,rectangles})=>{
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
    ctx.canvas.width=1280
    ctx.canvas.height=720
    async function decode(b64){
      const img=new Image()
      img.src='data:image/png;base64,'+b64
      await img.decode()
      ctx.drawImage(img,0,0)
      return rectangles.map(({clip})=>ctx.getImageData(...clip).data)
    }
    const before=await decode(a),after=await decode(b)
    return rectangles.map(({label},j)=>{
      let delta=0,bias=0,changed=0
      for(let i=0;i<before[j].length;i+=4){
        const v=before[j][i+1]-after[j][i+1]
        delta+=Math.abs(v)
        bias+=v
        if(Math.abs(v)>2)changed++
      }
      const len=before[j].length/4
      return {label,mean:delta/len,bias:Math.abs(bias/len),changed:changed/len}
    })
  },{a,b,rectangles})
  console.table(stats)
  for(const {label,mean,bias} of stats){
    assert.ok(mean>.015,label+' should move with a fixed camera')
    assert.ok(bias<8,label+' should not flash globally')
  }
}
try{
  await page.goto(pathToFileURL(resolve('index.html')).href,{timeout:60000})
  await page.waitForSelector('body[data-ready="1"]',{state:'attached',timeout:40000})
  await page.waitForTimeout(1250)
  await key('h')
  await key('c');await key('c')
  await page.waitForTimeout(370)
  await sample('orbital',[{label:'planet',clip:[36,614,310,100]},{label:'stars',clip:[785,22,480,154]},{label:'habitat',clip:[467,238,337,248]}])
  await key('c')
  await page.waitForTimeout(3100)
  await snap('sunrise')
  await key('g')
  await page.waitForSelector('body[data-region="hole"]',{state:'attached',timeout:26000})
  await page.waitForTimeout(1800)
  await key('c');await key('c')
  await page.waitForTimeout(530)
  await sample('accretion',[{label:'disk',clip:[172,155,732,325]}])
  assert.deepEqual(errors,[])
  console.log('Fixed-camera motion and exposure PASS')
}finally{await browser.close()}

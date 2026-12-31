import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
const url=new URL('../../双阙电梯白模选型-B期.html',import.meta.url)
const path=id=>fileURLToPath(new URL('../../qa/transit-'+id+'.png',import.meta.url))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const p=await b.newPage({offline:true,viewport:{width:1536,height:926},acceptDownloads:true})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await p.goto(url.href)
  await p.evaluate(()=>Promise.all([...document.images].filter(i=>i.src).map(i=>i.decode())))
  assert.equal(await p.locator('.plate').count(),15)
  await p.screenshot({path:path('gallery')})
  await p.locator('#shelf').screenshot({path:path('all'),style:'header{visibility:hidden}'})
  assert.equal(await p.textContent('#num'),'5')
  for(const code of ['B01-3','B02-2','B03-3','B04-3','B05-2'])await p.click('#'+code+' .choose')
  await p.click('#B01-2 .choose')
  await p.click('#B03-3 .choose')
  await p.click('#kept')
  assert.equal(await p.locator('article:visible').count(),2)
  await p.reload()
  assert.equal(await p.textContent('#num'),'2')
  await p.click('#B01-1 .plate')
  for(let i=0;i<15;i++){
    const code='B0'+(1+Math.floor(i/3))+'-'+(1+i%3)
    console.log('Inspect',code,await p.textContent('#serial'))
    await p.waitForFunction(c=>document.querySelector('#poster').hidden&&
      document.querySelector('#serial').textContent===c&&document.querySelector('#model').width>100,code,{timeout:10000})
    if(i===0){
      await p.screenshot({path:path('detail')})
      await p.click('#pick')
      await p.click('[data-view=top]')
      await p.mouse.move(580,455)
      await p.mouse.down()
      await p.mouse.move(741,401,{steps:4})
      await p.mouse.up()
      await p.mouse.wheel(0,-156)
      await p.click('#reset')
      const dl=p.waitForEvent('download')
      await p.click('#glb')
      const f=await dl
      assert.equal(readFileSync(await f.path()).toString('ascii',0,4),'glTF')
    }
    if(i<14)await p.keyboard.press('ArrowRight')
  }
  await p.keyboard.press('Escape')
  await p.click('#export')
  assert.equal((await p.inputValue('#manifest')).split('\n').length,5)
  await p.click('#close')
  await p.setViewportSize({width:390,height:844})
  await p.click('#kept')
  await p.click('#B01-1 .plate')
  await p.waitForFunction(()=>document.querySelector('#poster').hidden)
  await p.screenshot({path:path('mobile')})
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await p.click('#back')
  for(const code of ['B01-1','B01-2','B03-3'])await p.click('#'+code+' .choose')
  assert.equal(await p.locator('article:visible').count(),0)
  assert.equal(await p.textContent('#num'),'0')
  assert.deepEqual(errors,[])
  console.log('15 offline plates, 3D views, GLB, local picks, mobile layout PASS')
}finally{await b.close()}

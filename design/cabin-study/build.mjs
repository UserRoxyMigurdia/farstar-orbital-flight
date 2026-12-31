import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
const path=x=>fileURLToPath(new URL(x,import.meta.url))
const read=x=>readFileSync(path(x),'utf8')
const name='../../船体与舱室对照.html'
// --reuse refreshes the viewer without replacing its captured flight models.
const plates=process.argv.includes('--reuse')?
  read(name).split('<script>const plates=')[1].split('</script>')[0]:(await import('./render.mjs')).plates
const html=read('page.html').replace('/*DATA*/null',()=>plates).replace('/*SCRIPT*/',()=>read('draw.js'))
writeFileSync(path(name),html)
const b=await chromium.launch({channel:'chrome',headless:true})
try{
  const p=await b.newPage({offline:true,viewport:{width:1420,height:1000}})
  const errors=[]
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  await p.goto(new URL(name,import.meta.url).href)
  const wait=()=>p.waitForFunction(()=>document.querySelector('#art').dataset.code)
  await wait()
  await p.screenshot({path:path('../../qa/cabin-study.png'),fullPage:true})
  const data=[]
  for(let i=0;i<9;i++){
    await p.locator('#ships button').nth(i).click()
    await wait()
    const {code,url}=await p.locator('#art').evaluate(c=>({code:c.dataset.code,url:c.toDataURL('image/png')}))
    writeFileSync(path('../../qa/cabin-compare-'+code+'.png'),Buffer.from(url.split(',')[1],'base64'))
    data.push(url)
    const control=p.locator('#orientation')
    if(code==='YX-15'){
      if(await control.inputValue()!=='2')throw Error('Missing bow-on ring view')
      for(const view of ['0','1','2'])await control.selectOption(view)
    }else if(await control.locator('option[value="2"]').count())throw Error('Unexpected ring view')
  }
  await p.locator('#orientation').selectOption('1')
  await p.locator('[data-mode=bare]').click()
  await p.locator('[data-mode=room]').click()
  await p.locator('[data-mode=both]').click()
  await p.setViewportSize({width:390,height:844})
  if(!await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))throw Error('Mobile overflow')
  const download=p.waitForEvent('download')
  await p.click('#export')
  const saved=await download
  if(!saved.suggestedFilename().endsWith('.png'))throw Error('Image download')
  await p.setViewportSize({width:1560,height:1073})
  await p.setContent('<style>body{margin:0;background:#0c181f;display:grid;grid-template-columns:repeat(3,1fr)}img{width:520px;display:block}</style>'+data.map(src=>'<img src="'+src+'">').join(''))
  await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
  await p.screenshot({path:path('../../qa/cabin-compare-all.png')})
  if(errors.length)throw Error(errors.join('\n'))
  console.log('9 comparison sheets saved')
}finally{await b.close()}

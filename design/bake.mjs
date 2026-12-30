import {build} from 'esbuild'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'

export const here=fileURLToPath(new URL('./',import.meta.url))
export async function bake({angle='hero',parent,paths,save=true}={}){
  const code=(await build({stdin:{contents:`
    import {studio,footprint,orientation,dimensions} from './studio.js'
    import {buildModel} from './ships.js'
    import {branch,decode} from './lineage.js'
    const draw=studio(2)
    window.sheet=(angle,id,paths)=>{
      const first=branch()
      const specs=paths?paths.map(path=>({...decode(path),path})):id?branch([first[id-1]],1,true):first
      return specs.map(s=>{
        const model=buildModel(s)
        const q=orientation(s,angle),fit=footprint(model,q)
        const unit=Math.max(fit.w/880,fit.h/735)
        const W=Math.ceil(fit.w/unit),H=Math.ceil(fit.h/unit)
        const canvas=draw(model,q,W,H,{fit,padding:.975})
        const url=canvas.toDataURL('image/webp',.956)
        const img=document.createElement('img')
        img.src=url
        document.body.append(img)
        model.geometry.dispose()
        return {path:s.path,url,size:dimensions(model),width:fit.w}
      })
    }`,resolveDir:here},bundle:true,minify:true,platform:'browser',write:false})).outputFiles[0].text
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await b.newPage({viewport:{width:1650,height:680},offline:true})
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,520))})
    const three=paths?.length===3
    if(three)await page.setViewportSize({width:1512,height:490})
    await page.setContent(`<style>body{margin:0;background:#22262a;display:grid;grid-template-columns:repeat(${three?3:5},1fr);gap:1px}img{width:100%;height:${three?490:338}px;object-fit:contain;box-sizing:border-box;padding:11px;background:radial-gradient(#323538,#17191b)}</style>`)
    await page.addScriptTag({content:code})
    const data=await page.evaluate(([a,p,paths])=>window.sheet(a,p,paths),[angle,parent,paths])
    if(save){
      await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
      await page.screenshot({path:'qa/ships-'+(typeof save==='string'?save:parent||angle)+'.png'})
    }
    return data
  }finally{await b.close()}
}
if(process.argv[1]===fileURLToPath(import.meta.url))await bake({angle:process.argv[2],parent:+process.argv[3]||null})

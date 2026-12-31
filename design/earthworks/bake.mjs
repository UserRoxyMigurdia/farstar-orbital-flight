import {build} from 'esbuild'
import {chromium} from 'playwright'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {zipSync,strToU8} from 'three/examples/jsm/libs/fflate.module.js'

export const here=fileURLToPath(new URL('.',import.meta.url))
export async function bake({glb=true,preview=false}={}){
  const code=(await build({stdin:{contents:`
    import {catalog,modelOf,pose,miniature} from './catalog.js'
    import {studio,footprint} from '../studio.js'
    import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
    const draw=studio(2)
    window.renders=()=>catalog.map(s=>{
      const mesh=modelOf(s),q=pose(s),fit=footprint(mesh,q)
      const unit=Math.max(fit.w/1180,fit.h/965)
      const W=Math.ceil(fit.w/unit),H=Math.ceil(fit.h/unit)
      const url=draw(mesh,q,W,H,{fit,padding:.97}).toDataURL('image/webp',.957)
      const item=document.createElement('article')
      const img=new Image()
      img.src=url
      item.append(s.code+'　'+s.name,img)
      document.body.append(item)
      mesh.geometry.dispose()
      return url
    })
    window.exportModel=async i=>{
      const mesh=miniature(catalog[i])
      const bytes=await new GLTFExporter().parseAsync(mesh,{binary:true})
      const data=await new Promise(cb=>{
        const r=new FileReader()
        r.onload=()=>cb(r.result.split(',')[1])
        r.readAsDataURL(new Blob([bytes]))
      })
      mesh.geometry.dispose()
      return {data,name:catalog[i].code+'-'+catalog[i].name+'.glb'}
    }
  `,resolveDir:here},bundle:true,platform:'browser',minify:true,write:false})).outputFiles[0].text
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1680,height:1250},offline:true})
    page.on('pageerror',e=>console.error(e.message))
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-400))})
    await page.setContent(`<style>body{margin:0;display:grid;background:#35414b;grid-template-columns:repeat(4,1fr);gap:1px;color:#f1d8ae;font:16px Consolas,"Microsoft YaHei"}article{background:radial-gradient(#25313c,#0a1016);padding:18px 15px 11px;grid-column:var(--col);grid-row:var(--row)}${Array.from({length:12},(_,i)=>'article:nth-of-type('+(i+1)+'){--col:'+Math.ceil((i+1)/3)+';--row:'+(i%3+1)+'}').join('')}img{display:block;width:100%;height:362px;object-fit:contain}</style>`)
    await page.addScriptTag({content:code})
    const images=await page.evaluate(()=>window.renders())
    if(preview){
      mkdirSync(resolve(here,'../../qa'),{recursive:true})
      await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
      await page.screenshot({path:resolve(here,'../../qa/earthworks-proof.png'),fullPage:true})
    }
    if(glb){
      const files={}
      for(let i=0;i<images.length;i++){
        const {data,name}=await page.evaluate(i=>window.exportModel(i),i)
        files[name]=Buffer.from(data,'base64')
      }
      files['模型说明.txt']=strToU8('远星　地球巨构 A 系列\r\n\r\nA01 太空电梯（同步港局部）\r\nA02 太空城市\r\nA03 环地长城（环体及施工段示意）\r\nA04 超级船厂\r\n\r\n每组各三种设计。文件采用 glTF 2.0 二进制格式，Y 轴向上，单位为米。每件独立缩小至包围盒最长边 30 厘米。各方案之间并非同一实物比例。\r\n每件为带顶点色的静态三角网格，适合在三维软件中查看和选型。尚未划分动画部件和制作碰撞体，不是用于直接打印的实体。\r\n')
      const dir=resolve(here,'../../dist')
      mkdirSync(dir,{recursive:true})
      writeFileSync(resolve(dir,'远星-地球巨构A系列-12件GLB.zip'),zipSync(files,{level:6}))
    }
    return images
  }finally{await browser.close()}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const images=await bake({preview:true,glb:false})
  console.log('Preview',images.length,'models')
}

// Include local, downsampled Earth maps and a view-only fallback in the same
// offline file. Build the fallback with exactly the geometry shown at runtime.
export async function bakeEarth({glb=true}={}){
  const js=await build({stdin:{contents:`
    import {createGlobe} from './globe.js'
    window.photo=async maps=>{
      const canvas=document.createElement('canvas')
      const atlas=await createGlobe(canvas,maps)
      atlas.resize(1680,860)
      atlas.draw()
      window.assemblyFile=async()=>{
        const bytes=await atlas.exportGLB()
        const blob=new Blob([bytes],{type:'model/gltf-binary'})
        const a=document.createElement('a')
        a.href=URL.createObjectURL(blob)
        a.download='远星-地球轨道全景.glb'
        a.click()
      }
      return canvas.toDataURL('image/webp',.95)
    }
  `,resolveDir:here},bundle:true,write:false,minify:true,platform:'browser'})
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({offline:true})
    const errors=[]
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
    const maps={}
    for(const name of ['day','cloud','night']){
      const src=readFileSync(resolve(here,'../../assets/'+name+'.jpg')).toString('base64')
      maps[name]=await p.evaluate(async({src,w})=>{
        const img=new Image()
        img.src='data:image/jpeg;base64,'+src
        await img.decode()
        const c=document.createElement('canvas')
        c.width=w;c.height=w/2
        const ctx=c.getContext('2d')
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(img,0,0,w,w/2)
        return c.toDataURL('image/webp',.92)
      },{src,w:name==='night'?2048:3072})
    }
    await p.addScriptTag({content:js.outputFiles[0].text})
    maps.poster=await p.evaluate(data=>window.photo(data),maps)
    if(errors.length)throw Error(errors.join('\n'))
    if(glb){
      const dir=resolve(here,'../../dist')
      mkdirSync(dir,{recursive:true})
      const [file]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>window.assemblyFile())])
      await file.saveAs(resolve(dir,file.suggestedFilename()))
    }
    return maps
  }finally{await browser.close()}
}

import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {bake,bakeEarth,here} from './bake.mjs'
import {unzipSync,zipSync,strToU8} from 'three/examples/jsm/libs/fflate.module.js'
import {catalog,confirmed,families} from './catalog.js'
const read=file=>readFileSync(resolve(here,file),'utf8')
const code=(await build({
  entryPoints:[resolve(here,'app.js')],bundle:true,platform:'browser',target:'es2022',minify:true,
  format:'iife',write:false,legalComments:'inline'
})).outputFiles[0].text
const glb=!process.argv.includes('--html-only')
const images=await bake({preview:true,glb})
const maps=await bakeEarth({glb})
const file=read('page.html')
  .replace('<head>',()=>'<head>\n<!-- Three.js and addons\n'+read('../../node_modules/three/LICENSE')+'\n-->')
  .replace('/*CSS*/',()=>read('page.css'))
  .replace('/*PLATES*/[]',()=>JSON.stringify(images))
  .replace('/*MAPS*/{}',()=>JSON.stringify(maps))
  .replace('/*JS*/',()=>code.replace(/<\/script/gi,'<\\/script'))
const name='地球巨构选型-A期.html'
writeFileSync(resolve(here,'../../'+name),file)
console.log(name,images.length,'variants',(Buffer.byteLength(file)/1048576).toFixed(2),'MiB')

if(glb){
  const dist=resolve(here,'../../dist')
  const archive=unzipSync(readFileSync(resolve(dist,'远星-地球巨构A系列-12件GLB.zip')))
  const chosen=catalog.filter(s=>confirmed.includes(s.code))
  const whole='远星-地球轨道全景.glb'
  const bundle={
    [name]:strToU8(file),
    [whole]:readFileSync(resolve(dist,whole)),
    '入选清单.txt':strToU8('\uFEFF'+[
      '远星 · 地球轨道全景　A 期','','本次入选',
      ...chosen.map(s=>s.code+'　'+families[s.family][0]+' · '+s.name+'（'+s.shape+'）'),
      '','双击打开选型页即可离线查看。点“双城”近看叠崖与岩港，点模型或标注可查看单体。',
      '全景 GLB 含地球和全部入选设施。单体文件保存在「单体」文件夹中。',
      '单体和全景各按最长边 30 厘米独立缩放。全景压缩了轨道间距，设施尺寸已放大。',
      '静态模型中地球为白昼底图和云层。夜灯、天空和大气效果在网页中显示。',
      'Earth Day Map, Earth Clouds, Earth Night Map © Solar System Scope, resized and blended.',
      'https://www.solarsystemscope.com/textures/ · CC BY 4.0 https://creativecommons.org/licenses/by/4.0/'
    ].join('\r\n'))
  }
  for(const s of chosen){
    const part=s.code+'-'+s.name+'.glb'
    if(!archive[part])throw Error('Missing model '+s.code)
    bundle['单体/'+part]=archive[part]
  }
  writeFileSync(resolve(dist,'远星-地球巨构A期-入选组合.zip'),zipSync(bundle,{level:6}))
}

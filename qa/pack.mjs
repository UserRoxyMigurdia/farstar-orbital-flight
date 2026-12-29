// Run after npm run build. Only the five embedded textures are repacked.
import {execFileSync} from 'node:child_process'
import {mkdirSync, mkdtempSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const dist=join(root,'dist')
const output=join(dist,'远星-离线试玩.zip')
const options={windowsHide:true,maxBuffer:32*1024*1024}
const textures=[
  ['day',4096,86],
  ['cloud',4096,83],
  ['night',4096,90],
  ['moon',1024,84],
  ['stars',2048,92]
]
let html=readFileSync(join(root,'index.html'),'utf8')
for(const [name,width,quality] of textures){
  const file=join(root,'assets',name+'.jpg')
  const uri='data:image/jpeg;base64,'+readFileSync(file,'base64')
  const at=html.indexOf(uri)
  if(at<0)throw Error('Embedded '+name+'.jpg missing. Run npm run build first.')
  const webp=execFileSync('ffmpeg',[
    '-v','error','-nostdin','-i',file,'-frames:v','1','-map_metadata','-1',
    '-vf','scale='+width+':-2:flags=lanczos:in_range=full:out_range=tv,format=yuv420p',
    '-c:v','libwebp','-q:v',String(quality),'-compression_level','5','-f','image2pipe','pipe:1'
  ],options)
  if(webp.toString('ascii',8,12)!=='WEBP')throw Error('Invalid WebP output for '+name)
  html=html.slice(0,at)+'data:image/webp;base64,'+webp.toString('base64')+html.slice(at+uri.length)
}
// Keep the original attribution and license texts in the standalone file.
if(!html.includes('Solar System Scope')||!html.includes('MIT License'))throw Error('Missing embedded credits')
html=html.replace('<head>','<head>\n<!-- Offline edition: Solar System Scope textures resized and encoded as WebP. -->')

// Archive from an otherwise empty directory. Verify the sole member against
// the in-memory build before replacing an existing release.
mkdirSync(dist,{recursive:true})
const tmp=mkdtempSync(join(dist,'.pack-'))
const run=(cmd,...args)=>execFileSync(cmd,args,{...options,cwd:tmp})
const windows=process.platform==='win32'
try{
  writeFileSync(join(tmp,'index.html'),html)
  if(windows)run('tar.exe','-a','-cf','game.zip','index.html')
  else run('zip','-X','-9','game.zip','index.html')
  const list=windows?run('tar.exe','-tf','game.zip'):run('unzip','-Z1','game.zip')
  const copy=windows?run('tar.exe','-xOf','game.zip','index.html'):run('unzip','-p','game.zip','index.html')
  if(list.toString().trim()!=='index.html'||!copy.equals(Buffer.from(html)))throw Error('ZIP verification failed')
  const bytes=readFileSync(join(tmp,'game.zip')).length
  renameSync(join(tmp,'game.zip'),output)
  console.log('Verified dist/远星-离线试玩.zip ('+(bytes/1048576).toFixed(2)+' MiB, index.html only)')
}finally{
  for(const name of ['index.html','game.zip']){
    try{unlinkSync(join(tmp,name))}catch(err){if(err.code!=='ENOENT')throw err}
  }
  rmdirSync(tmp)
}

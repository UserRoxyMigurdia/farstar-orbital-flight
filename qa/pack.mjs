// Run after npm run build. Archive the exact offline build without transcoding.
import {execFileSync} from 'node:child_process'
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const dist=join(root,'dist')
const output=join(dist,'远星-回声盲区-手动飞行.zip')
const entry=join(root,'index.html')
const html=readFileSync(entry)
const options={windowsHide:true,maxBuffer:html.length+1024*1024}
for(const credit of ['Solar System Scope','https://creativecommons.org/licenses/by/4.0/','MIT License','three.js authors']){
  if(!html.includes(credit))throw Error('Missing embedded credit: '+credit)
}
const assets=join(root,'assets')
const images=readdirSync(assets).filter(name=>/\.(?:jpe?g|png)$/i.test(name))
for(const name of images){
  const original=readFileSync(join(assets,name))
  if(!html.includes(original.toString('base64')))throw Error('Missing or changed image: '+name)
}
console.log('Verified '+images.length+' embedded source images')

// Archive from an otherwise empty directory. Verify the sole member against
// the in-memory build before replacing an existing release.
mkdirSync(dist,{recursive:true})
const tmp=mkdtempSync(join(dist,'.pack-'))
const run=(cmd,...args)=>execFileSync(cmd,args,{...options,cwd:tmp})
const windows=process.platform==='win32'
try{
  writeFileSync(join(tmp,'index.html'),html)
  if(windows)run('tar.exe','-a','--options=zip:compression-level=9','-cf','game.zip','index.html')
  else run('zip','-X','-9','game.zip','index.html')
  const list=windows?run('tar.exe','-tf','game.zip'):run('unzip','-Z1','game.zip')
  const copy=windows?run('tar.exe','-xOf','game.zip','index.html'):run('unzip','-p','game.zip','index.html')
  if(list.toString().trim()!=='index.html'||!copy.equals(html)||!copy.equals(readFileSync(entry)))throw Error('ZIP verification failed')
  const bytes=statSync(join(tmp,'game.zip')).size
  renameSync(join(tmp,'game.zip'),output)
  console.log('Verified dist/远星-回声盲区-手动飞行.zip ('+(bytes/1048576).toFixed(2)+' MiB, index.html only, byte-for-byte identical)')
}finally{
  for(const name of ['index.html','game.zip']){
    try{unlinkSync(join(tmp,name))}catch(err){if(err.code!=='ENOENT')throw err}
  }
  rmdirSync(tmp)
}

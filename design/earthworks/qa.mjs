import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {Box3,Matrix4,Vector3} from 'three'
import {unzipSync} from 'three/examples/jsm/libs/fflate.module.js'
import {catalog,confirmed} from './catalog.js'
import {initial,preview,validLayout} from './assembly.js'

const picked=['A01-2','A02-5','A02-6','A03-3','A04-3']
assert.deepEqual(confirmed,picked)
assert.deepEqual(initial,[1,4,5,8,11])
for(const bad of [null,[],[1,4,5,11],[1,1,4,5,8,11],[1,8,11],[1,4,5,8,33]])assert.ok(!validLayout(bad))
for(let cities=1;cities<8;cities++)for(let i=0;i<3;i++)for(let j=6;j<9;j++)for(let k=9;k<12;k++){
  const layout=[i,...[3,4,5].filter(n=>cities&(1<<(n-3))),j,k]
  assert.ok(validLayout(layout))
  for(const s of catalog){
    const after=preview(layout,s.id,!layout.includes(s.id))
    assert.ok(validLayout(after))
    if(s.family!==1)assert.deepEqual(after.filter(n=>catalog[n].family===1),layout.filter(n=>catalog[n].family===1))
  }
}
const root=new URL('../../',import.meta.url)
const pageURL=new URL('地球巨构选型-A期.html',root).href
const out=name=>fileURLToPath(new URL('qa/earthworks-'+name+'.png',root))
mkdirSync(new URL('qa/',root),{recursive:true})

function checkModel(data,spec){
  const buf=Buffer.from(data)
  assert.equal(buf.toString('ascii',0,4),'glTF')
  assert.equal(buf.readUInt32LE(4),2)
  assert.equal(buf.readUInt32LE(8),buf.length)
  const gltf=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)))
  const node=gltf.nodes[0]
  assert.equal(node.extras.code,spec.code)
  const attr=gltf.meshes[node.mesh].primitives[0].attributes
  const positions=gltf.accessors[attr.POSITION]
  const extent=positions.max.map((n,i)=>n-positions.min[i])
  assert.ok(extent.every(n=>Number.isFinite(n)&&n>0))
  assert.ok(Math.abs(Math.max(...extent)-.30)<1e-5,spec.code+' size')
  assert.equal(gltf.accessors[attr.COLOR_0].count,positions.count)
  assert.equal(gltf.accessors[attr.NORMAL].count,positions.count)
}
const files=unzipSync(readFileSync(new URL('dist/远星-地球巨构A系列-12件GLB.zip',root)))
assert.equal(Object.keys(files).filter(f=>f.endsWith('.glb')).length,12)
for(const spec of catalog)checkModel(files[spec.code+'-'+spec.name+'.glb'],spec)
console.log('12 GLBs verified, longest edge 30 cm')

async function checkPage(browser,mobile){
  const viewport=mobile?{width:390,height:844}:{width:1520,height:995}
  const p=await browser.newPage({viewport,offline:true,hasTouch:mobile,isMobile:mobile})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const click=s=>mobile?p.tap(s):p.click(s)
  const frame=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
  const shot=async name=>{
    if(!mobile)await p.mouse.move(0,0)
    await frame()
    await p.screenshot({path:out((mobile?'phone-':'')+name)})
  }
  const download=async s=>{
    const [d]=await Promise.all([p.waitForEvent('download'),click(s)])
    return readFileSync(await d.path())
  }
  await p.goto(pageURL+'#models')
  await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('.card img'),i=>i.decode())))
  assert.equal(await p.locator('.card').count(),12)
  assert.equal(await p.locator('.cap').count(),4)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await shot('board')
  if(!mobile){
    await p.setViewportSize({width:1660,height:1360})
    await shot('overview')
    await p.setViewportSize(viewport)
  }
  assert.deepEqual(await p.locator('.card.picked').evaluateAll(list=>list.map(c=>c.dataset.code)),picked)
  await click('#clear')
  await click('.card[data-id="0"] .pick')
  await click('.card[data-id="3"] .inspect')
  await p.waitForSelector('#object:not([hidden])')
  assert.equal(await p.textContent('#title'),catalog[3].name)
  await shot('detail')
  for(const s of ['#get','#pick','#next','#close']){
    const r=await p.locator(s).boundingBox()
    assert.ok(r&&r.y>=0&&r.y+r.height<=viewport.height+1&&r.x>=0&&r.x+r.width<=viewport.width+1,s+' must be on screen')
  }
  if(!mobile){
    const fingerprint=()=>p.locator('#object').evaluate(c=>c.toDataURL().length)
    const before=await fingerprint()
    const rect=await p.locator('#stage').boundingBox()
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2
    await p.mouse.move(x,y)
    await p.mouse.down()
    await p.mouse.move(x+100,y-30,{steps:2})
    await p.mouse.up()
    await frame()
    const turned=await fingerprint()
    assert.notEqual(turned,before)
    await p.mouse.wheel(0,-230)
    await frame()
    assert.notEqual(await fingerprint(),turned)
    checkModel(await download('#get'),catalog[3])
  }
  await click('#angles [data-view=top]')
  await click('#more')
  await click('#reset')
  await click('#pick')
  await click('#next')
  assert.equal(await p.textContent('#title'),catalog[4].name)
  await click('#prev')
  await click('#close')
  await click('#compare')
  assert.equal(await p.locator('.card').count(),2)
  await shot('compare')
  await click('#choice')
  const text=await p.inputValue('#brief')
  assert.ok(text.includes('A01-1')&&text.includes('A02-4'))
  if(!mobile)assert.equal((await download('#save')).toString('utf8').trim(),text)
  await click('#done')
  await p.reload()
  assert.equal(await p.textContent('#count'),'2')
  await click('#clear')
  assert.equal(await p.textContent('#count'),'0')
  await p.reload()
  assert.equal(await p.textContent('#count'),'0')
  await click('.column:last-child .cap')
  assert.equal(await p.locator('.card').count(),3)
  await shot('family')
  await click('#galleryViews [data-view=side]')
  await p.waitForSelector('#grid:not([aria-busy]) canvas')
  assert.equal(await p.locator('.card canvas').count(),3)
  await click('#galleryViews [data-view=hero]')
  await click('#back')
  assert.equal(await p.locator('.card').count(),12)
  assert.deepEqual(errors,[])
  await p.close()
  console.log(mobile?'Phone OK':'Desktop OK')
}

function checkAssembly(buf,codes,synchronous){
  assert.equal(buf.toString('ascii',0,4),'glTF')
  assert.equal(buf.readUInt32LE(8),buf.length)
  const size=buf.readUInt32LE(12)
  const gltf=JSON.parse(buf.toString('utf8',20,20+size))
  const root=gltf.nodes[gltf.scenes[0].nodes[0]]
  assert.deepEqual(root.extras.codes,codes)
  assert.equal(root.extras.portOrbit,synchronous?'Synchronous radius':'Shortened display distance')
  assert.ok(gltf.images[0].bufferView!==undefined)
  assert.equal(root.children.length,codes.length+1)
  const [planet,...parts]=root.children.map(i=>gltf.nodes[i])
  assert.equal(planet.name,'地球')
  assert.deepEqual(parts.map(n=>n.extras.code),codes)

  // Check the actual transformed positions in the GLB, including instanced
  // tracks, instead of measuring the looser rotated bounding boxes.
  const bounds=new Box3(),v=new Vector3(),cities=[]
  function visit(node,parent){
    const world=parent.clone()
    if(node.matrix)world.multiply(new Matrix4().fromArray(node.matrix))
    for(const id of node.children||[])visit(gltf.nodes[id],world)
    if(node.mesh===undefined)return
    const city=node.extras?.code?.startsWith('A02-')?new Box3():null
    if(city)cities.push(city)
    for(const p of gltf.meshes[node.mesh].primitives){
      const pos=gltf.accessors[p.attributes.POSITION]
      assert.equal(pos.componentType,5126)
      const view=gltf.bufferViews[pos.bufferView],stride=view.byteStride||12
      const start=28+size+(view.byteOffset||0)+(pos.byteOffset||0)
      for(let i=0;i<pos.count;i++){
        const a=start+i*stride
        v.set(buf.readFloatLE(a),buf.readFloatLE(a+4),buf.readFloatLE(a+8))
        bounds.expandByPoint(v.applyMatrix4(world))
        city?.expandByPoint(v)
      }
    }
  }
  visit(root,new Matrix4())
  assert.ok(Math.abs(Math.max(...bounds.getSize(v).toArray())-.3)<1e-5)
  assert.ok(bounds.getCenter(v).length()<1e-5)
  assert.equal(cities.length,codes.filter(code=>code.startsWith('A02-')).length)
  for(const [i,box] of cities.entries())for(const other of cities.slice(i+1)){
    assert.ok(!box.intersectsBox(other),'Cities must have separate locations')
  }
}
const whole=readFileSync(new URL('dist/远星-地球轨道全景.glb',root))
checkAssembly(whole,picked,false)
const bundle=unzipSync(readFileSync(new URL('dist/远星-地球巨构A期-入选组合.zip',root)))
assert.ok(whole.equals(bundle['远星-地球轨道全景.glb']))
assert.ok(readFileSync(new URL(pageURL)).equals(bundle['地球巨构选型-A期.html']))
assert.equal(Object.keys(bundle).filter(f=>f.startsWith('单体/')).length,picked.length)
for(const s of catalog.filter(s=>picked.includes(s.code))){
  checkModel(bundle['单体/'+s.code+'-'+s.name+'.glb'],s)
  assert.ok(Buffer.from(bundle['入选清单.txt']).toString('utf8').includes(s.code))
}
console.log('189 layouts, combined model and five individual GLBs verified')

async function checkAtlas(browser,mobile){
  const viewport=mobile?{width:390,height:844}:{width:1520,height:995}
  const p=await browser.newPage({viewport,offline:true,hasTouch:mobile,isMobile:mobile})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  const click=s=>mobile?p.tap(s):p.click(s)
  const frame=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
  const picture=async name=>{
    await frame()
    if(!mobile)await p.mouse.move(0,0)
    return p.screenshot({path:out((mobile?'phone-':'')+name)})
  }
  await p.addInitScript(()=>{
    localStorage.setItem('farstar.earthworks.assembly.2','[1,3,8,11]')
    localStorage.setItem('farstar.earthworks.selection.2','["A01-2","A03-3","A04-3"]')
    localStorage.setItem('farstar.earthworks.assembly.1','[1,5,8,11]')
    localStorage.setItem('farstar.earthworks.selection.1','["A01-2","A02-3","A03-3","A04-3"]')
  })
  await p.goto(pageURL)
  await p.waitForSelector('#atlas.ready')
  const before=await picture('earth')
  const active=selector=>p.locator('#lineup '+selector).evaluateAll(list=>list.map(c=>Number(c.dataset.spec)))
  assert.deepEqual(await active('.chosen'),initial)
  assert.deepEqual(await active('[aria-pressed=true]'),initial)
  assert.equal(await p.textContent('#keepSystem'),'✓ 已入选')
  assert.equal(await p.locator('.callout:visible').count(),5)
  for(const spec of [catalog[4],catalog[5]]){
    await click('.callout[data-code="'+spec.code+'"]')
    await p.waitForSelector('#object:not([hidden])')
    assert.equal(await p.textContent('#title'),spec.name)
    assert.match(await p.textContent('#index'),/05$/)
    if(!mobile)await picture('detail-'+spec.code)
    await click('#close')
    await frame()
  }
  if(!mobile){
    // Hit the actual city meshes with labels hidden. A drag on empty sky
    // should still be an orbit gesture, never a click on a facility.
    await click('#labels')
    const r=await p.locator('#universe').boundingBox()
    const scale=Math.min(r.width/4.86,r.height/3.05)
    for(const [x,y,title] of [[1.12,.96,'叠崖'],[1.72,-.205,'岩港']]){
      await p.mouse.click(r.x+r.width/2+(x+.32*Math.cos(.39))*scale,r.y+r.height/2-(y-.32*Math.sin(.39))*scale)
      await p.waitForSelector('#viewer[open]')
      assert.equal(await p.textContent('#title'),title)
      await click('#close')
      await frame()
    }
    await click('#labels')
  }
  await click('[data-angle=pair]')
  await picture('dual-city')
  assert.deepEqual(await p.locator('.callout:visible span').allTextContents(),['叠崖','岩港'])
  await click('[data-spec="4"]')
  assert.equal(await p.getAttribute('[data-angle=home]','aria-pressed'),'true')
  await click('[data-angle=pair]')
  assert.deepEqual(await active('[aria-pressed=true]'),initial)
  await click('#fitEarth')
  await click('#compareCities')
  assert.deepEqual(await p.locator('.card').evaluateAll(l=>l.map(c=>c.dataset.code)),['A02-4','A02-5','A02-6'])
  assert.deepEqual(await p.locator('.picked').evaluateAll(l=>l.map(c=>c.dataset.code)),['A02-5','A02-6'])
  await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('.card img'),i=>i.decode())))
  if(!mobile)await p.setViewportSize({width:1620,height:856})
  await picture('cities')
  if(!mobile)await p.setViewportSize(viewport)
  await click('#choice')
  const text=await p.inputValue('#brief')
  assert.deepEqual(text.match(/A0\d-\d/g),picked)
  assert.match(text,/A02-5.*叠崖/)
  assert.match(text,/A02-6.*岩港/)
  await click('#done')
  await click('#showEarth')
  await click('[data-spec="4"]')
  await picture('rock')
  assert.deepEqual(await active('[aria-pressed=true]'),[1,5,8,11])
  assert.deepEqual(await active('.chosen'),initial)
  await p.reload()
  await p.waitForSelector('#atlas.ready')
  assert.deepEqual(await active('[aria-pressed=true]'),[1,5,8,11])
  await click('[data-spec="4"]')
  await click('[data-spec="5"]')
  assert.deepEqual(await active('[aria-pressed=true]'),[1,4,8,11])
  await click('[data-spec="5"]')
  await click('[data-spec="3"]')
  assert.deepEqual(await active('[aria-pressed=true]'),[1,3,4,5,8,11])
  await click('[data-spec="3"]')
  assert.deepEqual(await active('[aria-pressed=true]'),initial)
  assert.equal(await p.locator('#lineup [data-spec]').count(),12)
  for(const s of ['#getSystem','#keepSystem','#zoomOut','#lineup button:last-child']){
    const r=await p.locator(s).last().boundingBox()
    assert.ok(r.x>=0&&r.x+r.width<=viewport.width+1&&r.y+r.height<=viewport.height+1,s)
  }
  if(!mobile){
    await p.mouse.move(700,420)
    await p.mouse.down()
    await p.mouse.move(887,510,{steps:3})
    await p.mouse.up()
    await p.mouse.wheel(0,-200)
    const moved=await picture('earth-rotated')
    assert.notDeepEqual(moved,before)
    await click('#fitEarth')
  }
  await click('#labels')
  assert.equal(await p.locator('.callout:visible').count(),0)
  await click('#zoomIn')
  await click('#zoomOut')
  await click('#labels')
  await click('[data-angle=pole]')
  await picture('earth-pole')
  await click('[data-angle=edge]')
  await click('[data-long="1"]')
  await picture('earth-distance')
  assert.match(await p.textContent('#scaleHint'),/6\.62/)
  if(!mobile){
    const [d]=await Promise.all([p.waitForEvent('download'),click('#getSystem')])
    checkAssembly(readFileSync(await d.path()),picked,true)
  }
  await click('[data-spec="3"]')
  await click('[data-spec="4"]')
  await click('[data-spec="5"]')
  for(const base of [0,6,9])await click('[data-spec="'+base+'"]')
  assert.deepEqual(await active('[aria-pressed=true]'),[0,3,6,9])
  if(!mobile){
    const [d]=await Promise.all([p.waitForEvent('download'),click('#getSystem')])
    checkAssembly(readFileSync(await d.path()),['A01-1','A02-4','A03-1','A04-1'],true)
  }
  await click('[data-long="0"]')
  await click('.familyLabel')
  await p.waitForSelector('#object:not([hidden])')
  assert.equal(await p.textContent('#title'),catalog[0].name)
  await click('#next')
  assert.equal(await p.textContent('#title'),catalog[3].name)
  await click('#close')
  await click('#showModels')
  await click('#clear')
  await click('#showEarth')
  await click('#keepSystem')
  await click('#showModels')
  assert.equal(await p.textContent('#count'),'4')
  await click('#all')
  await click('.card[data-id="8"] .pick')
  await click('#showEarth')
  assert.equal(await p.getAttribute('[data-spec="8"]','aria-pressed'),'true')
  await p.reload()
  await p.waitForSelector('#atlas.ready')
  assert.equal(await p.getAttribute('[data-spec="8"]','aria-pressed'),'true')
  await p.goto(pageURL+'#pair')
  await p.waitForSelector('[data-angle=pair][aria-pressed=true]')
  await frame()
  assert.deepEqual(await active('[aria-pressed=true]'),[0,3,4,5,8,9])
  await p.reload()
  await p.waitForSelector('[data-angle=pair][aria-pressed=true]')
  assert.deepEqual(await active('[aria-pressed=true]'),[0,3,4,5,8,9])
  assert.deepEqual(errors,[])
  await p.close()
  console.log(mobile?'Earth phone OK':'Earth desktop and GLB exports OK')
}

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await checkAtlas(browser,false)
  await checkAtlas(browser,true)
  await checkPage(browser,false)
  await checkPage(browser,true)
  const fallback=await browser.newPage({offline:true})
  await fallback.addInitScript(()=>{window.WebGL2RenderingContext=undefined})
  await fallback.goto(pageURL)
  await fallback.waitForSelector('#atlas.static #earthPhoto')
  assert.ok(await fallback.locator('#earthPhoto').evaluate(async i=>{await i.decode();return i.naturalWidth>0}))
  await fallback.click('#showModels')
  await fallback.click('.card[data-id="9"] .inspect')
  await fallback.waitForSelector('#poster')
  assert.ok(await fallback.locator('#poster').evaluate(async i=>{await i.decode();return i.naturalWidth>0}))
  await fallback.click('#pick')
  assert.equal(await fallback.textContent('#count'),'6')
  const [d]=await Promise.all([fallback.waitForEvent('download'),fallback.click('#get')])
  checkModel(readFileSync(await d.path()),catalog[9])
  console.log('Offline fallback OK')
}finally{await browser.close()}

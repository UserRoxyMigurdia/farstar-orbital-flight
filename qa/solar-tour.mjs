// Edited flight through a single run. Cuts skip cruise time but neither
// reposition the ship nor swap in any imagery from outside the WebGL canvas.
import assert from 'node:assert/strict'
import {worlds,orbitSpeed} from '../src/system.js'

export async function solarTour(page,fps,capture){
  const key=k=>page.keyboard.press(k)
  const region=()=>page.getAttribute('body','data-region')
  const skip=async(kind,value)=>page.evaluate(([kind,value])=>{
    const get=id=>document.getElementById(id)
    for(let i=0;i<350;i++){
      window.grab({dt:180,skip:true})
      if(!get('veil').hidden)throw Error(get('panelTitle').textContent)
      if(kind==='time'&&i>=value)return
      if(kind==='distance'&&+get('distance').textContent<=value)return
      if(kind==='arrival'&&document.body.dataset.region===value)return
      if(kind==='lock'&&get('mode').hidden&&get('measurement').textContent.includes('已记录'))return
    }
    throw Error('Timed out: '+kind+' '+value)
  },[kind,value])
  async function route(w){
    await key('n')
    await key(String(w.index))
    await key('g')
    await page.waitForFunction(()=>document.querySelector('#navigator').hidden,null,{polling:50,timeout:30000})
    console.log('Departing for',w.id)
  }
  const clamp=x=>Math.min(1,Math.max(0,x))
  async function roll(seconds,label,edge=''){
    const n=Math.round(seconds*fps)
    for(let k=0;k<n;k++){
      const alpha=clamp(Math.min(k,n-1-k)/9)
      const shade=edge==='in'?clamp(1-k/19):edge==='out'?clamp(1-(n-1-k)/26):0
      await capture(label?{title:label[0],detail:label[1],opacity:alpha}:null,shade)
    }
  }
  const place=w=>[w.name+'轨道',w.height.toLocaleString('en-US')+' km   /   '+orbitSpeed(w).toFixed(2)+' km/s']
  async function observe(w){
    await key('t')
    await skip('lock')
    await roll(2.1,[w.satellite+'  /  '+w.code,w.task+'     '+w.span+' m'])
  }
  await key('h')
  await roll(3.25,place(worlds.earth),'in')
  const first=worlds.jupiter
  await route(first)
  for(let i=0;i<180&&await region()!=='jupiter';i++)await roll(.1)
  assert.equal(await region(),first.id)
  await roll(3.26,place(first))
  await key('v')
  await roll(3.4)
  await observe(first)

  for(const id of ['saturn','mercury','venus','mars','uranus','neptune']){
    const w=worlds[id]
    await route(w)
    if(id==='saturn'||id==='neptune'){
      await skip('distance',id==='saturn'?822:667)
      await roll(2.55)
    }
    await skip('arrival',id)
    assert.equal(await region(),id)
    if(['mars','mercury'].includes(id)){
      await key('v')
      await skip('time',11)
    }
    await roll(id==='saturn'?4:3,place(w))
    if(id==='uranus'||id==='saturn'){
      await key('v')
      await roll(3)
    }
    await observe(w)
  }
  await route(worlds.earth)
  await skip('arrival','earth')
  await roll(2.2)
  await observe(worlds.earth)
  assert.match(await page.locator('#measurement').textContent(),/8 \/ 8/)
  await key('v')
  await skip('time',12)
  await roll(3.5,['近地轨道','远星 07     8 / 8'],'out')
}

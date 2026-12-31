// node qa/lunar-perf.mjs [--compact]
// node qa/lunar-perf.mjs --yard [--direct]
// CPU + requested WebGL uploads, not driver time, shader compilation or FPS.
import {Vector3} from 'three'
import {lunarGrid} from '../src/lunar-grid.js'
import {moonRadius as R} from '../src/lunar-relief.js'

if(process.argv.includes('--yard')){
  const {createLunarYard,warmLunarYard}=await import('../src/lunar-yard.js')
  const {lunarDust}=await import('../src/regolith.js')
  const slices=[]
  if(!process.argv.includes('--direct')){
    let ready=false
    while(!ready){
      const start=performance.now()
      ready=warmLunarYard()
      slices.push(performance.now()-start)
    }
  }
  const start=performance.now()
  const yard=createLunarYard()
  lunarDust()
  console.table([{'first visible ms':+(performance.now()-start).toFixed(2),
    'preparation frames':slices.length,'peak slice ms':+Math.max(0,...slices).toFixed(2),
    'floor vertices':yard.children[0].geometry.attributes.position.count}])
  process.exit(0)
}

const compact=process.argv.includes('--compact')
const {geo,update}=lunarGrid(compact,true)
const rows=[]
let initial=true
function measure(name,frames,position){
  const times=[]
  let total=0,bytes=0,changes=0
  for(let i=0;i<frames;i++){
    const [arm,h,foot]=position(i)
    const start=performance.now()
    const dirty=update(arm,h,foot)
    const elapsed=performance.now()-start
    times.push(elapsed)
    total+=elapsed
    if(!dirty)continue
    changes++
    for(const attr of [geo.index,geo.attributes.position,geo.attributes.normal]){
      if(initial)bytes+=attr.array.byteLength
      else for(const range of attr.updateRanges)bytes+=range.count*attr.array.BYTES_PER_ELEMENT
      attr.clearUpdateRanges()
    }
    initial=false
  }
  times.sort((a,b)=>a-b)
  rows.push({name,frames,changes,'mean ms':+(total/frames).toFixed(3),
    'p95 ms':+times[Math.ceil(frames*.95)-1].toFixed(3),'max ms':+times.at(-1).toFixed(3),
    'total ms':+total.toFixed(2),'KiB/frame':+(bytes/frames/1024).toFixed(1)})
}
function eye(x,h,onFoot=false){
  return [new Vector3(x,x*.37,-R).setLength(R+h),h,onFoot]
}
measure('entry',1,()=>eye(0,164000))
measure('approach',180,i=>eye(200*i,164000*.955**i))
measure('low flight',240,i=>eye(36000+6*i,76))
measure('walk',240,i=>eye(37440+i*.1,1,true))
measure('rebase',90,()=>eye(320000,1200))
measure('hover',120,()=>eye(320000,1200))
console.table(rows)
geo.dispose()

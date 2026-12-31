import test from 'node:test'
import assert from 'node:assert/strict'
import {RepeatWrapping,Vector3} from 'three'
import {worlds,planetList} from '../src/system.js'
import {surfaceRows} from '../src/surface-field.js'
import {requestField,surfaceStream} from '../src/surface-stream.js'

function field(id,n){
  const gen=surfaceRows(id,n)
  let step
  do{step=gen.next()}while(!step.done)
  return step.value
}
test('planet-specific fields repeat deterministically and have no jump at either seam',()=>{
  const n=256
  let last
  for(const {index,id} of planetList){
    const bytes=field(index,n)
    assert.equal(bytes.byteLength,n*n*4)
    assert.deepEqual(bytes,field(index,n))
    assert.notDeepEqual(bytes,last)
    last=bytes
    const h=(x,y)=>bytes[4*((y%n)*n+x%n)]
    let interior=0,horizontal=0,vertical=0
    for(let j=0;j<n;j++){
      horizontal+=Math.abs(h(0,j)-h(n-1,j))
      vertical+=Math.abs(h(j,0)-h(j,n-1))
      for(let i=0;i<n;i++){
        interior+=Math.abs(h(i,j)-h(i+1,j))+Math.abs(h(i,j)-h(i,j+1))
        const k=(j*n+i)*4
        // Packed slopes differentiate across the tile boundary, too.
        const dx=h(i+1,j)-h(i+n-1,j),dy=h(i,j+1)-h(i,j+n-1)
        const encode=d=>Math.min(255,Math.max(0,128+d*1.6*n/255))
        assert.ok(Math.abs(bytes[k+1]-encode(dx))<3,id+' east slope')
        assert.ok(Math.abs(bytes[k+2]-encode(dy))<3,id+' north slope')
      }
    }
    const average=interior/(2*n*n)
    assert.ok(average>1,id+' is flat')
    assert.ok(Math.max(horizontal,vertical)/n<average*2.6,id+' seam')
  }
})
test('without browser workers the sliced generator can finish or cancel',async()=>{
  const first=requestField(4,128),second=requestField(5,128)
  first.cancel()
  assert.equal(await first.ready,null)
  assert.deepEqual(await second.ready,field(5,128))
})
function makeStream(){
  const u={},jobs=[]
  const stream=surfaceStream(u,256,(id,size)=>{
    let done
    const ready=new Promise(resolve=>{done=resolve})
    const job={id,ready,finish:()=>done(new Uint8Array(size*size*4)),cancel:()=>{job.cancelled=true}}
    jobs.push(job)
    return job
  })
  function draw(id,height,closing=0,time=0,extras={}){
    const w=worlds[id],r=w.up.clone().multiplyScalar((w.eq+height)*1000)
    const f={world:w,p:r.sub(w.radial),v:w.up.clone().multiplyScalar(-closing),...extras}
    stream.update(f,{position:new Vector3()},null,time,.001)
  }
  return {u,jobs,stream,draw}
}
test('preheat follows the actual approach, fades in, and releases outside the retention band',async()=>{
  const {u,jobs,stream,draw}=makeStream()
  draw('mars',22000,-3e6)
  draw('mars',22000,0)
  assert.equal(jobs.length,0)
  draw('mars',22000,3e6)
  assert.equal(jobs[0].id,4)
  jobs[0].finish()
  await stream.ready()
  const image=u.groundField.value
  assert.equal(image.wrapS,RepeatWrapping)
  assert.equal(image.wrapT,RepeatWrapping)
  assert.ok(image.generateMipmaps)
  draw('mars',9900,3e6,.1)
  assert.equal(u.groundLOD.value.y,0)
  draw('mars',400,3e6,.26)
  assert.ok(u.groundLOD.value.y>0&&u.groundLOD.value.y<1)
  draw('mars',400,3e6,1)
  assert.equal(u.groundLOD.value.y,1)
  draw('jupiter',260,0,8,{preview:true})
  assert.equal(u.groundLOD.value.y,0)
  draw('mars',7900,-4e5,2)
  assert.equal(u.groundField.value,image)
  let released=false
  image.addEventListener('dispose',()=>released=true)
  draw('mars',13200,-4e5,3)
  assert.equal(u.groundField.value,null)
  assert.ok(released)
  assert.equal(jobs.length,1)
})
test('old responses cannot overwrite a new arrival, and a trial can use its prepared field on frame one',async()=>{
  const {u,jobs,stream,draw}=makeStream()
  draw('mercury',62)
  const late=stream.ready()
  const loaded=stream.prepare(6)
  assert.equal(jobs[0].cancelled,true)
  jobs[1].finish()
  await loaded
  draw('saturn',555,0,0,{entryTrial:'saturn'})
  assert.equal(u.groundLOD.value.x,6)
  assert.equal(u.groundLOD.value.y,1)
  const image=u.groundField.value
  jobs[0].finish()
  await late
  assert.equal(u.groundField.value,image)
  stream.update({world:worlds.hole},{},null,5,.002)
  assert.equal(u.groundField.value,null)
  assert.equal(u.groundLOD.value.y,0)
})

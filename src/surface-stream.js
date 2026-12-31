import * as T from 'three'
import {worlds} from './system.js'
import {surfaceRows} from './surface-field.js'

// The offline file has no worker URL on disk. Run the same generator in
// short slices if the host disallows Blob workers. Cancellation applies to
// both paths, including a late error from a previous approach.
export function requestField(id,size){
  let worker,url,timer,finished=false,resolve
  const ready=new Promise(done=>{resolve=done})
  function release(){
    worker?.terminate()
    if(url)URL.revokeObjectURL(url)
    worker=url=null
    clearTimeout(timer)
  }
  function finish(data){
    if(finished)return
    finished=true
    release()
    resolve(data)
  }
  function local(){
    if(finished)return
    release()
    const rows=surfaceRows(id,size)
    function advance(){
      const end=performance.now()+3
      do{
        const step=rows.next()
        if(step.done){finish(step.value);return}
      }while(performance.now()<end)
      timer=setTimeout(advance,0)
    }
    timer=setTimeout(advance,0)
  }
  try{
    const source=`const rows=(${surfaceRows})(${id},${size});
      let step;do{step=rows.next()}while(!step.done);
      self.postMessage(step.value,[step.value.buffer])`
    url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
    worker=new Worker(url,{name:'farstar-surface'})
    worker.onmessage=({data})=>finish(data)
    worker.onerror=e=>{e.preventDefault();local()}
    worker.onmessageerror=local
  }catch{local()}
  return {ready,cancel:()=>finish(null)}
}

// Retain only the current approach. A gate preview and the reflection probe
// can sample the global maps without displacing the pilot's high-detail field.
export function surfaceStream(u,size,request=requestField){
  const params=new T.Vector4()
  u.groundField={value:null}
  u.groundLOD={value:params}
  const eye=new T.Vector3()
  let active=null,now=0
  function drop(){
    active?.job.cancel()
    active?.texture?.dispose()
    active=null
    u.groundField.value=null
  }
  function begin(id){
    const task={id,job:request(id,size)}
    active=task
    task.ready=task.job.ready.then(data=>{
      if(!data||active!==task)return
      const tex=new T.DataTexture(data,size,size,T.RGBAFormat)
      tex.wrapS=tex.wrapT=T.RepeatWrapping
      tex.magFilter=T.LinearFilter
      tex.minFilter=T.LinearMipmapLinearFilter
      tex.generateMipmaps=true
      tex.needsUpdate=true
      task.texture=tex
      task.start=now
      u.groundField.value=tex
    })
  }
  // Entry trials start inside the atmosphere. Prepare their field while
  // the chart is still open, alongside the full-disc image.
  function prepare(id){
    if(active?.id!==id){
      drop()
      begin(id)
    }
    return active.ready
  }
  function update(f,camera,near,time,pixelAngle){
    params.set(0,0,size,pixelAngle)
    if(f.preview)return
    now=time
    const w=near?worlds[near.id]:f.world
    if(!w?.radial||w.index<1||w.index>8){drop();return}
    if(near)eye.copy(near.eye)
    else eye.copy(f.p).add(camera.position)
    eye.add(w.radial)
    const distance=eye.length(),height=distance*.001-w.eq
    const id=w.index
    const closing=near?f.v.length():Math.max(0,-eye.dot(f.v)/Math.max(1,distance))
    // Allow for the current closing speed and an additional drive ramp.
    // Do not delay flight or wait for a surface to finish generating.
    const range=id>=7?10700:id>=5?28000:6200
    const lead=closing*.008+550
    const same=active?.id===id
    if(active&&(!same||height>range*1.45+lead))drop()
    if(!active&&height<range+lead)begin(id)
    if(active?.texture){
      if(time<active.start)active.start=time
      const fade=f.entryTrial===w.id?1:T.MathUtils.smoothstep(time-active.start,0,.55)
      params.x=id
      params.y=fade*(1-T.MathUtils.smoothstep(height,range*(id>=7?.24:.56),range))
    }
  }
  return {update,prepare,ready:()=>active?.ready}
}

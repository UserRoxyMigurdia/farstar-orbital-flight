import {FlightClock,snapshot,restoreFlight,pilot} from './sim-core.js'

// One running simulation, one outstanding render request. A restart, pause
// or hull swap invalidates that request before the next ship can be drawn.
export function simulation(flight,keys,source,report=()=>{}){
  let worker,url,local,request,timeout,active=false,serial=0,last=0,plot=null
  const stats={backend:'worker',ticks:0,backlog:0}
  function release(){
    if(url)URL.revokeObjectURL(url)
    url=null
  }
  function stop(){
    active=false;plot=null
    worker?.postMessage({type:'stop'})
    local=null
    clearTimeout(timeout)
    if(request)request.resolve(false)
    request=null
  }
  function seed(now){
    const packet={type:'begin',now,origin:performance.timeOrigin,state:snapshot(flight),keys:[...keys]}
    if(worker)worker.postMessage(packet)
    else local=new FlightClock(structuredClone(packet.state),now,packet.keys)
  }
  function begin(now=performance.now()){
    if(active)stop()
    active=true;last=now;stats.ticks=stats.backlog=0
    seed(now)
  }
  function receive({data}){
    if(data.ready){release();return}
    if(!request||data.id!==request.id)return
    clearTimeout(timeout)
    const {resolve,late}=request
    request=null
    if(!worker&&local===null){resolve(false);return}
    // The worker may already have advanced beyond the render request.
    // Anchor failover to the integrated tick, so it cannot burn that time twice.
    last=data.at
    stats.ticks=data.ticks;stats.backlog=data.backlog
    restoreFlight(flight,data.state)
    if(data.plot!==undefined)plot=data.plot
    // A DOM event may race the worker reply. Replay only its UI effect;
    // it was already sent to the worker in order with its own timestamp.
    for(const {op,args} of late)pilot(flight,op,args)
    resolve(true)
  }
  function sampleLocal(){
    const backlog=local.advanceTo(request.now)
    receive({data:{id:request.id,state:structuredClone(snapshot(local.flight)),at:local.at,ticks:local.ticks,backlog,plot:local.plot(request.plot)}})
  }
  function fallback(){
    if(stats.backend==='local')return
    clearTimeout(timeout)
    worker?.terminate()
    worker=null
    release()
    stats.backend='local'
    report(stats.backend)
    if(active){
      // The mirror includes controls since the last acknowledged tick.
      // Start at that time without restarting the mission or refilling tanks.
      seed(last)
      if(request){request.late.length=0;sampleLocal()}
    }
  }
  try{
    url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
    worker=new Worker(url,{name:'farstar-flight'})
    worker.onmessage=receive
    worker.onerror=e=>{e.preventDefault();console.warn('Flight worker unavailable',e.message);fallback()}
    worker.onmessageerror=fallback
    report(stats.backend)
  }catch{fallback()}
  function act(op,...args){
    const packet={type:'act',op,args,now:performance.now()}
    const value=pilot(flight,op,args)
    if(active&&!flight.result){
      if(request)request.late.push(packet)
      if(worker)worker.postMessage(packet)
      else local.apply(packet)
    }
    return value
  }
  function frame(now,wantPlot=false){
    if(!active||flight.result)return Promise.resolve(true)
    if(request)throw Error('Duplicate physics frame')
    return new Promise(resolve=>{
      const id=++serial
      request={id,now,resolve,late:[],plot:wantPlot}
      if(!worker){sampleLocal();return}
      timeout=setTimeout(fallback,4500)
      worker.postMessage({type:'frame',id,now,plot:wantPlot})
    })
  }
  function dispose(){
    stop()
    worker?.terminate()
    worker=null
    release()
  }
  return {begin,act,stop,frame,stats,dispose,get plot(){return plot}}
}

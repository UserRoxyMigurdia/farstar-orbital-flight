import {FlightClock,snapshot} from './sim-core.js'

let clock,offset=0,timer
// The renderer pulls at most one snapshot at a time. Keep advancing even
// when its thread is busy compiling a shader, loading a ship or rendering.
function advance(){
  if(!clock||clock.flight.result){clearInterval(timer);return}
  clock.advanceTo(performance.now()+offset)
}
self.onmessage=({data})=>{
  switch(data.type){
    case 'begin':
      clearInterval(timer)
      offset=performance.timeOrigin-data.origin
      clock=new FlightClock(data.state,data.now,data.keys)
      timer=setInterval(advance,1000/120)
      break
    case 'stop':
      clearInterval(timer);clock=null
      break
    case 'act':
      clock.apply(data)
      break
    case 'frame':{
      const backlog=clock.advanceTo(data.now)
      self.postMessage({id:data.id,state:snapshot(clock.flight),at:clock.at,ticks:clock.ticks,backlog,plot:clock.plot(data.plot)})
      break
    }
  }
}
self.postMessage({ready:true})

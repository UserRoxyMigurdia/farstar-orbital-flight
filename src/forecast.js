import {period,degreesAt,phaseLabel,holeOrbit,beta,diskInner,diskOuter,lapse} from './blackhole.js'
import {by,duration} from './hud.js'

// Offset is elapsed proper time on the gate clock. This module only reads
// the live clock and sends a separate epoch to the renderer.
export function prediction(flight,world,close){
  const slider=by('scrub'),play=by('orbitPlay'),panel=by('prediction')
  let playing=false,offset=0,previous=null
  const toggle=on=>{
    playing=on
    play.textContent=on?'暂停':'播放'
    play.setAttribute('aria-pressed',String(on))
  }
  const seek=t=>{
    toggle(false)
    offset=Math.min(period,Math.max(0,t))
  }
  slider.max=period
  slider.oninput=()=>seek(+slider.value)
  play.onclick=()=>{toggle(!playing);play.blur()}
  by('orbitNow').onclick=()=>{seek(0);by('orbitNow').blur()}
  function details(open){
    by('orbitPlot').hidden=!open
    by('orbitDetails').setAttribute('aria-expanded',String(open))
  }
  by('orbitDetails').onclick=()=>{details(by('orbitPlot').hidden);by('orbitDetails').blur()}
  function clean(){panel.classList.toggle('clean');panel.focus({preventScroll:true})}
  by('orbitClean').onclick=clean
  panel.onclick=e=>{if(panel.classList.contains('clean')&&e.target===panel)clean()}
  by('orbitExit').onclick=close
  by('orbitRadius').textContent=holeOrbit.toFixed(2)+' Rs'
  by('orbitSpeed').textContent=beta.toFixed(4)+' c'
  by('orbitPeriod').textContent=duration(period)
  by('remotePeriod').textContent=duration(period/lapse)
  for(const [name,r] of [['inner',diskInner],['outer',diskOuter],['eventHorizon',1]]){
    by(name).setAttribute('r',r/holeOrbit*49)
  }
  return {
    open(){
      seek(0)
      details(false)
      previous=null
      panel.classList.remove('clean')
      panel.hidden=false
      panel.focus({preventScroll:true})
    },
    key(code){
      if(code==='KeyO'||code==='Escape')close()
      if(code==='Space')toggle(!playing)
      if(code==='KeyH')clean()
      if(code==='F2')details(by('orbitPlot').hidden)
      if(code==='Home')seek(0)
      if(code==='End')seek(period)
      if(code==='ArrowRight'||code==='ArrowLeft')seek(offset+(code==='ArrowRight'?1:-1)*period/360)
    },
    draw(dt,dirty){
      if(playing)offset=(offset+dt*120)%period
      if(!dirty&&previous===offset)return
      previous=offset
      const t=flight.orbitTime+offset,angle=degreesAt(t)
      slider.value=offset
      slider.style.setProperty('--progress',100*offset/period+'%')
      by('orbitPlot').classList.toggle('other',angle>115&&angle<249)
      by('orbitPhase').textContent=phaseLabel(t)
      by('orbitMarker').setAttribute('transform','rotate('+(-angle)+' 60 60)')
      by('orbitOffset').textContent='+'+duration(offset)
      world.draw(0,t)
    }
  }
}

// Step length is in metres per footfall. Use collision-resolved travel,
// not the input axis: pushing against a bulkhead must stop the cycle.
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const damp=(a,b,rate,dt)=>b+(a-b)*Math.exp(-rate*dt)

export function advanceGait(p,moved,dt){
  p.gait??=0
  p.pace??=.66
  p.runBlend??=0
  p.walkSpeed??=0
  p.stride??=0
  if(!(dt>0))return
  const speed=moved/dt
  // 1.48 m/s cabin walk, 2.45 m/s brisk walk, 5.8–6.6 m/s run.
  // Increase reach before increasing cadence beyond four steps a second.
  const pace=.66+.16*clamp((speed-1.48)/.97)+.91*clamp((speed-2.45)/4.15)
  if(moved>0){
    p.gait+=moved/pace
    p.pace=damp(p.pace,pace,18,dt)
  }
  p.runBlend=damp(p.runBlend,smooth((speed-2.45)/2.05),18,dt)
  p.walkSpeed=damp(p.walkSpeed,speed,16,dt)
  p.stride=damp(p.stride,Math.min(1,speed/1.06),speed>0?22:16,dt)
}

// Match the compression of the supporting leg. The eye follows a
// smaller arc than the pelvis and settles as soon as the runner stops.
export function gaitBob(p){
  if(!p.stride)return 0
  const phase=2*Math.PI*p.gait,run=p.runBlend
  return -p.stride*((1-run)*Math.cos(phase-.42)+run*Math.cos(phase-1.42))
}

// Solve the boot in the sagittal plane. Offsets are measured from the
// ankle pivot of the pressure suit, including its sole and raised treads.
const sole=.114,heel=-.091,toe=.193
function rockBoot(leg,angle,clearance,weight){
  const tilt=angle*weight
  leg.tilt=tilt
  leg.lift=sole*(Math.cos(tilt)-1)+(tilt<0?heel:toe)*Math.sin(tilt)+clearance*weight
}
export function deckFoot(leg,phase,pace,run,weight=1){
  const span=.706+.114*clamp((pace-.66)/.16)+.005*run
  const stance=span/pace
  const strike=.326-.066*run
  const plant=-.17+.05*run,push=.46+.495*run
  if(phase<stance){
    const u=phase/stance
    // Keep the contact patch fixed despite the heel and toe rotation.
    const pitch=plant*(1-smooth(u/.19))+push*smooth((u-.53)/.47)
    const pivot=pitch<0?heel:toe
    leg.step=strike-phase*pace+pivot*(1-Math.cos(pitch))+sole*Math.sin(pitch)
    rockBoot(leg,pitch,0,weight)
    return
  }
  const u=(phase-stance)/(2-stance)
  const up=Math.sin(Math.PI*u)**2
  // Hermite interpolation preserves the backward velocity of the boot at
  // takeoff and touchdown. The knee flexes first, then extends for landing.
  const aft=strike-span+toe*(1-Math.cos(push))+sole*Math.sin(push)
  const fore=strike+heel*(1-Math.cos(plant))+sole*Math.sin(plant)
  const pitch=push+(plant-push)*smooth((u-.17)/.59)+
    (.1+.22*run)*Math.sin(Math.PI*clamp(u/.64))**2
  leg.step=aft+(fore-aft)*smooth(u)-(2*pace-span)*u*(1-u)*(1-2*u)/(1+(3+9*run)*up)
  const clearance=(.078+.195*run)*up*(1+.14*Math.cos(Math.PI*u))
  rockBoot(leg,pitch,clearance,weight)
}

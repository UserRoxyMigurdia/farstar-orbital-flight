// The pilot opens one valve per direction. Hold time is measured in
// simulated seconds, including near-field substeps and slow motion.
const jets={rise:1.5,base:.18,power:2}
// Transverse coils retain the fine, slow opening used for orbital trims.
export const sideThrust=4400
const coils={rise:8,base:.11/sideThrust,power:4}

// Both axial coils are already primed during crew preparation. Their
// acceleration falls as a0/(1+t/tau), so each contributes a logarithmic
// delta-v. A short boost shapes the first second. The main coil eases
// through a long burn before switching to sustainable continuous power.
// Ratings preserve the 5,568 km/s delta-v of the 76 s Earth transfer.
const boost=29965,main=90000,fast=.5
export const continuousTime=144
export const fieldThrust=boost+main
const rating=t=>boost/(1+t/fast)+main/(1+t/continuousTime)
const sustain=rating(continuousTime)
function fieldImpulse(start,dt){
  const span=Math.min(dt,continuousTime-start)
  return boost*fast*Math.log1p(span/(fast+start))+
    main*continuousTime*Math.log1p(span/(continuousTime+start))+sustain*(dt-span)
}
function axialStop(start,impulse){
  // Invert the same integral the pilot flies. A warm valve starts at its
  // existing rating. The first moment about now is the stopping distance
  // per unit of selected throttle when the final speed is zero.
  const left=continuousTime-start,tail=impulse-fieldImpulse(start,left)
  let duration
  if(tail>=0)duration=left+tail/sustain
  else{
    duration=impulse/rating(start)
    for(let i=0;i<8;i++){
      const error=impulse-fieldImpulse(start,duration)
      const step=error/rating(start+duration)
      duration+=step
      if(Math.abs(step)<1e-12)break
    }
  }
  const span=Math.min(left,duration)
  const moment=tau=>{
    const a=tau+start
    return tau*(span-a*Math.log1p(span/a))
  }
  const along=boost*moment(fast)+main*moment(continuousTime)+
    sustain*.5*(duration-span)*(duration+span)
  return {duration,along}
}
// The three larger designs start on the same pilot valve. Opening of the
// main feed is staggered by hull. Keep the common 1.5 s rated rise time.
const plumbing={
  tower:{...jets,prime:.24,feed:1.52},
  cargo:{...jets,prime:.30,feed:1.92},
  halo:{...jets,prime:.18,feed:1.24}
}
const profile=f=>f.cruise?coils:plumbing[f.hull]??jets
export function riseTime(f,axis='z'){return f.heavy&&!(f.cruise&&axis==='z')?profile(f).rise:0}

// Integrated thrust in equivalent seconds at full output. The first
// moment of the same curve gives the distance to zero velocity.
function integral({rise,base,power,prime,feed},t,order=1){
  const r=Math.min(t,rise)
  if(prime&&r>prime){
    const start=base+(1-base)*(prime/rise)**power
    const u=r-prime,gain=(1-start)*(u/(rise-prime))**feed
    // First moment uses the same valve law as velocity and fuel.
    const extra=order===1?u/(feed+1):u*(prime/(feed+1)+u/(feed+2))
    return integral(jets,prime,order)+start*(r**order-prime**order)/order+
      gain*extra+(t**order-r**order)/order
  }
  return r**order*(base/order+(1-base)*(r/rise)**power/(power+order))+
    (t>rise?(t**order-r**order)/order:0)
}

export function command(f,axis,direction,dt){
  const {holds}=f.helm
  if(!direction){holds[axis]=0;return 0}
  const t=Math.max(0,holds[axis]*direction)
  if(f.cruise&&axis==='z'){
    holds.z=direction*Math.min(continuousTime,t+dt)
    return direction*fieldImpulse(t,dt)/(fieldThrust*dt)
  }
  const p=profile(f)
  holds[axis]=direction*Math.min(p.rise,t+dt)
  if(t>=p.rise)return direction
  return direction*(integral(p,t+dt)-integral(p,t))/dt
}

// Invert the thrust integral. A short tap may end during spool-up.
// Once at full thrust the remaining burn time is linear.
function elapsed(p,start,impulse){
  if(start>=p.rise)return impulse
  const end=integral(p,start)+impulse
  const tail=end-integral(p,p.rise)
  if(tail>=0)return p.rise-start+tail
  let lo=start,hi=p.rise
  for(let i=0;i<36;i++){
    const t=.5*(lo+hi)
    if(integral(p,t)<end)lo=t
    else hi=t
  }
  return .5*(lo+hi)-start
}

// Axis-aligned stop under a manually held command. Continue any matching
// burn already in progress. Later axes on the brake card start cold.
export function stopBurn(f,axis,velocity,output,mass,exhaust,first=true){
  const p=profile(f),speed=Math.abs(velocity)
  if(!speed)return {duration:0,along:0,spent:0}
  const start=first?Math.max(0,-Math.sign(velocity)*f.helm.holds[axis]):0
  if(f.cruise){
    if(axis==='z'){
      const gain=output/fieldThrust
      const {duration,along}=axialStop(start,speed/gain)
      return {duration,along:gain*along,spent:0}
    }
    const impulse=speed/output
    const duration=elapsed(p,start,impulse)
    const along=start>=p.rise?.5*speed*duration:
      output*(integral(p,start+duration,2)-integral(p,start,2)-start*impulse)
    return {duration,along,spent:0}
  }
  // In a chemical burn the propellant for a given delta-v is independent
  // of the throttle schedule. Integrate velocity over the short ramp, then
  // use the constant mass-flow rocket equation for the rest.
  const spent=mass*-Math.expm1(-speed/exhaust)
  const duration=elapsed(p,start,spent*exhaust/output)
  const ramp=Math.min(duration,p.rise-start)
  const loss=t=>output*(integral(p,start+t)-integral(p,start))/exhaust
  const remaining=t=>speed+exhaust*Math.log1p(-loss(t)/mass)
  const after=remaining(ramp)
  let along=0
  if(ramp>0){
    // Integrate each valve interval separately, including a partially
    // open pilot valve when the player is already holding S.
    const segment=(lo,hi)=>{
      const mid=.5*(lo+hi),offset=Math.sqrt(.15)*(hi-lo)
      return (hi-lo)*(5*remaining(mid-offset)+8*remaining(mid)+5*remaining(mid+offset))/18
    }
    const split=p.prime?Math.min(ramp,Math.max(0,p.prime-start)):0
    along=segment(0,split)+segment(split,ramp)
  }
  if(duration>ramp){
    const ratio=after/exhaust
    along+=(mass-loss(ramp))*exhaust**2/output*(ratio+Math.expm1(-ratio))
  }
  return {duration,along,spent}
}

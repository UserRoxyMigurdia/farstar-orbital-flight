// The pilot opens one valve per direction. Hold time is measured in
// simulated seconds, including near-field substeps and slow motion.
// A brief axial field tap starts at 2 m/s², instead of a full 80 km/s².
const jets={rise:1.5,base:.18,power:2}
export const fieldThrust=80000
const coils={rise:8,base:2/fieldThrust,power:4}
const profile=f=>f.cruise?coils:jets

// Integrated thrust in equivalent seconds at full output. The first
// moment of the same curve gives the distance to zero velocity.
function integral({rise,base,power},t,order=1){
  const r=Math.min(t,rise)
  return r**order*(base/order+(1-base)*(r/rise)**power/(power+order))+
    (t>rise?(t**order-r**order)/order:0)
}

export function command(f,axis,direction,dt){
  const {holds}=f.helm
  if(!direction){holds[axis]=0;return 0}
  const p=profile(f),t=Math.max(0,holds[axis]*direction)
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
    // Three-point Gauss-Legendre quadrature over at most 1.5 seconds.
    const half=.5*ramp,offset=Math.sqrt(.15)*ramp
    along=ramp*(5*remaining(half-offset)+8*remaining(half)+5*remaining(half+offset))/18
  }
  if(duration>ramp){
    const ratio=after/exhaust
    along+=(mass-loss(ramp))*exhaust**2/output*(ratio+Math.expm1(-ratio))
  }
  return {duration,along,spent}
}

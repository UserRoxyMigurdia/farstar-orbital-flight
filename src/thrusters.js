// Conventional engine ratings (N, kg and m/s). The station controller
// and hand controls use the same jets, propellant and acceleration limits.
export const keelEngine={dry:10600,forward:91000,reverse:65000,lateral:22000,exhaust:4340}
const originalEngine={...keelEngine,lateral:44000}
export const heavyEngine={dry:105000,forward:1140000,reverse:810000,lateral:312000,exhaust:6200}

export function engine(f){
  return f.variant??f.explorer??(f.heavy?heavyEngine:f.keel?keelEngine:originalEngine)
}

// Body force -> body acceleration. Independent jets each pay for their
// share of impulse. Scale the last burn to the actual fuel left in the tank.
export function fireJets(f,force,dt){
  const spec=engine(f)
  const cost=force.manhattanLength()*dt/(spec.exhaust??heavyEngine.exhaust)
  if(cost>f.fuel)force.multiplyScalar(f.fuel/cost)
  const spent=Math.min(cost,f.fuel)
  f.fuel-=spent
  f.burn.copy(force).divideScalar(spec.forward)
  f.power=f.burn.length()
  force.divideScalar(f.mass+.5*spent)
  f.helm.acceleration=force.length()
  return force
}

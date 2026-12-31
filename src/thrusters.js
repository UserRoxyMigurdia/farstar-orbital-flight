// Conventional engine ratings (N, kg and m/s). The station controller
// and hand controls use the same jets, propellant and acceleration limits.
// Long-range refit trades dry mass for propellant at constant launch mass.
// The enlarged feed raises peak flow, not exhaust velocity or tank capacity.
// Fine control retains the old absolute force on every hull.
export const trimGain=.075
export const keelEngine={dry:9400,forward:182000,reverse:130000,lateral:44000,exhaust:4340}
const originalEngine={...keelEngine,lateral:88000}
export const heavyEngine={dry:94000,forward:1824000,reverse:1296000,lateral:499200,exhaust:6200}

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

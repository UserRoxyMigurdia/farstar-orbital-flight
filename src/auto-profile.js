import {fieldAcceleration} from './cruise.js'
import {fieldThrust,stopBurn} from './thrust-profile.js'

export const fieldRating=f=>f.heavy?fieldThrust:fieldAcceleration

// Budget both burns once, including transverse trim, and keep the useful
// part of an existing intercept. Do not ratchet the cap down during a burn.
export function cruiseCeiling(f,speed,closing,capture=0){
  const spare=Math.max(0,f.charge-speed-capture)
  return Math.max(0,closing)+spare*.46
}

// The maximum approach speed is the inverse of the actual stopping
// distance, with a margin for steering and the velocity servo. For the
// logarithmic axial drive ds/dv is exactly the duration of the stop.
// Take one Newton step from the measured speed each physics tick, using
// the warm reverse coil if already braking. A light drive is constant.
export function approachSpeed(f,gap,closing,lag){
  const d=Math.abs(gap),sense=Math.sign(gap)
  const speed=Math.max(0,closing*sense),rating=fieldRating(f)
  const {duration,along}=f.heavy?stopBurn(f,'z',-speed*sense,rating):
    {duration:speed/rating,along:speed**2/(2*rating)}
  const correction=(d-1.06*along-lag*speed)/(1.06*duration+lag)
  return Math.max(0,Math.min(Math.sqrt(2*d*rating),speed+correction))
}

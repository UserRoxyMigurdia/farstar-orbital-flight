// Vehicle metres. -Z is the nose, +X the starboard sill.
export const roverEye=[0,2.29,-1.04],wheelRadius=.59
export const halfWidth=1.64,halfLength=3,roverHeight=3.06
// Centre to end axle, centreline to hub, and half the tyre width.
export const axle=2,track=1.265,tread=.245

// Signed distance to the nearest face of the rotated vehicle footprint.
// A single footprint is used by boots, the chase camera and other rovers.
export function roverGap(car,x,z){
  const dx=x-car.x,dz=z-car.z,s=Math.sin(car.yaw),c=Math.cos(car.yaw)
  const w=Math.abs(dx*c-dz*s)-halfWidth,d=Math.abs(dx*s+dz*c)-halfLength
  return Math.min(Math.max(w,d),0)+Math.hypot(Math.max(0,w),Math.max(0,d))
}

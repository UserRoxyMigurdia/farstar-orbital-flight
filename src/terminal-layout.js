// Metres relative to the A-03 threshold. Shared by the EVA collision
// solver and the habitat's fittings, independent of scene streaming.
export const terminalBounds=[]
function solid(x,z,w,d,height=6.61,base=0){
  const b={x,z,halfX:w/2,halfZ:d/2,height,base}
  terminalBounds.push(b)
  return b
}

// Hollow shell, including the observation glazing and the plenum above
// the suspended lights. A suit can still fly over the roof and land on it.
solid(-3.5,-8.5,20.9,17,6.61,4.06)
solid(-3.5,-16.7,20.9,.6)
for(const s of [-1,1]){
  solid(-3.5+s*10.25,-8.5,.82,17)
  solid(s*1.92,-.78,.44,4.24,4.06)
  solid(s*2,1.13,1.5,1.10,4.27)
  solid(s*2,-3,1.5,.66,4.06)
}
solid(-7.8,-.1,12.3,1.1)
solid(4.3,-.1,5.3,1.1)
solid(0,-.81,3.4,4.36,4.06,3.24)
solid(0,1.13,5.5,1.1,4.27,3.2)
solid(0,-3,5.5,.66,4.06,3.2)

// Split the cargo lock from the passenger hall, leaving a full-width
// trolley crossing between the two bulkheads.
export const dividers=[solid(-4.13,-3.16,.6,5.5),solid(-4.13,-13.24,.6,6.4)]
solid(-4.13,-8,.6,4.2,4.06,3.31)
export const cases=[
  solid(-11.98,-3.32,2.23,3.86,2.45),
  solid(-7.15,-2.51,2.23,2.44,1.28),
  solid(-11.98,-12.23,2.23,3.86,1.28),
  solid(-7.08,-11.95,2.23,2.44,2.45)
]
export const lounge=[solid(3.47,-8.4,1.48,3.36,1.14),solid(-2.57,-11.9,1.48,3.36,1.14)]
export const suits=solid(4.57,-1.18,3.46,1.24,2.72)
export const dispensers=solid(5.93,-4.4,1.08,3.5,2.72)
export const operations=solid(-8.86,-15.7,7.62,1.42,2.56)
export const ledge=solid(1.22,-16,9.82,.8,1.01)

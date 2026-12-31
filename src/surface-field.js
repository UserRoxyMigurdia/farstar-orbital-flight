// A periodic field of elevation, two slopes and loose material / cloud veil.
// All distances in here are fractions of one tile. The renderer picks physical
// scales in km. Keep this generator self-contained for the offline Blob worker.
export function* surfaceRows(id,n){
  let seed=138194+id*7717
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const clamp=x=>Math.max(0,Math.min(1,x))
  const smooth=x=>x*x*(3-2*x)
  const values=Float32Array.from({length:256*256},()=>random()*2-1)
  const height=new Float32Array(n*n),rgba=new Uint8ClampedArray(4*n*n)
  // Periodic lattice derivatives go to zero on both sides of a wrap.
  function noise(x,y,m,offset){
    x*=m;y*=m
    const i=Math.floor(x),j=Math.floor(y),mask=m-1
    const u=smooth(x-i),v=smooth(y-j)
    const l=i&mask,r=(i+1)&mask,b=(((j&mask)+offset)&255)*256,t=((((j+1)&mask)+offset)&255)*256
    return (values[b+l]*(1-u)+values[b+r]*u)*(1-v)+(values[t+l]*(1-u)+values[t+r]*u)*v
  }
  const cloud=id===2||id>=5
  const stretch=id===6?1.8:id===2?.64:id>=7?1.21:1
  for(let j=0;j<n;j++){
    if(j%8===0)yield
    for(let i=0;i<n;i++){
      const x=(i+.5)/n,y=(j+.5)/n,k=j*n+i
      const a=noise(x,y,4,0),b=noise(x,y,4,13)
      const c=noise(x+.078*a,y+.055*b,8,26),d=noise(x,y,16,51)
      let u=x+.049*a+.013*c+.004*d,v=y+.053*b+.012*d
      if(cloud){
        // Latitudinal flow stretches and curls the advected cells. Change
        // direction slowly so the veil and the convective tops don't coincide.
        u+=stretch*(.073*b+.008*d+.021*c)
        v+=.019*a+.003*c
        const curl=noise(u,v,16,86)
        u+=.011*curl;v+=.005*curl
        const mass=.29*a+.24*c+.21*noise(u,v,8,43)+.14*curl
        const cells=.11*noise(u,v,32,97)+.075*noise(u,v,64,132)+.048*noise(u,v,128,178)
        const top=clamp(.46+mass+cells)
        height[k]=.08+.85*smooth(top)+.036*noise(u,v,256,37)
        rgba[k*4+3]=255*clamp(.49+.29*b+.23*curl+.16*d-.82*cells)
      }else{
        // High folded ranges break into flatter, dusty lowlands. Wind-cut
        // scarps dominate Mars, fractured uplands and plains alternate on Earth.
        const range=smooth(clamp(.56+.66*a+.38*b+.22*c))
        let ridge=0,weight=.46
        for(let m=8;m<=256;m*=2){
          const r=1-Math.abs(noise(u,v,m,m+16))
          ridge+=weight*r*r
          weight*=.56
        }
        const rock=(ridge-.39)*(.31+.69*range)
        let h=.397+.092*a+.071*c+.025*d
        if(id===1)h+=.18*rock
        else if(id===3)h+=.39*rock+.157*range
        else{
          const fault=clamp((Math.abs(noise(u,v,4,126)+.23*c)-.055)*9)
          h+=.35*rock+.12*range-.121*(1-smooth(fault))*(.77+.32*b)
        }
        height[k]=h
        rgba[k*4+3]=255*clamp(.47+.21*b+.115*c+.64*rock+.075*noise(u,v,128,57))
      }
    }
  }
  if(id===1||id===4){
    // Stamp overlapping impacts, large basins first. Wrap the *writes*, so
    // craters straddling a tile edge have a continuous floor and ejecta apron.
    const count=id===1?1260:247
    for(let k=0;k<count;k++){
      if(k%32===0)yield
      const x=random()*n,y=random()*n
      const r=n*(.0019+.073/(1+.29*k)**.68)*(.64+.72*random())
      const depth=Math.min(.263,r/n*6.4)*(.5+.56*random())
      const spread=1.64*r,age=random(),phase=random()*6.28
      for(let j=Math.ceil(y-spread);j<=y+spread;j++){
        for(let i=Math.ceil(x-spread);i<=x+spread;i++){
          const p=(j+n)%n*n+(i+n)%n
          const a=Math.atan2(j-y,i-x)
          const d=Math.sqrt((i-x)**2+(j-y)**2)/r*(1+.038*Math.sin(5*a+phase)+.022*Math.cos(11*a))
          if(d>=1.6)continue
          const bowl=1-smooth(clamp((d-.26)/.72))
          const rim=Math.exp(-((d-.978)**2)/(age*.043+.012))
          const rebound=r/n>.021?Math.max(0,1-d*5)*.52:0
          height[p]+=depth*(.37*rim-bowl+rebound)
          rgba[p*4+3]+=depth*(232*rim-116*bowl+65*(1-d*.625))
        }
      }
    }
  }
  for(let j=0;j<n;j++){
    if(j%32===0)yield
    for(let i=0;i<n;i++){
      const p=j*n+i,k=p*4
      // Central differences, calibrated to 2.5% relief per tile. Mipmaps
      // average the slopes with the corresponding elevation and material.
      const dx=height[j*n+(i+1)%n]-height[j*n+(i+n-1)%n]
      const dy=height[(j+1)%n*n+i]-height[(j+n-1)%n*n+i]
      rgba[k]=height[p]*255
      rgba[k+1]=128+dx*(1.6*n)
      rgba[k+2]=128+dy*(1.6*n)
    }
  }
  return new Uint8Array(rgba.buffer)
}

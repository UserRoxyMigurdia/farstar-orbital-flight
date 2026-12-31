import {annulus,beam,belt,box,circle,copper,slab,foil,girder,group,hoop,hub,mast,pi,rod,span,sym,tube,wing} from './kit.js'

// X points up the tether before the final orientation into the gallery.
function cable(g,y,z,cars,r=2){
  const q=group(g,[0,y,z])
  for(const s of sym)for(const k of sym){
    box(q,[0,s*r,k*r*.64],[124,.65,.39],.58)
    box(q,[0,s*r,k*r*.64+.2*k],[124,.37,.13],.98)
  }
  for(const x of cars){
    const h=group(q,[x,0,0])
    box(h,[0,0,0],[8,r*2.45,r*1.63],.26)
    for(const s of sym){
      box(h,[0,s*r*1.31,0],[5.3,.9,2.5],.82,.13)
      box(h,[0,0,s*r*.94],[6.8,3.2,.76],.85)
      box(h,[s*3.82,0,0],[.62,r*2.88,r*2],copper)
      box(h,[s*4.66,0,0],[.97,r*2.48,r*1.6],.86)
    }
  }
}
// A prestressed wheel around a continuous ribbon bundle.
export function crown(g){
  const q=group(g,[0,0,0],[0,0,pi/2])
  cable(q,0,0,[47,-38],2.05)
  hub(q,1,68,5.15,10)
  tube(q,[0,0,0],13,12,.43,9)
  for(const x of [-26,-12,-9,10,23,31]){
    annulus(q,x,7,4.5,1.6,.74)
    hoop(q,[x+.69,0,0],9.28,.31,.98)
  }
  belt(q,2,37.5,7.4,5.6,36)
  belt(q,-9,23,5.7,4.6,24,false)
  hoop(q,[5,0,0],31,.82,.9,96)
  hoop(q,[1,0,0],42,.34,.84,96)
  circle(12,(a,i)=>{
    const f=group(q,[0,0,0],[a,0,0])
    const b=group(f,[2,4,0],[0,0,pi/2])
    girder(b,16,0,0,32,3.7,3.2,6,.42)
    box(f,[4.2,21,0],[.9,28,2.3],.8)
    box(f,[-9,14,0],[2.1,19,2.7],.61)
    rod(f,[-26,5,0],[-10,24,0],.29,.39,.75)
    for(const s of sym){
      rod(f,[31,6,s*1.5],[5,37,s*3],.21,.23,.9,6)
      rod(f,[-18,5,s],[-1,39,s*2.7],.17,.23,.67,6)
      box(f,[6,36,s*3.6],[1.93,4.8,1.62],.83)
    }
    if(i%2===0){
      box(f,[1,43,0],[6.4,6,5.4],.33)
      box(f,[1,44.5,0],[4.2,5.2,6.8],.94)
      box(f,[1,47.3,0],[3.7,.59,5.5],foil)
      mast(f,[0,45,2.25],6)
    }
  })
}
// A pair of laterally separated through-shafts with transfer bridges.
export function pylons(g){
  for(const s of sym){
    const q=group(g,[s*24,0,0],[0,0,pi/2])
    cable(q,0,0,[-48*s,41*s],2.6)
    const t=group(q,[7*s,0,0])
    girder(t,0,0,0,55,12,10,11,.9,.73)
    for(const z of sym){
      for(const y of sym)box(t,[0,6.15*y,5.5*z],[68,1.53,1.13],.88)
      span(6,i=>{
        const x=-22.5+i*9
        box(t,[x,0,5.65*z],[8.1,10.8,.94],i%3?.71:.26)
        box(t,[x,-s*2.4,6.3*z],[7.2,5.3,1.5],.94)
        box(t,[x,s*3.1,6.3*z],[7.2,3.8,1.1],.49)
        for(let k=0;k<3;k++)box(t,[x+2.3*(k-1),s*3.1,6.95*z],[1.24,3,.3],.15)
        box(t,[x-2.3,-s*2.4,7.08*z],[.88,4.96,.32],i%3===1?copper:.42)
      })
      box(t,[z*28,0,0],[4,16,15],.48)
      box(t,[z*29.4,0,0],[1.45,17,16],.92)
      box(t,[z*31.4,0,0],[1.24,12,12],copper)
      for(const k of sym){
        beam(t,[z*29,k*7,0],[z*42,k*3,0],.49,.77)
        beam(t,[z*29,0,k*7],[z*42,0,k*2],.49,.73)
      }
      tube(t,[z*34,0,0],5.4,5.4,.59,4.3,12)
      for(const k of sym)tube(t,[z*21,-s*7,k*3.5],12,1.9,.91,1.9,14)
    }
    for(const k of sym){
      box(t,[k*12,-s*13,0],[1.2,16,1.4],.67)
      wing(t,[k*12,-s*18,0],20,12,[0,0,0],7)
    }
  }
  girder(g,0,2,0,46,8,10,9,.9)
  for(const s of sym){
    box(g,[0,2,s*5],[44,3,1.2],.86)
    box(g,[0,2,s*5.7],[45,.82,.48],foil)
    girder(g,0,s*14,0,43,3,4,10,.41)
    for(const k of sym)beam(g,[s*19,s*27,k*3],[s*2,s*13,k*3],1,.68)
  }
  box(g,[1,2,0],[13,13,14],.78,.7)
  box(g,[1,3,0],[13.5,3,14.4],.21)
  box(g,[1,8,0],[15,1,16],.85)
  for(const k of sym)mast(g,[k*3,8,-2],k>0?19:13)
}
// Three long folding radiator vanes; the cable extends past both collars.
export function petals(g){
  const q=group(g,[0,0,0],[0,0,pi/2])
  cable(q,0,0,[48,-51],1.55)
  hub(q,1,75,4.3,11)
  belt(q,10,9.5,5,8,15,false)
  annulus(q,-28,6.2,5,4,.52)
  circle(3,(a,i)=>{
    const f=group(q,[0,0,0],[a+.13,0,0])
    for(const k of sym){
      const s=group(f,[0,0,k*3.3],[k*.09,0,0])
      beam(s,[32,2,0],[1,46,0],1.25,.93)
      beam(s,[-28,3,0],[1,46,0],1.2,.74)
      rod(s,[1,46,0],[41,2,0],.18,.17,.86)
      rod(s,[1,46,0],[-40,2,0],.17,.18,.83)
      beam(s,[10,8,0],[1,45,0],1.32,.8)
      for(let j=0;j<8;j++){
        const y=11+j*3.94
        const lo=(u)=>-28+.682*(u-3),hi=(u)=>32-.703*(u-2)
        const r=y+3.55
        slab(s,[[lo(y),y],[hi(y),y],[hi(r),r],[lo(r),r]],.49,[0,0,0],j%3===0?.49:.82)
        beam(s,[lo(y),y,0],[hi(y),y,0],.35,foil)
      }
      for(let j=0;j<6;j++)beam(s,[-19+3.3*j,16+4.5*j,.5*k],[19-3.35*j,20+4.5*j,.5*k],.44,.98)
    }
    box(f,[1,45,0],[5.4,4,16],.52)
    for(const k of sym)box(f,[1,45,7*k],[4,5.6,1.4],copper)
    mast(f,[1,47,2],7)
    const a2=group(q,[0,0,0],[a+pi/3+.13,0,0])
    box(a2,[6,12,0],[18,7,6],.72,.45)
    box(a2,[8,16,0],[13,2,4],.92)
    for(const k of sym)tube(a2,[7,13,k*4],11,1.4,.91,1.4,14)
  })
}

import {beam,belt,box,circle,copper,foil,girder,group,hoop,hub,mast,pi,polar,rod,sector,span,sym,tube,wing} from './kit.js'

function tug(g,p,k=1){
  const b=group(g,p)
  b.scale.setScalar(k)
  box(b,[0,0,0],[13,4,5],.51,.43)
  box(b,[2,1,0],[6,4.3,5.8],.9,.52)
  box(b,[4,2,0],[3,1.5,6],.16,.24)
  for(const s of sym){
    tube(b,[-1,0,s*3],10,1.2,.86,1.2,12)
    tube(b,[-6.6,0,s*2],2.6,1.33,.24,.78,12,true)
    box(b,[5,0,s*2.8],[6,1.7,1.6],copper)
  }
}
function seedShip(g){
  // An unfinished vessel, with an exposed drive lattice and open ribs.
  girder(g,0,0,0,69,5,5,14,.51)
  hub(g,23,19,5,4)
  tube(g,[36,0,0],10,5.3,.87,1.1,12)
  for(let m=0;m<5;m++){
    const x=-13+m*6.5
    hoop(g,[x,0,0],7.35,.49,.88,24)
    if(m<2)hoop(g,[x+.94,0,0],7.28,.23,.47,24)
  }
  circle(10,(a,i)=>{
    box(g,polar(-1,7.3,a),[38,.52,.75],.82,0,[a,0,0])
    if(i%5>1)sector(g,9,7.32,7.93,a-.29,a+.29,14,.84,0,4)
    if(i%2===1)tube(g,polar(-6,5,a),13,1.65,.54,1.65,12)
  })
  hub(g,-25,16,7,4)
  for(const s of sym)for(const k of sym){
    tube(g,[-34,s*3.5,k*3.5],6.5,2.81,.5,1.24,18,true)
    tube(g,[-34,s*3.5,k*3.5],6.3,2.48,.15,1.05,18,true)
    hoop(g,[-37.27,s*3.5,k*3.5],2.69,.27,.92,24)
  }
}
// Articulated weld head, mounted from one of the long side rails.
function arm(g,p,s,lift=1,h=1){
  const q=group(g,p)
  q.scale.set(1,lift,s)
  const a=[0,0,0],b=[0,8*h,-1.6],c=[0,10*h,-9],d=[0,6.85*h,-11.9]
  for(const P of [a,b,c]){
    tube(q,P,3.2,1.83,.21,1.83,12)
    for(const k of sym)tube(q,[k*1.72,P[1],P[2]],.54,1.43,.91,1.43,12)
  }
  for(const [u,v] of [[a,b],[b,c],[c,d]]){
    beam(q,u,v,1.69,.91)
    const shift=[0,.58,-.72]
    const move=p=>p.map((x,i)=>x+shift[i])
    beam(q,move(u),move(v),.43,.41)
  }
  tube(q,d,2.4,1.01,copper,1.01,12)
  box(q,[0,d[1]-1,d[2]-.65],[1,2.2,2.92],.35)
}
export function cradle(g){
  girder(g,0,-17,0,113,7,16,18,.94,.61)
  for(const s of sym){
    girder(g,0,-7,21*s,109,5,4.6,18,.72,.82)
    for(const x of [-47,-32,-17,-2,13,28,43]){
      const p=group(g,[x,-15,0])
      beam(p,[0,-2,5*s],[0,5,21*s],2.23,.74,3)
      beam(p,[0,-4,4*s],[0,2,23*s],1.21,.52)
      box(p,[0,8,21*s],[6.5,6.5,6.6],.79,.43)
      box(p,[0,9,21*s],[6.82,1.05,6.8],.26)
      const height=x===-47||x===43?1.72:1.25
      arm(p,[0,12,21*s],s,1,height)
      tube(p,[-3,6,26*s],7.4,1.68,.88,1.68,12)
    }
    for(const x of [-26,1,28]){
      box(g,[x,-13,19*s],[9,4.3,9],.64)
      wing(g,[x,-16,30*s],21,18,[s*.44,0,0],11)
      beam(g,[x,-12,18*s],[x,-14,25*s],1.21,.8)
    }
    for(const k of sym){
      beam(g,[-47+k*1.5,-11,29*s],[-47+k*1.5,-8,17*s],1.8,.8)
      beam(g,[-47+k*1.5,10,29*s],[-47+k*1.5,-9,21*s],.78,.8)
      beam(g,[-47+k*1.5,-13,29*s],[-47+k*1.5,-16,6*s],1.21,.7)
    }
    box(g,[-47,2,29*s],[5,33,5],.47)
    for(let i=0;i<8;i++){
      box(g,[-47,-11+3.35*i,31.65*s],[4.2,2.91,.71],i%3?.82:.63)
      box(g,[-47,-10+3.35*i,32.07*s],[3.8,.46,.25],.17)
    }
    box(g,[-47,17,29*s],[10,6,9],.92,.52)
    box(g,[-47,16,29*s],[10.2,2,9.3],foil)
    mast(g,[-47,19,30*s],10)
    girder(group(g,[-47,21,18*s],[0,pi/2,0]),0,0,0,24,2.5,3,6,.5)
  }
  for(const x of [-28,10,25]){
    box(g,[x,-11,0],[6.6,7,9],.73)
    box(g,[x,-7.8,0],[9,2,12],.42)
  }
  seedShip(g)
  tug(g,[47,-6,19],.85)
}
export function tunnel(g){
  for(const x of [-43,-27,-10,8,26,43]){
    const end=Math.abs(x)>40
    belt(g,x,25,end?6.2:3.3,end?6:3.8,end?24:16,false)
    hoop(g,[x-1,0,0],22,.46,.87,72)
    hoop(g,[x+1,0,0],22,.46,.87,72)
    circle(8,(a,i)=>{
      const q=group(g,[x,0,0],[a,0,0])
      box(q,[0,24,0],[6,6.4,4.5],.67)
      if(end){
        box(q,[0,23,0],[10,3.9,3.9],.92)
        box(q,[x>0?5:-5,23,0],[.75,2.3,2.5],copper)
      }else{
        beam(q,[0,23,1.32],[0,14,-1.23],1.42,.86)
        beam(q,[0,22,2.6],[0,16,.23],.43,.46)
        tube(q,[0,14,-1.23],3.56,1.32,.35,1.32,12)
        beam(q,[0,14,-1.23],[4,10,0],1.14,.76)
      }
    },pi/8)
  }
  circle(8,(a,i)=>{
    const q=group(g,[0,0,0],[a,0,0])
    girder(q,0,28,0,101,4,5.5,14,.67,.81)
    box(q,[0,29.42,0],[104,1.2,2.21],.49)
    for(const x of [-34,0,34]){
      box(q,[x,31,0],[13,3.6,7.3],.64,.51)
      for(const k of sym)box(q,[x,32.89,k*1.81],[11.55,.84,2.97],.89)
    }
    if(i%2===0){
      for(const k of sym){
        wing(q,[0,32,k*8.5],42,11,[k*.38,0,0],10)
        beam(q,[0,31,0],[0,32,k*10],1.15,.74)
      }
    }
  })
  for(const s of sym){
    box(g,[-21,37,6*s],[8.1,15.5,6],.69)
    box(g,[-21,42,6*s],[9.2,3.2,7.1],.27)
    mast(g,[-21,42,6*s],s<0?6:12)
    rod(g,[-21,37,6*s],[-7,29,0],.65)
  }
  for(const x of [-27,26])for(const s of sym){
    const jaw=group(g,[x,0,0],[s*.5,0,0])
    box(jaw,[0,-14.6,0],[2,17,2],.65)
    box(jaw,[0,-7.2,0],[3.6,4,3],.84)
    beam(jaw,[0,-20,-5],[0,-11,0],1.2,.81)
  }
  seedShip(g)
}
export function comb(g){
  // A transverse trunk supports three independent production slips.
  girder(g,0,-3,-22,116,9,13,20,1.1)
  box(g,[0,1,-22],[117,3.4,9],.51)
  for(const s of sym){
    hub(group(g,[s*50,2,-22]),0,23,5.5,5)
    for(const x of [14,39]){
      girder(group(g,[s*x,-3,-37],[0,pi/2,0]),0,0,0,24,4,4,6,.6)
      wing(g,[s*x,-2,-48],21,24,[.26,0,0],7)
    }
  }
  for(const [i,x] of [-37,0,37].entries()){
    const L=i===1?79:i===0?53:65
    const p=group(g,[x,-3,-14],[0,-pi/2,0])
    for(const k of sym){
      girder(p,L/2,0,k*10,L,3.6,4,9,.66)
      span(5,(j,t)=>{
        const a=2+t*(L-5)
        box(p,[a,1,k*10],[4.9,5.2,5.3],.69,.35)
        const m=group(p,[a,3,k*10])
        m.scale.setScalar(.52)
        arm(m,[0,0,0],k,1,j===0||j===4?2:1.1)
        beam(p,[a,-2,k*10],[a,-6,0],1.41,.67)
      })
      box(p,[L,0,k*10],[3.4,5.8,5.3],.87)
      box(p,[L+1.86,0,k*10],[.5,5,4.2],copper)
    }
    girder(p,L/2,-6,0,L,2,5,12,.51)
    if(i!==0){
      for(const t of [.25,.69]){
        const x=L*t
        box(p,[x,-4,0],[5,4,4.3],.65)
        for(const k of sym){
          beam(p,[x,-4.6,3*k],[x,.5,3.1*k],.87,.85)
          beam(p,[x,-4.3,2*k],[x,-.3,8*k],.89,.46)
        }
      }
      const ship=group(p,[L*.48,2,0])
      ship.scale.setScalar(i===1?.76:.62)
      seedShip(ship)
    }else{
      box(p,[18,-3.4,0],[9.5,6,4.4],.59)
      tug(p,[18,1.8,0],1.16)
    }
    const tower=group(g,[x,14,-21],[0,0,pi/2])
    hub(tower,0,27,4.9,4)
    for(const s of sym)box(tower,[4,4.95*s,0],[18,2.15,6.1],.82)
    box(tower,[14,0,0],[4,13,10],.92,.51)
    box(tower,[14.4,0,0],[1.33,13.4,10.3],foil)
    mast(g,[x-3,30,-21],i===1?14:7)
    beam(g,[x,20,-18],[x,1,5],1.13,.83)
    beam(g,[x,20,-24],[x,-1,-37],1.19,.58)
  }
}

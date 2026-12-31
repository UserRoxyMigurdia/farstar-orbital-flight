// White models. +Y is the elevator axis, +Z faces the viewer. The amber
// collar marks the load path. Station drawings omit the long cable spans.
import {box,group,slab,hub,wing,rod,beam,copper,glass,foil,girder,sym,pi,tube} from '../earthworks/kit.js'
import {chamfer,deck,orb} from '../form.js'

export function shaft(g,H,w=6){
  for(const s of sym){
    const x=s*w*.39
    box(g,[x,0,0],[w*.24,H,w*.4],.39)
    box(g,[x,0,w*.21],[w*.1,H,.32],.89)
  }
  for(let i=-2;i<=2;i++){
    const y=i*H*.17
    box(g,[0,y,0],[w*1.32,H*.076,w*.97],i?.67:.86,.37)
    box(g,[0,y+H*.025,0],[w*1.38,H*.011,w*1.04],i%2?.25:copper)
    for(const s of sym)box(g,[s*w*.64,y,0],[w*.24,H*.058,w*.52],.91)
  }
}
export function lounge(g,x,y,z,w,d,n=3,h=3.75){
  const c=group(g,[x,y,z])
  box(c,[0,0,0],[w-.9,n*h,d-.9],.39,.74)
  for(let i=0;i<n;i++){
    const t=(i-(n-1)/2)*h
    box(c,[0,t-.17*h,0],[w,h*.56,d],i%2?.83:.96,.35)
    box(c,[0,t+.21*h,0],[w-.38,h*.31,d-.42],glass,.17)
    for(const s of sym)for(let j=-3;j<=3;j++)box(c,[j*w*.134,t,s*d*.498],[.28,h,.23],.67)
  }
  box(c,[0,n*h/2,0],[w+.65,h*.14,d+.7],.96,.21)
  for(const s of sym){
    box(c,[s*w*.38,n*h/2+.36,0],[w*.09,.65,d*.62],.66)
    box(c,[s*w*.41,0,0],[w*.055,n*h,d+.27],.82)
  }
}
export function container(g,x,y,z,w=6,h=5,d=12){
  box(g,[x,y,z],[w,h,d],.56)
  for(const s of sym){
    box(g,[x,y,z+s*d*.497],[w*.88,h*.73,.42],.3)
    for(const a of sym)box(g,[x+a*w*.28,y,z+s*d*.51],[.26,h-.4,.31],.9)
    for(let i=-2;i<=2;i++)box(g,[x+s*w*.49,y,z+i*d*.218],[.38,h,.34],.83)
  }
}
export function shuttle(g,x,y,z,scale=1,up=false){
  const p=group(g,[x,y,z],up?[0,0,pi/2]:[0,-pi/2,0])
  p.scale.setScalar(scale)
  chamfer(p,[[-11,2.4,3.5],[-4,2.9,4],[4,2.32,3.4],[9,1.51,2.2],[11,.82,.99]],.77)
  chamfer(p,[[1,.8,1.9,2.7],[3,1.35,2,2.6],[7,.5,1.47,2]],.31)
  for(const s of sym){
    deck(p,[[-9,2*s],[-9,7*s],[-6,7*s],[5,2*s]],1.28,[0,-1,0],.91)
    tube(p,[-7,-.12,s*4],7,1.5,.38,1.27,12)
    tube(p,[-10.6,-.1,s*4],1.4,1.22,foil,1.16,14)
    box(p,[-2,1,s*3.57],[5,.83,.29],copper)
  }
}
export function tank(g,p,r,L){
  const b=group(g,p)
  rod(b,[0,-L/2,0],[0,L/2,0],r,r,.84,20)
  for(const s of sym){
    orb(b,[0,s*L/2,0],[r,.66*r,r],.88,18)
    for(const t of [.36,.47])rod(b,[0,s*L*t-.37,0],[0,s*L*t+.37,0],1.05*r,1.05*r,t>.4?.39:copper,20)
  }
}

// Three ways to constrain the same 22 m shuttle and isolate the pressure decks.
export function ferry(g){
  shaft(g,55,10)
  for(const s of sym){
    const pod=group(g,[s*26,0,0])
    for(const z of [-27,27]){
      girder(pod,0,7,z,40,3,3,8,.53)
      box(pod,[0,-10,z],[39,2,3],.84)
      for(const a of sym)box(pod,[a*18,0,z],[3,21,3],.65)
    }
    box(pod,[0,-9,0],[37,1.6,54],.43)
    for(const a of sym){
      const x=a*17.9
      box(pod,[x,-2,0],[1.3,13,52],.2)
      for(let i=-2;i<=2;i++){
        box(pod,[x,-1.8,i*10.4],[2,13,9.87],i%2?.87:.71,.31)
        box(pod,[x,-5,i*10.4],[2.31,1.1,8],i===0?copper:.51)
      }
    }
    for(let i=-2;i<=2;i++)box(pod,[0,6,i*10.4],[38,2.3,9.96],.88,.42)
    for(let i=-1;i<=1;i++)box(pod,[i*8,7.31,0],[4,.53,36],.32)
    if(s>0)shuttle(pod,0,-2,14)
    else for(let i=-2;i<=2;i++)for(let j=0;j<2;j++)container(pod,6.55*i,j*6-5,21,6.23,5.6)
    for(const a of sym)beam(g,[0,20,0],[s*38,7,26*a],.91)
  }
  lounge(g,0,12.5,16,59,12,2)
  lounge(g,0,10.1,-11,33,15,1)
  box(g,[0,-1,0],[13,15,24],.67)
}
export function tower(g){
  shaft(g,108,11)
  for(const s of sym){
    const p=group(g,[s*15,0,0],[0,0,pi/2])
    hub(p,27,21,12,4)
    tube(p,[41,0,0],7,11,.83,6.5,12)
    for(const y of [-20,-16,14,17]){
      tube(p,[y,0,0],2.6,13.3,y===-16?copper:.73,13.3,12)
    }
    for(let i=-1;i<=1;i++){
      const a=i*1.24
      box(p,[-2,11*Math.sin(a),-11*Math.cos(a)],[35,2.1,3.4],.75,.4,[a,0,0])
    }
    for(const k of sym)box(p,[-1,12*k,0],[33,2,6],.56)
    hub(p,-28,17,10,4)
    tube(p,[-39,0,0],6,5.2,.72,10,16)
    for(const k of sym)tank(g,[s*29,-12,k*4.1],3.46,30)
  }
  shuttle(g,15,-1,1,1,true)
  for(let i=-1;i<=1;i++)for(let j=0;j<4;j++)container(g,-15+5.8*i,j*7-12,4,5.2,6.4,10)
  lounge(g,0,27,10,34,11,3)
  for(const y of [-30,0,35])box(g,[0,y,-6],[29,3,9],.62)
}
export function delta(g){
  for(const s of sym)shaft(group(g,[11*s,0,0]),67,5)
  for(const s of sym){
    const p=group(g)
    p.scale.x=s
    slab(p,[[3,19],[53,-11],[46,-14],[2,9]],15,[0,0,-7],.74,.37)
    slab(p,[[8,17],[48,-7],[44,-9],[6,10]],9,[0,0,4],.9,.32)
    for(let i=0;i<6;i++){
      const x=12+i*6.1
      box(p,[x,18-x*.574,8.41],[4.3,1.14,.67],glass,0,[0,0,-.53])
      box(p,[x,24-x*.599,-6],[2.2,3.7,22],.54,.3,[0,0,-.53])
    }
    for(const z of [-19,21])beam(p,[4,23,0],[48,-10,z],.94)
    for(let k=-1;k<=1;k++)container(p,33,-14,k*12,11,7,11.5)
    for(const z of [-23,22])girder(p,24,-19,z,50,3,3,9,.55)
    for(let k=-1;k<=1;k++)box(p,[43,-15,k*15],[8,10,14.1],.77,.6)
    box(p,[44,-16,0],[6,1.77,45],copper)
    box(p,[18,-18,0],[2.1,3.4,46],.57)
    for(const a of sym)beam(p,[35,-8,0],[21,-19,22*a],2.1,.62)
  }
  lounge(g,0,15,5,30,18,2)
  box(g,[0,-18,0],[38,1,43],.33)
  shuttle(g,0,-10,10)
  for(const s of sym){
    box(g,[s*4,-15,6],[2.3,5,18],.59)
    box(g,[s*4,-12,6],[3,1,18],copper)
  }
}

// 400 km. A row of pressure modules, a Y-shaped hub, a terraced terminal.
export function sail(g){
  shaft(g,88,10)
  for(const s of sym){
    const a=group(g,[0,0,0])
    a.scale.x=s
    girder(a,44,0,0,88,6,9,10,.63)
    hub(a,76,25,6)
    for(let j=0;j<4;j++){
      const x=14+15.5*j
      const bay=group(a,[x,0,0],[0,-pi/2,0])
      hub(bay,5,68-j*10,5,5)
      wing(a,[x,8,-21],14,57-j*7,[-.24,0,0],10)
      rod(a,[x,1,-8],[x,8,-27],.64)
    }
    beam(a,[0,30,0],[78,0,0],.56)
    beam(a,[0,-31,0],[52,0,0],.48)
  }
  lounge(g,0,11,15,49,13,3)
  lounge(g,0,20,11,32,12,2)
}
export function clover(g){
  shaft(g,97,12)
  for(let j=0;j<3;j++){
    const p=group(g,[0,0,0],[0,pi*2*j/3-.39,0])
    girder(p,33,0,0,65,7,11,7,.8)
    for(let i=0;i<3;i++){
      lounge(p,22+15*i,4-i,0,14.6,18+i*6,2)
      beam(p,[0,27,0],[20+16*i,7,0],.59)
    }
    const tip=group(p,[63,0,0],[0,pi/2,0])
    hub(tip,0,45,7.4)
    for(const a of sym)wing(p,[31,-7,15*a],34,12,[0,0,.04],8)
  }
  tank(g,[0,0,0],15,19)
}
export function haven(g){
  shaft(g,128,11)
  for(let i=0;i<5;i++){
    const k=group(g,[i*6-12,(i-2)*16,0],[0,-.18,0])
    const w=109-12*i
    lounge(k,0,0,0,w,56-i*6,2,4.6)
    for(const s of sym){
      const x=(w/2-7)*s
      hub(group(k,[x,-1,0],[0,pi/2,0]),0,66-i*6,3.7,4)
      for(let n=0;n<3;n++)box(k,[x-s*(8+n*5),5.6,-5],[4,2,16],.44)
    }
    for(let j=0;j<6;j++)box(k,[-w*.32+j*w*.13,-6,0],[w*.081,3,22],j%2?.7:.45)
  }
  for(const a of sym)beam(g,[26,43,a*15],[-39,-38,a*21],3.3,.56)
}

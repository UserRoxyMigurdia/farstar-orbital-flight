import * as T from 'three'
import {box,group,hub,wing,rod,beam,copper,glass,girder,sym,pi,tube,hoop} from '../earthworks/kit.js'
import {shaft,container,tank,lounge,shuttle} from './hardware.js'
import {orb,chamfer} from '../form.js'

// Freight handling at 2,000 km
export function wharf(g){
  shaft(g,98,13)
  for(const s of sym){
    girder(g,0,-7,s*23,150,6,5,16,.66)
    for(let j=0;j<4;j++){
      const x=s*(17+j*15.4)
      for(const k of sym)for(let i=0;i<3-(j+k+1)%2;i++){
        container(g,x,i*8,k*12,14,7.5,22)
      }
    }
    const p=group(g,[s*43,0,0],[0,pi*.5,0])
    girder(p,-13,32,0,103,4,8,15,.51)
    for(const k of sym){
      beam(p,[25*k,-6,0],[15*k,32,0],2.5)
      beam(p,[25*k,-6,0],[15*k,32,4],1.3)
      beam(p,[0,44,0],[k<0?-63:36,32,0],.59)
    }
    box(p,[0,37,0],[3,16,6],.71)
    box(p,[33,30,0],[11,9,12],.38)
    lounge(p,-21,26,0,11,12,2,2.7)
    for(const k of sym)rod(p,[-54,32,3*k],[-54,5,3*k],.36)
    box(p,[-54,5,0],[6,2.5,10],copper)
  }
  hub(g,0,103,6)
  lounge(g,0,18,0,14,53,2)
}
export function reserves(g){
  shaft(g,163,14)
  for(const y of [-44,0,44])girder(g,0,y,0,92,6,9,12,.74)
  for(const s of sym){
    for(let i=0;i<3;i++){
      const x=(17+i*15.5)*s
      for(const k of sym){
        tank(g,[x,0,k*11],7,106-20*i)
        box(g,[x,-27+i*6,k*18],[5,3,4],.45)
      }
      rod(g,[x,-51+10*i,-11],[x,-51+10*i,11],2.6)
      for(const y of sym)beam(g,[0,70*y,0],[x,(55-10*i)*y,0],1)
    }
    wing(g,[s*55,0,0],69,28,[0,0,pi/2],10)
  }
  for(const y of [-39,41])box(g,[0,y,0],[10,13,38],.72)
  lounge(g,0,0,11,15,24)
}
export function rack(g){
  shaft(g,138,11)
  for(let j=0;j<5;j++){
    const p=group(g,[0,(j-2)*22,0],[0,.9*j,0])
    girder(p,0,-3,0,112,5,10,12,.83)
    for(const s of sym){
      for(let i=0;i<3;i++)container(p,s*(15+12*i),5,0,11.4,10.4,21)
      hub(p,s*53,15,6.2,3)
      beam(p,[0,16,0],[51*s,0,0],.71)
    }
  }
}

// 10,000 km service: articulated jaws, folded radiator bank, repair cradle.
function arm(g,x,y,z,joints){
  const p=group(g,[x,y,z])
  let a=0,b=0
  for(const [u,v] of joints){
    for(const s of sym)beam(p,[a,b,s*1.8],[u,v,s*1.8],2.35,.83,4)
    const j=group(p,[a,b,0],[0,pi/2,0])
    tube(j,[0,0,0],8,4.33,.5,4.33,16)
    tube(j,[0,0,0],9,2.71,copper,2.71,16)
    beam(p,[a,b+3.72,0],[u,v+3.72,0],1.07,.42)
    a=u;b=v
  }
  for(const s of sym)beam(p,[a,b,0],[a-4,b,s*5],1.4,.4)
}
export function surgeon(g){
  shaft(g,106,10)
  for(const k of sym){
    const z=16*k
    box(g,[-22,0,z],[62,12,11],.72)
    for(const s of sym){
      const p=group(g,[0,0,z])
      p.scale.y=s
      arm(p,-44,0,0,[[-24,35],[19,44],[33,26],[23,16]])
      beam(p,[-34,0,0],[-14,28,0],1.17)
    }
  }
  for(const y of sym)wing(g,[-51,24*y,0],40,41,[0,0,1.37*y],8)
  for(const x of [-44,-16,0])hub(group(g,[x,0,0],[0,pi/2,0]),0,56,6)
  lounge(g,0,11,1,15,23,2)
}
export function lyre(g){
  shaft(g,132,9)
  for(const s of sym){
    const p=group(g)
    p.scale.x=s
    girder(p,27,-24,0,54,5,9,7,.58)
    for(let i=0;i<6;i++){
      const q=group(p,[12+i*7,-24,0],[0,-.24,-.03-i*.136])
      const h=79-i*5
      wing(q,[0,h/2,0],h,25,[0,0,pi/2],14)
      for(const k of sym)rod(q,[0,0,k*12],[0,h,k*12],.97,.43,.91)
      hub(q,0,7,4,3)
    }
    const a=group(g,[s*17,-31,0],[0,pi/2,0])
    hub(a,0,67,7.2)
    arm(a,0,0,3,[[19,-13],[7,-22],[2,-17]])
  }
  lounge(g,0,-10,0,24,27,2)
}
export function sling(g){
  shaft(g,114,11)
  girder(g,0,0,0,93,10,12,11,.71)
  for(const s of sym){
    const p=group(g,[s*37,0,40],[0,pi*.5,0])
    girder(p,0,-1,0,115,8,13,13,.65)
    for(let i=-2;i<=2;i++){
      const x=i*21
      box(p,[x,4,0],[19.6,6,15],i%2?.68:.84,.43)
      box(p,[x,-7,0],[18,4,14],.43)
      if(i<2){
        beam(p,[x,6,0],[x,17,-s*12],1.82)
        beam(p,[x,17,-s*12],[x,12,-s*18],1.25,.37)
        box(p,[x,12,-s*18],[8,3,4],copper)
      }
    }
    for(const y of sym)beam(g,[0,51*y,0],[s*37,0,84],.87)
    hub(g,s*37,21,8.7)
    wing(g,[s*25,3,-24],38,29,[-.52,0,0])
  }
  lounge(g,0,11,4,49,15,3)
  shuttle(g,0,0,48,2.15)
}

// Apex structures, loading tether from below and clear launch lanes above.
function head(g){
  for(const s of sym)box(g,[s*4,-55,0],[4,74,9],.52)
  const a=group(g,[0,-31,0],[0,0,pi/2])
  hub(a,0,41,10)
  for(const s of sym)for(const k of sym)beam(g,[s*4,-53,k*3],[s*20,-5,k*14],1.14)
}
export function stone(g){
  head(g)
  const rock=new T.DodecahedronGeometry(1,3)
  const v=rock.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i)
    const r=1+.097*Math.sin(6*x-4*y)*Math.cos(z*7)+.08*Math.sin(x*14+z*5)*Math.sin(12*y)+.065*Math.cos(z*30-y*5)
    v.setXYZ(i,49*x*r,38*y*r,36*z*r)
  }
  rock.computeVertexNormals()
  const chunk=new T.Mesh(rock)
  chunk.userData.tone=.38
  g.add(chunk)
  for(let i=0;i<7;i++){
    const p=group(g,[0,0,0],[0,pi*i/7,0])
    const belt=hoop(p,[0,0,0],40,1.07,.84,32)
    belt.scale.y=Math.hypot(1.23*Math.sin(pi*i/7),.89*Math.cos(pi*i/7))
  }
  for(const z of sym){
    girder(g,0,0,z*35,123,6,6,12,.76)
    for(const s of sym)beam(g,[s*58,0,z*35],[0,-51,0],.89)
  }
  for(const s of sym){
    const p=group(g,[s*56,0,0],[0,pi/2,0])
    hub(p,0,91,8.7)
    wing(p,[0,0,s*14],65,15)
  }
  lounge(g,0,42,0,35,19,2)
}
export function catapult(g){
  head(g)
  for(const s of sym){
    const p=group(g)
    p.scale.x=s
    girder(p,47,0,0,94,9,18,11,.93)
    for(const k of sym){
      beam(p,[0,-41,0],[89,0,k*9],1)
      box(p,[62,6,9*k],[117,3,4],.85)
      for(let j=0;j<16;j++)box(p,[10+7*j,8,k*9],[4.7,4,6],j%4===0?copper:.45)
    }
    for(const y of [-14,-27]){
      chamfer(p,[[60,6,10,y],[72,7,19,y],[114,7,19,y],[121,5,17,y]],.81)
      for(let i=0;i<5;i++)box(p,[76+9*i,y,0],[1.3,14.5,40],.48)
    }
    lounge(p,23,-11,0,26,17,2)
  }
  shuttle(group(g,[54,15,0],[0,-pi*.5,0]),0,0,0,1.38)
}
export function fountain(g){
  head(g)
  for(let j=0;j<6;j++){
    const p=group(g,[0,0,0],[0,pi*j/3,0])
    const q=group(p,[18,0,0],[0,0,-.53])
    tank(q,[0,0,0],9,90)
    for(const k of sym){
      box(q,[k*6,1,0],[3,74,14],.59)
      beam(p,[2,-25,0],[43,38,7*k],.98)
    }
    box(q,[0,1,10],[5,53,3],.84)
    orb(q,[0,42,0],[10,13,10],.69,18)
    wing(q,[0,22,0],37,36,[0,0,pi/2],8)
  }
  for(const y of [0,18,36])for(const s of sym)box(g,[s*5,y,0],[3,33,4],.87)
  shuttle(g,0,44,0,1.3,true)
}

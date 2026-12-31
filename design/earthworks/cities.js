import * as T from 'three'
import {amber,glass,beam,box,copper,foil,girder,group,mast,pi,rod,slab,span,sym,tube,V,wing} from './kit.js'

// Pressure vessels sit behind replaceable panels. Long bands of recessed
// windows and narrow service decks make the different city scales legible.
function district(g,x,y,z,w,h,d,id){
  const p=group(g,[x,y,z])
  const t=[.84,.59,.9,.38,.77][id%5]
  const layers=Math.max(1,Math.floor(h/2.98)),step=h/layers
  box(p,[0,h*.5,0],[w-.32,h,d-.32],.19)
  for(let i=0;i<layers;i++){
    const floor=i*step
    box(p,[0,floor+step*.54,0],[w,step*.67,d],i%3===1?t*.83:t)
    for(const s of sym){
      box(p,[0,floor+step*.07,s*(d*.5-.1)],[w-.65,step*.23,.18],glass)
      if((i+id)%3!==0){
        box(p,[(i%3-1)*w*.21,floor+step*.072,s*(d*.5-.03)],[w*.26,.2,.11],(id+i)%4?.66:amber)
      }
      if(id%3===0){
        box(p,[-w*.1,floor+step*.6,s*d*.5],[w*.54,step*.28,.18],.22)
      }
    }
    if(i%3===0||i===layers-1){
      box(p,[0,floor+step*.11,0],[w+.32,.28,d+.28],.93)
    }
  }
  for(const s of sym){
    box(p,[s*(w*.5-.6),h*.5,0],[.62,h,d+.25],s>0?.88:.48)
    if(h>13)box(p,[s*w*.5,h*.46,-d*.19],[.52,h*.88,d*.31],.44)
  }
  for(const s of sym){
    if(id%2===1)for(const k of sym)box(p,[k*w*.235,h*.51,s*(d*.5+.05)],[.34,h*.98,.31],.66)
    if(h>8&&id%2===0){
      box(p,[-w*.27,h*.58,s*d*.5],[w*.26,h*.87,.85],.34)
      box(p,[-w*.29,h*.62,s*(d*.5+.22)],[w*.182,h*.84,.79],.86)
      box(p,[-w*.29,h*.83,s*(d*.5+.32)],[w*.19,.8,.75],copper)
    }
  }
  box(p,[0,h-.25,0],[w+.19,.54,d+.22],.88)
  if(id%3===0){
    for(const s of sym)tube(p,[0,h+.38,d*.2*s],w*.83,.14*d,.49,.14*d,8)
    box(p,[w*.3,h+.45,0],[.65,.97,d*.83],.85)
  }else if(id%3===1){
    box(p,[0,h+.48,0],[w*.95,1.18,d*.72],.29)
    for(let j=-2;j<=2;j++)box(p,[j*w*.18,h+1,0],[w*.135,.51,d*.66],j===1?.53:.91)
  }else{
    box(p,[0,h+.72,-d*.14],[w*.82,1.79,d*.53],.7)
    for(let j=-1;j<=1;j++)box(p,[j*w*.21,h+1.65,-d*.14],[w*.18,.21,d*.31],foil)
  }
  if(id%5===1)mast(p,[0,h-.13,0],h*.22+2.83,.22)
  return p
}
function berth(g,x,y,z,sign,length){
  const p=group(g,[x,y,z],[0,sign===1?0:pi,0])
  box(p,[length*.46,0,0],[length,2.8,4.1],.29)
  for(const k of sym)box(p,[length*.43,k*1.44,0],[length*.93,.59,5.35],.82)
  for(let i=0;i<3;i++)box(p,[length*(.13+i*.27),0,0],[length*.21,4.16,5.65],i===1?.58:.86)
  tube(p,[length,0,0],2.8,2.4,.46,2.4,12)
  tube(p,[length+1.4,0,0],.8,2.7,.85,2.7,12)
  tube(p,[length+1.91,0,0],.31,1.94,foil,1.94,12)
  box(p,[length*.71,2.28,0],[1.55,.54,4.36],copper)
}

// A continuous street and two rows of independently isolated districts.
export function avenue(g){
  girder(g,0,-4,0,131,8,12,21,.82,.75)
  box(g,[0,-4,0],[134,4,6],.24)
  box(g,[0,1,0],[125,2.3,8],.46)
  box(g,[0,2.1,0],[124,.7,2.1],.27)
  for(const s of sym){
    box(g,[0,-6,13*s],[115,1.32,2.8],.42)
    box(g,[0,-6.7,13*s],[116,.38,3],.8)
    for(const k of sym){
      beam(g,[k*63,-3,5*s],[k*54,-6,13*s],1.1,.82)
      box(g,[k*21,-10,0],[1.8,8.6,24.5],.68)
      wing(g,[k*21,-14.1,3*s],26,5,[0,0,0],9)
    }
  }
  for(const s of sym){
    box(g,[0,2.28,3.27*s],[126,.65,.8],.95)
    berth(g,65*s,-4,0,s,12)
    for(const i of [-2,-1,0,1,2]){
      const x=i*24
      const p=group(g,[x,-1,10*s])
      box(p,[0,0,0],[22.8,3,14],.62)
      box(p,[0,1.7,0],[23,1,14.5],.93)
      box(p,[0,-2.5,0],[21.5,2.6,12.5],.25)
      for(const k of sym){
        beam(p,[k*7.9,-6.5,-s*6],[k*7.9,0,s*6.4],1.3,.84)
        box(p,[k*7,-2.55,0],[7.9,3.7,13.5],.73)
      }
      const n=i+2
      const h=s>0?[5,11,14,7,4][n]:[7,24,27,20,10][n]
      for(const k of sym){
        const id=2*n+(k+1)/2+(s>0?0:10)
        const edge=(k===1?[1.4,.67,.97,1.3,.5]:[.6,1.23,.54,.55,1.1])[n]
        district(p,k*5.42,2.12,-s*2.28,9.8,h*edge,8.3,id)
        district(p,k*5.42,2.12,s*4.55,9.8,3+h*.23,4.64,id+3)
      }
      box(p,[0,-1.71,s*6.97],[21.5,2.28,1],glass)
      for(let j=-3;j<=3;j++)box(p,[j*3,-1.8,s*7.39],[2.58,1.03,.33],j===1?amber:.66)
      if(i!==0&&s===-1){
        beam(p,[0,-1,0],[0,-4,-19],1.86,.6)
        wing(p,[0,-3.4,-15],19.9,14,[.155,0,0],7)
      }
      if(s===1&&i%2===0){
        const dock=group(p,[0,-1,6.8],[0,-pi/2,0])
        berth(dock,0,0,0,1,i?7.1:12)
      }
    }
  }
  // A pair of tall, offset traffic-control buildings straddle the main line.
  for(const [x,h] of [[-12,32],[13,42]]){
    district(g,x,1,-6.1,6.3,h,7.4,8)
    district(g,x,1,5.5,5.7,h*.62,6.2,2)
    box(g,[x,h*.54,0],[5.3,4.1,10.4],.59)
    box(g,[x,h*.54,0],[5.66,1.2,11.2],foil)
    mast(g,[x,h+1,-6],7,.35)
  }
  girder(g,.5,29,-6.1,24.8,3.1,3.4,6,.33,.66)
  box(g,[.5,29,-6.1],[24.8,1.9,3.36],glass)
  for(const x of [-36,-10,17,39]){
    box(g,[x,3.12,0],[14,1.79,3.3],.93)
    box(g,[x,3.31,0],[13,.73,3.45],.18)
    box(g,[x,-8,0],[16,3.5,11],.42)
    for(const k of sym)tube(g,[x,-10.2,k*3.2],17,1.93,.78,1.93,12)
  }
}

// Cantilevered neighborhoods share two vertical shafts and a shaded service
// channel. The staggered setbacks leave one unobstructed lateral approach.
export function terraces(g){
  for(const k of sym){
    const x=6.5*k,high=k===1?61:45
    const lift=group(g,[x,-6,0],[0,0,pi/2])
    girder(lift,k*4.5,0,0,high+52,7,12,17,.84,.72)
    box(g,[x,high*.5-26,0],[5.8,high+52,10.7],.29)
    for(const s of sym){
      box(g,[x+2.45*s,high*.5-26,6],[1.65,high+52,1.42],.94)
      box(g,[x+1.25*s,high*.5-26,6],[.46,high+52,.66],copper)
      for(let i=0;i<6;i++){
        const y=-41+i*15+k*3
        box(g,[x,y,s*6.22],[7.9,9.8,1.87],i%3===1?.44:.81)
        box(g,[x,y+1,s*7.15],[4,5.2,.36],.24)
      }
    }
    district(g,x,high-4,0,8,10,10.3,k===1?1:3)
    mast(g,[x-2,high+6,2],k===1?13:9,.36)
    const fin=group(g,[x-4*k,0,-14])
    box(fin,[0,0,3.7],[1.8,71,9.3],.56)
    for(const s of sym)beam(fin,[0,s*31,8],[8*k,s*46,-3],1,.77)
    wing(fin,[9*k,-3,0],83,16,[0,pi/2,pi/2],12)
    for(const y of [-27,0,27])box(fin,[9*k,y,0],[19,.68,.9],.74)
  }
  for(const y of [-50,-34,-14,13,35]){
    box(g,[0,y,0],[16,4,11.2],.84)
    box(g,[0,y,0],[15,1.23,11.8],foil)
  }
  for(const [i,[s,y,w,d]] of [
    [-1,-41,14,17],[1,-33,22,25],[-1,-19,30,28],
    [1,-11,22,21],[-1,4,25,25],[1,14,32,30],
    [-1,27,20,20],[1,36,18,21]
  ].entries()){
    const p=group(g,[s*8,y,0])
    if(s<0)p.rotation.y=pi
    const floor=[[0,-6],[w*.62,-6],[w,-1.3],[w,0],[0,0]]
    slab(p,floor,d,[0,0,0],.52,.23)
    for(const k of sym){
      beam(p,[0,-10,k*d*.28],[w*.92,-1,k*d*.45],1.17,.91)
      box(p,[w*.53,-1.5,k*d*.49],[w*.91,.85,1.2],i%4===1?copper:.91)
      for(let j=0;j<4;j++){
        const x=w*(.21+.136*j)
        beam(p,[x+3.7,-1.55,k*d*.5],[x,-5.2,k*d*.49],.68,.68)
      }
    }
    function platform(L,W,y,H,tone){
      const b=Math.min(4.5,L*.26),a=W*.5
      slab(p,[[0,-a],[L-b,-a],[L,-a+b],[L,a-b],[L-b,a],[0,a]],
        H,[0,y,0],tone,0,[pi/2,0,0])
    }
    platform(w+1.35,d+.9,.43,1,.94)
    platform(w*.9,d*.95,4.75,8.4,.18)
    for(let j=0;j<3;j++){
      const length=w*(1-.091*j),width=d*(1-.033*j),y=1+j*3
      platform(length-.33,width-.87,y+.65,1.27,glass)
      platform(length,width,y+1.98,1.64,j===2?.94:j?.75:.5)
      for(const k of sym){
        for(let n=0;n<5;n++){
          const x=(length-4.5)*(.125+.188*n)
          box(p,[x,y+.62,k*(width*.5-.4)],[.42,1.45,.47],.66)
        }
        box(p,[length*.3,y+.8,k*(width*.5-.39)],[length*.21,.25,.21],j===1?amber:.58)
        box(p,[length-.11,y+1.92,k*width*.17],[.34,.7,width*.29],j?.64:copper)
      }
    }
    platform(w*.63,d*.77,10,1.85,.46)
    for(const k of sym){
      box(p,[w*.28,11,k*d*.2],[w*.48,1.8,d*.29],.79)
      for(let j=0;j<3;j++)box(p,[w*(.16+j*.114),12,k*d*.2],[w*.087,.5,d*.24],.24)
    }
    box(p,[w*.53,-4.76,0],[w*.31,3,d*.94],.38)
    if(i===2||i===5)berth(p,w-.74,.2,0,1,6)
  }
  const keel=group(g,[0,-52,0],[0,0,-pi/2])
  berth(keel,0,0,0,1,13)
  for(const k of sym){
    rod(g,[k*6,-49,0],[k*6,-60,0],3.4,2.6,.67,10)
    rod(g,[k*6,-59.5,0],[k*6,-61,0],2.5,2.5,copper,10)
  }
}

// Split a single irregular body at the two excavation planes. The two raw
// faces follow the same original rock and receive matching closed cut surfaces.
function excavate(g){
  const rock=new T.IcosahedronGeometry(1,37)
  const p=rock.attributes.position,faces=Array.from({length:6},()=>[])
  // Sample in object space so duplicated vertices stay welded at every seam.
  function noise(x,y,z){
    const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
    let sum=0
    for(let i=a;i<=a+1;i++)for(let j=b;j<=b+1;j++)for(let k=c;k<=c+1;k++){
      const n=Math.sin(113.21*i+313.35*j+41.19*k)*41268.366
      sum+=(n-Math.floor(n)-.5)*(1-Math.abs(x-i))*(1-Math.abs(y-j))*(1-Math.abs(z-k))
    }
    return sum
  }
  function point(i){
    const {x,y,z}=V().fromBufferAttribute(p,i)
    const r=1+.101*Math.sin(4*x-3*z)*Math.cos(3*y+5*x)+.086*Math.sin(y*6+x*2-z*5)
      +.22*noise(x*4,y*5,z*3)+.097*noise(z*11,y*8,x*9)+.064*noise(x*21,y*19,z*18)
    return V(51*r*x+9*y-3*z,44*r*y+1.2*x-3*z,35*r*z-7*y)
  }
  const push=(a,b,c,n)=>faces[n].push(...a.toArray(),...b.toArray(),...c.toArray())
  for(let i=0;i<p.count;i+=3){
    const tri=[point(i),point(i+1),point(i+2)]
    const n=Math.max(0,Math.min(4,Math.floor(2.5+7*noise(tri[0].x*.14,tri[0].z*.12,tri[0].y*.31))))
    for(const s of sym){
      const y=s*8.45,part=[]
      let entry,exit
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3]
        const inside=s*(a.y-y)>=0
        if(inside)part.push(a)
        if(inside===(s*(b.y-y)>=0))continue
        const edge=a.clone().lerp(b,(y-a.y)/(b.y-a.y))
        if(inside)exit=edge
        else entry=edge
        part.push(edge)
      }
      for(let j=1;j<part.length-1;j++)push(part[0],part[j],part[j+1],n)
      if(entry&&exit)push(V(0,y,0),entry,exit,5)
    }
  }
  const material=new T.MeshStandardMaterial()
  faces.forEach((vertices,i)=>{
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.computeVertexNormals()
    const shell=new T.Mesh(geometry,material)
    shell.userData.tone=[.117,.139,.162,.191,.228,.194][i]
    g.add(shell)
  })
  rock.dispose()
  material.dispose()
}

export function haven(g){
  excavate(g)
  // Internal shielded decks. Large columns and cross ties bear on both cuts.
  for(const s of sym){
    box(g,[0,s*10.42,0],[74,1.5,39],.29)
    box(g,[0,s*10.42,0],[48,1.9,55],.36)
    for(const k of sym){
      for(const z of [10,23]){
        const x=(z===10?40:24)*k
        box(g,[x,0,z*s],[3.8,25,3.8],.69)
        for(const h of sym)box(g,[x,8*h,z*s],[5,3.3,5],.45)
        box(g,[x,0,z*s],[4.05,1,4.05],copper)
      }
    }
    for(let i=-3;i<=3;i++){
      const setback=i*i*1.39,x=i*10
      district(g,x,-9.8,(25-setback)*s,9.49,11.3+(i+3)%3*2,10,i+3)
      box(g,[x,-6.3,(28-setback)*s],[10,2,13],.77)
      box(g,[x,-6.4,(28.5-setback)*s],[10,.75,12.8],foil)
      beam(g,[x,-10,s*(26-setback)],[x,-7,s*(34-setback)],1.2,.54)
      for(const k of sym)box(g,[x+k*2.25,-4.38,(32.37-setback)*s],[3.85,2.1,3.78],.62)
    }
    box(g,[0,6,s*20],[51,5,7.6],.55)
    const pier=group(g,[s*8,0,27*s],[0,-s*pi/2,0])
    girder(pier,8,0,0,24,6,8,7,.63)
    berth(pier,16,0,0,1,12)
    for(const k of sym)beam(pier,[-6,k*10,0],[17,k*2,0],.73,.81)
    const side=group(g,[s*41,-1,0],[0,s===1?0:pi,0])
    box(side,[0,0,0],[17,15,17],.58)
    district(side,2,-4,0,12,11,11,8)
    for(const k of sym)berth(side,6,k*3,0,1,s===1?17:11)
  }
  box(g,[0,0,0],[70,21.9,18],.22)
  // Mining shaft on the crown and a radiator farm above the broken surface.
  const t=group(g,[-7,0,0])
  box(t,[0,36,0],[12,15,11],.39)
  district(t,0,42,0,11,8,11,5)
  mast(t,[2,50,1],14,.31)
  mast(t,[-3,50,-2],7,.35)
  for(const s of sym){
    girder(t,s*15,45,-1,26,2.2,3,6,.4)
    beam(t,[s*3,36,-1],[s*24,45,-1],.9,.77)
    for(let i=0;i<2;i++)wing(t,[s*(13+i*9.1),45,-1],8.2,20,[.68,0,0],5)
    const clamp=group(g,[s*41,0,14])
    for(const k of sym){
      beam(clamp,[s*4,0,0],[-s*5,k*19,0],1.3,.82)
      box(clamp,[-5*s,19*k,0],[7,4,4],.58)
      box(clamp,[-5*s,19*k,0],[4.9,4.6,4.5],copper)
      beam(clamp,[-5*s,19*k,0],[-11*s,17*k,-10],1.23,.88)
    }
    box(clamp,[3*s,0,0],[4,12,3],.75)
    box(clamp,[3*s,0,0],[4.3,3,3.3],.26)
  }
  const well=group(g,[11,-36,2],[0,0,-pi/2])
  box(well,[0,0,0],[16,11,13],.4)
  berth(well,6,0,0,1,10)
}

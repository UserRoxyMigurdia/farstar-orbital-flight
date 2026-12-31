import {beam,box,copper,foil,girder,group,hub,mast,pi,rod,sector,span,sym,tube,wing} from './kit.js'

// Curvature and track thickness are exaggerated in these cutaway models.
// Local section X runs along track, Y radially outward, Z across the deck.
function track(g,R,theta,z=0,h=0){
  return group(g,[(R+h)*Math.sin(theta),(R+h)*Math.cos(theta)-R,z],[0,0,-theta])
}
function rail(g,R,angle,z,h,w,d,tone){
  const q=group(g,[0,-R,0],[0,-pi/2,0])
  const n=Math.max(12,Math.ceil(36*angle))
  sector(q,z,R+h-d*.5,R+h+d*.5,-angle,angle,w,tone,0,n*2)
}
function frame(g,r,w,depth){
  const p=group(g)
  const points=[[0,r,-w*.64],[0,r*.64,-w],[0,-r*.64,-w],[0,-r,-w*.64],[0,-r,w*.64],[0,-r*.64,w],[0,r*.64,w],[0,r,w*.64]]
  points.forEach((a,i)=>beam(p,a,points[(i+1)%8],depth,i%2?.87:.68))
  return p
}
function shuttle(g,x,y,z,k=1){
  const p=group(g,[x,y,z])
  p.scale.setScalar(k)
  box(p,[0,0,0],[12,2.9,3],.74,.4)
  for(const s of sym){
    box(p,[0,.44,1.51*s],[11.6,.59,.18],foil)
    box(p,[s*5.7,-.4,0],[1.4,1.8,2.8],.37)
  }
  for(let i=-1;i<2;i++)box(p,[i*3.5,1.5,0],[3.2,.46,2.64],i?1:copper)
}
function crane(q,L,s){
  const arm=group(q,[0,0,0],[0,0,-s*.26])
  box(arm,[0,3,0],[2.4,7,2.4],.54)
  box(arm,[0,6,0],[3.4,3,3],.91)
  box(arm,[0,7.6,0],[2.9,1.2,2.6],foil)
  girder(arm,L*s*.34,8,0,L,1.55,2,6,.24)
  beam(arm,[0,12,0],[0,7,0],.65,.72)
  for(const m of sym)rod(arm,[0,12,0],[m*L*(m===s?.82:.15),8,0],.13,.13,.92,6)
  box(arm,[L*s*.8,8,0],[1.3,2.1,2.5],copper)
}

export function crescent(g,tilt=-.85){
  // A single section still missing on the night side. The last few bays
  // transition from finished pressure casings to exposed guide rails.
  const R=49,A=pi*.775
  const q=group(g,[0,0,0],[0,0,tilt])
  rail(q,R,A,0,0,6.4,3.4,.26)
  for(const s of sym){
    for(const k of sym)rail(q,R,A+.04,3.65*s,2*k,.73,.64,.88)
    rail(q,R,A-.13,3.38*s,0,.65,1.5,foil)
  }
  const n=55,da=A*2/n
  span(n,(i,t)=>{
    const a=-A+(i+.5)*da
    const p=track(q,R,a)
    if(i>3&&i<n-2){
      box(p,[0,1.68,0],[4.15,.85,6.7],i%4?.81:.54)
      for(const s of sym)box(p,[0,2.25,1.65*s],[4.17,.38,2.29],i%7?.9:copper)
    }
    if(i%7===3){
      frame(p,3,5,1.27)
      box(p,[0,-3.24,0],[4,2.24,7],.74)
      if(i>5&&i<49){
        for(const s of sym){
          box(p,[0,0,8*s],[1.17,.9,13],.83)
          wing(p,[0,0,11*s],8.8,9,[.25,.02,0],5)
        }
        mast(p,[0,2.5,2],5)
      }
    }
    if(i%2===0)for(const s of sym)beam(p,[-2,1.82,3.7*s],[2,-1.82,3.7*s],.38,.89)
  })
  for(const s of sym){
    const end=track(q,R,s*A)
    box(end,[0,0,0],[6.6,7,11],.68,.47)
    frame(end,4.4,6,.98)
    for(const k of sym)crane(group(end,[0,2.4,4.1*k]),16,s)
    girder(end,6*s,-1,0,13,3,5,4,.44)
    box(end,[12*s,-1,0],[1.68,4,5.9],copper)
  }
  for(const a of [-1.2,0,1.24])shuttle(track(q,R,a),0,3.1,0,.74)
}

// Double-level continuous trunk. The two active rails share a triangulated web.
export function viaduct(g){
  const R=109,A=.61
  for(const s of sym){
    for(const k of sym)rail(g,R,A,k*8,s*6.3,3.2,2.9,.52)
    rail(g,R,A,s*11,6.3,.8,2.82,.85)
    rail(g,R,A,s*11,-6.3,.8,2.82,.85)
    rail(g,R,A,s*5,7,1.55,1.8,.95)
  }
  rail(g,R,A,0,-6,13,2,.18)
  span(18,(i,t)=>{
    const p=track(g,R,A*(2*t-1))
    for(const s of sym){
      box(p,[0,0,8*s],[1.1,13.7,1.3],.87)
      if(i<17)beam(p,[0,(i%2?6:-6),8*s],[7.9,(i%2?-6:6),8*s],1.04,.82)
      box(p,[0,-6.5,s*8],[3.2,2,5.8],i%3?.8:.24)
    }
    box(p,[0,6,0],[1.03,1.28,21.3],.76)
    if(i%4===1){
      frame(p,8.4,11.7,1.65)
      box(p,[0,-9.6,0],[6,4.1,18],.63,.35)
      for(const s of sym)tube(p,[0,-10.6,s*7.9],7.4,2,.85,2,14)
    }
    if(i===4||i===12)shuttle(p,0,8.55,0,1.13)
  })
  for(const s of sym){
    const q=track(g,R,.22*s)
    // A-frame supports carry a catenary above the transfer gallery.
    for(const k of sym){
      beam(q,[0,-7,k*13],[0,27,k*7],2.3,.84)
      box(q,[0,25,k*7.4],[5,6,3.85],.64)
      box(q,[0,25,k*7.4],[5.4,1.48,4],copper)
      for(const u of sym)for(let i=0;i<4;i++){
        const angle=(.22*s+u*(.095+.058*i))
        rod(g,[(R+26)*Math.sin(.22*s),(R+26)*Math.cos(.22*s)-R,7.4*k],
          [(R+7)*Math.sin(angle),(R+7)*Math.cos(angle)-R,10*k],.21,.21,.94,6)
      }
    }
    box(q,[0,27,0],[3,2.2,17],.89)
    box(q,[0,23.25,0],[2,2,15],.45)
    mast(q,[0,28,-4],8)
    for(const k of sym){
      const p=track(g,R,.34*s,k*16,-1)
      box(p,[0,0,0],[14,9.3,9],.45,.75)
      for(let i=0;i<3;i++)box(p,[(i-1)*4.7,3,k*1.4],[4.4,5.3,7.2],.92)
      wing(p,[0,0,k*10],18,12,[-.25*k,0,0],6)
      beam(p,[0,-4,-k*6],[0,-1,k*13],.94,.76)
    }
  }
}

// Two lines split at the service station, leaving an open rolling dock
// between them. The third, short rail retains the unfinished truss.
export function junction(g){
  const point=(i,s,k=0,h=0)=>{
    const x=i*7-62,t=Math.max(0,x+18)/80
    return [x,3-x*x*.0019+h,s*(4.9+32*t*t)+k]
  }
  for(const s of sym){
    for(let i=0;i<18;i++){
      const a=point(i,s),b=point(i+1,s)
      for(const k of sym){
        for(const n of sym)beam(g,point(i,s,k*3.4,n*2.4),point(i+1,s,k*3.4,n*2.4),.79,.87)
        beam(g,point(i,s,k*3.4,2),point(i+1,s,k*3.4,-2),.63,.6)
      }
      beam(g,a,b,5.98,.21,3.96)
      beam(g,point(i,s,0,2.15),point(i+1,s,0,2.15),4.87,i%3===0?.53:.93,.53)
      if(i%3===0){
        const q=group(g,a,[0,-Math.atan((b[2]-a[2])/7),0])
        frame(q,3.84,4.6,1.3)
        box(q,[0,0,0],[2,7,9],.52)
        box(q,[1.1,0,0],[.6,5.7,7.5],copper)
      }
    }
    const p=group(g,point(18,s),[0,-s*.66,0])
    box(p,[0,0,0],[9,7.3,10],.79,.32)
    box(p,[4.6,0,0],[.4,5.42,7],.15)
    for(const k of sym)tube(p,[5,0,k*2],1.4,1.55,.72,1.55,16)
    crane(group(p,[0,2.4,s*3.3]),13,1)
    const q=group(g,[-32,0,11*s])
    for(const k of sym){
      girder(group(q,[k*10,0,11*s],[0,pi/2,0]),0,0,0,26,4,2,7,.54)
      wing(q,[k*10,0,s*21],17,21,[.25,0,0])
    }
    box(q,[0,0,s*7],[34,6.3,10],.52,.47)
    for(let i=0;i<6;i++)box(q,[i*5.3-13,3.6,s*7],[4.86,2.2,9],i%2?.66:.94)
    for(const k of sym)tube(q,[1,-2,s*(6+k*5.5)],28,2.2,.87,2.2,18)
  }
  girder(g,22,-1,0,57,4,7,12,.53)
  for(let i=0;i<4;i++){
    const x=42+i*2.5,h=4+i*.6
    frame(group(g,[x,-1,0]),h,5+i*.54,.79)
    for(const s of sym){
      box(g,[x,-1+s*(h+2)*.5,0],[1.13,h-1,2.2],i===3?copper:.69)
      beam(g,[x,-1+s*1.8,3.2],[x,-1+s*h,2.6],.58,.95)
    }
  }
  box(g,[-10,1,0],[24,9,24],.66,.85)
  box(g,[-11,0,0],[21,7,25],.22,.46)
  hub(group(g,[-14,10,0],[0,0,pi/2]),0,29,4,6)
  for(const s of sym){
    box(g,[-14,14,s*6],[8,18,4],.84,.34)
    box(g,[-14,20,s*6],[8.34,3,4.1],.18)
    mast(g,[-14,22,s*6],s>0?11:6)
    beam(g,[-14,20,s*7],[-35,4,s*16],.83,.94)
    beam(g,[-14,20,s*7],[6,4,s*10],.74,.82)
  }
  shuttle(g,-47,3.2,-4.4)
}

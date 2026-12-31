// Fabrication primitives for the small-scale studies. The longitudinal axis is X.
import * as T from 'three'
import {box,circle,finish,group,hoop,pi,polar,rod,sector,span,sym,tau,tube,V} from '../form.js'
export {box,circle,group,hoop,pi,polar,rod,sector,span,sym,tau,tube,V}
export {slab} from '../form.js'
export const foil=.075, copper=.309,glass=.089,amber=.272
export const root=()=>new T.Group()
export function flatten(g,keepOrigin=false){
  // The gallery centers each object. When assembling different objects we
  // instead need the original cable axes and the rails' center of curvature.
  const center=keepOrigin&&new T.Box3().setFromObject(g,true).getCenter(new T.Vector3())
  const mesh=finish(g)
  if(center)mesh.geometry.translate(...center.toArray())
  const a=mesh.geometry.attributes.color.array
  for(let i=0;i<a.length;i+=3){
    const v=a[i]
    if(v===Math.round(225*copper)){a[i]=173;a[i+1]=93;a[i+2]=37}
    else if(v===Math.round(225*foil)){a[i]=12;a[i+1]=20;a[i+2]=27}
    else if(v===Math.round(225*glass)){a[i]=8;a[i+1]=21;a[i+2]=31}
    else if(v===Math.round(225*amber)){a[i]=239;a[i+1]=157;a[i+2]=62}
    else if(v<130){a[i]=v*.81;a[i+1]=v*.93}
    else{a[i+1]=v*.98;a[i+2]=v*.94}
  }
  return mesh
}
export function beam(g,a,b,w,t=.85,h=w){
  const start=V(...a),end=V(...b),axis=end.clone().sub(start)
  const length=axis.length()
  if(length<.0001)return
  const q=new T.Quaternion().setFromUnitVectors(V(1,0,0),axis.normalize())
  return box(g,start.lerp(end,.5).toArray(),[length,h,w],t,0,q)
}
// Open four-chord box truss with alternating Warren diagonals.
export function girder(g,x,y,z,length,height,width,n,t=.37,tone=.74){
  const p=group(g,[x-length/2,y,z])
  const dx=length/n
  for(const s of sym){
    for(const k of sym)box(p,[length/2,s*height/2,k*width/2],[length,t,t],tone)
    for(let i=0;i<=n;i++){
      const x=i*dx,a=(i%2?1:-1)*s
      box(p,[x,0,s*width/2],[t*.72,height,t*.72],tone*.83)
      box(p,[x,s*height/2,0],[t*.7,t*.7,width],tone*.83)
      if(i===n)continue
      beam(p,[x,a*height/2,s*width/2],[x+dx,-a*height/2,s*width/2],t*.65,tone)
      beam(p,[x,s*height/2,a*width/2],[x+dx,s*height/2,-a*width/2],t*.55,tone*.8)
    }
  }
  return p
}
// Service spine with pressure drums and a recessed terminal on either end.
export function hub(g,x,L,r,n=6){
  const b=group(g,[x,0,0])
  tube(b,[0,0,0],L,.78*r,.14,.78*r,24)
  span(n,(i,u)=>{
    const w=L/n,h=(i-(n-1)*.5)*w,R=r*(1-.115*(i%3))
    tube(b,[h,0,0],w*.87,R,i%2?.55:.88,R,24)
    tube(b,[h-w*.31,0,0],w*.09,R*1.04,i===1?copper:.41,R*1.04,24)
  })
  circle(8,(a,i)=>{
    box(b,polar(0,r*.965,a),[L*(i%2?.64:.94),r*.15,r*(i%2?.22:.12)],i%2?.64:.94,0,[a,0,0])
  })
  for(const s of sym){
    tube(b,[s*L*.49,0,0],r*.24,r*.88,.67,r*.88,24)
    tube(b,[s*(L*.49+r*.13),0,0],r*.09,r*.56,foil,r*.56,24)
    hoop(b,[s*(L*.49+r*.19),0,0],r*.54,r*.052,.91,28)
    hoop(b,[s*(L*.49+r*.19),0,0],r*.34,r*.041,copper,24)
  }
  return b
}
// A sealed, framed radiator. Local X along the length, Z across it.
export function wing(g,p,L,W,rot=[0,0,0],n=8){
  const panel=group(g,p,rot)
  box(panel,[0,0,0],[L,.32,W],foil)
  for(const s of sym){
    box(panel,[0,0,s*W*.5],[L,.6,.36],.68)
    box(panel,[s*L*.5,0,0],[.48,.6,W],.84)
    box(panel,[0,s*.22,0],[L,.26,.35],.43)
  }
  span(n-1,i=>box(panel,[-L*.5+L/n*(i+1),0,0],[i%2?.13:.26,.46,W],i%2?.31+.05:.56))
  return panel
}
export function annulus(g,x,r,w,h,tone=.55){
  for(const a of [0,pi])sector(g,x,r-w*.5,r+w*.5,a,a+pi,h,tone,0,56)
}
export function belt(g,x,r,w,h,n=40,detail=true){
  annulus(g,x,r,w*.8,h*.82,.125)
  const step=tau/n
  circle(n,(a,i)=>{
    const e=a+step*.477,b=a-step*.477
    sector(g,x,r-.5*w,r+w*(i%5===0?.58:.5),b,e,h*(i%5===0?1.1:1),[.71,.93,.78,.98,.81][i%5],0,4)
    if(!detail)return
    for(const s of sym){
      sector(g,x+s*h*.31,r+w*.482,r+w*.53,b,e,h*.12,.18,0,4)
      box(g,polar(x+s*h*.525,r,a),[h*.094,w*.48,r*step*.67],i%6===1?copper:.45,0,[a,0,0])
    }
    box(g,polar(x,r+w*.54,a),[h*.37,w*.15,r*step*.68],i%6===0?.36:.89,0,[a,0,0])
  })
  for(const s of sym)hoop(g,[x+s*h*.456,0,0],r+w*.45,.19,.85,112)
}
export function mast(g,p,len,r=.32){
  const q=group(g,p)
  rod(q,[0,0,0],[0,len,0],r,r*.34,.83,8)
  for(const t of [.11,.16,.57,.85])rod(q,[0,len*t,0],[0,len*t+.23,0],r*1.7,r*1.7,t>.7?copper:.48,12)
}

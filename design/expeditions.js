// Shared geometry. The selection tool renders clay while the flight renderer
// assigns physical finishes, merges by material and adds operational hardware.
import {pi,sym,polar,lerp,span,circle,group,box,orb,rod,tube,hoop,pipe,slab,skin,nozzle,ribs} from './form.js'
const zero=[0,0,0]

// 05 / Membrane petals hung from a compression spar. Adjacent vanes are clocked apart.
export function sail(root,[l,w,h,g,s,n,j,d]){
  const count=4+Math.round(n*2),R=54+w*14,tip=-9+l*24,offset=.62+s*.29
  const hub=group(root)
  tube(hub,[1,0,0],39,1.1,.71,1.68,12)
  tube(hub,[11,0,0],10,3.1,1,2.6,12)
  tube(hub,[19,0,0],6.3,2.89,.97,1.1,12)
  hoop(hub,[14,0,0],2.99,.28)
  tube(hub,[1,0,0],4.3,5.88,.84,5.11,16)
  ribs(hub,1,5.63,16,4.58,.93)
  nozzle(hub,[-18,0,0],2.2)
  const rig=group(root)
  circle(count,(a,i)=>{
    const p=group(rig,[0,0,0],[a,0,0])
    const length=R*(1+(i%2?1:-1)*j*.34)
    const half=Math.min(1.09,pi/count*.88)*(.94-.26*g)
    const sideWidth=length*.55*Math.tan(half)
    const start=4.98+3*g
    const peak=offset*length
    const lift=5+4*h
    const point=(v,u)=>{
      const t=v<=offset?v/offset:(1-v)/(1-offset)
      const width=Math.max(.003,t*sideWidth)
      const y=lerp(start,length,v)
      const x=tip*v+lift*Math.sin(pi*v)*(.8+.22*Math.cos(u*pi))+(u*4.4+Math.abs(u)*3.84)*t
      return [x,y,u*width]
    }
    for(const f of sym){
      const halfPane=(v,b)=>{
        const p=point(v,b*f)
        p[0]+=Math.sin(b*pi*5)**2*.28*Math.sin(v*pi)
        return p
      }
      for(const [a,b] of [[0,offset],[offset,1]]){
        skin(p,(v,u)=>halfPane(lerp(a,b,v),u),10,26,f===1?1.04:.93).userData.surface='film'
        pipe(p,Array.from({length:9},(_,m)=>point(lerp(a,b,m/8),f)),.28,.97)
      }
      span(4+Math.round(2*d),(k,r)=>{
        const v=.2+.69*r
        pipe(p,Array.from({length:9},(_,m)=>point(v,f*m/8)),.078,.68)
      })
      rod(p,[18,0,0],point(offset,f),.083,.065,.92,5)
      rod(p,[-16,0,0],point(offset,f),.068,.067,.78,5)
      orb(p,point(offset,f),.55,.94,12)
    }
    pipe(p,Array.from({length:17},(_,m)=>point(m/16,0)),.47,.93)
    rod(p,[.5,4,0],point(.26,0),1.22,.46,.87,8)
    rod(p,[14,0,0],point(1,0),.072,.094,.76,6)
    rod(p,[-13,0,0],point(1,0),.07,.07,.81,6)
    box(p,[tip,length,0],[1.72,2.23,.83],1,.14)
  },pi/4+.08)
  return rig
}

// 08 / Standoff between a drop-tank cluster, the crew and a high power reactor.
export function truss(root,[l,w,h,g,s,n,j,d]){
  const rows=2+Math.round(g),count=4+Math.round(2*n)
  const radius=13.8+w*7.45,reach=Math.max(29+l*17,rows*5.1+1)
  const aft=-reach-14,x=reach+9
  const front=group(root,[x,0,0])
  tube(front,[-5,0,0],14,5.81,.75,5.32,24)
  tube(front,[2.7,0,0],2.8,5.45,.96,6.34,20)
  tube(front,[5.1,0,0],2.75,radius*.69,.9,radius,40)
  tube(front,[7.7,0,0],2.32,radius,.99,radius*.87,40)
  tube(front,[9.37,0,0],1.42,radius*.84,1.03,radius*.51,40)
  hoop(front,[8.78,0,0],radius*.81,.26,.47,80)
  tube(front,[10.56,0,0],1.6,3.9,.88,3.5,16)
  tube(front,[11.65,0,0],.88,2.5,.51,2.52,24)
  hoop(front,[12.16,0,0],2.27,.3,.96)
  circle(18,a=>box(front,polar(8.7,radius*.69,a),[1.1,radius*.44,.21],.88,0,[a,0,0]))
  ribs(front,-4.5,5.74,14,14,1.23)
  circle(5,a=>{
    const p=polar(0,7.62,a)
    tube(front,p,8.53,1.66,1)
    orb(front,polar(-4.32,7.62,a),1.67,.84,16)
    rod(front,polar(-10,5.18,a),polar(-4,7.64,a),.36,.36,.68)
  })
  tube(root,[0,0,0],reach*2+6,1.16,.57,1.16,10)
  const cells=Math.ceil(reach/3.3)
  circle(4,a=>{
    rod(root,polar(-reach,3.74,a),polar(reach,3.74,a),.39,.29)
    span(cells,(i,t)=>{
      const X=lerp(-reach,reach,i/cells),Y=X+2*reach/cells
      const u=a+pi/2
      rod(root,polar(X,3.74,a),polar(X,3.74,u),.19,.19,.8,6)
      rod(root,polar(X,3.74,i%2?a:u),polar(Y,3.74,i%2?u:a),.24,.24,.87,6)
    })
  },pi/4)
  span(rows,(i,t)=>{
    const X=-reach+4.36+i*9.61
    tube(root,[X,0,0],1.3,5.93,.84,5.93,16)
    circle(count,(a,k)=>{
      const r=4.52+.96*h
      const y=8.56+Math.max(0,h)*2.34
      orb(root,polar(X,y,a),[4.6,r,r],.99,24)
      hoop(root,polar(X,y,a),r+.018,.119,.69,36)
      rod(root,polar(X,2.5,a),polar(X,y,a),1.23,1.13,.72)
      rod(root,polar(X-4,y,a),polar(X-4.61,y,a),.93,.62,.76)
    },.12+j*i*.6)
  })
  if(w>.48||s<-.51||j>.52){
    // A pair of end-mass pods on a long tension arm.
    const boom=group(root,[reach-5,0,0],[.5*s,0,0])
    const span=28+w*9
    for(const f of sym){
      box(boom,[0,f*span*.5,0],[2.84,span,2.34],.83,.31)
      rod(boom,[-12,0,0],[0,f*span,0],.24,.19,.91)
      rod(boom,[6,0,0],[0,f*span,0],.26,.23,.91)
      const pod=group(boom,[0,span*f,0])
      tube(pod,zero,15.83,3.75,1,3.75,12)
      for(const x of [-7.42,7.42]){
        hoop(pod,[x,0,0],3.65,.33,.72,24)
        orb(pod,[x,0,0],[2.41,3.52,3.52],.96,20)
      }
    }
  }
  const drive=group(root,[aft,0,0])
  tube(drive,[7,0,0],14,5.5,.76,4.22,16)
  tube(drive,[2,0,0],5,6.77,.99,7.25,20)
  ribs(drive,8,5.18,16,8,.94)
  nozzle(drive,[0,0,0],6.1)
  circle(3+Math.round(d),a=>{
    const panel=group(drive,[0,0,0],[a,0,0])
    panel.userData.radiator=true
    const y=19+10*s+Math.max(0,h)*13
    slab(panel,[[3,5],[15,3],[13,y],[1,y]],.69,zero,.79,.11)
    for(const x of [2.1,13.9])rod(panel,[x,5,0],[x-1,y+1,0],.53,.37)
    span(9,(i,t)=>box(panel,[7.61,6+t*(y-6),0],[12.32,.68,.99],1))
  },.5)
}

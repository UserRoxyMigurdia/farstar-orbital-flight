// A02 study. The rim, load path and propulsion layout change independently.
// Distances in metres. A complete assembly is static at the instant shown.
import {pi,tau,sym,polar,span,circle,group,box,orb,rod,tube,hoop,slab,sector,skin,loft,chamfer,vent,nozzle,ribs} from './form.js'

export const studies=[
  ['薄晕','张索单环','四对斜拉索分担长轴的推力载荷。细长的前探杆伸出居住环，尾部留给推进段。',[.91,.35,-.78]],
  ['重垣','八边防护环','八个独立舱段夹在内外两道承力框之间。中心对接井贯穿舰身，推进器成对埋在后框。',[1,.48,-.6]],
  ['双汐','双轮长轴','两座居住环隔着一段桁架，设计上可相向旋转以抵消角动量。前环较窄，后环靠近动力段。',[.67,.46,-1]],
  ['开弦','开口泊架','固定弧梁的开口留给侧向进出的艇只。主舱贴住内弧，推进舱分设于弧背和两端。',[1,.38,-.63]],
  ['天仪','正交环架','三道不同半径的环架包围球形压力舱。相邻框架由正交耳轴衔接，舱内设备可独立定向。',[1,.91,.29]],
  ['三梭','三体推进环','三条纵向动力艇沿环周等距布置。舰心完全留空，弧段两侧的斜撑把轴向推力传给外环。',[.78,.48,-.96]],
  ['空港','贯通式筒坞','前后两道环框通过斜撑连接成中空船坞。外侧承载可拆卸货舱，内壁留出贯通的进出航道。',[.96,.47,-.8]],
  ['扁舟','扁环双弦','扁平的固定外框围住低矮的楔形主舱。两侧引擎贴近长轴端点，后掠的内弦连接舱段。',[1,.69,-.45]],
  ['曜冠','涡形散热阵','十二片弧形散热板从中央热交换器向环缘展开。板间留缝，以减轻相邻板之间的辐射遮挡。',[1,.24,-.51]],
  ['渡桥','偏置纵贯舰','居住环悬于主船体上方，货运通道沿下方长梁穿行。尾部另设两台高位推进器，用于配平推力。',[.84,.44,-.98]]
]

// Panelised pressure ring, with a recessed circumferential expansion joint.
function rim(g,x,R,w,b,n=16,phase=0){
  const r=R-w,da=tau/n
  sector(g,x,r+.21,R-.23,0,tau,b*.91,.52)
  circle(n,(a,i)=>{
    const start=a+.008,end=a+da-.008
    for(const s of sym){
      sector(g,x+s*b*.278,r,R,start,end,b*.43,i%4===0?.92:1,.085)
      sector(g,x+s*b*.5,r+.21,r+.57,start+.008,end-.008,.19,.84)
    }
    const h=group(g,[x,0,0],[a+da/2,0,0])
    if(i%2===0){
      box(h,[0,R+.03,0],[b*1.05,.43,w*.34],.93,.08)
      box(h,[b*.5,R-w*.44,0],[.38,w*.61,w*.27],.78,.07)
    }else vent(h,[0,R,0],b*.7,Math.min(3,R*da*.35),6)
  },phase)
}
function spindle(g,l,r){
  const c=group(g)
  c.scale.set(l/42,r/4,r/4)
  tube(c,[-3,0,0],24,4,.84,3.9,16)
  tube(c,[12,0,0],7,4,1,2.83)
  tube(c,[17.3,0,0],3.8,2.86,.95,1.9)
  tube(c,[19.55,0,0],1.2,1.87,.55,1.82)
  ribs(c,-5,3.97,12,17,.7)
  for(const x of [-14,-9,6,8])hoop(c,[x,0,0],4,.26,.98)
  nozzle(c,[-14.91,0,0],3.62)
}
function gimbal(g,a,r,R,b,x=0){
  const strut=group(g,[x,0,0],[a,0,0])
  box(strut,[0,(r+R)/2,0],[b,R-r,1.34],.78,.16)
  for(const s of sym)box(strut,[0,(r+R)/2,s*.85],[b+.3,R-r,.29],1,.065)
  for(const y of [r,R])box(strut,[0,y,0],[b+1.1,1.7,3.36],.96,.22)
}

// 01. A slender tension wheel. The tips of the stays meet in pairs.
function thread(g,[l,w,h,p,s,n,j,d]){
  const R=34+6*w,W=3.4-1.26*p,b=4.2+h*1.8
  const x=-4+6*s
  rim(g,x,R,W,b,16+4*Math.round(n))
  spindle(g,45+l*13,3.6+h)
  const tip=40+l*14,base=20.15*(45+l*13)/42
  rod(g,[base-.5,0,0],[tip,0,0],1.57,.29,1,16)
  tube(g,[tip+1.6+d,0,0],4+2*d,.12,.76)
  circle(4,a=>{
    const strut=group(g,[x,0,0],[a,0,0])
    const r=R-W
    slab(strut,[[-1.9,2],[2.5,2],[1.25,r],[-.98,r]],.68,undefined,.91,.1)
    box(strut,[0,r,0],[b+1.38,1.78,2.7],.9,.24)
    for(const k of sym){
      const corner=polar(x,R-W*.46,a+.48*k)
      rod(g,polar(base*.74,1.8,a),corner,.102,.081,.86,6)
      rod(g,polar(-(45+l*13)*.3,2.34,a),corner,.094,.066,.78,6)
      box(g,corner,[b+.67,1.43,1.6],.96,.08,[a+.48*k,0,0])
    }
  },.12+j*.52)
}

// 02. A faceted hard shell. Each wedge is cut on the two mitre planes.
function citadel(g,[l,w,h,p,s,n,j,d]){
  const N=8+Math.round(n)*2,R=33+4*w,W=12+3*h-2*p,L=17+7*l
  const hhalf=pi/N,t=Math.tan(hhalf)
  const body=group(g,[0,0,0],[j*.25,0,0])
  const ring=(q,r,y,x,b,tone,cut=.1)=>{
    slab(q,[[-r*t+cut,r],[r*t-cut,r],[y*t-cut,y],[-y*t+cut,y]],b,[x,0,0],tone,cut*.57,[0,pi/2,0])
  }
  circle(N,(a,i)=>{
    const q=group(body,[0,0,0],[a,0,0]),r=R-W
    ring(q,r+.54,R-.57,0,L,.44,0)
    ring(q,r,R,-L*.18,L*.71,.93,.24)
    ring(q,r,R,L*.38,L*.34,1,.32)
    ring(q,r+.96,R-1.38,L*.55+.61,1.65,.88,.62)
    const face=group(q,[L*.55+1.45,R-W*.48,0],[0,0,-pi/2])
    vent(face,[0,0,0],W*.53,Math.min(7,r*t*1.43),9)
    for(const k of sym)box(q,[0,R,k*R*t*.72],[L*.96,.69,.73],.82,.12)
    if(i%2===0){
      gimbal(q,0,7.4,r,5+s)
      nozzle(q,[-.5*L,r+W*.5,0],W*.315)
    }else box(q,[-.35*L,R,0],[4.64,1.4,4.76],1,.23)
  })
  for(const [x,r,R,b,c] of [[0,4.33,8.4,L*.81,.87],[L*.39,5.85,8.87,2,1],[-L*.39,5.14,8.69,1.6,.8],[L*.44,4.3,5.53,2.3+d,.92]])
    sector(body,x,r,R,0,tau,b,c)
  ribs(body,0,8.33,N*2,L*.68,.78)
}

// 03. Two independent wheels with a triangulated axial service passage.
function twins(g,[l,w,h,p,s,n,j,d]){
  const reach=18+l*6,R=29+w*6,thick=5+h*1.74
  tube(g,[0,0,0],reach*2+8,1.74,.55)
  circle(4,a=>{
    const cells=6+Math.round(n*2)
    rod(g,polar(-reach,3.5,a),polar(reach,3.5,a),.31)
    span(cells,(i)=>{
      const x=-reach+2*reach*i/cells,b=a+pi/2
      rod(g,polar(x,3.5,i%2?a:b),polar(x+2*reach/cells,3.5,i%2?b:a),.24,.24,.92)
    })
  })
  for(const k of sym){
    const q=group(g,[reach*k,0,0],[(k>0?.34:0)+j*k*.42,0,0])
    const r=R*(k>0?.85+.13*s:1),W=5.22-p*1.6
    rim(q,0,r,W,thick-k,12)
    tube(q,[0,0,0],thick+4,5.44,.87,5.44,16)
    for(const m of sym)hoop(q,[m*thick*.64,0,0],5.31,.46)
    circle(3,a=>{
      gimbal(q,a,4,r-W,2.84)
      for(const f of sym)rod(q,polar(k*3,4,a),polar(0,r-W+.68,a+.67*f),.19,.24,.78)
    })
    if(k<0)nozzle(q,[-4,0,0],4.9)
    else{
      tube(q,[7,0,0],7.1,5.16,1,2.45)
      tube(q,[11.5,0,0],2.3,2.52,.72)
      ribs(q,5,4.9,12,2.68+d,.8)
    }
  }
}

// 04. Open berthing arc. End pods flank the side entrance.
function cleft(g,[l,w,h,p,s,n,j,d]){
  const q=group(g,[0,0,0],[pi*.5+.2*j,0,0])
  const R=34+5*w,r=R-8-2*h,u=.7+.35*p,b=10+3*l
  sector(q,0,r+.66,R-.52,u,tau-u,b,.58)
  const N=13+Math.round(n*4),da=(tau-2*u)/N
  span(N,i=>{
    const a=u+i*da
    sector(q,0,r,R,a+.014,a+da-.014,b+.48,.99,.17)
    for(const k of sym)sector(q,k*(b*.5+.31),r+1.38,R-1.12,a+.036,a+da-.036,.78,.88,.096)
  })
  for(const a of [u,tau-u,pi]){
    const h=group(q,polar(0,(R+r)/2,a),[a,0,0])
    const x=(a===pi?18:25)+s*7
    chamfer(h,[[-12,3.2,3.5],[-8,5.11,4.86],[6,4.74,4.71],[x-4,2.43,2.83,-2],[x,1.06,2,-2]])
    vent(h,[1,5,0],7,4,9)
    nozzle(h,[-11.3,0,0],3.17)
    box(h,[x-3,-2,0],[8+2*d,.62,1.88],.73,.11)
  }
  const hub=group(q,[0,-r+4,0])
  spindle(hub,37+12*l,6)
  for(const k of sym)gimbal(q,pi+k*.52,r-2,r+2,6)
}

function armillary(g,[l,w,h,p,s,n,j,d]){
  const R=35+5*w,step=7.1+.82*h
  const outer=group(g,undefined,[.37+.42*j,0,0])
  const middle=group(outer,undefined,[0,.97+.35*s,0])
  const inner=group(middle,undefined,[0,0,-1.17])
  rim(outer,0,R,3.96,4.1+1.5*l,12)
  rim(middle,0,R-step,3.83,3.86,10)
  rim(inner,0,R-2*step,3.62,4.36,8)
  for(const k of sym){
    gimbal(outer,k===1?0:pi,R-step-.8,R-3.7,4)
    gimbal(middle,k*pi/2,R-2*step-.81,R-step-3.68,4.6)
    const m=group(outer,[0,0,(R-1.74)*k])
    tube(m,[0,0,0],12,3.41,.96,2.83,16)
    nozzle(m,[-5.77,0,0],2.98)
    ribs(m,0,3,10,9,.88)
  }
  const core=group(inner,undefined,[0,0,0]),r=12.74-2.86*p
  orb(core,[0,0,0],r,1,48)
  for(const k of sym){
    gimbal(core,k===1?0:pi,r-.56,R-2*step-3.4,2.61)
    hoop(core,[k*1.24,0,0],r-.05,.3,.73)
    tube(core,[k*r,0,0],2.6,4.87,.72)
    hoop(core,[k*(r+1.2),0,0],4.51,.49)
  }
  circle(10+2*Math.round(n),a=>box(core,polar(0,r,a),[2.2,.3,2.36+d],.86,.06,[a,0,0]))
}

// 06. Outboard drives carry the full primary thrust, leaving the centre clear.
function outriggers(g,[l,w,h,p,s,n,j,d]){
  const R=27+6*w,r=R-4.52+p*1.5
  rim(g,-4,R,R-r,6+1.9*h,15)
  const N=3+Math.round(n)
  circle(N,a=>{
    const root=group(g,undefined,[a,0,0])
    const q=group(root,[0,R-1,0])
    const f=36+l*13,b=-23+s*9
    loft(q,[[b,4.42,4.5],[b+5,6,5.82],[-6,6.49,6.12],[7,5,5.3],[f*.67,3.5,3.62,1.3],[f,1.2,1.27,3]])
    chamfer(q,[[b+3,1.53,2.8,5.2],[3,1.34,2.65,5.37],[f*.6,.7,1.36,4.62]],.86)
    nozzle(q,[b+.43,0,0],4.25)
    for(const k of sym){
      const corner=polar(-4,R-2,.54*k)
      rod(root,[f*.53,R,0],corner,.34,.42,.81,8)
      rod(root,[b+3,R-1,0],corner,.43,.37,.86,8)
      box(root,corner,[8,5,2.32],1,.22,[k*.54,0,0])
      box(q,[-10,0,k*5.76],[11.26,1.12,.8],.73,.1)
    }
    vent(q,[-6,6.72,0],7+1.8*d,3.2,9)
    rod(q,[f-1,3,0],[f+3.1,3,0],.41,.27,.88)
  },j*.43)
}

// 07. A full-bore transit bay, with removable cargo racks between diagonal braces.
function barrel(g,[l,w,h,p,s,n,j,d]){
  const R=31+6*w,b=16+6*l,W=6-2*p,N=12+2*Math.round(n*2),da=tau/N
  const r=R-W
  for(const k of sym)rim(g,k*b,R,W,5+h,N,0)
  circle(N,(a,i)=>{
    const q=group(g,undefined,[a,0,0])
    for(const y of [r+.52,R-1.24])box(q,[0,y,0],[b*2,1.48,1.47],.9,.14)
    for(const k of sym)rod(q,[-k*b,r+1,0],polar(k*b,r+1,da),.56,.49,.83,8)
    const pod=group(q,[0,0,0],[da/2,0,0])
    if(i%3!==2){
      const y=R+.2+(i%2?1:-1)*j
      box(pod,[0,y,0],[b*1.63,5.48,da*R*.71],.93,.51)
      for(const k of sym){
        box(pod,[k*b*.58,y,0],[1.18,6.06,da*R*.75],.79,.14)
        box(pod,[k*b*.74,y-1,0],[b*.38,3.31,da*R*.51],.77,.28)
      }
      vent(pod,[s*b*.31,y+2.76,0],b*.74,da*R*.48,10+Math.round(d*3))
    }else nozzle(pod,[-b-1,r+W*.5,0],3.16)
    box(q,[b,r-.47,0],[4.66,1.42,1.63],.84,.15)
  })
}

// 08. A non-rotating flattened ring attached to the centrebody on two swept spars.
function skiff(g,[l,w,h,p,s,n,j,d]){
  const R=40+7*w,b=17+h*5,r=R-6+p*2,x=8*s
  const ellipse=group(g,[x,0,0])
  ellipse.scale.set(1,b/R,1)
  rim(ellipse,0,R,R-r,10+3*h,20+4*Math.round(n))
  const front=37+l*12
  loft(g,[[-18,3,6],[-9,5,10],[4,5,9.34],[front*.61,3.21,6.2],[front,.42,1.6,-1]])
  loft(g,[[-11,1.7,3.5,4],[5,2.6,4.1,4],[front*.62,.6,2.66,3]],.86)
  for(const k of sym){
    nozzle(g,[-17,0,k*3.12],2.47)
    const q=group(g,[x,0,k*(R-3)])
    const a=-20+j*5*k
    chamfer(q,[[a,2.9,3.41],[a+6,4.14,4.84],[4,3.16,4.33],[15,.96,1.55]],.96)
    nozzle(q,[a+.4,0,0],3.06)
    vent(q,[-8,3.94,0],6+2*d,3.5,7)
    for(const v of sym){
      const brace=group(g,undefined,[v*.1*k,0,0])
      const edge=k*(R-4)
      slab(brace,[[-10,4*k],[11,4*k],[x+2,edge],[x-5,edge]],1.33,[0,-v*2.1,0],v===1?.82:1,.16,[pi/2,0,0])
    }
  }
}

// 09. Swept, tapered heat fins rooted in the central manifold.
function corona(g,[l,w,h,p,s,n,j,d]){
  const R=35+5*w,N=12+Math.round(n*4),da=tau/N
  rim(g,0,R,3.1+h,4.86+h,N)
  spindle(g,35+l*14,6.84-p*2)
  const r=5.68-1.92*p,curve=.94+s*.72
  circle(N,a=>{
    const q=group(g,undefined,[a,0,0])
    const point=(u,v,k=0)=>{
      const x=4.68*(1-u)+Math.sin(u*pi)*(2.8+(v-.5)*5+j*2)+k
      const t=curve*(u**1.7)+v*da*(.42+.46*Math.sin(pi*u)-.14*p)
      return polar(x,r+(R-2.21-r)*u,t)
    }
    skin(q,(u,v)=>point(u,v),30,6,1)
    for(const v of [0,1]){
      const path=Array.from({length:19},(_,i)=>point(i/18,v))
      for(let k=0;k<18;k++)rod(q,path[k],path[k+1],.21,.21,.8,5)
    }
    span(6+Math.round(d*2),(_,t)=>{
      const u=.26+t*.65
      rod(q,point(u,0),point(u,1),.086,.086,.68,6)
    })
    box(q,[0,R-1,0],[6.6,3.14,2.56],.91,.23)
  })
}

// 10. A large overhead fixed transfer frame on a tangential keelline.
function bridge(g,[l,w,h,p,s,n,j,d]){
  const R=27+6*w,W=6.4-2*p,b=11+3*h,F=46+14*l
  const hub=group(g,[s*9,R-1,0])
  rim(hub,0,R,W,b,16+4*Math.round(n))
  for(const k of sym){
    const q=group(hub,polar(0,R-3,k*1.27),[k*1.27,0,0])
    chamfer(q,[[-15,3.4,3.18],[-9,4.16,4.31],[8,4.32,4.21],[12,2.27,3.27]],.96)
    nozzle(q,[-14.32,0,0],3.47)
    box(q,[0,4.15,0],[11.52,.72,3.6],.8,.14)
    for(const x of [-24,20]){
      rod(g,[x,2,k*4],polar(s*9,R-2,k*2.47).map((v,i)=>i===1?v+R-1:v),.58,.47,.77)
    }
  }
  chamfer(g,[[-36,4.5,7],[-28,6.77,8.74,-.62],[3,6.57,8.42,-.57],[F*.73,4.3,6.17,1],[F,1.6,3.1,2]])
  loft(g,[[12,1.31,5,5],[22,2.45,5.1,5],[F*.89,.41,2.93,3.94]],.92)
  for(const k of sym){
    nozzle(g,[-35.2,0,k*3.74],3.28)
    span(5,(i,t)=>box(g,[-24+t*43,-1,k*8.2],[7.34,6.36,2.73+k*j],i%2?.83:1,.48))
  }
  vent(g,[-20,6.1,0],9+2*d,8,11)
}
export const haloBuilders=[thread,citadel,twins,cleft,armillary,outriggers,barrel,skiff,corona,bridge]

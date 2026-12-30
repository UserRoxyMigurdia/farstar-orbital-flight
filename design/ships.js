import {sail,truss} from './expeditions.js'
import {haloBuilders} from './halo.js'
import {Group} from 'three'
import {pi,tau,V,sym,polar,lerp,span,circle,group,box,orb,rod,tube,hoop,pipe,slab,deck,sector,skin,loft,chamfer,vent,nozzle,ribs,finish} from './form.js'

// 01 / Two independent load paths carry the engine clusters. The slot opens forward.
function forks(root,[l,w,h,g,s,n,j,d]){
  const gap=5.1+g*3.35, L=54+l*21, beam=8+w*3.1
  const height=1+h*.45,flare=s*7
  const body=group(root)
  body.scale.y=height
  chamfer(body,[[-36,2.8,10],[-29,4.4,gap+beam],[-16,3.9,gap+beam],[-9,2.6,8],[1,1.5,4],[7,.61,1.7]],.76)
  loft(body,[[-29,3,5,3],[-19,4.1,5.7,3],[-11,3.1,4.8,3],[.2,.49,2.35,1.87]],.99)
  chamfer(body,[[-16,1,3.9,5.4],[-11,.9,3.9,5.21],[-4,.22,2.77,3.89]],.39)
  deck(body,[[-23,-1],[-24,1],[-13,1.35],[-6,.5],[-6,-.5]],.44,[0,6.9,0],1,.08)
  vent(body,[-27,5.92,0],5,4.1,7)
  for(const side of sym){
    const arm=group(body,[0,0,0])
    arm.scale.z=side
    const c=gap+beam*.84, aft=-36-(side>0?1:0)*Math.max(0,j)*10
    const nose=L+side*13*Math.min(0,j)
    const wing=1+Math.max(0,s)*.51
    const z=Math.max(1.4,gap+Math.max(-2.2,flare))
    const frames=[
      [aft,3,beam*.79,-.9,c+1],[-27,4.5,beam*1.03,0,c+1],[-18,5.9,beam*1.28,.2,c+1.3],
      [-5,4.25,beam*1.11,.1,c+.25],[7,3.61,beam*.8,0,c-.65],[nose*.69,1.9,beam*.41,-.61,lerp(c,z,.68)],[nose,.31,.81,-1.35,z]
    ]
    loft(arm,frames,.74)
    // White upper chine is inset over a dark structural recess.
    chamfer(arm,[[-30,1.1,beam*.65,3.44,c],[-21,2.04,beam*1.09,4.47,c+.43],
      [-5,1.56,beam*.94,3.35,c],[1,1,beam*.79,3.2,c-.54]],1.04)
    loft(arm,[[1.42,1.32,beam*.79,2.62,c-.5],[12,1.21,beam*.71,2.14,c-1.05],
      [nose*.73,.71,beam*.36,.63,lerp(c,z,.73)],[nose+.38,.16,.67,-1.16,z]],1.05)
    loft(arm,[[-21,2,beam*.43,1,c+beam*.98],[-10,2.99,beam*.36,.32,c+beam*1.01],
      [14,1.2,.67,-.93,c+beam*.64]],.9)
    deck(arm,[[-25,c+3],[2,c+beam-1],[-14,c+beam*1.42],[-30,c+beam*1.57*wing]],1.42,[0,0,0],.92,.13)
    if(g>.52){
      deck(arm,[[9,c+1],[16,c+2],[nose*.84,c+beam*2.05],[nose*.67,c+beam*1.9]],.87,[0,-1,0])
      rod(arm,[9,-.4,c+1],[nose*.73,-1,c+beam*1.99],.71,.19)
    }
    box(arm,[-19,6.62,c+2],[10.7,.84,1.06],1,.14)
    vent(arm,[-16.5,6.39,c-2],6.7,beam*.65,7+Math.round(d*3))
    for(const y of [0,-2.9])rod(arm,[-9,y,gap],[nose*.68,-1.31,z-.8],.33,.16,.64)
    for(const i of [-1,1])nozzle(arm,[aft,-.85,c+1+i*.335*beam],Math.min(2.5,beam*.29))
    const k=1+Math.round(1+n)
    span(k,(i,u)=>{
      const back=-28+i*2.2,top=10.9+(k-i)*1.9+3*h
      slab(arm,[[back,2],[back-4,top],[back-.4,top],[back+16,2.7]],.76,[0,0,c+2+i*2],.94,.13,[.34+u*.25,0,0])
    })
    span(4,(i,u)=>box(arm,[-25+u*14,-1.9,gap*.78],[1.16,2.8,3.9],.88,.14))
    if(j>.38)loft(arm,[[-26,2,2,0,c+beam*1.3],[-11,3,3.5,0,c+beam*1.3],[nose*.72,.1,.32,-.85,c+beam*.9]],1)
  }
}

// 02 / The rim is the ship. A slender fixed hub stays on the thrust axis.
function torus(root,[l,w,h,g,s,n,j,d]){
  const R=32+w*7, band=7.3+g*2.9, depth=7.8+h*3.6,L=17+l*8
  const k=10+Math.round(n*4),spokes=4+Math.round(j*2),lean=2+s*7
  root.scale.set(1+.55*l,1-.22*w,1+.38*w)
  const hub=group(root)
  tube(hub,[-L*.45,0,0],L*.94,3.37,.77,4.55,24)
  tube(hub,[L*.37,0,0],L*.93,4.62,1,2.34,24)
  tube(hub,[L*.89,0,0],L*.4,2.45,.96,1.14,20)
  tube(hub,[L*1.08,0,0],.4,1.17,.4)
  hoop(hub,[L*1.09,0,0],1,.17)
  ribs(hub,-L*.51,3.95,12,L*.6,.55)
  circle(4,a=>nozzle(hub,polar(-L*.924,1.97,a),1.61),pi/4)
  for(const x of [-2.1,1.1,4.2])hoop(hub,[x,0,0],4.39,.36,.93)
  for(const f of sym){
    hoop(root,[f*depth*.28,0,0],R-band*.45,.91,.6,128)
    hoop(root,[f*depth*.32,0,0],R-band*.93,.37,1,144)
  }
  circle(k,(a,i)=>{
    const D=tau/k,edge=.017+Math.max(0,d)*.034
    if(g>.55&&i%2)return
    sector(root,0,R-band+.24,R-.37,a+edge*.3,a+D-edge*.3,depth*.7,.69,.11)
    sector(root,0,R-band*.81,R,a+edge,a+D-edge,depth,1.01,.19)
    sector(root,.12,R-band,R-band*.83,a+.027,a+D-.027,depth*.79,.86,.08)
    sector(root,depth*.515,R-band*.67,R-band*.27,a+.046,a+.64*D,.41,1.04,.045)
    sector(root,depth*.51,R-band*.61,R-band*.36,a+.71*D,a+.91*D,.23,.52)
    span(4,(_,t)=>box(root,polar(depth*.5+.187,R-band*.49,a+D*(.73+.15*t)),[.26,band*.28,.23],1,0,[a+D*(.73+.15*t),0,0]))
    const b=group(root,zero,[a,0,0])
    box(b,[-.28,R-band*.55,0],[depth*.94,band*.86,.96],.83,.12)
    if(i%2===0)box(b,[.22,R+.09,0],[depth*.39,2.03,2.91],.95,.19)
  },.1)
  circle(spokes,(a,i)=>{
    const b=group(root,zero,[a,0,0])
    const r=R-band
    for(const side of sym){
      rod(b,[side*2,2.7,0],[side*depth*.3,r+.52,lean*.53],.47,.27,.9)
      rod(b,[-2,3,side*1.5],[0,r+1,side*3.8+lean],.152,.23)
    }
    slab(b,[[-1,3.5],[4,3.7],[2.4,r],[.3,r]],.55,zero,.96,.06,[lean/R,0,0])
    box(b,[0,r+.53,lean*.55],[depth*.9,3.32,3.94],.92,.33)
    if(h>.45)box(b,[0,r-1,lean*.55],[depth*.44,5.5,7.2],.84,.45)
  },.1)
  if(j>.2)hoop(root,[-depth*.58,0,0],R-band*.89,1,.98,120)
  if(l>.59||n>.64||s<-.63){
    const aft=l>.59?-17:-10,secondary=group(root,[aft,0,0],[.13,Math.min(0,s+.5)*1.6,0])
    const outer=R*(l>.59?.91:.69)
    hoop(secondary,[0,0,0],outer-2.6,1.51,.72,96)
    circle(9,a=>sector(secondary,0,outer-4.8,outer,a+.018,a+tau/9-.018,5.8,.94,.12),.11)
    circle(spokes,a=>{
      rod(secondary,[0,0,0],polar(0,outer-3.1,a),1.07,.42,.91,10)
      rod(root,polar(aft,outer-3.1,a),polar(0,R-band*.43,a),.39,.48,.8)
    },.1)
  }
  if(h>.62||j>.64){
    circle(j>.64?3:6,a=>{
      const berth=group(root,zero,[a,0,0])
      box(berth,[0,R+.3,0],[depth+1,5.11,5.3],.8,.37)
      chamfer(berth,[[-13,2.53,3.36,R+4],[-5,4,3.72,R+4],[12,2.64,3.62,R+4],[16,.89,1.27,R+4]],.97)
      nozzle(berth,[-13,R+4,0],2.14)
    },.1)
  }
}

// 03 / A single lifting shell swept around a forward cockpit and buried drives.
function ray(root,[l,w,h,g,s,n,j,d]){
  const B=44+w*13,F=32+l*13,H=5.39+h*2.1
  const sweep=24+s*16,twist=6.6+j*11, taper=.83+g*.38
  const sample=(side,q,u,extra=0)=>{
    const f=Math.abs(q)
    const notch=Math.sin(pi*f)**2
    const serration=5.3*notch*Math.sin(4.7*pi*f)*Math.max(0,n+.04)
    const bow=F*Math.exp(-Math.pow(f*3,1.52))-sweep*Math.pow(f,2.04)+6+serration
    const aft=-20+10*Math.pow(Math.sin(f*pi),1.5)-(sweep-21)*f*f-4.5*Math.exp(-f*f*35)
    const x=lerp(aft,bow,u)
    const camber=twist*Math.pow(f,3.5)-1.9*Math.sin(f*pi)+.7*Math.sin(u*pi)
    const thick=(H*Math.exp(-Math.pow(f*3.55,2))+2.38*(1-f)+.28)*Math.pow(Math.max(0,Math.sin(pi*u)),.54)*Math.pow(1-f*.999,.44*taper)
    return [x+Math.max(0,-s-.2)*f*f*36,camber+side*(thick+extra),q*B*(1+Math.max(0,j-.4)*q*.91)]
  }
  // A continuous inner ply closes all the expansion gaps between the panels.
  skin(root,(u,v)=>sample(1,2*v-1,u),62,102,.73)
  skin(root,(u,v)=>sample(-1,2*v-1,u),56,102,.86)
  for(const side of sym){
    const sections=5+Math.round(d*2)
    for(const t of [1,-1]){
      span(sections,(i,v)=>{
        const left=.174+.8*i/sections,right=left+.8/sections-.007
        skin(root,(u,r)=>{
          const q=lerp(left,right,r),h=.28*Math.sin(pi*r)**.4*Math.sin(pi*u)**.4
          return sample(t,q*side,.07+u*.88,h)
        },28,10,t===1?1.03:.95)
      })
    }
    skin(root,(u,v)=>sample(1,side*v*.169,u,.19*Math.sin(u*pi)**.3),48,16,1.02)
    // Leading edges and split outer tips.
    pipe(root,Array.from({length:29},(_,k)=>sample(1,side*(k/28),.984)),.21,1)
    for(const off of [.03,.082])pipe(root,Array.from({length:20},(_,k)=>sample(1,side*(.15+.76*k/19),off,.04)),.13,.93)
    const drive=group(root,[-16.4,.2,side*B*.155],[.08*side,0,.06])
    chamfer(drive,[[-5,.81,3.02],[-1,1.97,3.44],[6,2.5,3.9],[15,.5,2.16]],.91)
    box(drive,[-5.07,0,0],[.2,1.06,4.7],.21,.05)
    span(8,(i,v)=>box(drive,[-5.22,0,(v-.5)*4.36],[.47,.98,.14],.81))
    const fin=group(root,[-9,1,side*B*.23],[side*(.69+j*.31),0,0])
    const high=6+n*4.7
    slab(fin,[[-9,-1],[-14,high],[-11,high*.98],[9,.3],[10,-1.6]],.66,zero,1,.16)
    pipe(root,Array.from({length:14},(_,k)=>sample(1,side*(.11+.06*k/13),.3+k/48,.09)),.124,.65)
  }
  const bridge=group(root,[F*.38,H+2.16,0],[0,0,-.109])
  orb(bridge,[F*.065,.03,0],[F*.386,1.76,3.92],.42)
  orb(bridge,[-F*.117,.41,0],[F*.418,1.87,3.81],.99)
  orb(bridge,[-F*.011,.49,0],[F*.405,1.55,2.98],1.06)
  for(const f of sym){
    const points=(q,v)=>sample(1,f*q,v,.31)
    for(let i=0;i<4;i++){
      const b=.36+.055*i
      skin(root,(u,v)=>points(.232+u*.174+.002*i,b+v*.029-u*.136),21,4,.56)
    }
    pipe(root,Array.from({length:16},(_,k)=>points(.165+.0014*k,.24+.035*k)),.17,.99)
  }
  if(g>.52||h>.6)for(const side of sym){
    const z=B*.45*side
    const pod=group(root,[-3,.24,z],[0,.03*side,0])
    loft(pod,[[-16,1.36,2.33],[-5,2.63,2.26],[6,1.12,1.71],[15,.09,.13]],.98)
    nozzle(pod,[-16,0,0],1.6)
  }
  const center=group(root,[-9,1,0])
  loft(center,[[-19-9*l,.24,.29,-.9],[-5,3.9,3.4,1],[10,4,4.1,1]],.92)
  if(j>.12)for(const f of sym)loft(center,[[-25*j-15,.14,.16,0,5*f],[-7,1.06,1.26,1,4*f],[2,.5,1,1,3*f]],.99)
}

const zero=[0,0,0]

// 04 / Offset bridge tower. The box keel supports replaceable cargo pallets.
function cargo(root,[l,w,h,g,s,n,j,d]){
  const bays=5+Math.round(l*2),rows=3+Math.round(w),floors=3+Math.round(h)
  const stride=9.2,run=stride*bays,wide=rows*6.9
  root.scale.set(1+.23*l,1+.33*h,1+.42*w)
  const top=floors*3.9,side=wide/2+2.1,stern=-run/2,fore=-stern
  box(root,[0,.8,0],[run+15,3.92,wide*.95],.61,.51)
  for(const f of sym){
    box(root,[1,-2.2,f*side],[run+9,1.24,2.5],.97,.11)
    box(root,[0,top+.7,f*side],[run+4,1.75,2.9],.94,.14)
    for(const y of [2.8,top])rod(root,[stern,y,f*(side+.45)],[fore,y,f*(side+.45)],.29,.29,.78)
  }
  span(bays,(i,t)=>{
    const x=stern+(i+.5)*stride
    if(g>.5&&Math.abs(t-.5)<.29){
      for(const f of sym)rod(root,[x-4,0,f*side],[x+4,top,f*side],.54,.49,.85)
      return
    }
    // Each bank has its own roof and locks, with real air gaps.
    span(rows,(r,u)=>{
      const z=(u-.5)*(rows-1)*6.9
      const layers=floors+(((i+r*2)%5===1&&g<.25)?-1:0)+((r===0&&i<2&&j>.25)?1:0)
      span(layers,(k,v)=>{
        const y=2.39+k*4.35
        box(root,[x,y,z],[8.56,4.04,6.36],.86+.054*((k+r+i)%4),.43).userData.container={x,y,z,i,r,k,layers}
        for(const f of sym)box(root,[x+3.11*f,y,z],[.45,4.41,6.53],.72,.09)
        if(r===0||r===rows-1)box(root,[x,y,z+(r===0?-3.18:3.18)],[4.3,2.35,.21],.82,.1)
      })
      box(root,[x,-3,z],[8.56,4.62,6.45],.85,.38)
    })
    for(const f of sym){
      const z=side*f
      box(root,[x-4.4,top*.47,z],[.9,top+4.9,1.78],1,.12)
      rod(root,[x-4.3,top,z],[x+4.2,-1.9,z],.31,.31,.96,6)
      box(root,[x,top+1.79,z],[4.88,.78,2.22],.96,.12)
    }
  })
  for(const f of sym){
    const aft=group(root,[stern-6,.49*top-1.3,f*wide*.339])
    box(aft,zero,[11,top+6,wide*.56],.9,.74)
    box(aft,[-4.9,.1,0],[2.18,top+5.9,wide*.56+.66],.96,.34)
    box(aft,[-6.1,0,0],[.64,top+3.6,wide*.47],.38,.13)
    span(3,(i,t)=>nozzle(aft,[-6.1,(t-.5)*(top-.21),0],2.39))
    span(8,(i,t)=>box(aft,[-.31,(t-.5)*(top+2),f*(wide*.285)],[7.51,.68,1.18],.97))
    vent(aft,[.81,top*.5+3.02,0],5.8,wide*.35)
    const rail=group(root,[fore+2,top*.4,f*side])
    box(rail,[0,0,0],[5,top+7,3.01],1,.44)
    box(rail,[2.5,0,0],[1,top+1.2,2.04],.66,.16)
    for(const z of [-1,1])tube(rail,[-5,-top*.7-2,z*1.5],11,1.46,.88)
  }
  // Two outboard service lines and an independent pressure manifold.
  if(n>.6||j>.51){
    const dock=group(root,[0,3,side+10])
    for(const x of [stern+2,fore-2])box(dock,[x,0,-5],[4.17,3.67,14.22],.84,.38)
    tube(dock,zero,run,5.61,.96,5.61,16)
    span(6,(i,t)=>hoop(dock,[(t-.5)*run*.9,0,0],5.82,.49,.65,32))
    nozzle(dock,[stern,0,0],4.52)
    orb(dock,[fore,0,0],[4.52,5.59,5.59],.88)
  }
  const rack=group(root,[1,1.7,-side-2.86])
  span(3,(i,t)=>{
    const x=(t-.5)*run*.66
    const a=group(rack,[x,0,0])
    tube(a,zero,run*.274,2.07,.94,2.07,16)
    for(const f of sym){
      orb(a,[f*run*.137,0,0],[.88,2.06,2.06],.7,16)
      hoop(a,[f*run*.096,0,0],2.12,.24,.99,24)
      box(a,[f*run*.096,0,1.85],[.81,4.72,2.94],.89,.22)
    }
  })
  for(const f of sym)box(rack,[f*run*.46,2.01,.86],[.84,5.12,2.79],.86,.16)
  tube(rack,[0,2.85,0],run,.4,.76)
  tube(rack,[0,3.91,0],run,.37,.95)
  const height=top+8+s*6, end=fore+7+g*3, offset=(.64+j*.67)*side
  chamfer(root,[[fore-1,5,side-.5,3],[end,5.87,side-.44,3],[end+4,4.27,side*.84,3]],.95)
  tube(root,[end+4.12,3.19,0],2.7,4.37,.77,3.55,12)
  hoop(root,[end+5.32,3.19,0],3.14,.45)
  tube(root,[end+5.5,3.19,0],.31,2.82,.36)
  for(const f of sym){
    box(root,[end+4,3.49,f*side*.59],[2.6,7.36,2.11],1,.31)
    span(4,(i,t)=>box(root,[end+5.29,1.1+t*4.9,f*side*.59],[.53,.62,2.22],.79,.06))
  }
  box(root,[end-5,height*.46,offset*.51],[6.12,2.8,Math.abs(offset)+4],.91,.37)
  const tower=group(root,[end-4,0,offset])
  box(tower,[-.93,height*.58,0],[6.8,height*.91,6.45],.94,.51)
  box(tower,[0,height,-1.69],[9,4,12.41],.88,.5)
  box(tower,[3.98,height+.4,-1.68],[1.77,1.2,11.52],.29,.13)
  box(tower,[.82,height+1.58,-1.67],[9.45,.83,12.62],1,.16)
  span(5,(i,t)=>box(tower,[2.51,height-3.8-t*4,0],[1.8,.41,5.72],.98))
  for(const z of [-2.51,1.8]){
    const t=5+z*(1+d*.5)
    rod(tower,[0,height+1,z],[0,height+3+t,z],.24,.08)
    box(tower,[0,height+3,z],[1.38,2.32,1.3],.82,.08)
  }
}

// 06 / A short pressure ovoid enclosed in overlapping articulated scutes.
function shell(root,[l,w,h,g,s,n,j,d]){
  const body=group(root)
  body.scale.set(1+l*.4,1+h*.37,1+w*.37)
  const count=7+Math.round(n*3)
  const surface=(u,a,depth=0)=>{
    const wave=Math.sin(u*pi),base=Math.max(0,wave)**.65
    const r=(14+u*3.4)*base+depth
    return [-30+u*56,Math.cos(a)*r+2.4*Math.sin(pi*u),Math.sin(a)*r*.92]
  }
  skin(body,(u,v)=>surface(u,v*tau,-.45),54,56,.56,true)
  // Closely spaced overlapping ribs wrap around a visible underbody.
  for(const f of sym){
    for(let i=0;i<count;i++){
      const start=.047+i*.87/count
      const extent=.87/count
      const shape=(t,v,b=0)=>{
        const angle=lerp(.085+g*.046,2.88-j*.63,v)
        const skew=(.058+.065*s)*Math.sin(angle)-.024*Math.sin(2*angle)
        const u=lerp(start,start+extent*(.94-g*.11),t)+skew*Math.sin(lerp(start,start+extent,t)*pi)
        const depth=(.42+1.24*Math.sin(t*pi)**.54+.28*t)*Math.sin(u*pi)**.35+.12+b
        return surface(u,f*angle,depth)
      }
      skin(body,(u,v)=>shape(u,v),14,34,1.02)
      for(const edge of [0,1]){
        skin(body,(u,v)=>shape(edge,v,-1.06*u),2,32,.81)
        skin(body,(u,v)=>shape(v,edge,-1.06*u),2,14,.87)
      }
      if(i>0&&i<count-1)pipe(body,Array.from({length:11},(_,k)=>shape(.12,.28+.041*k,-.015)),.083,.77)
    }
    const tail=group(body,[-16,-1,5*f],[f*.5,-f*(.23+.2*j),-.09])
    loft(tail,[[-21,.01,.1,-.44],[-13,1.28,.89,.08],[-5,3.21,2.45,1.7],[6,3.4,2.6,4]],.95)
    const fin=group(body,[0,-2,f*12],[f*.73,0,0])
    const tip=6.2+3*d
    skin(fin,(t,v)=>{
      const w=Math.sin(t*pi)**.68
      return [-20+31*t-(1-v)*w*8,-2+w*(1-v)*tip,f*(w*(1-v)*tip+1-4*v)]
    },27,8,.96)
    pipe(body,Array.from({length:28},(_,k)=>surface(.05+.878*k/27,f*.069,1.03)),.59,.96)
  }
  if(h>.56||s<-.63||j>.5){
    circle(j>.5?3:5,a=>{
      const vine=group(body,zero,[a,0,0])
      const lift=24+5*h
      pipe(vine,[[-26,5,0],[-17,lift*.87,0],[1,lift,0],[19,16,0],[23,7,0]],.67,.94)
      for(const x of [-17,12])rod(vine,[x,6,0],[x,x<0?lift*.87:lift*.84,0],1.04,.56,.83)
    },.23)
  }
  if(n>.63||l>.6){
    circle(5,a=>{
      const tendril=group(body,zero,[a,0,0])
      loft(tendril,[[-52,0,.1,13],[-31,1.65,1.21,11],[-18,2,1.92,10],[-5,1.87,2.36,12]],.96)
    })
  }
  orb(body,[22.6,.56,0],[6.3,8.27,7.36],.93)
  tube(body,[27.53,1,0],1.44,3.68,.94,2.98,24)
  tube(body,[28.24,1,0],.16,2.42,.27)
  hoop(body,[28.49,1,0],2.13,.3,.93)
  orb(body,[28.01,1,0],[.98,1.65,1.65],.73)
  circle(5,a=>nozzle(body,polar(-28,4.6,a),2.14),.13)
}

// 07 / Upright citadel. A continuous elevator spine links two canted cooling blades.
function tower(root,[l,w,h,g,s,n,j,d]){
  const q=group(root)
  q.scale.set(1+l*.34,1+h*.33,1+w*.32)
  const depth=3+g*1.66, lean=9*s
  chamfer(q,[[-18,7.5,7],[-13,10,8.3],[7,9.3,7.4],[19,5.2,4.4],[29,2.36,3.62]],.79)
  for(const f of sym){
    const wing=group(q,[0,0,0])
    wing.userData.towerWing=f
    wing.scale.y=f*(1+f*j*.63)
    wing.rotation.z=.5*s
    wing.rotation.x=f*(.15*w+.22*j)
    const top=f>0?49:39,front=f>0?4:-2
    // A long slit separates the machinery spine and the shield.
    slab(wing,[[-15,2],[-13,top-9],[-8+lean,top],[front+lean,top],[12,8],[13,3]],7.9,[0,0,0],.53,.4)
    for(const k of sym){
      const face=group(wing,[0,0,k*depth])
      const b=front+lean
      slab(face,[[-8,5],[-7+lean,top-.34],[b,top+.07],[12,9],[12,4]],2.82,zero,1,.31)
      slab(face,[[-15,7],[-14,top-10],[-9+lean,top-3],[-10,9]],2.5,[0,0,k*.53],.98,.15)
      slab(face,[[10,6],[b,top-1],[b+2,top-3],[14,9]],1.2,[0,0,-k],.74,.13)
      const tabs=8+Math.round(4*n)
      span(tabs,(i,t)=>{
        const y=11+t*(top-20)
        box(face,[-9+lean*(y/top),y,k*.41],[3.12,.82,1.57],.69)
      })
      slab(face,[[-13,5],[-2,21],[7,21],[15,9],[14,4]],1.36,[0,0,k*1.73],.92,.16)
      box(face,[1,12,k*2.36],[9,.54,.43],.54)
    }
    if(g>.41||w>.49||n>.54){
      const extra=group(wing,[0,3,0],[-.69-g*.47,0,.1])
      slab(extra,[[-14,1],[-9,top*.72],[-5,top*.84],[1,top*.79],[7,4]],3.3,zero,.98,.37)
      for(const k of sym)slab(extra,[[-11,3],[-7,top*.64],[-4,top*.77],[0,top*.7],[7,4]],1.87,[0,0,k*2.57],.82,.18)
      for(const v of [.27,.48])rod(wing,[-2,v*top,0],[-2,top*v*.76,-top*v*.75],.34,.31,.89)
    }
    box(wing,[-14,19,0],[4.52,17.52,5.46],.84,.37)
    span(5,(i,t)=>box(wing,[-16,13+t*12,0],[3.1,.63,7],.92,.1))
    const anchor=front+lean-2.8
    rod(wing,[anchor,top-5,0],[anchor+.14*lean,top+5.8+3*d,0],.61,.09,1)
    for(const z of [-1,1])nozzle(q,[-17,3.84*f,z*3.01],2.72)
    chamfer(q,[[-14,3.2,1.75,.4,7.51*f],[2,4.89,2.31,.4,7.73*f],[14,3.29,1.92,.4,6.48*f],[31,.51,.51,.4,3.4*f]],.98)
  }
  if(l>.6||h>.52){
    for(const side of sym){
      chamfer(q,[[-29,2.58,1.86,0,10*side],[-6,3.35,3.44,0,10*side],[32,1.61,2.32,0,8*side],
        [53+12*l,.23,.62,0,5*side]],.98)
      nozzle(q,[-29,0,10*side],1.97)
    }
  }
  box(q,[23,.72,0],[11.8,3.8,8.23],.94,.44)
  box(q,[28.55,.94,0],[2.21,1.41,7.14],.37,.32)
  box(q,[28.54,1.99,0],[3.21,.49,7.98],1,.1)
  span(7,(_,t)=>box(q,[20+t*7,3.01,0],[.5,1.21,7.24],1))
}

// 09 / The port side is one tapered, counterweighted bow. The hollow side is a dock.
function crescent(root,[l,w,h,g,s,n,j,d]){
  const body=group(root)
  body.scale.set(1+l*.39,1+h*.33,1+w*.34)
  const arc=1.43+s*.68,len=1.55+g*.42
  const point=(t,a,k=1)=>{
    const f=lerp(-len,arc,t)
    const swell=Math.sin(t*pi)**.79
    const r=31.8+Math.sin(a)*k*(.45+8.71*swell)*(1.55-1.17*t)
    const up=(4+23*j)*t*t+3.2*Math.sin(t*t*5.4)+Math.cos(a)*k*(.18+3.41*swell)*(1.23-.55*t)
    return [r*Math.sin(f),up,r*Math.cos(f)-17]
  }
  skin(body,(u,v)=>point(u,tau*v,.89),78,36,.52,true)
  const spans=2+Math.round(n*1.37)
  for(const [left,right] of [[-.37,.16],[.22,1.96],[2,4.26],[4.4,5.43]]){
    span(spans,(i,t)=>{
      const a=i/spans+.003,b=(i+1)/spans-.003
      const f=(u,v,k)=>point(lerp(a,b,u)+.09*Math.sin(v*pi)*Math.sin(pi*lerp(a,b,u)),lerp(left,right,v),k)
      skin(body,(u,v)=>f(u,v,1.08-.1*u),47,15,left<0?.79:1.03)
      for(const edge of [0,1]){
        skin(body,(u,v)=>f(edge,v,.86+u*(.22-.1*edge)),2,16,.87)
        skin(body,(u,v)=>f(v,edge,.86+u*(.22-.1*v)),2,14,.82)
      }
    })
  }
  for(const a of [-.68,-.44,.17,1.79])pipe(body,Array.from({length:42},(_,i)=>point(i/41,a,1.07)),.16,.99)
  // The open crescent carries a second knife edge above the structural keel.
  const tip=(u,v)=>{
    const t=.08+u*.85
    const p=point(t,lerp(-1.41,.11,v),1.34)
    p[1]+=(1.74+1.4*Math.sin(pi*u))*Math.sin(pi*u)**.45
    return p
  }
  skin(body,tip,65,11)
  for(const v of [0,1])pipe(body,Array.from({length:38},(_,i)=>tip(i/37,v)),.21,1)
  span(13,(i,t)=>rod(body,point(.08+t*.85,-.61,.87),tip(t,.28),.17,.19,.86))
  if(g>.54||w>.56||h>.6){
    const fork=(t,v)=>{
      const [x,y,z]=point(t*.7+.13,v*tau)
      return [x*.84-2.8,y-(5.2+12*h),-22-z*.87]
    }
    skin(body,fork,56,20,.92,true)
    for(const f of [.18,.41]){
      rod(body,fork(f,.1),point(.13+f*.7,-.82),1.37,1.06,.77)
    }
    for(const t of [0,1])skin(body,(v,u)=>{
      const start=fork(t,u),end=fork(t,u+.5)
      return start.map((x,i)=>lerp(x,end[i],v*.5))
    },1,20,.85,true)
  }
  // Inner engine nacelle balances the outboard span.
  const motor=group(body,[-9,1,-11],[0,-.12,.04])
  chamfer(motor,[[-16,3.8,4.29],[-8,5.47,5.6],[6,3.6,3.36],[17,.49,1.22]],.96)
  nozzle(motor,[-16,0,0],3.7)
  for(const y of [-2,2]){
    deck(body,[[-28,-7],[-20,10],[-10,11],[-16,-13]],1.64,[0,y,0],.92,.16)
    deck(body,[[-12,-10],[-6,7],[1,7],[-7,-10]],.95,[0,y,0],.78,.13)
  }
  vent(motor,[-5,5.13,0],6.71,3.12)
  const tine=group(body,point(.82,1.72,.1),[0,1.17,-.11])
  loft(tine,[[-8,1.73,1.72],[1,2.27,1.73],[18+7*d,.19,.22]],1)
  for(const i of [0,1])orb(body,point(i,0,0),[.64,.25,i?.22:.74],.85)
}

// 10 / Low broad carrier seen across a cylindrical docking well.
function disc(root,[l,w,h,g,s,n,j,d]){
  const disk=group(root,zero,[0,0,pi/2])
  disk.scale.set(1+h*.38,1+l*.26,1+w*.31)
  const bore=Math.max(2.3,6.6+g*6.46),count=12+Math.round(5*n)
  const radius=36
  const open=s>.44||l>.65
  for(const f of sym){
    hoop(disk,[f*3.1,0,0],bore+.72,.61,.78)
    if(!open)hoop(disk,[f*3.3,0,0],radius-3.9,.42,.94,120)
    hoop(disk,[f*7.92,0,0],bore+.38,.43,.97)
  }
  circle(count,(a,i)=>{
    const t=tau/count,A=a+.011,B=a+t-.011
    if(open&&Math.abs(i-count/2)<count*.137)return
    const deep=i%3===0
    const R=radius-(deep?3.47+2.1*s:0)+(i%2?j*5:0)
    sector(disk,0,bore,24,a,a+t,10.5,.62)
    sector(disk,0,23.8,R-1.38,a+.003,a+t-.003,4.61,.45)
    sector(disk,0,bore,bore+3.11,A,B,15.72,.98,.13)
    sector(disk,0,Math.min(bore+3.27,16.94),17.26,A,B,13.8,.92,.17)
    sector(disk,0,17.6,25.88,A,B,11.99,1.04,.13)
    const top=group(disk,zero,[a+t*.5,0,0])
    for(const f of sym){
      sector(disk,3.25*f,25.86,R,A,B,3.52,.96,.14)
      if(deep){
        sector(disk,6.29*f,19,24,A+.037,B-.037,.81,.36)
        span(6,(_,u)=>box(top,[6.75*f,19.5+u*4,0],[.67,.36,t*12.32],.88))
      }else{
        sector(disk,7*f,Math.min(15.81,bore+4.21),16,A+.056,B-.044,.59,.99,.12)
        box(top,[5.01*f,29,0],[.6,4.7,1.19],1,.09)
      }
    }
    span(5,(_,u)=>box(disk,polar(0,R-1.11,A+t*.11+u*t*.74),[3.92,1.18,.42],.85,0,[A+t*.11+u*t*.74,0,0]))
    if(i%2===0)box(top,[0,bore,0],[9.8,1.68,2.51],.91,.2)
  },-pi/count)
  if(h>.49||n>.6){
    circle(count,a=>{
      sector(disk,10.65,bore,bore+6.1,a+.019,a+tau/count-.019,6.77,.9,.17)
      sector(disk,14.33,bore+.32,bore+3.68,a+.04,a+tau/count-.04,1.88,1,.12)
    })
  }
  if(open){
    for(const f of sym){
      const z=f*(14+2*s)
      chamfer(root,[[8,3.21,3.23,0,z],[23,4.76,4.71,0,z],[42+9*l,1.57,2.36,0,z*.72],[51+7*l,.78,.62,0,z*.51]],1)
      box(root,[19,4.39,z],[16,1.91,3.29],.86,.11)
      vent(root,[22,5.39,z],7.71,2.72)
    }
  }
  const prow=group(root,[open?-17:0,open?5.69:5.26,0])
  loft(prow,[[13,1.43,6.03],[21,2.36,5.61],[32+3*d,1.23,4.04],[36+4*d,.63,2.38]],.97)
  box(prow,[28.1,1.45,0],[1.2,.98,7.4],.42,.23)
  for(const f of sym){
    const drive=group(root,[-25,0,10*f])
    chamfer(drive,[[-10,4.66,4.81],[0,6.12,5.29],[9,3.35,4.61]],.93)
    nozzle(drive,[-10,0,0],4.03)
  }
}

export {tower,cargo,torus}
const builders=[forks,torus,ray,cargo,sail,shell,tower,truss,crescent,disc,...haloBuilders]
export function assembly(spec){
  const root=new Group()
  builders[spec.family](root,spec.dna)
  return root
}
export function buildModel(spec){
  const ship=finish(assembly(spec))
  ship.name=spec.code
  return ship
}

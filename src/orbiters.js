import * as T from 'three'
import {kit,glow} from './hardware.js'
import {finish as m} from './surfaces.js'
import {paint} from './canvas.js'

const PI=Math.PI,TAU=2*PI,V=(...p)=>new T.Vector3(...p),both=[-1,1]
const carbon=m.graphite.clone(),amber=m.foil.clone(),blanket=m.wrap.clone()
carbon.color.setHex(0x333538)
amber.normalScale.setScalar(.55)
blanket.side=T.DoubleSide
const honey=m.rails.clone()
honey.color.setHex(0xb58540)
const mirror=m.nickel.clone()
mirror.color.setHex(0xeabd72);mirror.roughness=.18
const glass=m.glass.clone()
glass.color.setHex(0x123345)
glass.roughness=.065
function assembly(parent,position,angles,build){
  const group=new T.Group()
  group.position.set(...position)
  group.rotation.set(...angles,'ZXY')
  const k=kit(group)
  build(k,group)
  k.finish()
  parent.add(group)
  return group
}
function label(w){
  const map=paint(512,(g,n)=>{
    g.fillStyle='#d9d6ca';g.fillRect(0,0,n,n)
    g.fillStyle='#963724';g.fillRect(0,0,28,n)
    g.fillStyle='#1d2325'
    g.font='bold 127px Arial';g.fillText(w.code,52,215)
    g.fillRect(54,259,420,10)
    g.font='bold 80px Arial, Microsoft YaHei, sans-serif';g.fillText(w.satellite,57,399,226)
    for(let i=0;i<37;i++)g.fillRect(301+i*4,317,i%3+1,94)
  })
  return new T.MeshStandardMaterial({map,metalness:.22,roughness:.67})
}
function conduit(k,mat,r,...points){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
  k.add(mat,new T.TubeGeometry(path,points.length*4,r,7,false))
}
// A radiator has exposed hinges and an independently braced set of louvers.
function cooler(k,x,y,z,w,h,n=9){
  k.box(m.alloy,x,y,z,w,h,.14,.028)
  k.box(carbon,x,y,z+.083,w*.95,h*.94,.055)
  for(let i=0;i<n;i++)k.box(i%4===0?m.silver:m.nickel,x,y+h*.9*((i+.5)/n-.5),z+.125,w*.91,.71*h/n,.055,0,.41)
  for(const s of both)k.box(m.tile,x+s*w*.49,y,z+.09,.035,h,.14)
}
function bus(k,w,width,height,depth,skin=amber){
  const z=depth*.5
  k.box(m.alloy,0,0,0,width,height,depth,.15)
  k.box(skin,0,0,0,width-.08,height-.08,depth+.12,.09)
  for(const s of both){
    k.box(skin,width*s*.5,0,0,.065,height-.19,depth-.21)
    k.box(m.tile,0,height*s*.5,0,width-.25,.089,depth-.26)
    for(const a of both){
      k.box(m.nickel,s*(width/2-.07),a*(height/2-.06),0,.17,.17,depth+.24,.025)
      k.box(m.alloy,s*(width/2-.05),0,a*z,.13,height,.17)
      k.box(m.alloy,0,s*(height/2-.05),a*z,width,.135,.17)
    }
    for(let j=0;j<5;j++){
      k.box(j===1?m.stripe:m.rails,s*width*.503,(j-2)*height*.164,z*.72,.17,.121,.198,.017)
      k.cyl(m.nickel,s*(width/2-.047),(j-2)*height*.186,z+.095,.034,.034,.034,8)
    }
    conduit(k,s>0?m.nickel:carbon,.041,[s*width*.27,height*.49,.16],[s*width*.31,height*.51,z*.85],
      [s*width*.33,height*.4,z+.16],[s*width*.4,-height*.31,z+.181],[s*width*.45,-height*.45,z])
  }
  const tag=label(w)
  k.box(tag,0,-height*.312,z+.104,Math.min(1.16,width*.41),height*.216,.054)
  cooler(k,-width*.211,height*.16,z+.084,width*.32,height*.41)
  k.box(m.shroud,width*.19,height*.207,z+.118,width*.265,height*.32,.19,.023)
  for(const s of both){
    k.cyl(m.alloy,width*(.19+.061*s),height*.21,z+.25,.127,.125,.127,20)
    k.cyl(glass,width*(.19+.061*s),height*.21,z+.317,.094,.018,.094,20)
  }
  k.cyl(carbon,0,0,-z-.28,width*.338,.5,width*.368,24)
  for(let i=0;i<4;i++)k.ring(m.alloy,0,0,-z-.18-.106*i,width*(.368-i*.011),.044)
}
function panel(k,x,y,z,width,height){
  k.box(carbon,x,y,z,width,height,.101)
  for(const s of both){
    k.add(m.array,new T.PlaneGeometry(width-.087,height-.077),x,y,z+s*.057)
    k.box(m.nickel,x+s*(width-.036)*.5,y,z,.042,height,.144)
    k.box(m.rails,x,y+s*(height-.036)*.5,z,width,.042,.147)
    k.line(m.alloy,.024,[x-width*.49,y+height*.46*s,z-.09],[x+width*.49,y-height*.46*s,z-.09])
    k.box(m.tile,x+width*.48*s,y+height*.36,z,.119,.22,.16)
  }
  for(let i=1;i<4;i++)k.box(m.rails,x+width*(i/4-.5),y,z+.058,.012,height,.008)
}
function sail(root,angle,r0,length,h,count,tilt=0){
  return assembly(root,[0,0,0],[tilt,0,angle],k=>{
    const start=r0+1.51,unit=(length-start)/count
    for(const s of both){
      k.line(carbon,.094,[r0-.43,s*.32,0],[start,h*.42*s,0])
      k.line(m.nickel,.046,[r0+.23,0,0],[start,h*.36*s,0])
      k.line(m.alloy,.034,[start,h*.52*s,0],[length,h*.52*s,0])
    }
    k.line(m.alloy,.171,[r0-.64,0,0],[start,0,0])
    for(let i=0;i<4;i++)k.line(i%2?amber:carbon,.234,[r0+.04+i*.17,0,0],[r0+.19+i*.17,0,0])
    conduit(k,honey,.033,[r0-.28,.2,.18],[r0+.35,.54,.18],[start-.1,h*.38,.013],[length,h*.506,.04])
    for(let j=0;j<count;j++){
      panel(k,start+unit*(j+.5),0,0,unit-.108,h)
      for(const s of both)k.box(m.alloy,start+j*unit,h*.34*s,.0,.29,.173,.24,.019)
    }
  })
}
// Feed tripod, concentric tension members, ribs on the rear and a
// shadowed ceramic face. Local +Z is the optical axis of the dish.
function dish(root,center,tilt,r,face=blanket){
  return assembly(root,center,tilt,k=>{
    const slope=.252
    const curve=Array.from({length:19},(_,i)=>new T.Vector2(r*(.012+.988*i/18),slope*r*(i/18)**2))
    k.add(face,new T.LatheGeometry(curve,80).rotateX(PI/2))
    k.cyl(amber,0,0,-.23*r,r*.25,.41*r,r*.19,20)
    k.cyl(m.alloy,0,0,.009,r*.122,.08*r,r*.122,24)
    for(let j=1;j<=4;j++)k.ring(j===4?m.alloy:m.nickel,0,0,slope*r*(j/4)**2-.012,r*j/4,j===4?r*.014:r*.005,72)
    for(let j=0;j<24;j++){
      const a=TAU*j/24
      const p=(u,dz=0)=>[r*Math.cos(a)*u,r*Math.sin(a)*u,slope*r*u*u+dz]
      for(let i=0;i<4;i++)k.line(m.graphite,.009*r,p(i/4,-.019*r),p((i+1)/4,-.019*r))
      if(j%6===2)k.line(m.alloy,r*.008,p(.912),[0,0,r*.589])
      if(j%3===1)k.line(m.nickel,.014*r,p(.695,-.027),p(0,-.397*r))
    }
    k.cyl(carbon,0,0,r*.579,r*.066,r*.148,r*.112,28)
    k.cyl(amber,0,0,r*.664,r*.069,r*.05,r*.066,28)
    k.ring(m.nickel,0,0,r*.674,r*.07,r*.01)
  })
}
function truss(k,a,b,y,z,w,n){
  const u=(b-a)/n
  for(const s of both){
    k.line(m.alloy,.046,[a,y+s*w,z],[b,y+s*w,z])
    k.line(m.nickel,.033,[a,y+s*w,z],[a,y,z-w*1.48])
    for(let j=0;j<n;j++){
      const x=a+j*u
      k.line(j%3===0?m.rails:m.alloy,.025,[x,y+s*w,z],[x+u,y-s*w,z])
      k.line(m.nickel,.022,[x,y+s*w,z],[x+u,y,z-w*1.48])
    }
  }
  k.line(m.graphite,.067,[a,y,z-w*1.48],[b,y,z-w*1.48])
  for(let j=0;j<=n;j++)k.line(m.alloy,.031,[a+j*u,y-w,z],[a+j*u,y+w,z])
}
function rtg(root,x,y,z,angle=0){
  assembly(root,[x,y,z],[0,0,angle],k=>{
    k.cyl(carbon,0,0,0,.41,2.14,.41,24,0)
    for(let j=0;j<8;j++){
      const a=j*PI/4
      k.box(m.shroud,.568*Math.cos(a),0,.568*Math.sin(a),.44,2.01,.053,0,0,-a)
    }
    for(const s of both){
      k.cyl(m.alloy,0,s*1.12,0,.41,.1,.41,24,0)
      k.cyl(m.rails,0,s*1.217,0,.326,.09,.326,16,0)
    }
    for(let j=0;j<9;j++)k.ring(m.nickel,0,(j-4)*.189,0,.416,.019,28,PI/2)
  })
}

function thermalScreens(root,center,angles,r,count,corners=8){
  assembly(root,center,angles,k=>{
    for(let i=0;i<count;i++){
      const depth=i*.139,size=r-.11*i
      const face=i===count-1?blanket:i%2?m.silver:carbon
      k.cyl(face,0,0,depth,size,.075,size,corners)
      for(let j=0;j<corners;j++){
        const vert=t=>[Math.sin(t*TAU/corners)*size,-Math.cos(t*TAU/corners)*size,depth+.034]
        k.line(i===count-1?honey:m.alloy,.039,vert(j),vert(j+1))
        if(i===0||i===count-1)k.line(i===0?m.alloy:m.silver,.022,vert(j),[0,0,depth+.048])
        if(i===0)k.line(m.nickel,.047,vert(j),[0,0,-1.25])
      }
    }
  })
}
function scope(root,xyz,angles,r,len){
  return assembly(root,xyz,angles,k=>{
    k.cyl(m.shroud,0,0,-len*.31,r,len*.72,r*.95,40)
    k.cyl(m.alloy,0,0,len*.09,r*1.023,.23*len,r*1.025,48)
    const hood=new T.CylinderGeometry(r,r*.92,len*.35,56,1,true).rotateX(PI/2)
    const tube=m.liner.clone();tube.side=T.DoubleSide
    k.add(tube,hood,0,0,len*.32)
    k.cyl(glass,0,0,len*.217,.91*r,.041,.91*r,60)
    for(let i=0;i<6;i++)k.ring(i===5?m.nickel:carbon,0,0,len*(.226+.054*i),r*(.83+i*.033),.034)
    for(const s of both){
      k.line(honey,.039,[s*r,0,-len*.46],[s*r,0,len*.12])
      k.cyl(m.silver,s*r,0,.03,.128,.294,.128,12)
    }
  })
}
function mercury(root,k,w){
  bus(k,w,2.69,2.84,2.4,m.silver)
  // The sunward, ceramic front shield is separated by a radiative gap.
  thermalScreens(root,[.38,1.98,-.04],[-1.09,.23,.15],3.33,5)
  for(const s of both){
    sail(root,s>0?-.14:PI+.14,1.29,8.5,1.58,3,s*.43)
    k.line(m.alloy,.13,[s*.81,.68,-.7],[s*1.5,1.87,-1.55])
    k.line(m.nickel,.069,[s*1.11,.98,.62],[s*.39,2.24,1.1])
  }
  dish(root,[-.61,-1.86,1.31],[.46,-.57,0],1.08)
  scope(root,[1.02,-1.66,.74],[-.1,.28,0],.41,2.96)
  k.line(carbon,.047,[.08,-1.17,-.19],[.76,-6.6,-1.46])
  k.add(m.tile,new T.SphereGeometry(.19,14,12),.76,-6.6,-1.46)
}
function venus(root,k,w){
  bus(k,w,3.54,3.46,3,m.foil)
  sail(root,.04,1.72,12.6,3.1,4,.21)
  sail(root,PI-.04,1.72,12.6,3.1,4,-.21)
  for(const s of both){
    k.line(m.alloy,.151,[s*1.47,1,-.51],[s*.42,2.76,.34])
    k.line(honey,.122,[s*1.08,-1.05,.68],[s*1.87,-2.69,.68])
  }
  const face=amber.clone();face.side=T.DoubleSide;face.normalScale.setScalar(.198)
  dish(root,[.17,2.94,.87],[-.48,.16,.01],2.55,face)
  // Ribbed slotted-waveguide radar along the lower edge of the bus.
  assembly(root,[0,-3.28,.68],[.39,.05,-.037],p=>{
    for(let i=-2;i<=2;i++){
      const x=i*1.348
      p.box(carbon,x,0,0,1.31,2.04,.3,.04)
      for(let j=0;j<11;j++)p.box(j%3?m.tile:m.silver,x,(j-5)*.18,.173,1.23,.13,.104)
      for(const s of both)p.box(m.rails,x+.61*s,0,.267,.044,2.03,.05)
    }
  })
  return scope(root,[-1.43,.7,1.71],[.14,-.3,.03],.63,1.86)
}
function earth(root,k,w){
  bus(k,w,2.84,3.7,2.92,m.wrap)
  for(const s of both){
    sail(root,s>0?0:PI,1.42,12,3.48,4,s*.22)
    k.line(m.alloy,.108,[1.1*s,1.51,-1.14],[s*2.35,2.785,-.27])
    k.line(m.nickel,.064,[1.1*s,.72,.53],[1.21*s,2.785,-.22])
  }
  assembly(root,[0,3.67,-.27],[-.38,.23,0],p=>{
    for(let j=-4;j<=4;j++){
      const x=j*1.33
      p.box(m.graphite,x,0,0,1.309,2.2,.241)
      for(let i=0;i<9;i++)p.box(i===1?honey:m.tile,x,(i-4)*.236,.138,1.215,.206,.043)
      for(let i=0;i<5;i++)p.box(m.alloy,x+(i-2)*.248,0,.172,.039,2.14,.034)
    }
  })
  dish(root,[.75,-2.45,1.42],[.42,.42,.1],1.68)
  return scope(root,[-.65,-1.69,1.17],[.3,-.1,0],.81,2.49)
}
function fan(root,side){
  const cx=side*6.66
  assembly(root,[cx,.02,-.12],[.13,side*.18,side*.19],k=>{
    const r=3.75
    k.cyl(m.alloy,0,0,0,.494,.269,.49,16)
    k.cyl(amber,0,0,.14,.327,.135,.31,16)
    k.ring(honey,0,0,0,r,.041,96)
    for(let j=0;j<22;j++){
      const d=TAU/22,a=d*j
      for(let i=0;i<4;i++){
        const low=.49+i*.806,high=low+.785
        const mesh=new T.RingGeometry(low,high,7,1,a+.005,d-.01)
        const uv=mesh.getAttribute('uv')
        for(let edge=0;edge<2;edge++)for(let n=0;n<=7;n++)uv.setXY(edge*8+n,n/7*.47,edge*.49)
        k.add(m.array,mesh)
      }
      const pt=(q,z)=>[Math.cos(a)*q,Math.sin(a)*q,z]
      k.line(j%2?m.rails:m.nickel,.019,pt(.38,.017),pt(r,.017))
      if(j%2===0)k.line(m.graphite,.026,pt(.25,-.215),pt(r,-.011))
    }
  })
}
function mars(root,k,w){
  bus(k,w,3.47,3.76,3.35,m.tile)
  for(const s of both){
    truss(k,1.54*s,6.61*s,.05,-.32,.26,6)
    fan(root,s)
    k.box(m.stripe,s*1.65,.33,1.72,.163,2.34,.08)
    k.cyl(amber,s*1.44,-1.37,1.64,.256,1.84,.24,14)
  }
  dish(root,[-.79,-2.49,.96],[.53,-.34,0],1.56)
  k.box(amber,.08,2.08,-.23,2.58,1.62,2.97,.123)
  return scope(root,[.16,2.22,1.27],[.09,.24,.04],1.208,4.35)
}
function jupiter(root,k,w){
  bus(k,w,4.62,4.46,3.52,m.silver)
  k.cyl(carbon,0,0,-.68,3.38,2.39,3.2,8)
  k.cyl(amber,0,0,.681,3.38,.48,3.38,8)
  for(let j=0;j<3;j++){
    const a=TAU*j/3+.26
    sail(root,a,2.89,j===2?19.7:22.5,4.24,6,.15)
    const v=r=>[r*Math.cos(a),r*Math.sin(a),.28]
    k.cyl(m.alloy,...v(3.1),.68,2.51,.68,12)
    k.cyl(m.foil,...v(3.1),.553,2.61,.553,12)
    k.cyl(m.dark,...v(3.1),.29,2.71,.29,12)
    k.line(m.nickel,.066,v(1.2),v(4.7))
  }
  assembly(root,[0,0,0],[.15,0,TAU*2/3+.26],p=>{
    truss(p,19.36,25.77,0,0,.176,11)
    p.box(m.wrap,25.87,0,0,.87,.74,.85,.047)
    p.cyl(m.graphite,25.87,0,.43,.223,.22,.18,12)
  })
  for(const s of both)k.line(m.nickel,.053,[1.9*s,1.86,.6],[8.9*s,8.2,3.4])
  k.box(m.shroud,-1.93,1.74,1.82,1.02,1.66,1.47,.16)
  cooler(k,-1.91,1.74,2.61,.95,1.41)
  dish(root,[.15,.64,2.37],[-.2,-.21,.1],2.655)
  return scope(root,[2.17,-.88,1.81],[.11,.41,0],.46,2.76)
}

function saturn(root,k,w){
  bus(k,w,3.05,3.52,3.49,m.foil)
  k.cyl(m.silver,0,2.07,0,1.19,1.9,1.36,12,0)
  k.cyl(carbon,0,2.94,0,1.04,1.45,.86,12,0)
  dish(root,[0,3.47,.81],[-.71,.34,.016],3.16)
  for(const s of both){
    truss(k,1.37*s,s*(s===1?6.02:14.61),-.613,-.76,.184,s===1?6:20)
    k.box(m.wrap,s*(s===1?6:14.6),-.599,-.778,.638,.572,.77,.04)
    k.line(m.nickel,.046,[s,-.86,-.39],[s*2.29,-2.62,-.13])
    k.line(carbon,.128,[.3*s,-1.42,.25],[s*2.54,-2.78,.05])
    rtg(root,s*2.72,-3,.18,s*.42)
    k.line(m.nickel,.042,[s*1.44,.77,.37],[s*8.83,4.48,.12])
  }
  k.box(m.silver,2.22,.05,.48,1.99,2.22,1.92,.21)
  dish(root,[-2.13,.69,.78],[-.116,-.86,.33],1.286)
  return scope(root,[2.94,.46,1.45],[-.35,.46,0],.689,2.94)
}
function uranus(root,k,w){
  bus(k,w,3.06,3.12,3.02,m.shroud)
  for(const s of both){
    truss(k,1.56*s,18.78*s,0,.24,.274,29)
    for(const i of [10.6,18.73]){
      k.box(m.tile,s*i,0,.171,.739,.748,.716,.075)
      k.ring(honey,s*i,0,.171,.615,.034,24)
      k.ring(carbon,s*i,0,.171,.615,.042,24,PI/2)
      k.ring(honey,s*i,0,.171,.615,.034,24,0,PI/2)
    }
    k.line(m.nickel,.037,[s*1.3,.37,.51],[s*18.53,.37,.51])
    k.line(carbon,.16,[s*.48,-1.23,.286],[s*1.67,-3.41,.38])
    rtg(root,s*1.79,-3.75,.46,.17*s)
    k.line(carbon,.092,[s*.17,1.18,.06],[s*3.75,3.16,.06])
    assembly(root,[s*3.37,3.32,.02],[.47,s*.35,s*-.192],p=>{
      for(let i=-1;i<=1;i++)cooler(p,i*1.273,0,0,1.224,3.127,17)
    })
    k.line(m.nickel,.039,[0,1,0],[s*2.45,8.04,-2.51])
  }
  dish(root,[0,1.18,1.89],[-.33,.31,.09],2.116)
}
function neptune(root,k,w){
  bus(k,w,3.74,3.86,3.05,m.silver)
  for(const s of both){
    truss(k,1.46*s,s*9.49,-1.15,-1.25,.229,9)
    rtg(root,s*9.74,-1.19,-.96,s*.24)
    k.line(m.graphite,.092,[s*.8,.15,.39],[s*3.7,4.53,1.02])
    k.line(m.nickel,.05,[s,1.08,-1.14],[s*7.51,4.71,-2.66])
  }
  for(let j=0;j<4;j++){
    assembly(root,[0,-2.06+j*.18,-.17],[.34,0,0],p=>{
      const size=8.43-j*.35
      const skin=j===3?blanket:j%2?m.silver:m.shroud
      const hex=new T.CylinderGeometry(size,size,.074,6).scale(1.08,1,.49)
      p.add(skin,hex)
      for(let i=0;i<6;i++){
        const pt=a=>[size*1.08*Math.sin(a*PI/3),.05,size*.49*Math.cos(a*PI/3)]
        p.line(m.alloy,.048,pt(i),pt(i+1))
        p.line(i%2?m.nickel:honey,.035,pt(i),[0,.059,0])
      }
    })
  }
  // Annular segmented primary, secondary baffle and four thin spider vanes.
  assembly(root,[0,2.46,1.63],[-.29,.17,0],p=>{
    p.cyl(carbon,0,0,-.72,3.15,1.05,3.08,16)
    p.cyl(m.silver,0,0,-.39,3.17,.287,3.17,16)
    p.ring(m.nickel,0,0,-.05,3.14,.082,64)
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const a=(i+j*.5)*1.11,b=j*.961
      const d=Math.hypot(a,b)
      if(d>2.76||d<.7)continue
      p.cyl(m.graphite,a,b,-.036,.636,.316,.636,6)
      p.add(mirror,new T.CylinderGeometry(.614,.614,.069,6)
        .rotateX(PI/2).rotateY(-a*.087).rotateX(b*.087),a,b,.134+.027*d*d)
    }
    p.cyl(m.liner,0,0,.27,.54,.77,.426,42)
    p.cyl(carbon,0,0,2.73,.491,.62,.6,32)
    for(let i=0;i<4;i++)p.line(carbon,.053,[3.05*Math.sin(i*PI/2),3.05*Math.cos(i*PI/2),0],[0,0,2.68])
  })
  dish(root,[3.86,.28,-.25],[.43,.52,.3],1.44)
}

const missions={mercury,venus,earth,mars,jupiter,saturn,uranus,neptune}
const poses={
  mercury:[.106,-.19,.22],venus:[.115,.29,-.198],earth:[.19,.258,.094],mars:[.186,-.229,.14],
  jupiter:[.154,-.214,-.049],saturn:[.158,-.344,-.19],uranus:[.126,.28,.79],neptune:[.08,-.32,-.221]
}
function orient(root,w,seconds){
  const [x,y,z]=poses[w.id],t=seconds+w.index*31
  root.rotation.set(x+.036*Math.sin(t*.051),y+.104*Math.sin(t*.037),z+.027*Math.sin(t*.028),'ZXY')
  return t
}
export function makeOrbiter(w){
  const root=new T.Group(),k=kit(root)
  root.name=w.code
  const instrument=missions[w.id](root,k,w)
  k.finish()
  const nav=glow(root,.64,-1.35,1.73,.76,0xf58243,.6)
  const tick=glow(root,-.46,.13,1.939,.46,0xdbf3ff,.0)
  const base=instrument?.rotation.y
  root.animate=(seconds,link=false)=>{
    const t=orient(root,w,seconds)
    if(instrument)instrument.rotation.y=base+.157*Math.sin(.18*t)
    nav.material.opacity=.067+.99*Math.exp(-(((t%4.7)-.77)**2)/.018)
    tick.material.opacity=link?.96*(.7+.3*Math.sin(9*t)):0
  }
  root.animate(0)
  return root
}

// At a few pixels across, only the bus, deployed span and orientation are
// resolvable. Use one shared box and skip the separate shadow pass.
export function distantOrbiter(w){
  const root=new T.Group(),box=new T.BoxGeometry(1,1,1)
  const bus=new T.Mesh(box,new T.MeshStandardMaterial({color:0xb7aa90,metalness:.48,roughness:.48}))
  const wings=new T.Mesh(box,new T.MeshStandardMaterial({color:0x485363,metalness:.34,roughness:.37}))
  bus.scale.set(4.4,3.8,4)
  wings.scale.set(w.span,2.8,.36)
  root.add(bus,wings)
  root.animate=seconds=>orient(root,w,seconds)
  return root
}

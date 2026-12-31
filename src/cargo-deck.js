import * as T from 'three'
import {origin as o,frame,cabinKit,meshAt} from './cabin-kit.js'
import {pilotSeat} from './bridge.js'
import {hold} from './cargo-layout.js'
export {cargoLayout} from './cargo-layout.js'

const {front,aft,upper,floor,roof,side,rail,aisle,bridge,ladder,pits}=hold
const sides=[-1,1],pi=Math.PI
const black=0x111a1e,dark=0x293337,steel=0x5a6a72,nickel=0xa3aeb0,ivory=0xc8c7be
const orange=0xd28539,yellow=0xf5b95d,blue=0x1e4756,white=0xe4f5ff,ice=0x88dbf7
const rust=0x904f36,teal=0x366373
const face=(x,y,z,angle=pi)=>frame(o,x,y,z,0,angle)

// The painted deck plates double as a hard-wearing non-skid surface.
// Tile the tread, leaving the lock slots and edge lines as real geometry.
function deckPaint(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  c.fillStyle='#44535a';c.fillRect(0,0,512,512)
  c.fillStyle='#313c42'
  for(let i=0;i<25;i++)for(let j=0;j<28;j++){
    c.save()
    c.translate(12+20*i,5+18*j)
    c.rotate(((i+j)%2?1:-1)*pi/4)
    c.fillRect(-6,-1,12,3)
    c.fillStyle='#748389';c.fillRect(-6,2,12,1);c.fillStyle='#313c42'
    c.restore()
  }
  let seed=49
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<1800;i++){
    c.fillStyle=rand()>.42?'#eddcb11a':'#00000031'
    c.fillRect(rand()*512,rand()*512,1+rand()*2,rand()**4*45)
  }
  for(let i=0;i<120;i++){
    const x=rand()*512,y=rand()*512
    c.strokeStyle=rand()>.7?'#d4deea44':'#00000042'
    c.lineWidth=rand()*1.2+.4
    c.beginPath();c.moveTo(x,y);c.lineTo(x+(rand()-.5)*86,y+rand()**3*122);c.stroke()
  }
  for(const x of [0,256])for(const y of [0,256]){
    c.strokeStyle='#181e23';c.lineWidth=4;c.strokeRect(x,y,256,256)
    c.strokeStyle='#66737a';c.lineWidth=1;c.strokeRect(x+4,y+4,248,248)
    for(const a of [13,243])for(const b of [13,243]){
      c.fillStyle='#23272a';c.beginPath();c.arc(x+a,y+b,4,0,2*pi);c.fill()
      c.fillStyle='#7e8c8f';c.fillRect(x+a-1.7,y+b-1.9,3,3)
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({map,roughness:.79,metalness:.29})
}
function plates(room,k){
  const m=deckPaint()
  function slab(x,y,z,w,d){
    const plane=new T.PlaneGeometry(w,d)
    const uv=plane.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/2,uv.getY(i)*d/2)
    meshAt(room,frame(o,x,y,z,-pi/2),plane,m).receiveShadow=true
    k.box(o,x,y-.102,z,w,.2,d,dark)
  }
  slab(0,floor,(front+aft)/2,aisle*2,aft-front)
  for(const s of sides){
    const x=s*(aisle+side)*.5,w=side-aisle
    for(const [a,b] of [[front,pits[0][0]],[pits[0][1],pits[1][0]],[pits[1][1],aft]])
      slab(x,floor,(a+b)/2,w,b-a)
  }
}

function forebody(k,transfer){
  const {box,tube,label,lamp}=k
  const m=frame(o,0,floor,front)
  box(m,0,2.185,0,3.08,.424,.264,black)
  box(m,0,2.67,0,7.52,.63,.33,steel)
  box(m,0,2.18,.157,2.4,.33,.066,blue)
  label(m,0,2.18,.195,2.16,.173,'驾驶位   /   FLIGHT')
  box(m,0,.097,.11,2.41,.206,.54,steel)
  box(m,0,.205,.337,2.39,.022,.063,yellow)
  box(m,0,2.895,2.85,7.64,.22,5.93,dark)
  for(const s of sides){
    box(m,s*1.28,1.094,0,.214,2.16,.18,ivory)
    box(m,s*1.28,1.1,.091,.064,1.63,.036,ice,0,lamp)
    if(s===1&&transfer){
      box(m,1.51,1.18,0,.34,2.36,.16,steel)
      box(m,3.61,1.18,0,.54,2.36,.16,steel)
      box(m,2.51,2.48,0,1.66,.54,.16,steel)
    }else{
      box(m,s*2.56,1.22,0,2.36,2.56,.21,steel)
      box(m,s*2.51,1.28,.213,1.56,2.34,.24,dark)
      for(let i=0;i<10;i++)box(m,s*2.51,.42+.183*i,.356,1.42,.115,.044,black)
      label(m,s*2.51,2.14,.356,1.25,.155,s>0?'接驳舱门':'AUX / 14','#ffd897')
    }
    box(m,s*3.78,1.38,2.76,.21,2.82,5.71,steel)
    for(let j=0;j<3;j++){
      const x=s*(.64+j*.93)
      box(m,x,2.69,2.83,.79,.19,5.53,nickel)
      box(m,x,2.56,2.88,.12,.056,4.54,j===1?white:dark,0,j===1?lamp:k.enamel)
    }
    // Cargo status desks sit outside the sealed cockpit collar.
    const desk=frame(m,s*3.64,0,3.23,0,-s*pi/2)
    box(desk,0,.42,.48,1.98,.86,.96,blue,.04)
    box(desk,0,.9,.52,2.04,.097,1.05,nickel)
    for(let j=-1;j<=1;j++){
      box(desk,j*.64,.461,.966,.588,.704,.037,steel,.019)
      box(desk,j*.64,.635,.991,.267,.052,.029,black)
      for(let i=-3;i<=3;i++)box(desk,j*.64+.057*i,.282,.993,.033,.143,.016,black)
      const panel=frame(desk,j*.626,1.47,.271,-.15)
      box(panel,0,0,0,.61,.85,.156,dark,.02)
      box(panel,0,0,.084,.529,.728,.023,black)
      label(panel,0,.289,.103,.437,.061,['PRESS  KPa','SECURE','LIFT  kN'][j+1],'#97dbff')
      for(let i=0;i<7;i++){
        const line=((5*i+3*j+17)%7+2)/11
        box(panel,-.186+.17*line,.193-.075*i,.1,.34*line,.018,.009,i===1?orange:ice,0,lamp)
        box(panel,.167,.193-.075*i,.1,.091,.018,.009,i%3?steel:yellow,0,lamp)
      }
      const keys=frame(desk,j*.626,.964,.811,-pi/2+.13)
      box(keys,0,0,0,.578,.351,.052,black,.016)
      for(let i=-2;i<=2;i++)for(let n=-1;n<=1;n++)
        box(keys,i*.103,n*.087,.034,.079,.064,.031,n===1&&i===j?orange:steel)
    }
    box(desk,0,2.25,.21,1.94,.347,.12,black)
    label(desk,0,2.24,.274,1.77,.174,s>0?'桥吊控制  /  CRANE':'舱压监测  /  AIR')
    const portal=face(0,floor,6.39)
    box(portal,s*3.51,1.91,0,2.09,4.21,.27,dark)
    box(portal,s*2.58,1.77,.095,.28,3.67,.41,orange)
    box(portal,s*2.403,1.59,.22,.058,2.93,.079,white,0,lamp)
    for(const z of [1.13,4.66])box(m,s*3.53,1.28,z,.21,2.52,.16,nickel)
    tube(m,[[s*2.91,1.14,4.87],[s*2.87,1.28,5.42],[s*2.87,3.48,5.87]],.081,steel)
  }
  box(o,0,2.562,6.39,9.17,2.21,.32,steel)
  const sign=face(0,1.139,6.18)
  box(sign,0,0,0,5.21,.583,.11,black)
  label(sign,0,0,.061,4.66,.299,'重载货舱   /   FREIGHT   01','#ffe2a0')
  box(o,0,2.37,6.68,4.94,.671,.18,black)
  label(o,0,2.37,6.78,4.21,.299,'驾驶舱    /    FLIGHT DECK')
  pilotSeat(k)
}

function shell(k){
  const {box,disk,tube,label,lamp,metal}=k
  const z0=6.39,L=aft-z0,mid=(aft+z0)/2
  box(o,0,roof+.09,mid,side*2,.21,L,steel)
  box(o,0,3.63,z0,side*2,4.39,.21,dark)
  for(const s of sides){
    box(o,s*(side+.01),2.2,mid,.193,7.38,L,dark)
    const span=L/8
    for(let bay=0;bay<8;bay++){
      const z=z0+(bay+.5)*span
      box(o,s*2.29,roof-.086,z,4.43,.152,span-.114,bay%2?steel:nickel)
      const m=face(s*4.44,0,z,-s*pi/2)
      for(const y of [floor+.94,2.77]){
        box(m,0,y,0,span-.24,2.12,.15,bay%2?ivory:nickel)
        box(m,0,y,.09,span-.48,1.77,.056,steel)
        for(let i=-2;i<=2;i++)box(m,i*.567,y,.154,.533,1.63,.094,i%2?0x566268:0x455459)
        box(m,0,y+.48,.218,span-.48,.24,.04,blue)
        box(m,0,y-.38,.225,span-.48,.05,.04,black)
        if(y>0)label(m,.71,y+.481,.249,1.18,.15,'SECTION  /  0'+(bay+1))
      }
      const column=frame(m,-span/2,0,0)
      box(column,0,2.26,.126,.21,7.09,.344,steel)
      for(const y of [floor+.44,2.78]){
        box(column,0,y,.305,.125,.99,.067,black)
        box(column,0,y,.344,.071,.843,.021,bay%2?ice:white,0,lamp)
      }
      const rib=frame(o,0,4.28,z-span/2)
      box(frame(rib,s*3.834,.422,0,0,0,-s*.73),0,0,0,.27,1.867,.33,nickel)
      for(const x of [1.54,2.92]){
        box(rib,s*x,.986,0,.49,.52,.43,black)
        box(rib,s*x,.828,0,.537,.249,.493,steel)
      }
      box(rib,s*2.25,1.11,0,4.4,.237,.27,nickel)
      // Inspection lamps recessed between the longitudinal crane rails.
      box(o,1.93*s,5.462,z,.51,.17,span*.86,black)
      box(o,1.93*s,5.356,z,.322,.049,span*.79,white,0,lamp)
      box(o,3.68*s,3.888,z,.256,.14,span*.853,dark)
      box(o,3.68*s,3.814,z,.183,.037,span*.76,bay%3?white:yellow,0,lamp)
      box(o,s*4.172,.82,z,.077,.092,span*.86,ice,0,lamp)
      for(const h of [3.94,4.18])box(m,0,h,.11,span-.26,.16,.341,black)
    }
    for(const x of [4.24,4.06,3.89])
      tube(o,[[x*s,4.41,z0],[x*s,4.41,mid],[x*s,4.41,aft]],.079,x===4.06?rust:steel,metal)
    // Twin I-beam tracks and copper conductor bars for the bridge crane.
    box(o,3.09*s,4.71,mid,.129,.682,L,orange)
    for(const y of [4.42,5.031])box(o,3.09*s,y,mid,.45,.12,L,steel)
    box(o,s*2.98,4.778,mid,.06,.113,L,black)
    for(const y of [5.02,5.31])box(o,s*.47,y,mid,.45,.2,L,black)
    tube(o,[[.81*s,5.079,z0],[.81*s,5.079,mid],[.81*s,5.079,aft]],.093,nickel)
  }
  // Reinforced stern bulkhead extends down to the radial hatch.
  const m=face(0,0,aft)
  box(m,0,2.22,0,9.23,7.2,.24,dark)
  for(const s of sides){
    box(m,s*2.89,2.15,.167,3.123,6.98,.183,steel)
    for(let j=0;j<3;j++){
      const panel=frame(m,s*2.84,j*2.24+.04,.259)
      box(panel,0,0,0,2.683,1.931,.13,black)
      for(let i=-5;i<=5;i++)box(panel,0,i*.157,.113,2.57,.118,.125,steel)
      box(panel,0,-.854,.158,2.45,.057,.13,j===2?yellow:nickel)
    }
    box(m,s*1.197,2.22,.231,.31,7.17,.291,nickel)
    box(m,s*.53,.029,.212,1.05,2.488,.146,ivory)
    box(m,s*.62,.003,.33,.72,1.924,.12,steel)
    box(m,s*.61,.17,.399,.52,.65,.04,black)
    box(m,s*.13,.005,.319,.094,2.42,.068,orange)
    disk(m,s*.605,.15,.461,.172,.093,steel,metal)
    disk(m,s*.605,.15,.512,.127,.036,blue)
    box(m,s*1.15,.058,.423,.076,1.735,.089,ice,0,lamp)
  }
  box(m,0,1.481,.34,2.282,.371,.224,black)
  label(m,0,1.473,.46,2.084,.195,'气闸  /  EVA  01','#a1f1dc')
  box(m,0,3.347,.275,2.056,3.287,.193,blue)
  label(m,0,3.93,.379,1.94,.74,'14')
  label(m,0,3.23,.38,1.91,.251,'YX    /    CARGO','#ffe1a1')
  for(let j=-4;j<=4;j++)box(m,j*.194,2.716,.379,.094,.28,.019,orange)
}

// The rails and access gaps coincide with the two walkable levels.
function galleries(k){
  const {box,tube,label,lamp}=k
  function railLine(m,length){
    for(const h of [.449,.99])box(m,0,h,0,.058,.057,length,h>.5?yellow:nickel)
    box(m,0,.061,0,.079,.122,length,steel)
    const n=Math.ceil(length/1.57)
    for(let i=0;i<=n;i++)box(m,0,.49,length*(i/n-.5),.052,1,.055,steel)
  }
  box(o,0,upper-.12,bridge,2*rail,.24,2.28,steel)
  box(o,0,upper-.238,bridge,5.44,.187,.54,black)
  box(o,0,upper-.347,bridge,3.65,.052,.22,white,0,lamp)
  for(const s of sides){
    railLine(frame(o,0,upper,bridge+s*1.076,0,pi/2),rail*2)
    for(const [lo,hi] of [[7.16,ladder-.54],[ladder+.54,bridge-1.07]])
      railLine(frame(o,s*rail,upper,(lo+hi)*.5),hi-lo)
    for(const z of [7.15,34.51])railLine(frame(o,s*3.45,upper,z,0,pi/2),1.52)
    for(let i=0;i<23;i++){
      const d=(34.6-7.07)/23,z=7.07+(i+.5)*d
      box(o,s*3.553,upper-.11,z,1.803,.208,d-.009,steel)
      box(o,s*3.541,upper-.015,z,1.48,.029,d-.057,dark)
      for(let j=-4;j<=4;j++)box(o,s*3.524,upper+.001,z+j*.123,1.42,.009,.056,steel)
      box(o,s*2.791,upper,z,.058,.012,d-.027,yellow)
      box(o,s*2.713,upper-.208,z,.237,.224,d-.046,black)
      box(o,s*2.737,upper-.322,z,.155,.044,.697,i%4?ice:yellow,0,lamp)
      box(o,s*2.581,upper-.156,z,.035,.11,d-.053,orange)
      // Fold-up well covers carry the catwalk grating. Their hinges are
      // outboard, leaving the full pallet footprint free during loading.
      if(pits.some(([a,b])=>z>=a&&z<=b)){
        box(o,s*4.064,upper+.038,z,.121,.094,d-.16,nickel)
        for(const end of [-.413,.413])box(o,s*4.064,upper+.042,z+end,.157,.122,.11,orange)
        box(o,s*2.555,upper-.156,z,.033,.114,.131,black)
      }
    }
    const m=frame(o,s*2.56,floor,ladder,0,-s*pi/2)
    for(const a of sides){
      box(m,a*.338,1.33,0,.076,2.66,.078,nickel)
      tube(m,[[a*.338,2.23,.046],[a*.338,3.41,.046],[a*.338,3.59,.023],[a*.338,3.64,-.19]],.032,yellow,k.enamel,4)
      box(m,a*.338,1.134,.062,.031,1.87,.034,ice,0,lamp)
    }
    for(let i=1;i<=9;i++){
      box(m,0,i*.297,0,.657,.063,.096,steel)
      for(let j=-3;j<=3;j++)box(m,j*.076,i*.297+.03,0,.03,.012,.093,black)
    }
    box(m,0,2.194,-.064,.93,.28,.102,black)
    label(m,0,2.191,.045,.85,.165,'02   ↑','#ffc066')
    box(m,0,.003,.574,.777,.012,.078,yellow)
    for(const [a,b] of pits){
      railLine(frame(o,aisle*s,floor,(a+b)/2),b-a)
      for(const z of [a,b])railLine(frame(o,(aisle+side)*.5*s,floor,z,0,pi/2),side-aisle)
    }
  }
}


// Intermodal units share the same corner castings in the wells and on the crane.
function freight(k){
  const {box,label,lamp}=k
  function unit(m,paint,id,h=2.04){
    box(m,0,0,0,2.19,h,6.55,paint)
    for(let j=-3;j<=3;j++)box(m,j*.265,h/2+.021,0,.14,.04,6.38,paint)
    for(const s of sides){
      for(let j=-12;j<=12;j++)box(m,s*1.119,0,j*.25,.052,h-.18,.106,paint)
      for(const t of sides){
        box(m,1.127*s,t*(h/2-.04),0,.112,.125,6.58,steel)
        box(m,s*1.072,0,t*3.28,.135,h,.14,nickel)
        for(const u of sides)box(m,s*1.078,u*(h/2-.044),t*3.28,.18,.143,.176,dark)
      }
      const door=frame(m,0,0,3.28*s,0,s===1?0:pi)
      for(const t of sides){
        box(door,t*.504,0,.03,.953,h-.147,.056,dark)
        box(door,t*.504,0,.071,.856,h-.253,.054,paint)
        for(const x of [.296,.762])box(door,t*x,0,.123,.043,h-.14,.052,nickel)
        box(door,t*.53,-.189,.158,.461,.063,.068,black)
      }
      if(id){
        const flank=frame(m,1.151*s,.164,1.42*s,0,s*pi/2)
        box(flank,0,0,.021,2.617,.641,.032,black)
        label(flank,0,0,.04,2.412,.33,id)
        for(let i=0;i<5;i++)box(m,s*1.159,-.36,s*(-2.03+.162*i),.034,.218,.093,orange)
        box(door,0,.379,.134,1.616,.364,.029,black)
        label(door,0,.378,.154,1.565,.227,id)
      }
    }
  }
  for(const s of sides)for(const [i,[a,b]] of pits.entries()){
    const m=frame(o,(aisle+side)*.5*s,0,(a+b)/2)
    box(m,0,hold.wellBottom,0,3,.27,b-a,black)
    for(const t of sides){
      box(m,t*1.513,-4.427,0,.143,6.42,b-a,steel)
      box(m,0,-4.427,t*(b-a)*.5,3,6.42,.143,steel)
      for(let j=-3;j<=3;j++){
        box(m,1.39*t,-4.427,j,.13,6.39,.186,dark)
        box(m,1.39*t,-1.526,j,.148,.081,.19,yellow,0,lamp)
      }
    }
    const n=i===0?(s<0?4:3):(s<0?2:4)
    for(let j=0;j<n;j++){
      unit(frame(m,0,-6.404+j*2.102,0),[blue,rust,ivory,teal,orange][j+i],j===n-1?'FSCU  71'+(341+s+73*i):'')
    }
  }
  // Raised transfer load, with independent bogies, hoists and four sling points.
  const load=frame(o,0,0,21.88)
  unit(frame(load,0,1.836,0),rust,'FSCU  51302',1.405)
  for(let i=-6;i<=6;i++)box(load,0,1.102,.505*i,2.108,.076,.099,dark)
  for(const s of sides){
    box(load,s*1.04,1.078,0,.157,.107,6.597,steel)
    for(const z of [-2.21,0,2.21])box(load,s*1.04,1.02,z,.103,.022,.631,yellow,0,lamp)
    const beam=frame(load,0,4.001,s*2.72)
    box(beam,0,0,0,6.411,.521,.27,orange)
    for(const t of sides){
      box(beam,0,t*.246,0,6.49,.083,.436,dark)
      box(beam,t*3.09,.207,0,.764,.285,1.015,steel)
      box(beam,t*3.09,.462,0,.179,.393,.914,black)
      box(beam,t*2.606,-.306,0,.187,.125,.237,yellow,0,lamp)
      box(beam,t*.978,-.406,0,.389,.409,.385,black)
      box(beam,t*.978,-.581,0,.426,.147,.404,nickel)
      for(const z of [-.083,.083])box(beam,t*.978,-1,z,.036,.734,.036,nickel)
      label(frame(beam,0,0,.142*t,0,t<0?pi:0),0,0,0,1.77,.268,'SWL  32 t','#181d21')
    }
    box(beam,0,-1.346,0,2.328,.165,.22,orange)
    box(load,s*1.078,2.629,0,.138,.152,6.664,orange)
  }
}

function lanes(k){
  const {box,label,lamp}=k
  const m=frame(o,0,floor+.004,0)
  for(const s of sides){
    box(m,s*1.21,0,18.337,.048,.006,31.43,ivory)
    for(let i=0;i<32;i++){
      box(m,s*1.335,0,2.83+i,.059,.006,.47,orange)
      box(m,s*1.11,0,2.83+i,.083,.008,.063,ice,0,lamp)
    }
    for(const z of [8.59,12.31,21.96,31.43]){
      for(let i=0;i<3;i++)box(frame(m,s*.256,0,z-.246*i,0,-s*.47),0,0,0,.601,.008,.093,ivory)
    }
  }
  for(const [z,text] of [[7.57,'01'],[21.026,'02'],[32.51,'EVA']])
    label(frame(m,0,.007,z,-pi/2,pi),0,0,0,1.432,.658,text,'#efb865')
}

export function cargoDeck(scene,transfer=false){
  const room=new T.Group()
  room.name='YX-14 / Freight deck'
  scene.add(room)
  const k=cabinKit(room)
  plates(room,k)
  forebody(k,transfer)
  shell(k)
  galleries(k)
  freight(k)
  lanes(k)
  k.build()
  for(const [x,y,z,color,power] of [[0,3.42,10.8,0xe6f6ff,38],
    [1.92,1.77,21.8,0xffd2a1,17],[0,3.42,31.6,0xc1e4ff,38]]){
    const light=new T.PointLight(color,power,10.6,2)
    light.position.set(x,y,z)
    room.add(light)
  }
  return room
}

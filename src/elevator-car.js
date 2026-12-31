import * as T from 'three'
import {origin as o,cabinKit,frame,meshAt} from './cabin-kit.js'
import {elevator} from './earthworks.js'
import {car,fittings} from './lift-motion.js'
import {servicePanels} from './lift-fittings.js'
import {kestrel} from './kestrel.js'
import {habitatKit} from './habitat-kit.js'
import {observatory} from './lift-observatory.js'

export const hull=0xb4b7b2,steel=0x767e82,slate=0x354049,black=0x131d23
export const orange=0xc97028,white=0xf9f2dc,ice=0xc5efff
const sides=[-1,1]
const blue=0x194760,gold=0xe8a447,cream=0xdbd7c9,teal=0x36686f
export function elevatorCar(scene){
  const root=new T.Group()
  scene.add(root)
  const kit=habitatKit(root)
  const {box,disk,label,lamp,metal,rubber,tube,joint}=kit
  const doors=[]
  // A drop window under the forward observation bay looks along the tether.
  // The pressure glazing spans the gap between structural floor rails.
  const glass=new T.MeshBasicMaterial({color:0x72bdda,transparent:true,opacity:.048,depthWrite:false,side:T.DoubleSide})
  const board=observatory(root,kit)
  box(o,0,-.23,2.57,10.12,.39,5.03,slate)
  box(o,0,4.55,-.5,10.48,.48,11.36,slate,.08)
  for(let i=-4;i<=4;i++){
    box(o,i*1.1,4.26,-.45,1.08,.13,10.86,i%2?steel:hull,.028)
    for(let j=0;j<4;j++)box(o,i*1.1,4.17,1.5+j*.23,.89,.068,.081,black)
    for(let j=0;j<4;j++)box(o,i*1.1,-.03,.74+1.224*j,1.09,.06,1.215,i%2?0x505960:0x464d50)
  }
  for(const s of sides){
    box(o,s*4.73,-.19,-2.98,.73,.38,6.17,steel)
    box(o,s*4.39,0,-2.85,.052,.012,5.76,ice,0,lamp)
    box(o,s*2.26,.007,2.57,.075,.014,4.86,orange)
    box(o,s*2.13,.009,2.57,.015,.018,4.86,white)
    box(o,s*2.3,4.117,-.39,.31,.28,9.83,black)
    box(o,s*2.3,3.963,-.39,.186,.031,9.77,white,0,lamp)
    for(const z of [-5.9,-2.42,1.35,4.89]){
      box(o,5*s,2.16,z,.31,4.47,.32,slate,.044)
      box(o,4.819*s,2.16,z,.073,4.48,.12,hull,.016)
      for(const y of [.24,3.88])box(o,4.86*s,y,z,.34,.32,.42,steel,.03)
    }
    // Parallel linear motor shoes and a second pressure seal at the sill.
    box(o,s*5,.28,-2.48,.38,.58,7.25,slate)
    box(o,s*5,3.99,-.49,.46,.72,11.25,slate)
    const wing=frame(o,s*4.78,3.21,3.08,0,-s*Math.PI/2)
    box(wing,0,0,0,3.45,.72,.3,blue)
    label(wing,0,0,.154,3.12,.28,s>0?'机库  /  HANGAR':'货舱  /  CARGO','#ffe3ae')
    box(wing,0,-.35,.17,3.25,.051,.08,ice,0,lamp)
    tube(o,[[4.9*s,1,-5.72],[4.69*s,1,-5.62],[4.69*s,1,.17],[4.9*s,.99,.24]],.042,orange,metal,5)
    // The linear motors are separated from the passenger deck by a
    // continuous oil-tight inspection liner, not open to the shaft.
    for(let j=0;j<3;j++){
      const liner=frame(o,s*4.815,1.973,-4.51+j*2.17,0,-s*Math.PI/2)
      box(liner,0,0,-.058,2.141,3.448,.098,slate)
      box(liner,0,.05,.01,2.042,2.871,.064,j===1?steel:hull)
      box(liner,0,.646,.056,1.87,.25,.042,black)
      for(let n=0;n<3;n++)box(liner,0,.573+n*.072,.088,1.708,.032,.032,steel)
      for(const a of sides){
        box(liner,a*.858,-.269,.064,.047,.492,.063,black)
        box(liner,a*.858,-.294,.109,.03,.336,.028,gold)
      }
      box(liner,0,-1.216,.073,1.97,.167,.084,black)
      box(liner,0,-1.209,.119,1.412,.037,.018,ice,0,lamp)
      if(j===1)label(liner,0,.012,.068,1.272,.215,s>0?'01   /   LINE H':'02   /   LINE C','#dde2dc','#182e39')
    }
    for(const z of [-5.68,4.97]){
      box(o,s*4.29,2.07,z,.32,4.29,.28,slate,.044)
      box(o,s*4.29,2.05,z+.157,.093,2.54,.037,ice,0,lamp)
    }
    box(o,s*3.69,2.16,4.98,2.7,4.32,.33,steel)
    box(o,s*3.46,1.96,4.72,1.53,3.4,.24,hull,.07)
    box(o,s*2.43,2.04,5,.17,4.16,.51,orange)
    const jamb=frame(o,s*3.51,1.69,4.57,0,Math.PI)
    box(jamb,0,0,0,.84,.68,.16,slate,.034)
    label(jamb,0,0,.087,.68,.138,'CAB   01','#ffe0ac')
    label(o,s*3.64,1.81,5.167,1.84,.32,'01   /   SQ','#f9ead6','#263039')
    const door=joint(frame(o,0,0,5),()=>{
      box(o,s*1.18,1.73,0,2.358,3.46,.184,slate,.023)
      for(const r of sides)box(o,s*1.18,1.73,.09*r,2.17,3.16,.06,hull,.012)
      box(o,s*.17,1.73,0,.11,3.29,.29,orange)
      for(const y of [.293,2.917]){
        box(o,s*1.263,y,-.139,1.92,.191,.041,steel)
        for(const a of sides)box(o,s*1.263+a*.786,y,-.169,.237,.104,.029,black)
      }
      const skin=frame(o,s*1.27,1.64,-.135,0,Math.PI)
      box(skin,0,0,0,1.069,1.915,.056,steel)
      box(skin,0,.157,.044,.947,1.448,.062,0x838c89)
      box(skin,0,.328,.084,.81,.249,.044,slate)
      label(skin,0,.329,.109,.71,.123,s>0?'01    /    SQ':'ITA    /    01')
      for(let i=0;i<4;i++)box(skin,0,-.861+i*.062,.058,.801,.031,.036,black)
      box(o,s*.59,1.77,-.149,.17,.91,.023,black)
      box(o,s*.59,1.77,-.167,.029,.76,.017,ice,0,lamp)
    })
    doors.push([door,s])
  }
  box(o,0,3.99,5,5.14,1.14,.48,slate)
  label(o,0,3.932,5.252,4.47,.322,'01    /    EQUATOR    ↓','#f5d599')
  box(o,0,3.52,5.244,4.7,.053,.038,ice,0,lamp)
  box(o,0,-.13,-5.92,10.21,.48,.6,slate)
  box(o,0,.117,-5.73,9.67,.038,.061,white,0,lamp)
  box(o,0,3.99,-5.96,10.31,.54,.56,slate)
  box(o,0,.008,.19,8.96,.017,.099,orange)
  // The landing sensor is visible from both aisles and from inside the car.
  for(const s of sides){
    box(o,1.8*s,.007,-2.75,.058,.012,5.8,gold,0,lamp)
    for(let j=0;j<9;j++)box(o,1.91*s,.007,-.14-.63*j,.14,.013,.057,white)
  }
  box(o,0,.005,.73,3.48,.01,.72,blue)
  label(frame(o,0,.016,.73,-Math.PI/2),0,0,0,3.23,.33,'站定发车    /    STAND  2.5 s','#ffdc91')
  for(let i=-18;i<=18;i++)box(o,i*.234,.017,.296,.026,.018,i%4?.075:.14,white)
  for(const x of [-3.34,3.34]){
    box(o,x,2,-5.91,.142,4,.184,slate,.021)
    for(const y of [.44,1.55,2.66])disk(o,x,y,-5.806,.04,.035,steel,metal)
    box(o,x,-.12,-2.72,.084,.223,5.75,black,0,rubber)
  }
  const quarters=passengerBridge(root,kit,glass)
  const holdKit=cabinKit(root)
  const manifest=freight(root,holdKit)
  holdKit.build()
  const supply=serviceEquipment(kit)
  return (u,p,eye,view)=>{
    if(!view&&Math.abs(eye.x)<13&&eye.z<21)board(p,u)
    supply(p.service,p.clock)
    for(const [door,s] of doors)door.position.x=s*2.37*u*u*(3-2*u)
    quarters(eye,view)
    manifest(p.freight,eye,view)
  }
}

// A single active dispenser follows the selected service point on either
// wing. No updates or extra draw calls for the other counters.
function serviceEquipment({box,disk,joint,lamp}){
  const packet=joint(o,()=>{
    box(o,0,1.043,0,.69,.046,.43,steel)
    for(const s of sides){
      box(o,s*.153,1.093,0,.282,.071,.36,cream,.023)
      box(o,s*.153,1.132,0,.26,.016,.23,s>0?orange:blue)
      box(o,s*.153,1.144,.018,.14,.01,.019,white)
    }
    box(o,0,1.061,.214,.65,.044,.03,gold)
  })
  const pour=joint(o,()=>{
    const tap=frame(o,.21,1.38,-.098,Math.PI/2)
    disk(tap,0,0,0,.009,.38,0xaedbef,lamp)
  })
  const busy=joint(o,()=>{
    box(o,.75,1.52,.051,.19,.074,.018,0xff6733,0,lamp)
  })
  return (action,clock)=>{
    const kind=action?.item.kind
    packet.visible=kind==='meal'
    pour.visible=kind==='water'
    busy.visible=kind==='wash'
    if(!action)return
    const {item,x,started}=action
    const t=clock-started,lip=item.z+item.d/2
    if(packet.visible){
      const slide=T.MathUtils.smoothstep(Math.min(t,2.5-t),0,.58)
      packet.position.set(x,0,lip-.72+.69*slide)
    }
    if(pour.visible){
      pour.position.set(x,0,lip)
      pour.visible=t>.15&&t<2.1
    }
    if(busy.visible)busy.position.set(x,0,lip)
  }
}

// The transverse passenger bridge is sealed from both freight bays. The
// fore gallery, service aisle and doors face the same way on both sides.
function passengerBridge(root,kit,glass){
  const {box,label,lamp,disk,metal}=kit
  const panel=servicePanels(kit)
  for(const s of sides){
    const deck=frame(o,s*25.5,0,0)
    kit.floor(deck,0,.002,-.514,40.98,10.933,0x66747c,40,10)
    for(const b of fittings)kit.contact(o,b.x*s,.004,b.z,b.w+.916,b.d+1.4)
    kit.contact(deck,0,.004,4.456,62,1.191)
    box(deck,0,-.38,-.48,41,.72,11,slate)
    box(deck,0,4.56,-.48,41,.52,11,steel)
    box(deck,0,2.1,4.89,41,4.22,.2,slate)
    box(deck,0,1.7,4.69,41,3.28,.2,cream)
    box(deck,0,.18,4.52,41,.36,.25,black)
    const aft=frame(deck,0,0,4.51,0,Math.PI)
    for(let i=-6;i<=6;i++){
      const x=i*3.1
      box(aft,x,1.8,0,.084,3.2,.18,steel)
      box(aft,x+1.55,1.15,.1,3.1,.095,.11,0xc4894a)
      box(aft,x+1.55,.48,.022,3.02,.19,.07,steel)
      box(aft,x+1.55,2.95,.016,2.83,.25,.061,steel)
      for(let j=0;j<3;j++)box(aft,x+1.55,2.87+j*.078,.055,2.71,.046,.06,black)
      if(i%5){
        box(aft,x+1.55,1.96,.004,2.77,1.24,.14,hull)
        box(aft,x+1.55,1.96,.082,2.62,1.12,.054,cream)
        if(i%3===0)panel(aft,x+1.55,1.99,.117,2.37,.72,s>0?'hangar':'cargo')
        else{
          box(aft,x+1.55,1.93,.113,.012,1.08,.023,steel)
          panel(aft,x+.72,2.26,.114,.51,.24,'tag')
          for(const k of sides)box(aft,x+1.55+.123*k,1.94,.127,.082,.258,.052,slate)
        }
      }else{
        box(aft,x+1.55,.73,.06,1.18,.47,.19,0x91432c)
        panel(aft,x+1.55,.73,.162,.72,.34,'rescue')
      }
    }
    for(const x of [-13.95,1.55,13.95]){
      box(aft,x,2.07,.1,2.92,.77,.11,blue)
      label(aft,x,2.07,.164,2.59,.311,s>0?'EXIT   →   出口':'出口   ←   EXIT')
    }
    for(let i=0;i<20;i++){
      const x=s*(6.025+2.05*i)
      box(o,x,-.016,-.5,2.04,.032,10.94,i%2?0x546169:0x59656a)
      box(o,x,4.18,-.5,2,.26,10.87,cream)
      box(o,x-.91,3.93,-.5,.17,.24,10.85,slate)
    }
    for(const z of [-3.9,2.82]){
      for(const k of sides)box(deck,0,.007,z+k*1.16,40.95,.014,.066,z>0?gold:hull)
      box(deck,0,3.82,z,40.94,.22,.4,steel)
      // A segmented diffuser between two utility lines and acoustic baffles.
      const run=frame(deck,0,0,z,0,Math.PI/2)
      for(const k of sides)disk(run,.43*k,3.81,0,.065,40.89,k<0?0x805742:hull,metal,10)
      for(let i=0;i<10;i++){
        const x=(i-4.5)*4.05
        box(deck,x,3.7,z,3.83,.024,.22,z>0?0xffedd3:ice,0,lamp)
        box(deck,x+1.97,3.84,z,.15,.237,1.23,slate)
      }
      for(let i=0;i<10;i++){
        const x=s*(7.85+3.97*i)
        for(const a of sides)box(frame(o,x,.019,z+a*.15,0,s*a*.65),0,0,0,.09,.01,.43,white)
      }
    }
    // Guideway sleeve. The rails are outside the pressure envelope.
    box(o,s*8.23,2,-2.33,.49,4.42,7.32,slate)
    box(o,s*6.65,2,1.31,3.27,4.47,.16,steel)
    box(o,s*6.65,1.95,1.43,3.13,2.8,.15,blue)
    label(o,s*6.65,2.26,1.511,2.57,.37,s>0?'H  /  01    →':'←    C  /  02')
    label(o,s*6.65,1.67,1.511,2.72,.28,'餐饮   卧铺   盥洗','#ffdc99')
    box(o,s*5.1,2.15,-.51,.11,3.26,3.5,steel)
    for(const x of [8.35,45.83])box(o,s*x,2,-2.37,.31,4.31,7,steel)
    box(o,s*45.84,2.1,1.91,.32,4.26,5.96,steel)
    const end=frame(o,s*45.66,2.05,2.61,0,-s*Math.PI/2)
    box(end,0,0,0,3,.68,.1,blue)
    label(end,0,0,.061,2.78,.33,'ITA   /   双阙')
    // Recessed observation panes along both holds.
    const win=frame(o,s*27,0,-5.89)
    meshAt(root,frame(win,0,2,0),new T.PlaneGeometry(37,4.2),glass)
    box(win,0,.21,0,37.5,.42,.27,slate)
    box(win,0,3.81,0,37.5,.52,.32,slate)
    box(win,0,3.52,.083,37.5,.058,.173,hull)
    box(win,0,.437,.052,37.5,.045,.28,steel)
    disk(frame(win,0,1.01,.18,0,Math.PI/2),0,0,0,.045,37.3,gold,kit.enamel,12)
    for(let i=-4;i<=4;i++){
      box(win,i*4.56,2.05,0,.13,4.1,.31,steel)
      box(win,i*4.56,2.05,.161,.06,3.2,.023,black)
      for(const y of [.49,3.43])box(win,i*4.56,y,.104,.34,.17,.246,steel)
      box(win,i*4.56,1.01,.148,.116,.16,.24,slate)
      if(i%2===0)panel(win,i*4.56+(i>0?-1:1)*1.42,.218,.144,.93,.246,'seal')
    }
  }
  kit.build()
  // Keep each gallery independent of the opposite wing. In the viewing
  // well even the nearest counters are behind the two solid motor sleeves.
  const wings=sides.map(s=>{
    const group=new T.Group()
    for(const item of fittings)furnish(kit,frame(o,item.x*s,0,item.z),item,panel)
    kit.build(group)
    // Bake the warm canopy bounce and toe-kick occlusion into the fixed
    // equipment. No light attached to the player or additional shadow maps.
    for(const mesh of group.children){
      const {color,position,normal}=mesh.geometry.attributes
      if(!mesh.material.vertexColors||!mesh.material.isMeshStandardMaterial)continue
      for(let i=0;i<position.count;i++){
        const y=position.getY(i),z=normal.getZ(i)
        const indirect=.58+.5*T.MathUtils.smoothstep(y,0,.91)
        const wash=Math.max(0,z*.5+normal.getY(i)*.68)
        const warmth=wash*T.MathUtils.smoothstep(y,.38,1.36)
        color.setXYZ(i,color.getX(i)*(indirect+.74*warmth),
          color.getY(i)*(indirect+.5*warmth),color.getZ(i)*(indirect+.23*warmth))
      }
    }
    root.add(group)
    return group
  })
  return (eye,view)=>{
    for(let i=0;i<wings.length;i++)
      wings[i].visible=view||eye.z>1.31||eye.x*sides[i]>4.7
  }
}

function furnish(kit,m,item,panel){
  const {box,disk,label,lamp,tube,fabric}=kit,{kind,w,d}=item
  const front=d/2,face=frame(m,0,0,front)
  if(kind==='table'){
    box(m,0,.41,0,.32,.82,1.32,steel)
    box(m,0,.052,0,.74,.104,1.94,slate)
    box(m,0,.74,0,1.02,.12,1.96,black)
    box(m,0,.83,0,1.16,.1,2.13,0xb99468,.032)
    for(const s of sides){
      box(m,1.11*s,.25,0,.69,.5,2.22,slate)
      box(m,1.11*s,.5,0,.7,.16,2.25,teal,.067,fabric)
      box(m,1.45*s,.76,0,.19,1,2.25,teal,.078,fabric)
      box(m,1.1*s,.233,1.131,.56,.308,.04,hull)
      box(m,1.1*s,.273,1.16,.21,.064,.037,black)
      box(m,1.1*s,.06,0,.79,.115,2.27,black)
      box(m,1.354*s,.921,0,.018,.012,2.12,0x629795,0,fabric)
      box(m,1.33*s,.918,0,.082,.69,.021,0x143737,0,fabric)
      for(const k of sides){
        box(m,s*1.33,1.166,.53*k,.103,.223,.71,0xa09a83,.027,fabric)
        box(m,s*1.217,.594,.415*k,.141,.07,.11,black)
        box(m,s*1.217,.634,.415*k,.076,.024,.076,orange)
      }
      box(m,.535*s,.89,0,.041,.035,2.09,steel)
      const top=frame(m,.213*s,.883,s*.54,-Math.PI/2)
      box(top,0,0,.01,.434,.6,.022,slate)
      if((item.x>25)===(s>0)){
        disk(top,0,-.083,.04,.157,.043,cream)
        disk(top,0,-.083,.065,.128,.02,0x9b7150)
        disk(top,0,.17,.112,.06,.166,cream)
        disk(top,0,.17,.201,.062,.02,black)
      }else{
        const pad=frame(top,0,0,.056,.093,0,.13)
        box(top,0,.15,.039,.215,.069,.058,black)
        box(pad,0,0,0,.343,.514,.041,black)
        panel(frame(pad,0,0,.023,0,0,Math.PI/2),0,0,0,.465,.262,'pad')
      }
    }
    box(m,0,3.18,0,.7,.15,1.84,blue)
    box(m,0,3.09,0,.56,.04,1.65,0xffdfb9,0,lamp)
    for(const s of sides)box(m,0,3.58,s*.68,.044,.78,.044,steel)
    return
  }
  const color=kind==='bunk'?teal:kind==='wash'?blue:0x9e561e
  box(m,0,1.64,-front+.07,w,3.28,.14,slate)
  box(m,0,.12,0,w,.237,d-.025,black)
  box(m,0,3,0,w,.52,d+.02,slate)
  box(face,0,3.01,.026,w-.133,.385,.066,color)
  box(face,0,3.229,.035,w-.115,.031,.069,hull)
  box(face,0,2.785,.032,w-.16,.044,.076,black)
  // Supply and return at the back of each pressurised service block.
  box(m,0,3.68,-front+.28,.57,.84,.394,steel)
  box(m,0,3.4,-front+.28,.72,.117,.53,black)
  box(m,0,3.91,-front+.28,.66,.087,.47,hull)
  const rear=frame(m,0,0,-front-.005,0,Math.PI)
  for(const k of sides){
    box(rear,k*w*.435,1.53,0,.115,2.91,.08,steel)
    box(face,k*(w*.5-.069),1.47,.023,.104,2.5,.083,steel)
    box(face,k*(w*.5-.067),.381,.047,.143,.31,.073,black)
  }
  panel(rear,0,1.59,.015,w*.72,w*.195,'back')
  box(rear,0,2.95,.02,w-.09,.115,.081,color)
  box(face,0,2.72,0,w-.18,.04,.071,white,0,lamp)
  for(const s of sides)box(m,s*(w/2-.057),1.46,0,.11,2.56,d-.02,cream)
  const name={water:'饮用水 / H₂O',meal:'航程餐饮   /   GALLEY',bunk:'卧铺  /  REST',wash:'盥洗  /  WC'}[kind]
  label(face,0,3.013,.068,w-.33,.203,name)
  if(kind==='bunk'){
    for(const y of [.3,1.53]){
      box(m,0,y,0,2.5,.14,2.51,steel)
      box(m,0,y+.19,0,2.39,.24,2.2,0xbac4c0,.084,fabric)
      box(m,-.86,y+.37,.32,.51,.17,1.21,cream,.079,fabric)
      box(m,.37,y+.345,.11,1.47,.105,1.89,teal,.048,fabric)
      box(m,-.34,y+.411,.125,.181,.049,1.88,0x68918e,0,fabric)
      for(let j=0;j<5;j++)box(m,-.13+.245*j,y+.398,.092,.012,.012,1.8,0x28504c,0,fabric)
      box(m,0,y+1.108,.77,1.82,.083,.106,slate)
      box(m,0,y+1.061,.77,1.69,.019,.054,0xffefcd,0,lamp)
      box(m,0,y+.027,1.255,2.46,.163,.073,slate)
      panel(face,-.377,y+.025,.008,.296,.14,'sleep'+((item.x>34?2:0)+(y>1?1:0)))
      panel(m,-.51,y+.76,-1.143,.71,.256,'vent')
      // Accordion curtain held to one side, with a short retaining strap.
      const folds=item.x>34&&y>1?14:5
      for(let j=0;j<folds;j++){
        const crease=frame(m,1.115-.073*j,y+.593,1.131,0,j%2?.76:-.76)
        box(crease,0,0,0,.11,1.023,.025,j%2?0x354d55:0x547379,0,fabric)
      }
      if(folds===5)box(m,.99,y+.608,1.183,.43,.089,.041,0xaa7245,0,fabric)
      box(m,.21,y+.262,1.155,.913,.051,.048,gold)
      for(const x of [-.211,.612])box(m,x,y+.165,1.155,.046,.199,.041,steel)
    }
    for(const x of [-1.2,-.81])box(face,x,.89,-.035,.061,1.78,.062,gold)
    for(let i=1;i<=5;i++)box(face,-1,.28*i,.006,.38,.045,.046,steel)
  }else if(kind==='wash'){
    // Enclosed vacuum WC, privacy door and occupancy indicator.
    box(face,0,1.43,-.15,w-.17,2.54,.16,cream)
    box(face,0,1.43,-.042,.074,2.53,.076,steel)
    box(face,.75,1.44,-.03,.32,.5,.1,black)
    box(face,.75,1.52,.028,.18,.066,.028,0x8bffcc,0,lamp)
    panel(face,.75,1.34,.028,.282,.135,'latch')
    for(const s of sides){
      box(face,.591*s,.328,-.063,.976,.125,.05,steel)
      box(face,.591*s,1.762,-.064,1.044,.091,.055,blue)
      panel(face,.591*s,2.319,-.058,.684,.289,'vent')
      box(face,1.012*s,1.46,-.038,.044,2.457,.086,steel)
    }
    for(const x of [-.18,.18])tube(face,[[x,.88,-.04],[x,.94,.064],[x,1.44,.064],[x,1.5,-.04]],.019,steel)
  }else{
    box(m,0,1.43,-.39,w-.18,2.53,d-1.12,steel)
    box(face,0,.56,-.45,w-.22,.75,.86,slate)
    box(face,0,.96,-.43,w-.16,.09,.94,steel)
    box(face,0,.993,-.416,w-.18,.032,.836,hull)
    box(face,0,.903,.013,w-.22,.019,.034,0xc09565)
    for(const s of sides){
      const width=(w-.33)*.5
      box(face,s*width*.5,.564,-.026,width-.023,.603,.084,hull)
      panel(face,s*width*.5,.43,.019,Math.min(1.57,width*.77),.201,'vent')
      box(face,s*width*.5,.736,.022,width*.45,.091,.063,slate)
      box(face,s*width*.5,.731,.053,width*.373,.048,.031,steel)
    }
    if(kind==='meal'){
      for(let i=-2;i<=2;i++){
        box(face,i*.91,1.82,-.61,.865,1.57,.56,slate)
        for(let j=0;j<3;j++){
          const x=i*.91,y=1.31+j*.5
          if(i===0&&j===0){
            // Keep a real slot for the moving meal carrier.
            box(face,0,y+.062,-.277,.82,.308,.191,black)
            panel(face,0,y+.052,-.176,.372,.176,'tray')
            box(face,0,y+.204,-.135,.749,.018,.067,0xffd6a0,0,lamp)
            continue
          }
          box(face,x,y,-.273,.792,.442,.145,j===2?0xadb0a9:hull)
          box(face,x-.054,y+.029,-.19,.583,.302,.033,black)
          panel(face,x-.054,y+.03,-.17,.546,.263,'bin'+((2-j)*5+i+2))
          box(face,x+.303,y,-.162,.082,.334,.115,slate)
          box(face,x+.302,y+.003,-.091,.058,.226,.046,steel)
          box(face,x-.145,y-.155,-.188,.344,.033,.049,steel)
          box(face,x+.19,y-.155,-.179,.085,.028,.044,j===2?0xffc583:0xa6ddcb,0,lamp)
        }
      }
    }else{
      box(face,0,1.81,-.41,1.22,1.58,.45,blue)
      box(face,0,1.39,-.21,.84,.71,.07,black)
      box(face,0,2.254,-.163,.887,.49,.069,slate)
      panel(face,0,2.254,-.12,.794,.391,'tap')
      box(face,0,1.816,-.104,.884,.159,.191,steel)
      box(face,0,1.728,-.08,.818,.016,.159,0xffe6ba,0,lamp)
      box(face,0,1.017,-.13,.872,.018,.249,slate)
      for(const x of [-.662,.663]){
        box(face,x,1.794,-.3,.053,1.46,.151,steel)
        panel(face,x,1.434,-.212,.087,.26,'vent')
      }
      for(const s of sides){
        const head=frame(face,.21*s,1.68,-.098,Math.PI/2)
        disk(head,0,0,0,.056,.17,hull)
        disk(head,0,0,.081,.041,.052,steel)
        disk(head,0,.01,.57,.076,.2,cream,kit.enamel)
        disk(head,0,.01,.47,.08,.011,steel)
        disk(head,0,.01,.46,.066,.008,black)
        disk(head,0,.01,.613,.078,.036,s>0?orange:teal,kit.enamel)
        box(face,.21*s,1.95,-.16,.18,.14,.063,s>0?orange:ice,0,lamp)
      }
    }
  }
}

// Freight has its own roll-on deck and end loading doors. A movable
// blast curtain isolates the gallery during a transfer at either terminal.
function freight(root,kit){
  const {box,tube,label,lamp,metal,joint}=kit
  const holds=[]
  // B01-3 Feiliang. Three triangulated shoulders carry the pressurised
  // pods from a common box keel. Keep the centreline clear below the keel
  // for the glass deck and both end loading doors clear of the stays.
  box(o,0,6.7,-2,91.7,2.68,7.8,slate)
  box(o,0,7.1,2.03,89.4,.62,.43,hull)
  box(o,0,6.38,2.09,87.3,.24,.57,black)
  box(o,0,5,-.78,91.6,.72,8.16,steel)
  for(const y of [12,24,39])box(o,0,y,-4.6,18.6,2.42,2.62,steel)
  // Upper and lower longitudinal chords lead straight into the twin
  // linear-motor shoes. The open web resists pitching from a partial load.
  for(const s of sides){
    const x=s*6.46
    for(let i=0;i<5;i++){
      const y=9.67+i*8
      box(o,x,y,-.81,3.36,7.31,5.07,steel)
      box(o,x,y,-3.39,2.71,5.71,.66,slate)
      box(o,x,y,1.84,2.75,6.07,.59,hull)
      box(o,x,y,2.15,1.7,5.09,.19,slate)
      for(let j=-2;j<=2;j++)box(o,x,y+j*.85,2.38,1.5,.25,.31,steel)
      box(o,x,y+3.49,-.81,3.61,.33,5.25,orange)
      box(o,x,y+3.73,-.81,3.79,.15,5.43,black)
      box(o,x,y+3.87,-.81,3.81,.14,5.52,ice,0,lamp)
    }
    for(const y of [33.2,42.2]){
      box(o,x,y,-30.1,1.69,1.52,55.8,steel)
      box(o,x+s*.87,y,-30.1,.23,.68,55.6,cream)
    }
    for(let j=0;j<6;j++){
      const p=frame(o,x,37.7,-7.5-j*9,j%2?-Math.PI/4:Math.PI/4)
      box(p,0,0,0,.83,12.6,.77,hull)
    }
    for(const z of [-8,-31,-55]){
      box(o,x,37.7,z,1.88,10.33,2.2,slate)
      box(o,x,43.51,z,2.1,1.37,2.5,orange)
    }
  }
  for(const z of [-8,-31,-55]){
    box(o,0,40.2,z,13,4.2,5,slate)
    box(o,0,42.94,z,13,1.4,5.65,cream)
    box(o,0,33.3,z,13,1.42,2.5,steel)
  }
  // Forward inspection cab. Its two narrow glazing bands match the
  // recessed windows of the bridge built into the B-series white model.
  box(o,0,40.19,-55.28,17.71,6.96,9.6,hull,.35)
  for(const y of [39.21,41.91]){
    box(o,0,y,-60.06,17.52,1.48,.33,black)
    for(let j=-4;j<=4;j++)box(o,j*1.913,y,-60.25,1.74,1.24,.14,blue)
    box(o,0,y+.82,-60.14,17.79,.17,.88,cream)
  }
  box(o,0,36.69,-55.29,18.2,.77,9.86,orange)
  box(o,0,43.98,-55.29,18.14,.74,10.61,cream)
  box(o,0,44.65,-55.29,8.76,.64,6.4,slate)
  const crest=frame(o,0,34.21,-55.31,0,Math.PI)
  box(crest,0,0,0,11.9,3.27,2.9,blue)
  label(crest,0,0,1.461,10.3,1.44,'ITA  /  MANTA','#ffebbc')
  const slope=Math.atan2(20.5,37)
  for(const s of sides){
    const c=27*s,deck=frame(o,c,0,0),end=car.holdEnd
    for(const z of [-8,-31,-55]){
      const shoulder=frame(o,s*23.5,32.25,z,0,0,-s*slope)
      box(shoulder,0,0,0,42.31,4.46,5.26,slate)
      box(shoulder,0,2.23,0,43.8,.64,6.22,hull)
      box(shoulder,0,-2.23,0,42.47,.56,5.75,steel)
      box(shoulder,0,2.57,0,41.5,.124,3.98,blue)
      for(const a of sides){
        box(shoulder,0,.23,2.67*a,41,2.41,.33,black)
        box(shoulder,0,-1.79,2.78*a,42,.42,.31,orange)
      }
      for(let j=0;j<6;j++){
        const p=s*(j*6.45-16.14)
        box(shoulder,p,2.87,0,1.27,1.13,7.06,steel)
        box(shoulder,p,3.47,0,.83,.16,6.55,cream)
        for(const a of sides){
          box(shoulder,p,.31,a*2.86,1.15,4.35,.72,hull)
          box(shoulder,p,.31,a*3.25,.53,1.24,.12,slate)
          if(j<5)box(shoulder,p+s*3.23,.24,2.85*a,4.55,1.29,.21,blue)
        }
      }
      // Hanging saddles and diagonal links carry the force into the
      // existing roof bulkheads instead of the cargo door tracks.
      box(deck,0,21.33,z,37.98,.78,1.04,steel)
      for(const offset of [-15,15]){
        box(deck,offset,21.94,z,2.1,1.58,2.52,orange)
        box(deck,offset,22.72,z,2.19,.31,2.62,hull)
      }
      box(o,42*s,22.29,z,6.1,3.12,6.61,steel)
      box(o,44.72*s,22.33,z,1.43,3.22,6.66,orange)
      box(o,45.51*s,22.42,z,.28,.78,4.15,ice,0,lamp)
      for(const a of sides){
        const hinge=frame(o,s*42.2,22.29,z+3.32*a,0,a<0?Math.PI:0)
        kit.disk(hinge,0,0,0,1.38,.46,slate)
        kit.disk(hinge,0,0,.24,1.01,.2,hull)
        kit.disk(hinge,0,0,.38,.71,.16,orange)
        kit.disk(hinge,0,0,.51,.36,.18,steel)
      }
      for(const a of sides){
        tube(o,[[s*6.46,33.2,z],[s*12,22.53,z+a*.64]],.49,steel,metal)
        tube(o,[[s*12,22.53,z+a*.64],[s*24,30.94,z+a*1.44]],.48,hull,metal)
      }
    }
    // Each stay spans one bay only. Long straight stays from the main
    // bogie would cut through the intermediate shoulder at z = -31.
    for(const [start,z] of [[-8,-31],[-31,-55]]){
      for(const a of sides){
        tube(o,[[s*6.46+.43*a,43.41,start],[s*41.7+.48*a,23.34,z]],.144,steel,metal)
        tube(o,[[s*6.46+.43*a,33.27,start],[s*12+.48*a,22.34,z]],.128,hull,metal)
      }
      box(o,s*41.7,23.36,z+2.4,2.1,.91,1.76,slate)
      box(o,s*41.7,23.87,z+2.4,1.42,.22,1.52,gold)
    }
    box(deck,0,1.88,4.95,40,5.38,.18,steel)
    for(let j=-4;j<=4;j++){
      box(deck,4.26*j,1.81,5.041,4.02,4.41,.08,hull)
      box(deck,4.26*j,1.81,5.093,3.73,1.91,.05,blue)
      box(deck,4.26*j,1.79,5.12,3.42,1.62,.03,black)
    }
    box(deck,0,12.07,-5.8,37.46,13.74,1.23,steel)
    for(let j=-3;j<=3;j++){
      box(deck,5.22*j,12.89,-4.93,5.11,10.71,.66,hull)
      box(deck,5.22*j,12.89,-4.53,4.79,8.41,.44,slate)
      for(let i=-4;i<5;i++)box(deck,5.22*j,12.89+i*.87,-4.25,4.77,.34,.53,steel)
    }
    const mark=s>0?'01   /   AEROSPACE':'02   /   CARGO'
    box(deck,0,-1,-35,37.6,1.86,58,slate)
    box(deck,0,-.08,-35,36.8,.16,57.4,steel)
    // Transfer-table expansion joints, locking cleats and keep-out band.
    for(const z of [-7.4,-9.7,-12.6,-15.5]){
      box(deck,0,.007,z,36.35,.012,.056,black)
      for(const x of [-11,-5,0,5,11]){
        box(deck,x,.017,z,.716,.022,.236,slate)
        box(deck,x,.032,z,.288,.019,.089,hull)
      }
    }
    box(deck,0,.013,-10.2,35.6,.02,.395,black)
    for(let i=-25;i<=25;i++)box(frame(deck,i*.69,.031,-10.2,0,.61),0,0,0,.21,.016,.407,gold)
    for(const a of sides){
      box(deck,a*4.916,.015,-12,.113,.022,9.5,cream)
      for(let j=0;j<6;j++)box(deck,a*4.495,.015,-7.82-j*1.51,.497,.026,.071,ice,0,lamp)
    }
    box(deck,0,19.8,-35,37.5,.62,57.7,slate)
    box(deck,0,12,-6.39,37.5,16,.46,slate)
    // Multiple insulated roof runs lie between the crane tracks.
    for(let i=-3;i<=3;i++){
      box(deck,i*4.87,20.41,-35,4.64,.75,55,i%3===0?hull:steel)
      box(deck,i*4.87,20.84,-35,4.17,.18,50,i%3===0?blue:slate)
      for(let j=1;j<=8;j++)box(deck,i*4.87,20.98,-6-j*6.5,4.35,.15,.13,steel)
    }
    for(const a of sides){
      box(deck,a*18.55,9.76,-35,.51,19.7,57.65,slate)
      box(deck,a*17.07,15.51,-35,.87,1.03,56,steel)
      box(deck,a*16.69,15.02,-35,.15,.13,54,ice,0,lamp)
      for(const z of [-62,-54,-46,-38,-30,-22,-14,-6.6]){
        box(deck,a*18,9.8,z,.48,19.6,.61,steel)
        box(frame(deck,a*15,16.52,z,0,0,-a*.79),0,0,0,.51,8.5,.5,hull)
        box(deck,a*18.82,10,z,.35,20.6,.71,steel)
        box(deck,a*18.92,9,z,.37,12,.39,hull)
        for(const y of [1.6,18.3]){
          box(deck,a*18.97,y,z,.38,2,1.15,hull)
          box(deck,a*19.19,y,z,.056,.36,1.13,orange)
        }
        if(z<-9){
          for(const y of [2.2,7.2,12.2,17.2]){
            box(deck,a*18.85,y,z+4,.34,4.65,6.94,y>15?cream:hull)
            box(deck,a*19.06,y,z+4,.12,3.86,6.32,y>15?blue:steel)
          }
          box(frame(deck,a*19.24,9.36,z+4,z%16===-14?.47:-.47),0,0,0,.24,16.8,.4,slate)
        }
      }
      box(deck,a*8,.065,-35,.28,.13,56,black)
      box(deck,a*8,.15,-35,.09,.061,56,hull,0,metal)
      box(deck,a*13.5,.021,-35,.22,.04,56,gold)
      for(let j=0;j<27;j++)box(deck,a*14.48,.021,-8-2*j,1,.04,.12,cream)
      for(const z of [-61,-7]){
        const face=frame(deck,a*16,12.1,z,0,z<-50?0:Math.PI)
        box(face,0,0,0,3.3,14,.64,hull)
        box(face,0,0,.36,2.73,9,.25,blue)
      }
    }
    // Overhead gantry crane with rail bogies and a suspended lifting beam.
    for(const z of [-47,-16]){
      box(deck,0,17,z,35.6,1.18,1.52,gold)
      box(deck,0,16.4,z,34,.28,1.77,steel)
      box(deck,0,17,z+.78,33,.24,.057,black)
      box(deck,0,15.7,z,6,1.44,3,slate)
      box(deck,0,14.92,z,4.5,.11,.4,white,0,lamp)
      for(const a of sides)for(const t of sides)
        box(deck,a*2,14.14,z+t*.8,.043,1.86,.043,steel)
      box(deck,0,13.15,z,4.68,.38,2.2,orange)
    }
    const gate=frame(deck,0,0,end+.29)
    box(gate,0,9.8,0,37.6,19.7,.54,steel)
    box(gate,0,9.41,-.3,34.4,18.38,.28,slate)
    for(let j=0;j<11;j++){
      box(gate,0,1.23+1.57*j,-.49,33.64,1.47,.2,j===7?orange:hull)
      box(gate,0,1.23+1.57*j,.35,33.64,.09,.2,black)
    }
    for(const a of sides){
      box(gate,16.96*a,9.51,-.54,.76,18.76,.43,slate)
      box(gate,16.96*a,9.51,-.79,.17,14,.12,ice,0,lamp)
      box(gate,17.95*a,19.66,-.11,.74,.28,.37,orange,0,lamp)
    }
    const tag=frame(gate,0,6.34,-.63,0,Math.PI)
    box(tag,0,0,0,20,4,.32,blue)
    label(tag,0,0,.19,16.34,2.59,mark,'#fff2d5')
    box(deck,0,4.79,-6.13,25,1.54,.33,blue)
    label(deck,0,4.79,-5.94,9.5,.73,mark)
    const curtain=joint(frame(o,c,0,-6.8),()=>{
      box(o,0,2,0,36.88,4.82,.14,steel)
      for(let i=0;i<8;i++)box(o,0,.38+i*.5,.08,36.69,.056,.1,slate)
      box(o,0,.15,.09,36.76,.15,.12,gold)
      box(o,0,1.71,.12,6.87,.93,.15,slate)
      label(o,0,1.71,.201,5.67,.39,'TRANSFER  /  装卸联锁','#ffdea2')
    })
    const load=joint(deck,()=>{
      if(s>0)cradle(kit)
      else containerLoad(kit)
    })
    if(s>0){
      // Use a separate full-scale agency craft. The pilot's own ship remains
      // in its berth in orbit throughout the journey.
      const ship=kestrel()
      ship.rotation.y=-Math.PI/2
      ship.position.set(0,6.46,-23)
      ship.traverse(obj=>{if(obj.isLight)obj.visible=false})
      load.add(ship)
    }
    // In car coordinates, the closest and outboard edges bound every ray
    // that can reach the load through the gallery. The sleeve blocks both
    // the cargo and the very detailed ship from the observation floor.
    const bounds=new T.Box3().setFromObject(load)
    const edge=s>0?bounds.max.x:-bounds.min.x
    holds.push({curtain,load,key:s>0?'ship':'cargo',s,edge,near:bounds.max.z})
  }
  return (freight,eye,external)=>{
    for(const {curtain,load,key,s,edge,near} of holds){
      const state=freight[key]
      curtain.position.y=5*(1-state.cover)
      load.position.z=-14*state.cover*state.cover
      const from=eye.x*s
      const sight=external||from>=8.2||eye.z>car.back||
        (eye.z-1.35)*(edge-8.2)>(8.2-from)*(1.35-near)
      load.visible=sight&&state.at==='onboard'
    }
  }
}

function cradle({box,tube,lamp}){
  const cradle=frame(o,0,0,-23)
  box(cradle,0,.57,0,25,.81,12,slate)
  for(const s of sides){
    box(cradle,0,.78,s*6,25,.33,.3,gold)
    box(cradle,0,.46,s*6.05,24,.055,.26,ice,0,lamp)
    for(const x of [-8,7.4]){
      box(cradle,x,2.22,0,.77,2.75,3.4,blue)
      box(cradle,x,3.93,0,1.03,.74,2.12,slate)
      box(frame(cradle,x,2.52,s*2.78,-s*.72),0,0,0,.68,4.39,.75,orange)
      box(frame(cradle,x,4.47,s*1.24,-s*.64),0,0,0,.92,.82,.57,black)
      box(cradle,x,.24,s*4,1.67,.49,3.21,steel)
      tube(cradle,[[x,1,s*4],[x+1.76,1.3,s*3],[x+1.66,3.5,s*1],[x,4,s*.8]],.081,steel)
    }
  }
}

function containerLoad({box,lamp,label}){
  const paint=[0xa55029,0xb4b2a7,0x38667c,0xbd802b,0x326161,0x763f2c]
  for(let row=0;row<4;row++){
    const z=-14-12*row
    box(o,0,.35,z,29,.4,6.61,slate)
    box(o,0,.36,z+3.33,29,.11,.088,gold)
    for(let col=0;col<4;col++){
      const x=(col-1.5)*6.57
      const layers=1+(col*5+row*7)%4
      for(let i=0;i<layers;i++){
        const f=frame(o,x,1.85+i*2.63,z)
        const color=paint[(col+row*4+i*5)%paint.length]
        box(f,0,0,0,6.04,2.57,2.44,color)
        for(let j=-9;j<=9;j++)box(f,j*.3,0,1.239,.078,2.41,.073,color)
        for(const s of sides){
          box(f,0,s*1.21,1.257,6.09,.12,.12,slate)
          box(f,s*2.96,0,1.263,.16,2.61,.16,steel)
          box(f,s*2.96,s*1.14,1.35,.09,.11,.061,white,0,lamp)
        }
        if(!row){
          const code='ITA    /    C–'+String(1+i+col*(col+1)/2).padStart(2,'0')
          box(f,1.636,.621,1.309,1.981,.537,.052,slate)
          label(f,1.636,.621,1.342,1.79,.33,code,'#f2e6c5')
          for(const x of [-1.633,1.64]){
            box(f,x,-.892,1.319,1.21,.251,.054,black)
            box(f,x,-.89,1.359,.452,.078,.036,gold)
          }
        }
        box(f,-2.2,.59,1.287,.97,.6,.058,cream)
        for(let k=0;k<3;k++)box(f,-2.2,.42+k*.14,1.325,.74,.08,.04,slate)
      }
    }
  }
}

// The downward and forward lenses cannot see the passenger bridge or the
// cargo decks, but the shadow of their outer shells still crosses the apron.
export function landingShadow(){
  const group=new T.Group(),shape=new T.BoxGeometry()
  const material=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
  function shell(x,y,z,w,h,d){
    const mesh=new T.Mesh(shape,material)
    mesh.scale.set(w,h,d)
    mesh.position.set(x,y,z)
    mesh.castShadow=true
    group.add(mesh)
  }
  shell(0,3.6,-.5,92,8.8,11)
  for(const s of sides){
    shell(s*25.5,9.5,-35,38,22,58)
    shell(s*6.46,25,-.81,3.36,38,5.07)
    shell(s*6.46,42.2,-30.1,1.69,1.52,55.8)
  }
  return group
}

export function guideway(scene){
  // Fixed strands in the car frame. Only the repeating casing joints travel
  // through the local precision window. Distant sections run to the anchor.
  const group=new T.Group(),k=cabinKit(group)
  const {box,lamp,metal}=k
  for(const s of sides){
    const x=6.46*s
    box(o,x,0,-.81,1.96,6000,3.32,slate)
    for(const a of sides){
      box(o,x,0,-.81+a*1.68,1.97,6000,.128,steel)
      box(o,x-s,0,-.81+a*1.41,.137,6000,.21,hull,0,metal)
      box(o,x-s,0,-.81+a*.9,.104,6000,.122,orange)
    }
    for(let j=-1;j<2;j++)box(o,x-s,0,-.81+j*.49,.176,6000,.171,0x818588,0,metal)
  }
  k.build()
  const joints=k.joint(o,()=>{
    for(let i=-23;i<=23;i++)for(const s of sides){
      const x=6.46*s,y=i*16
      box(o,x,y,-.81,2.23,.31,3.82,steel)
      box(o,x-1.13*s,y,-.81,.1,.117,1.64,i%5?ice:orange,0,lamp)
    }
  })
  scene.add(group)
  // The lines converge from the two orbital towers to separate moorings on the island.
  const other=new T.Group(),rail=cabinKit(other)
  for(const s of sides)rail.box(o,s*5,0,0,5,50000,14,steel)
  for(let i=-35;i<=35;i++){
    rail.box(o,0,i*92,0,17,4.3,16,hull)
    rail.box(o,0,i*92+1.33,-8.1,16,1,.8,orange,0,rail.lamp)
  }
  rail.build()
  const slope=(2*elevator.cableX-80)/-elevator.anchorY
  other.rotation.z=Math.atan(slope)
  scene.add(other)
  return h=>{
    joints.position.y=-(h%16)
    other.position.set(-80-slope*(h-h%92),-(h%92),0)
  }
}

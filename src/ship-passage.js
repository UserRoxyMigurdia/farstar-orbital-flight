import * as T from 'three'
import {cabinKit,origin as o,frame} from './cabin-kit.js'
import {berthedCockpit} from './cabin-model.js'
import {layoutOf} from './deck-layout.js'
import {interiorOf,ringLights} from './ship-decks.js'
import {pilotSeat} from './bridge.js'
import {deck,deckClearance} from './deck-walk.js'

// A docked pressure sleeve goes *around* the canopy. The aft hatch still
// belongs to EVA. Metres in the pilot frame, translated to floor level.
// Forward is -Z. The removable extension for small hulls is part of the
// berth, not a second full-size command deck inside a short spacecraft.
const endZ=-4.2,corner=-1.4,axis=2.48,left=1.68,right=3.34,threshold=deck.front
const sides=[-1,1],pi=Math.PI
const dark=0x172025,steel=0x58636a,hull=0xb6b7b0,offwhite=0xd6d4c8
const blue=0x173750,black=0x0a1116,amber=0xf3aa4d,cyan=0x99ddff,white=0xf8eed6

// A docking blackout shutter covers the flight windows as the bellows
// enclose the forward cabin. Do not project planetary scenery through them.
function pilotShell(k,heavy,code,layout){
  const {box,label,lamp}=k
  box(o,0,1.19,-1.287,2.83,2.51,.1,dark)
  box(o,0,1.298,-1.222,2.2,1.12,.025,black)
  for(let i=-3;i<=3;i++)box(o,0,1.298+i*.132,-1.199,2.16,.115,.034,steel)
  box(o,0,1.273,-1.172,1.33,.258,.04,blue)
  label(o,0,1.273,-1.149,1.187,.111,'对接锁定    /    DOCKED','#ffe6b8')
  for(const s of sides){
    box(o,s*1.36,1.2,-.31,.12,2.4,2.24,dark)
    if(heavy&&!layout){
      // The docking cradle shutters the observation panes on both levels.
      box(o,s*(deck.side+.07),2.62,(threshold+deck.aft)/2,.08,5.45,deck.aft-threshold,black)
      for(const y of [1.31,3.79])for(const i of [0,2]){
        const z=threshold+(i+.5)*deck.bay
        box(o,s*deck.side,y,z,.065,1.68,2.35,dark)
        for(let n=-3;n<=3;n++)box(o,s*(deck.side-.039),y+n*.19,z,.05,.16,2.34,steel)
      }
    }
  }
  // Mark the actual flight seat rather than the back of the airlock.
  if(!heavy){
    box(o,0,1.942,1.028,1.48,.25,.112,blue,.03)
    label(o,0,1.939,1.09,1.39,.119,code+'　/　驾驶位','#b8eaff')
    box(o,0,1.814,1.063,1.39,.018,.049,cyan,0,lamp)
  }else{
    box(o,0,2.517,1.038,1.17,.238,.123,blue,.012)
    label(o,0,2.517,1.109,.95,.141,code,'#b8eaff')
  }
  box(o,0,.028,1.37,1.75,.046,.08,cyan,0,lamp)
}

function vestibule(k){
  const {box,label,lamp,metal}=k
  const a=-1.39,b=right,h=2.48,z=3.51
  const cx=(a+b)/2,cz=(threshold+z)/2
  for(const y of [-.071,h+.07])box(o,cx,y,cz,b-a,.14,z-threshold,steel)
  box(o,a-.06,1.25,cz,.12,2.54,z-threshold,dark)
  box(o,cx,1.25,z+.061,b-a,2.54,.123,steel)
  box(o,.04,2.263,threshold-.08,3.24,.54,.16,dark)
  box(o,0,.145,threshold+.06,2.42,.295,.53,steel)
  for(const s of sides){
    box(o,s*1.382,1.139,threshold,.362,2.3,.24,steel)
    box(o,s*1.269,1.25,threshold+.126,.051,1.58,.03,cyan,0,lamp)
    box(o,axis+s*.84,1.237,threshold,.182,2.48,.31,steel)
  }
  for(let i=0;i<6;i++){
    const x=a+.404+i*.787
    box(o,x,1.27,z-.1,.766,2.14,.19,hull,.021)
    box(o,x,1.93,z-.217,.696,.66,.063,steel,.011)
    box(o,x,.65,z-.217,.686,.55,.067,dark,.015)
    for(let j=-2;j<=2;j++)box(o,x,.65+.082*j,z-.254,.604,.039,.019,steel)
  }
  for(let i=0;i<4;i++)for(const y of [0,2.46]){
    const d=threshold+.335+.674*i
    box(o,cx,y,d,b-a,.008,.661,y?hull:i%2?0x475157:0x40494e)
    if(y)box(o,cx,y-.005,d,3.85,.022,.073,white,0,lamp)
  }
  const wall=frame(o,a,1.24,2.14,0,pi/2)
  box(wall,0,0,0,2.37,2.32,.08,hull)
  box(wall,0,0,.068,1.94,.825,.085,dark)
  label(wall,0,.1,.117,1.72,.166,'PORT  01　/　外接加压廊')
  for(let j=-7;j<=7;j++)box(wall,j*.113,-.135,.139,.08,.14,.061,j%3===1?amber:steel,0,metal)
}

function passage(k,heavy,target){
  const {box,label,tube,lamp,metal}=k
  function sign(x,y,z,ry,w,caption,back=false){
    const m=frame(o,x,y,z,0,ry)
    box(m,0,0,0,w,.362,.058,back?blue:0x322f26,.016)
    box(m,0,-.174,.033,w-.043,.016,.019,back?cyan:amber,0,lamp)
    label(m,0,.011,.031,w-.097,.184,caption,back?'#c4efff':'#ffdb91')
  }
  // In the large bridge the right forward doorway replaces the cabinet.
  // Its 1.75 m clear width fits between the original cockpit and outer rib.
  const zRear=heavy?threshold:3.51
  const a=-1.36
  for(const y of [-.086,2.735]){
    box(o,(right+a)/2,y,(endZ+corner)/2,right-a,.17,corner-endZ,y<0?steel:hull)
    box(o,(left+right)/2,y,(corner+threshold)/2,right-left,.17,threshold-corner,y<0?steel:hull)
  }
  box(o,(a+left)/2,1.335,corner+.049,left-a,2.68,.099,steel)
  box(o,a-.06,1.335,(endZ+corner)/2,.12,2.68,corner-endZ,steel)
  box(o,left-.058,1.335,(threshold+corner)/2,.12,2.68,threshold-corner,steel)
  box(o,right+.064,1.335,(zRear+endZ)/2,.13,2.68,zRear-endZ,steel)
  box(o,axis,2.335,.8,1.78,.786,.283,steel)
  box(o,axis,2.334,.976,1.71,.524,.09,black)
  for(const s of sides){
    box(o,axis+s*.832,1,.811,.123,2,.282,steel,.012)
    box(o,axis+s*.78,.98,.976,.034,1.88,.06,amber,0,lamp)
  }
  const width=right-a
  for(let i=0;i<8;i++){
    const x=a+width*(i+.5)/8
    box(o,x,.002,-2.8,width/8-.014,.008,2.78,i%2?0x3a464b:0x424d53)
    box(o,x,2.636,-2.8,width/8-.013,.036,2.77,i%2?steel:dark)
    if(i%2)box(o,x,2.6,-2.8,.109,.053,2.47,white,0,lamp)
  }
  for(let i=0;i<4;i++){
    const z=corner+.275+i*.55
    box(o,axis,.001,z,1.61,.01,.54,i%2?0x3a464b:0x424d53)
    box(o,axis,2.612,z,1.65,.091,.54,steel)
    box(o,axis,2.559,z,1.32,.022,.063,white,0,lamp)
  }
  // A removable sleeve uses regular compression ribs. Warm arrows lead
  // out, cold signs guide the walk back to the pilot seat.
  const nr=heavy?7:10
  for(let i=0;i<nr;i++){
    const d=(zRear-endZ)/nr,z=endZ+d*(i+.5)
    const panel=frame(o,right-.002,1.32,z,0,-pi/2)
    box(panel,0,0,0,d-.035,2.48,.042,i%2?0x778387:0x839094)
    box(panel,0,-.843,.04,d-.042,.436,.071,dark)
    for(let n=-2;n<=2;n++)box(panel,0,-.843+n*.063,.089,d-.145,.034,.036,steel)
    box(panel,0,.903,.061,d-.13,.36,.107,steel)
    box(panel,d*.5-.018,0,.036,.058,2.61,.098,hull,.01)
    box(panel,0,.665,.097,d-.061,.036,.032,white,0,lamp)
  }
  for(const y of [.96,1.03]){
    tube(o,[[right-.04,y,endZ+.37],[right-.15,y,endZ+.55],[right-.15,y,zRear-.39],[right-.04,y,zRear-.2]],.025,y>.99?amber:steel,metal,4)
  }
  for(let i=0;i<4;i++){
    const z=corner+.275+i*.55
    box(o,left+.031,1.31,z,.062,2.51,.517,hull)
    box(o,left+.066,.397,z,.038,.622,.472,steel)
    box(o,left+.066,1.55,z,.036,.809,.461,steel)
    for(const x of [0,1])box(o,left+.092,1.41+x*.12,z,.026,.019,.38,x?cyan:dark,0,x?lamp:metal)
  }
  for(const s of sides){
    const q=frame(o,s*.703,1.27,corner,0,pi)
    box(q,0,0,.032,1.38,2.48,.064,hull,.021)
    box(q,0,0,.083,1.284,2.11,.092,steel,.021)
    box(q,0,.066,.157,1.148,1.365,.085,dark,.022)
    for(let i=0;i<5;i++)box(q,0,-.891+i*.056,.156,.882,.031,.067,black)
    for(const x of [-.424,.424])box(q,x,.08,.199,.053,1.27,.086,hull)
  }
  for(let i=0;i<4;i++){
    const z=endZ+.35+.7*i
    box(o,a+.042,1.313,z,.081,2.49,.67,dark)
    box(o,a+.083,1.3,z,.061,2.12,.61,hull)
    box(o,a+.139,1.79,z,.061,.786,.581,steel)
    box(o,a+.168,.366,z,.044,.051,.54,cyan,0,lamp)
  }
  // Floor markings stay readable in a narrow FOV. Connect each corner by
  // a stripe along the actual centreline, then inset directional chevrons.
  function trail(x,z,rotation,length){
    const p=frame(o,x,.018,z,0,rotation)
    box(p,0,0,0,.061,.004,length,amber)
    for(const s of sides)box(frame(p,.091*s,.006,0,0,s*.78),0,0,0,.057,.009,.303,amber,0,lamp)
  }
  trail(1.546,2.22,-pi/2,1.91)
  trail(axis,1.438,0,1.6)
  trail(axis,-.079,0,1.55)
  trail(axis,-1.81,0,2.01)
  trail(1.24,-2.8,pi/2,2.54)
  trail(0,-3.495,0,1.391)
  const mark=target==='port'?'双阙':'天枢'
  // Repeated arrows can be read both straight ahead and after turning.
  sign(axis,2.235,1.046,0,1.73,'↑　'+mark+'　/　PORT')
  sign(axis,2.214,.485,pi,1.76,'驾驶位　→',true)
  box(o,axis,1.561,-4.047,1.65,.61,.167,dark,.014)
  for(let j=-4;j<=4;j++)box(o,axis+.179*j,.53,-4.094,.155,.806,.079,steel)
  for(const y of [.2,.84,2.193])box(o,axis,y,-4.043,1.622,.048,.106,hull)
  sign(axis,1.559,-3.924,0,1.438,'←　'+mark)
  box(o,axis,2.408,-1.612,1.475,.442,.103,dark)
  sign(axis,2.392,-1.721,pi,1.42,'↑　返回飞船',true)
  sign(0,1.479,-1.629,pi,2.08,'←　返回驾驶位',true)
  sign(a+.176,1.455,-2.8,pi/2,1.91,'→　'+mark+'　／　气闸')
  // Return handrail and guide block constrain shoulders to the same
  // widths as the compressed station sleeve and the wing doorway.
  tube(o,[[a+.16,.95,-1.69],[a+.369,.95,-1.89],[a+.369,.95,-3.54],[a+.147,.95,-3.8]],.034,amber,metal,4)
  box(o,right-.131,.946,1.028,.297,.095,.446,steel,.022)
  const main=frame(o,axis,2.022,2.89,0,pi)
  box(main,0,.142,0,1.65,.48,.14,dark)
  for(const s of sides)box(main,.74*s,heavy?1.69:.36,0,.052,heavy?3:.3,.077,steel)
  sign(axis,2.171,2.804,pi,1.59,'驾驶位　→',true)
  if(heavy){
    // A double-sided guide projects off the gallery, clear of head height.
    box(o,3.14,2.61,2.235,.126,.87,1.475,steel)
    sign(3.044,2.095,2.226,-pi/2,1.566,'←　'+mark+'　/　PORT')
  }else sign(3.154,1.515,2.219,-pi/2,1.746,'←　'+mark+'　/　PORT')
}

function pressureDoor(k){
  const {box,disk,joint,label,lamp}=k
  const leaves=[]
  box(o,0,2.611,endZ+.109,2.67,.122,.221,dark)
  box(o,2.35,1.31,endZ+.034,2.21,2.61,.071,steel)
  box(o,-1.32,1.31,endZ+.034,.14,2.61,.071,steel)
  for(const s of sides){
    const x=1.298*s
    box(o,x,1.27,endZ+.145,.094,2.544,.234,dark)
    box(o,x,1.278,endZ+.278,.054,2.419,.033,cyan,0,lamp)
    const leaf=joint(o,()=>{
      box(o,0,1.273,0,1.25,2.546,.1,hull)
      for(const face of sides){
        const m=frame(o,0,0,face*.05,0,face>0?0:pi)
        box(m,0,1.29,.02,1.132,2.262,.039,steel)
        box(m,0,1.28,.058,1.024,2.115,.042,dark)
        for(let i=0;i<3;i++)box(m,0,.55+i*.688,.076,.966,.621,.054,hull,.022)
        box(m,0,1.343,.095,.733,.38,.044,blue)
        label(m,0,1.344,.122,.581,.156,'ITA   /   01')
        for(const y of [.41,2.139]){
          box(m,0,y,.139,1.031,.072,.017,amber)
          for(let j=-3;j<=3;j++)disk(m,j*.132,y,.157,.013,.025,dark)
        }
        box(m,-s*face*.584,1.28,.032,.047,2.526,.07,black)
      }
    })
    leaf.position.z=endZ+.23
    leaves.push([s,leaf])
  }
  let u=0
  return {
    width:()=>1.26*u*u*(3-2*u),
    update(p,dt){
      const dist=Math.hypot(p.x,p.z-endZ)
      if(dist<3.56)u=Math.min(1,u+dt*1.69)
      else if(dist>4.17)u=Math.max(0,u-dt*1.36)
      for(const [s,leaf] of leaves)leaf.position.x=s*(.625+this.width())
    }
  }
}

export function buildShipPassage(f,station){
  const group=new T.Group(),cockpit=new T.Group()
  group.name='ITA / '+f.callsign+' / '+station
  cockpit.position.y=-deck.floor
  group.add(cockpit)
  berthedCockpit(cockpit,f)
  const k=cabinKit(group),heavy=f.heavy
  const layout=layoutOf(f.hull)
  const interior=heavy?interiorOf(cockpit,f.hull,true):null
  if(!heavy){
    const seat=cabinKit(cockpit)
    pilotSeat(seat)
    seat.build()
    vestibule(k)
  }
  const ceiling=f.hull==='halo'?ringLights(cockpit):null
  pilotShell(k,heavy,f.callsign,layout)
  passage(k,heavy,station)
  const gate=pressureDoor(k)
  k.build()
  const start={x:.59,z:2.22,yaw:-pi/2,pitch:-.1}
  function allows(x,z,r=.34){
    if(z>=threshold-r&&z<3.33+r&&x>right-.19-r)return false
    if(z>=threshold-r&&x<=right-.19-r&&x>=left+.09+r&&z<2.86)return true
    if(z>=threshold){
      if(heavy)return layout?layout.allows(x,z,r):deckClearance(x,z,r)
      return x>=-1.28+r&&x<=right-.11-r&&z>=1.32+r&&z<3.23-r
    }
    if(z<endZ+.42+r&&Math.abs(x)>Math.min(1.01,gate.width())-r)return false
    if(z<endZ)return true
    if(z<corner-.2-r)return x>=-1.01+r&&x<=right-.19-r
    return x>=left+.09+r&&x<=right-.19-r
  }
  function update(p,dt=0){
    gate.update(p,dt)
    const eye=p.deck?.pose.eye??cockpit.position
    interior?.updateInterior?.(eye)
    ceiling?.(eye,.7)
  }
  update(start,0)
  function dispose(){
    const items=new Set()
    group.traverse(m=>{
      if(m.geometry)items.add(m.geometry)
      if(!m.material)return
      for(const material of [m.material].flat()){
        items.add(material)
        for(const t of Object.values(material))if(t?.isTexture)items.add(t)
      }
    })
    for(const item of items)item.dispose()
    group.removeFromParent()
  }
  return {group,start,endZ,allows,update,dispose,layout}
}

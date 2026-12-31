import * as T from 'three'
import {cabinKit,frame,origin as o,meshAt} from './cabin-kit.js'
import {spacecraft} from './transport.js'

const pi=Math.PI,sides=[-1,1]
const ivory=0xbfc1b7,pearl=0xe0e1db,steel=0x76848a,slate=0x37434b,ink=0x172129
const navy=0x194154,orange=0xbd622c,gold=0xe4ad5d,cool=0xbfe0ea,light=0xfff1d7

// The gallery is in the same deck frame as the air bridge. The pressure
// threshold stays at z=33, leaving 2.5 m clear between the inner jambs.
export function tianTerminal(scene){
  const group=new T.Group()
  group.name='Tianshu / arrivals'
  scene.add(group)
  const kit=cabinKit(group)
  const {box,label,disk,metal,lamp,build}=kit
  const span=10,end=7,back=33,center=(end+back)/2,H=4.8,L=back-end
  const blocks=[]
  const glass=new T.MeshBasicMaterial({
    color:0x75c6e4,transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide
  })
  const pane=new T.PlaneGeometry(L,H-1.52)
  box(o,0,-.21,center,span*2+.4,.36,L,ink)
  box(o,0,H+.13,center,span*2+.4,.42,L,slate)
  // Removable floor panels, drain channels and inlaid wayfinding.
  for(let j=0;j<13;j++){
    const z=end+1+2*j
    for(let x=-9;x<10;x+=2){
      box(o,x,-.025,z,1.987,.05,1.988,Math.abs(x)===1?0x52636b:0x37454c)
    }
    for(const s of sides){
      box(o,s*2.15,0,z,.23,.012,1.986,ink)
      for(let k=0;k<12;k++)box(o,s*2.15,.007,z-.91+k*.166,.194,.008,.037,steel)
      box(o,s*1.93,.004,z,.075,.01,1.99,gold)
      box(o,s*1.83,.005,z,.023,.01,1.99,ivory)
      box(o,s*1.6,.006,z-.47,.057,.012,.8,cool,0,lamp)
      if(j>1&&j<12&&j%2===1)for(const d of [0,.39]){
        box(frame(o,s*.235,.009,z+d,0,s*.96),0,0,0,.116,.009,.611,gold)
      }
      // Overhead battery trays and utility conduits.
      for(const x of [1.2,4.4,7.6]){
        box(o,s*x,H-.14,z,1.58,.19,1.91,x===1.2?slate:steel)
        box(o,s*x,H-.257,z,.24,.07,1.76,ink)
        box(o,s*x,H-.299,z,.157,.032,1.58,x===1.2?light:cool,0,lamp)
      }
    }
  }
  for(const s of sides){
    for(const x of [2.46,2.72,2.95,6.34]){
      const p=frame(o,s*x,H-.22,center)
      disk(p,0,0,0,x===2.46?.12:.093,L,x===2.72?orange:steel,metal)
    }
    const side=frame(o,s*span,0,center,0,-s*pi/2)
    meshAt(group,frame(side,0,2.24,0),pane,glass)
    box(side,0,.36,0,L,.72,.23,steel)
    box(side,0,.6,.13,L,.13,.19,ink)
    box(side,0,1.02,.16,L,.064,.09,gold)
    box(side,0,H-.51,0,L,1.04,.37,slate)
    box(side,0,H-1,.17,L,.085,.13,cool,0,lamp)
    for(let i=-3;i<=3;i++){
      const z=center+i*4
      box(o,s*9.88,2.37,z,.49,H,.29,slate)
      box(o,s*9.61,2.35,z,.073,3.57,.172,ivory)
      box(o,s*9.55,2.33,z,.04,1.83,.058,cool,0,lamp)
      box(frame(o,s*9.23,3.93,z,0,0,-s*.83),0,0,0,.29,1.84,.32,ivory)
      box(o,s*8,4.28,z,2.08,.31,.35,steel)
      box(o,s*3.51,4.32,z,7.04,.2,.3,ink)
      box(o,s*3.51,4.19,z,7.04,.072,.41,steel)
      for(const x of [2.67,6.34])box(o,s*x,H-.23,z,.99,.39,.26,ivory)
    }
    box(o,s*5.625,2.4,back+.12,8.75,H,.24,ivory)
    box(o,s*5.625,1,back-.045,8.75,1.94,.09,slate)
    box(o,s*5.625,2.03,back-.059,8.75,.15,.11,orange)
    for(let j=0;j<4;j++){
      const bay=frame(o,s*(3.16+j*1.82),0,back-.084,0,pi)
      box(bay,0,2.41,0,.13,4.79,.17,steel)
      box(bay,0,1.03,.062,.16,1.98,.095,ink)
      box(bay,0,2.95,.097,.081,.99,.055,cool,0,lamp)
      box(bay,-s*.9,3.3,0,1.42,1.64,.11,steel)
      box(bay,-s*.9,3.24,.06,1.19,1.45,.06,slate)
      for(let k=0;k<8;k++)box(bay,-s*.9,2.75+k*.136,.12,1.12,.058,.069,steel)
    }
    const jamb=frame(o,1.44*s,0,back-.14,0,pi)
    box(jamb,0,1.37,0,.38,2.74,.28,ink)
    box(jamb,0,1.39,.156,.14,2.62,.06,steel)
    box(jamb,0,1.55,.196,.064,1.89,.024,cool,0,lamp)
    box(jamb,-s*.78,1.55,.05,.82,1.72,.19,navy)
    label(jamb,-s*.78,1.7,.157,.64,.48,'01')
    label(jamb,-s*.78,1.28,.157,.61,.121,'LINK','#ffcf8c')
    // Panels flank the supply console. The central aisles are kept clear.
    for(let k=0;k<5;k++){
      const x=s*(1+k*2)
      box(o,x,H/2,end-.09,1.985,H,.25,k<2?navy:ivory)
      box(o,x,.62,end+.08,1.969,1.24,.14,slate)
      box(o,x,1.31,end+.08,1.971,.12,.14,orange)
    }
    for(const x of [4,8]){
      box(o,x*s,2.4,end+.13,.25,H,.26,steel)
      box(o,x*s,2.24,end+.28,.094,3.47,.06,cool,0,lamp)
    }
    seatRow(kit,blocks,s)
    stock(kit,blocks,s)
  }
  box(o,0,3.675,back+.12,2.5,2.25,.24,ivory)
  box(o,0,2.7,back-.14,3.26,.3,.28,ink)
  const reverse=frame(o,0,3.28,back-.2,0,pi)
  box(reverse,0,0,0,4.8,.89,.23,navy)
  label(reverse,0,0,.123,4.31,.42,'↑  返回飞船   /   TO SHIP','#ffe5b8')
  const directory=frame(o,0,3.41,25)
  box(directory,0,0,0,6.21,1.07,.22,ink)
  for(const s of sides){
    box(directory,s*2.94,.81,0,.105,.99,.15,steel)
    box(directory,s*2.93,0,.119,.11,.71,.03,gold,0,lamp)
  }
  label(directory,0,.14,.118,4.71,.43,'↑   机库    /    补给    /    调度','#f8ecda')
  label(directory,0,-.26,.118,4.39,.216,'FLEET     •     SUPPLY     •     DISPATCH','#afcedd')
  const consoleLamp=dispatch(kit,blocks,end)
  const fixture=new T.PointLight(0xffefd8,13,8,2)
  fixture.position.set(0,3.7,10.7)
  group.add(fixture)
  grounding(group,blocks,span,end,back)
  exterior(group,kit)
  build()
  function update(t=0){
    consoleLamp.visible=t%2.4<2.14
  }
  return {group,blocks,span,end,update}
}

// Ground contact falls off beneath the fixed benches and cabinets. The
// baked mask also grounds the furniture on devices without realtime shadows.
function grounding(group,blocks,span,end,back){
  const sheet=document.createElement('canvas')
  sheet.width=768;sheet.height=1024
  const ctx=sheet.getContext('2d')
  ctx.scale(sheet.width/(2*span),sheet.height/(back-end))
  ctx.translate(span,-end)
  const shade=(x,z,w,d,margin)=>{
    for(let i=1;i<=12;i++){
      const spread=i*margin/12
      ctx.fillStyle='rgba(0,0,0,'+(.119-i*.009)+')'
      ctx.fillRect(x-w-spread,z-d-spread,(w+spread)*2,(d+spread)*2)
    }
  }
  for(const [x,z,w,d] of blocks)shade(x,z,w,d,.8)
  shade(0,end,span,.05,.74)
  for(const s of sides){
    shade(span*s,20,.16,13,.98)
    shade(5.74*s,back,4.39,.09,.68)
  }
  const overlay=meshAt(group,frame(o,0,.002,(back+end)/2,-pi/2),
    new T.PlaneGeometry(2*span,back-end),new T.MeshBasicMaterial({
      transparent:true,map:new T.CanvasTexture(sheet),depthWrite:false,toneMapped:false
    }))
  overlay.renderOrder=1
}

function seatRow({box,rubber},blocks,s){
  const bench=frame(o,s*4.97,0,20,0,-s*pi/2)
  blocks.push([s*4.97,20,.58,2.65])
  box(bench,0,.27,0,5.18,.21,.41,steel)
  for(let i=-3;i<=3;i++){
    const x=i*.746
    box(bench,x,.46,0,.65,.17,.65,0x30505b,.064,rubber)
    box(frame(bench,x,.89,-.327,-.14),0,0,0,.66,.87,.147,navy,.055,rubber)
    box(bench,x,1.24,-.37,.49,.079,.14,i===0?orange:steel)
    for(const a of sides){
      box(bench,x+.339*a,.665,0,.041,.075,.55,steel)
      box(bench,x+.339*a,.512,.205,.041,.276,.052,steel)
      box(bench,x+.339*a,.512,-.219,.041,.276,.052,steel)
    }
    if(i%2===0)box(bench,x,.13,0,.17,.26,.59,slate)
  }
}

// Sealed cargo and exchange tanks are secured to the deck, off the main path.
function stock({box,disk,label,lamp,metal},blocks,s){
  const rack=frame(o,6*s,0,8.32)
  blocks.push([6*s,8.32,1.81,1.05])
  box(rack,0,.14,0,3.52,.28,1.91,slate)
  box(rack,0,2.79,0,3.52,.34,1.81,ink)
  label(rack,0,2.8,.918,2.83,.198,s<0?'O₂    /    RESERVE':'H₂O    /    RESERVE')
  for(const a of sides){
    box(rack,a*1.64,1.49,0,.172,2.57,1.77,steel)
    box(rack,a*1.63,1.54,.91,.064,1.47,.065,cool,0,lamp)
  }
  for(let k=-2;k<=2;k++){
    const x=.605*k
    const cylinder=frame(rack,x,1.34,0,-pi/2)
    disk(cylinder,0,0,0,.275,2,ivory,metal)
    disk(cylinder,0,0,.86,.278,.21,s<0?orange:navy)
    disk(cylinder,0,0,1.05,.14,.23,steel)
    disk(cylinder,0,0,1.21,.063,.12,slate)
  }
  for(const y of [.68,1.72])box(rack,0,y,.61,3.31,.103,.082,orange)
  const cases=frame(o,s*6.46,0,30.56,0,pi)
  blocks.push([s*6.46,30.56,2.07,1.01])
  box(cases,0,.137,0,4.12,.274,1.94,slate)
  for(let j=-1;j<=1;j++)for(let k=0;k<2-(j===s?1:0);k++){
    const b=frame(cases,j*1.36,.71+.86*k,0)
    box(b,0,0,0,1.31,.79,1.72,j===0?orange:steel,.055)
    for(const a of sides){
      box(b,.48*a,0,0,.086,.844,1.769,ink)
      box(b,0,.29*a,.858,1.32,.062,.045,ivory)
    }
    box(b,0,.04,.867,.36,.16,.027,pearl)
    label(b,0,.04,.89,.306,.096,'ITA  /  01','#253741')
  }
}

function dispatch({box,label,lamp,joint},blocks,end){
  const panel=frame(o,0,0,end+1.35)
  blocks.push([0,end+1.35,2.04,.75])
  box(o,0,3.22,end+.15,7.91,1.87,.21,slate)
  label(o,0,3.49,end+.266,6.72,.722,'天 枢    /    TIANSHU')
  label(o,0,2.84,end+.267,5.84,.34,'ITA    •    ORBITAL    STATION','#f3ca85')
  for(const s of sides){
    box(o,s*3.69,3.22,end+.262,.086,1.35,.028,gold,0,lamp)
    box(panel,s*1.76,.582,0,.21,1.14,1.18,steel)
    const bank=frame(panel,s*1.38,1.426,.09,-.13,-s*.31)
    box(bank,0,0,0,.98,.78,.108,ink,.028)
    box(bank,0,0,.067,.887,.692,.028,0x12323d,0,lamp)
    label(bank,0,.248,.086,.778,.08,s<0?'A   /   机库    HANGAR':'B   /   补给    SUPPLY','#aae0f6')
    for(let k=0;k<4;k++){
      const w=.183+.38*((k*7+3*s+9)%11)/11
      const y=.088-k*.094
      box(bank,0,y,.091,.74,.038,.011,0x214958,0,lamp)
      box(bank,-.37+w/2,y,.102,w,.038,.011,k===2?gold:cool,0,lamp)
    }
    const keys=frame(panel,s*1.36,1.07,.494,-1.29)
    box(keys,0,0,0,1.07,.36,.086,slate)
    for(let j=-4;j<=4;j++)for(const k of [-1,0,1]){
      box(keys,j*.11,k*.088,.047,.097,.073,.04,j===3&&k===0?gold:steel)
    }
  }
  box(panel,0,.069,0,3.97,.138,1.416,ink,.039)
  box(panel,0,.505,0,3.53,.86,.86,ivory)
  box(panel,0,.744,.442,3.39,.07,.029,orange)
  box(panel,0,.937,0,3.91,.164,1.34,slate,.041)
  box(panel,0,.948,.679,3.72,.023,.023,gold,0,lamp)
  box(panel,0,1.498,0,1.82,1,.123,ink,.036)
  box(panel,0,1.5,.07,1.69,.874,.028,0x133b42,0,lamp)
  label(panel,0,1.687,.087,1.44,.195,'调度终端  /  01','#ffedcd')
  label(panel,0,1.453,.087,1.45,.098,'FLIGHT   OPERATIONS','#b5e9f5')
  label(panel,.049,1.23,.087,1.15,.099,'进港已确认    DOCKED','#b1f0d7')
  box(panel,0,1.344,.094,1.38,.009,.008,0x90b7b6,0,lamp)
  box(panel,0,1.062,.421,1.22,.072,.38,steel)
  box(panel,0,1.107,.426,1.15,.01,.314,ink)
  for(let j=-6;j<=6;j++)for(const k of [-1,0,1]){
    box(panel,j*.081,1.114,k*.081+.41,.073,.025,.065,j===5&&k===-1?orange:slate)
  }
  return joint(panel,()=>box(o,-.59,1.23,.094,.052,.052,.012,0x6affc2,0,lamp))
}

function exterior(group,{box,disk,lamp,label}){
  // Bay 02 hosts a separate station tender. Its engines stay dark and the
  // player's actual bridge leads back through the centre of the aft wall.
  const tender=spacecraft()
  tender.position.set(23.6,1.91,18.45)
  tender.rotation.z=.28
  tender.animate(0,new T.Vector3(),new T.Vector3())
  for(const child of tender.children)if(child.isLight)child.visible=false
  group.add(tender)
  // Berth collar in front of the tender, and an exposed exterior utility spine.
  const collar=frame(o,23.6,1.91,7.81)
  disk(collar,0,0,1.2,2.07,6.25,slate)
  for(let i=0;i<6;i++)disk(collar,0,0,i*.99-1.6,2.23,.42,i===4?orange:ivory)
  for(const s of sides){
    const rail=o
    for(const y of [-4.5,-2]){
      box(rail,s*20,y,8,22,.35,.51,steel)
      box(rail,s*20,y,7,22,.35,.51,ivory)
    }
    for(let i=0;i<10;i++){
      const a=frame(o,s*(10+2.17*i),-3.23,8,0,0,i%2?.7:-.7)
      box(a,0,0,0,.22,3.26,.21,steel)
    }
    box(o,s*15,-3.55,21,.55,1.08,28,slate)
    for(let j=0;j<7;j++){
      box(o,s*14.8,-3.27,9+j*4,.32,1.16,1.64,ivory)
      box(o,s*14.8,-2.647,9+j*4,.31,.087,1.49,gold,0,lamp)
    }
  }
  box(o,23.6,-1,8,2.3,2,2.21,steel)
  box(o,21.9,.41,8.21,2.86,.47,.88,steel)
  const id=frame(o,20.8,.67,9,0,-pi*.37)
  box(id,0,0,0,3.31,1.37,.29,ink)
  label(id,0,0,.16,2.97,.74,'B   02','#ffda9a')
  const boom=frame(o,-23,2,35,.14,-.69)
  for(const y of [-5,4]){
    box(boom,0,y,0,26,8.36,.21,navy)
    for(let i=-13;i<=13;i++)box(boom,i,y,.14,.071,8.44,.11,steel)
    for(let i=-4;i<=4;i++)box(boom,0,y+i,.14,26,.043,.12,ivory)
  }
  box(boom,0,-.5,0,31,.84,1,ivory)
  box(boom,9,-.5,0,1.19,21,1.63,steel)
}

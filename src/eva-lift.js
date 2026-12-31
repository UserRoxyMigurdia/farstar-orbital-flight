import * as T from 'three'
import {cabinKit,frame,origin} from './cabin-kit.js'
import {fieldSites} from './eva-gravity.js'
export {gravityDoor} from './eva-gravity.js'

// Metres in each hull's flight axes. Deck centre at the starboard pressure
// lock, clear of projecting wings and the fore landing trunnions. X points
// outboard. The small tenders use a shorter connection to the pressure hull.
const sites={
  heavy:{x:7.6,z:-20.75,top:-1.16},
  ...fieldSites,
  cargo:{x:7.32,z:-22.62,top:-1.2},
  torch:{x:8.7,z:-31.4,top:-1.2},
  sail:{x:5.85,z:-15.2,top:-1.1},
  keel:{x:4.24,z:-9.41,top:-1.1},
  falcon:{x:3.72,z:-5.68,top:-.91},
  transport:{x:3.86,z:-5.6,top:-1.13}
}
export const liftSite=f=>sites[f.hull]

const pi=Math.PI,sides=[-1,1]
const ceramic=0xc3c1b6,grey=0x858988,gunmetal=0x4a555d,steel=0xa4a8a5,black=0x192126,
  copper=0x965334,signal=0xd08b33,seal=0x101517,amber=0xffb65b,cold=0xe3f4ff

// Frame facing the returning pilot. The transfer collar and pressure door
// stay on board, while the winch and twin brake rails guide an open cage.
function lock(k){
  const {box,disk,tube,label,metal,lamp,rubber}=k
  const face=frame(origin,-1.17,1.12,0,0,pi/2)
  box(face,0,0,-.2,1.9,2.41,.35,gunmetal,.12)
  box(face,0,0,-.055,1.71,2.3,.15,steel,.075,metal)
  box(face,0,0,.006,1.48,2.16,.094,seal,.046,rubber)
  // Octagonal gasket, dogging clamps, threshold and inspection glass.
  const bevel=(w,h,r)=>[[-w,-h+r],[-w+r,-h],[w-r,-h],[w,-h+r],[w,h-r],[w-r,h],[-w+r,h],[-w,h-r]]
  const rim=bevel(.656,.975,.165)
  for(let j=0;j<8;j++){
    const [a,b]=rim[j],[c,d]=rim[(j+1)%8]
    const edge=frame(face,(a+c)/2,(b+d)/2,.068,0,0,Math.atan2(d-b,c-a))
    const length=Math.hypot(d-b,c-a)
    box(edge,0,0,0,length+.031,.097,.052,grey,.008,metal)
    box(edge,0,.025,.028,length,.011,.008,black)
    if(j%2===0)box(edge,0,0,.036,.129,.056,.014,signal,.003)
    else for(const s of sides){
      box(edge,s*length*.297,0,.044,.12,.174,.049,gunmetal,.01)
      disk(edge,s*length*.297,0,.073,.032,.02,steel,metal,8)
      disk(edge,s*length*.297,0,.085,.019,.009,black,rubber,6)
    }
  }
  box(face,0,0,.046,1.18,1.806,.06,grey,.03)
  box(face,0,.28,.083,1.063,1.15,.038,ceramic,.016)
  box(face,0,-.624,.083,1.067,.433,.039,gunmetal,.012)
  box(face,0,-.552,.106,.961,.071,.01,signal)
  label(face,0,-.722,.108,.632,.081,'PRESSURE   HATCH')
  disk(face,0,.42,.11,.244,.037,black,rubber,28)
  disk(face,0,.42,.131,.216,.043,steel,metal,28)
  disk(face,0,.42,.155,.171,.023,seal,rubber,28)
  disk(face,0,.42,.17,.145,.01,0x20303b,metal,28)
  for(let i=0;i<12;i++){
    const angle=i*pi/6
    disk(face,.195*Math.cos(angle),.42+.195*Math.sin(angle),.158,.009,.014,black,rubber,6)
  }
  for(const s of sides){
    const x=s*.429
    tube(face,[[x,.06,.106],[x,.1,.166],[x,.156,.169],[x,.522,.169],[x,.578,.166],[x,.617,.106]],.023,gunmetal)
    box(face,x,.753,.113,.134,.041,.018,black)
    box(face,x,.753,.124,.105,.017,.008,s>0?amber:cold,0,lamp)
    for(const y of [-.92,-.36,.27,.9]){
      box(face,s*.851,y,-.024,.131,.255,.119,gunmetal,.019)
      disk(face,s*.858,y,.042,.035,.018,steel,metal,8)
    }
  }
  box(face,0,-.153,.11,.88,.21,.029,black,.005)
  label(face,0,-.153,.126,.789,.112,'E V A    /    0 2')
  box(origin,-.887,2.436,0,1.329,.207,2.141,grey,.039)
  box(origin,-.94,2.566,0,1.371,.091,2.207,gunmetal,.018)
  box(origin,-.195,2.437,0,.086,.212,2.148,black,.016)
  label(frame(origin,-.149,2.437,0,0,pi/2),0,0,0,1.07,.092,'F A R S T A R')
  for(const s of sides){
    const z=s*.893
    box(origin,-.578,2.28,z,.596,.163,.317,gunmetal,.019)
    disk(origin,-.529,2.255,z,.138,.236,black,rubber)
    for(const t of sides)disk(origin,-.529,2.255,z+t*.114,.157,.018,grey)
    disk(origin,-.529,2.255,z+s*.146,.072,.051,copper)
    disk(origin,-.529,2.255,z+s*.179,.04,.017,steel,metal,8)
    box(origin,-.178,2.436,s*.791,.069,.081,.402,cold,0,lamp)
    box(origin,-.84,2.576,s*.847,.491,.109,.27,signal,.017)
    tube(origin,[[-1.522,1.102,s*.91],[-1.472,2.365,s*.969],[-.924,2.651,s*.931],[-.439,2.584,z]],.033,black,rubber)
  }
}

function collar({box,disk,metal}){
  const face=frame(origin,0,1.118,0,0,pi/2)
  box(face,0,0,-.51,1.755,2.209,1.02,gunmetal,.083)
  for(let i=0;i<7;i++){
    const z=-i*.139-.104
    box(face,0,0,z,1.793,2.252,.03,i===0?ceramic:grey,.012,metal)
  }
  for(const s of sides){
    for(const h of [-.889,.889])disk(face,s*.816,h,-.5,.123,1,grey,metal,10)
    box(face,s*.915,.054,-.5,.048,.394,.968,black,.019)
    box(face,s*.949,.067,-.502,.028,.139,.945,signal)
  }
}

function platform({box,disk,tube,label,metal,lamp,rubber}){
  // The sole datum is the non-slip surface. Keep the entire +X edge free.
  box(origin,0,-.121,0,2.199,.154,1.895,black,.021)
  box(origin,0,-.047,0,2.195,.046,1.839,grey,.012)
  for(let i=0;i<12;i++){
    const z=(i-5.5)*.131
    box(origin,-.023,-.011,z,1.971,.022,.12,i%3?gunmetal:0x576068,.004,metal)
    for(let j=-2;j<=2;j++)
      box(origin,j*.36,-.001,z,.286,.004,.016,black,.001,rubber)
  }
  for(const s of sides){
    const z=s*.903
    box(origin,-.083,-.104,z,2.042,.137,.136,steel,.01,metal)
    box(origin,-.028,.061,z,1.861,.122,.039,grey,.012)
    for(const x of [-.802,.372,.89]){
      box(origin,x,.161,z,.092,.322,.089,gunmetal,.007)
      box(origin,x,.188,z+s*.052,.031,.114,.017,amber,0,lamp)
      box(origin,x,.616,z,.045,.901,.061,grey,.006,metal)
      box(origin,x,.915,z,.054,.169,.068,signal,.004)
      for(const y of [.042,.261])disk(origin,x,y,z+s*.046,.021,.007,black,rubber,6)
    }
    tube(origin,[[-.81,.781,z],[-.811,1.03,z],[-.764,1.084,z],[-.653,1.101,z],[.742,1.101,z],[.851,1.088,z],[.89,1.027,z],[.89,.78,z]],.026,signal)
    tube(origin,[[-.804,.601,z],[.89,.601,z]],.012,grey)
    tube(origin,[[-.804,.372,z],[.89,.372,z]],.009,gunmetal)
    // Gusseted carriage tracks, independent braking shoes and cable anchors.
    box(origin,-1,.465,z,.219,1.27,.196,grey,.028)
    box(origin,-.998,.537,z+s*.114,.144,.88,.036,black,.011)
    for(const y of [.04,.963]){
      box(origin,-.99,y,z,.248,.213,.245,gunmetal,.015)
      disk(origin,-.993,y,z+s*.135,.077,.042,steel)
      disk(origin,-.993,y,z+s*.159,.044,.02,copper,metal,8)
    }
    tube(origin,[[-.97,.809,z+s*.084],[-.025,-.103,z+s*.052]],.036,steel)
    box(origin,-.405,.259,z+s*.073,.103,.659,.113,gunmetal,.016)
    box(origin,-.405,.531,z+s*.073,.106,.13,.115,signal,.011)
    box(origin,.62,.771,z,.391,.225,.028,black,.007)
    const stamp=frame(origin,.62,.771,z+s*.016,0,s>0?0:pi)
    label(stamp,0,0,0,.337,.081,'L / 02')
  }
  // Toe stripe and recessed approach lamps, visible in the ship's shadow.
  box(origin,1.035,-.015,0,.128,.03,1.803,signal,.003)
  for(let i=-7;i<=7;i++){
    const m=frame(origin,1.034,.001,i*.113,0,.61)
    box(m,0,0,0,.134,.002,.046,black)
  }
  for(const z of [-.734,.734]){
    box(origin,1.086,-.076,z,.045,.08,.293,black)
    box(origin,1.111,-.072,z,.01,.032,.218,cold,0,lamp)
  }
  const panel=frame(origin,-.614,1.056,-.845,-.45,.54)
  box(panel,0,0,0,.278,.334,.085,black,.021)
  box(panel,0,.013,.047,.247,.282,.032,gunmetal,.008)
  box(panel,0,.069,.068,.206,.123,.024,seal,.008)
  label(panel,0,.069,.082,.183,.051,'RETURN','#a4efdc')
  for(const x of [-.051,.051])disk(panel,x,-.064,.071,.032,.021,x<0?amber:cold,lamp)
}

function guides({box,disk,metal}){
  const vertical=frame(origin,0,0,0,-pi/2)
  for(const s of sides){
    const z=s*.882
    box(origin,-1.069,.5,z,.116,1,.121,gunmetal)
    box(origin,-.998,.5,z,.032,1,.089,steel,0,metal)
    for(const side of sides){
      box(origin,-1.061,.5,z+side*.067,.144,1,.017,grey,0,metal)
    }
    disk(vertical,-1.147,-z,.5,.025,1,copper,metal,10)
  }
}

function lines({disk,metal}){
  const vertical=frame(origin,0,0,0,-pi/2)
  for(const s of sides){
    for(const side of sides)disk(vertical,-.405,s*.976+side*.026,.5,.011,1,steel,metal,8)
  }
}

function feet({box,disk,metal,lamp}){
  for(const s of sides){
    const z=s*.878
    box(origin,-1.093,.196,z,.177,.592,.157,gunmetal,.009)
    box(origin,-1.122,.374,z,.228,.132,.244,grey,.017)
    box(origin,-1.114,.066,z,.381,.113,.366,gunmetal,.019)
    disk(frame(origin,-1.16,0,z,-pi/2),0,0,-.064,.256,.201,grey,metal,12)
    box(origin,-1.042,.354,z+s*.132,.053,.068,.014,cold,0,lamp)
  }
}

export function createLift(){
  const root=new T.Group()
  root.name='FARSTAR • EVA 02'
  const kit=cabinKit(root)
  const group=(name,build)=>{
    const g=kit.joint(origin,()=>build(kit))
    g.name=name
    return g
  }
  const hatch=group('Pressure hatch',lock)
  const link=group('Pressure collar',collar)
  const cage=group('Elevator',platform)
  const rails=group('Rail pair',guides)
  const cable=group('Haul ropes',lines)
  const pads=group('Stabilisers',feet)
  function update(f,site,floor,height){
    const {x,z,top}=site
    root.position.set(x,0,z)
    hatch.position.y=link.position.y=top
    link.position.x=-1.42
    link.scale.x=f.hull==='falcon'?1.52:f.hull==='transport'?1.81:2.34
    cage.position.y=height
    pads.position.y=rails.position.y=floor
    rails.scale.y=Math.max(.1,top+2.29-floor)
    cable.position.y=height+.564
    cable.scale.y=Math.max(.1,top+2.26-cable.position.y)
  }
  return {root,update}
}

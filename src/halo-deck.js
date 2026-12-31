import * as T from 'three'
import {origin,frame} from './cabin-kit.js'
import {habitatKit} from './habitat-kit.js'
import {instruments,zoneCodes} from './halo-instruments.js'
import {pilotSeat} from './bridge.js'
import {X,Z,theta,step,sectors,floor,turn,radius,rimStart,ringPlane,spokeA,spokeB} from './halo-layout.js'

const pi=Math.PI,both=[-1,1]
const brass=0xca8038,steel=0x59686f,black=0x101b21,grey=0x92a0a4,white=0xd2d1c4
const blue=0x17405a,foam=0x1e595f,ice=0xbfeaff,sun=0xffdfae,wood=0x966d4a
const amber='#ffd693',bright='#e0f4ff'
const axis=frame(origin,0,floor,0)
const plane=frame(origin,0,0,ringPlane,-pi/2)

// The same directional and deck plan convention as the painted wayfinding.
// +Z (aft) is the outbound direction from the flight seat.
function arrow(k,m,x,y,z,angle=0,color=brass){
  const g=frame(m,x,y,z,0,angle)
  for(const s of both)k.box(frame(g,s*.112,0,0,0,-s*.83),0,0,0,.067,.009,.337,color)
}
function plaque(k,m,w,h,text,bg=blue,color=bright){
  k.box(m,0,0,0,w,h,.086,bg)
  k.box(m,0,-h*.48,.048,w-.047,.024,.019,bg===blue?ice:sun,0,k.lamp)
  k.label(m,0,0,.047,w*.87,h*.58,text,color)
}
function workstation(k,m,w=2,type='sys'){
  const {box,lamp,metal,rubber}=k
  const accent=type==='med'?0xa94436:type==='pwr'?brass:blue
  // Floating worktop between two service pedestals. Leave space for knees.
  box(m,0,1.029,.056,w-.07,1.968,.105,steel)
  box(m,0,.783,.34,w-.052,.12,.611,black)
  box(m,0,.864,.35,w,.069,.695,white,.019)
  for(const s of both){
    const x=s*(w/2-.231)
    box(m,x,.391,.317,.412,.782,.536,black)
    for(const y of [.247,.566]){
      box(m,x,y,.58,.393,.304,.066,grey)
      box(m,x,y+.084,.619,.243,.048,.025,black)
      box(m,x,y+.099,.635,.208,.013,.014,white,0,metal)
    }
    box(m,s*(w/2-.058),1.491,.112,.079,1.222,.226,grey)
    box(m,s*(w/2-.058),1.843,.236,.079,.129,.023,accent)
  }
  // Main telemetry and an inset instrument panel share the same gasket.
  const width=w-.272,h=width*.379
  box(m,0,1.51,.138,width,h+.102,.108,black,0,rubber)
  k.display(m,-width*.151,1.51,.194,width*.661,h,type)
  k.display(m,width*.341,1.51,.194,width*.266,h*.421,type==='med'?'med':'pwr')
  for(const s of both){
    for(let i=0;i<3;i++){
      box(m,width*(.262+i*.077),1.51+h*.321*s,.204,.092,.048,.028,steel)
      box(m,width*(.262+i*.077),1.51+h*.321*s,.222,.049,.012,.008,i===2?sun:ice,0,lamp)
    }
  }
  box(m,0,2.109,.214,w-.035,.084,.405,steel)
  box(m,0,2.063,.356,w-.281,.018,.05,type==='med'?ice:sun,0,lamp)
  // Raked input tray with recessed keys and a separate emergency cutoff.
  const tray=frame(m,-.058,.946,.436,.133)
  box(m,-.058,.912,.398,.971,.063,.203,steel)
  box(tray,0,0,0,1.036,.078,.354,black,0,rubber)
  for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++)
    box(tray,i*.212,.047,j*.052,.199,.018,.041,j===-2?grey:steel)
  box(tray,.419,.04,0,.131,.02,.214,blue)
  box(m,-.686,.924,.441,.143,.066,.153,steel)
  box(m,-.686,.974,.441,.091,.047,.092,0x9a3a26)
  for(const s of both)box(m,-.686+s*.061,.983,.441,.017,.076,.139,brass)
}
function rack(k,m,w,h=2.45,power=false){
  const {box,lamp,metal,disk}=k
  box(m,0,h*.5,.276,w,h,.539,black)
  for(const s of both){
    box(m,s*(w/2-.043),h*.498,.557,.078,h-.031,.138,grey,0,metal)
    for(const y of [.108,h-.114])
      box(m,s*(w/2-.043),y,.626,.08,.097,.036,brass)
  }
  if(power){
    // Two replaceable coolant cartridges on a shared, colour-keyed manifold.
    box(m,0,1.257,.538,w-.192,2.173,.082,0x303b42)
    for(const s of both){
      const x=s*.297*w
      const pipe=frame(m,x,1.163,.914,-pi/2)
      disk(pipe,0,0,0,.274,1.564,grey,metal,12)
      disk(pipe,0,0,.801,.17,.16,steel,metal,10)
      for(const y of [.624,1.72]){
        disk(pipe,0,0,y-1.163,.288,.134,s<0?brass:blue,k.enamel,12)
        box(m,x,y,1.21,.157,.129,.047,steel)
        box(m,x,y,1.241,.09,.026,.021,white)
      }
      box(m,x,2.217,.849,.183,.361,.189,steel)
      box(m,x,.316,.763,.361,.168,.54,steel)
      box(m,x,1.239,1.194,.23,.262,.024,white)
      for(let j=0;j<4;j++)box(m,x,1.296-j*.038,1.21,.147-j*.019,.015,.011,steel)
    }
    box(m,0,2.315,.885,w-.38,.133,.18,grey,0,metal)
    box(m,0,2.315,.671,.329,.142,.426,steel)
    box(m,0,1.174,.764,.654,1.786,.402,black)
    k.display(m,0,1.633,.971,.493,.301,'pwr')
    for(let j=0;j<6;j++){
      const y=.489+j*.146
      box(m,0,y,.971,.572,.119,.106,steel)
      box(m,.167,y,1.027,.106,.026,.017,j===4?sun:ice,0,lamp)
      box(m,-.093,y,1.027,.226,.028,.012,black)
    }
    return
  }
  // Lockers have recessed seals, inset handles, ventilation and wear rails.
  const count=w>2?3:2,d=(w-.19)/count
  for(let i=0;i<count;i++){
    const x=d*(i-(count-1)/2)
    box(m,x,h*.51,.561,d-.019,h-.141,.089,i===1?0xc4c4b8:white)
    box(m,x,h*.729,.609,d-.024,.202,.016,blue)
    box(m,x-d*.28,h*.732,.621,d*.307,.041,.011,ice,0,lamp)
    box(m,x+d*.31,1.14,.608,.087,.39,.012,black)
    box(m,x+d*.31,1.167,.635,.048,.217,.072,steel,0,metal)
    box(m,x,.184,.612,d-.094,.148,.021,steel)
    for(let j=0;j<5;j++)box(m,x,.362+j*.047,.612,d*.689,.021,.018,0x34444b)
    for(const y of [.56,h-.513])box(m,x-d*.46,y,.611,.061,.146,.046,grey,0,metal)
  }
}
function bunk(k,m,variant=0){
  const {box,lamp,fabric,rubber}=k
  box(m,0,1.38,.088,2.834,2.757,.176,0x24333b)
  for(const s of both){
    box(m,s*1.335,1.38,.71,.134,2.76,1.407,steel)
    box(m,s*1.332,1.38,1.413,.111,2.744,.052,white)
  }
  box(m,0,.074,.735,2.559,.148,1.226,black)
  box(m,0,2.691,.684,2.611,.13,1.355,steel)
  for(const y of [.193,1.433]){
    const quilt=(y>1)!==!!(variant%2)?foam:0x566879
    box(m,0,y,.746,2.583,.121,1.368,grey)
    box(m,0,y+.156,.742,2.374,.193,1.087,0xc2c3ba,.06,fabric)
    box(m,.875,y+.324,.721,.55,.159,.81,white,.072,fabric)
    box(m,-.406,y+.31,.74,1.518,.127,1.092,quilt,.053,fabric)
    box(m,.228,y+.393,.738,.199,.054,1.046,0xe0d9bf,0,fabric)
    for(const x of [-.743,-.116])box(m,x,y+.382,.742,.046,.023,1.026,0x354951,0,fabric)
    box(m,0,y+.016,1.425,2.488,.097,.033,white)
    box(m,.681,y+.98,.204,.902,.129,.152,black)
    box(m,.681,y+.942,.28,.787,.041,.022,sun,0,lamp)
    box(m,.866,y+.626,.196,.369,.28,.068,steel)
    box(m,.833,y+.615,.237,.18,.168,.029,black)
    box(m,.998,y+.644,.242,.06,.023,.021,ice,0,lamp)
    // Alternating folds leave the head of the berth and the light exposed.
    const step=.067+.055*((variant+Number(y>1))%3)
    box(m,0,y+1.137,1.362,2.534,.059,.054,grey,0,k.metal)
    for(let j=0;j<8;j++){
      const fold=frame(m,-1.245+(j+.5)*step,y+.6,1.355,0,(j%2?.042:-.042)/step)
      box(fold,0,0,0,step+.026,1.051,.039,j%2?0x656b68:0x898d84,0,fabric)
      box(fold,0,-.466,.02,step+.026,.036,.016,0xbd883f,0,fabric)
    }
  }
  for(const x of [.791,1.219]){
    box(m,x,1.345,1.487,.048,2.69,.053,grey,0,k.metal)
    for(const y of [.193,1.433,2.68])box(m,x,y,1.428,.064,.108,.176,steel)
  }
  for(let i=1;i<=6;i++){
    const y=.277*i
    box(m,1.005,y,1.491,.388,.049,.072,steel)
    box(m,1.005,y+.027,1.493,.322,.014,.075,black,0,rubber)
  }
}
function passage(k,transfer){
  const {box,tube,lamp,label}=k
  pilotSeat(k)
  const m=axis
  const last=turn-.05
  box(m,0,-.125,(.8+last)/2,8.4,.23,last-.8,black)
  box(m,0,3.72,20,8.4,.26,38.5,steel)
  // The ship transfer door and the moon airlock have different approaches.
  box(m,-2.697,1.78,.86,3.274,3.55,.19,steel)
  box(m,1.34,1.78,.86,.56,3.55,.19,steel)
  box(m,0,2.77,.938,3.03,1.64,.13,steel)
  box(m,0,.123,.976,2.37,.242,.469,steel)
  box(m,0,.141,1.21,2.17,.031,.043,ice,0,lamp)
  box(m,2.45,3.15,.86,1.98,.892,.22,steel)
  box(m,3.88,1.79,.86,1.11,3.59,.19,steel)
  if(!transfer){
    box(m,2.483,1.31,.88,1.69,2.62,.13,black)
    for(const s of both){
      box(m,2.485+s*.394,1.307,.965,.749,2.54,.103,white)
      box(m,2.485+s*.375,1.64,1.025,.52,.48,.038,steel)
    }
  }
  plaque(k,frame(m,2.463,2.84,1),1.72,.33,'01    /    AIRLOCK',black,amber)
  plaque(k,frame(m,0,2.47,1.04),1.68,.36,'驾驶位   /   HELM')
  // Recessed ribbed drive tunnel underneath a raised bridge.
  for(let j=0;j<19;j++){
    const z=1.8+2*j
    box(m,0,-.021,z,7.93,.042,1.984,j%2?0x415158:0x48575c)
    k.floor(m,0,.002,z,4.54,1.984,0x5e6b70,4,2)
    box(m,0,3.51,z,2.72,.158,1.97,grey)
    box(m,0,3.376,z,.83,.083,1.979,0x25333a)
    for(const side of both){
      box(m,side*.32,3.326,z,.03,.022,1.91,grey)
      box(m,side*1.21,3.33,z,.27,.032,1.87,black)
      box(m,side*1.21,3.31,z,.16,.019,1.64,j<7?sun:ice,0,lamp)
    }
    for(const s of both){
      for(const x of [.826,1.21])box(m,s*x,.006,z,.045,.01,1.99,x>1?brass:grey)
      box(m,s*.55,3.403,z,.224,.069,1.94,steel)
      box(m,s*1.47,3.43,z,.07,.28,2,black)
      box(m,s*1.382,.009,z,.152,.016,.64,black)
      if(j%2)box(m,s*1.38,.021,z,.105,.018,.47,ice,0,lamp)
    }
    if(!(j%2))arrow(k,m,0,.012,z)
  }
  for(const s of both){
    box(m,s*4.04,1.73,20,.154,3.66,38.55,steel)
    box(m,s*3.53,1.78,2.98,.16,3.57,4.33,white)
    const nose=frame(m,s*3.421,0,3.38,0,-s*pi/2)
    plaque(k,frame(nose,0,1.65,0),2.08,.69,'YX–15   /   回环')
    for(const h of [2.91,3.13])tube(m,[[s*2.58,h,5],[s*2.58,h,35.9]],.084,h>3?brass:grey)
    for(let j=0;j<8;j++){
      const z=6.82+4*j
      const p=frame(m,3.94*s,0,z,0,-s*pi/2)
      k.contact(p,0,.0036,.91,4.4,2.8)
      // Bundled service lines terminate at isolation collars at each rib.
      for(const h of [2.91,3.13]){
        for(const dx of [-1.76,1.76]){
          box(p,dx,h,1.36,.103,.247,.233,black)
          box(p,dx,h,1.5,.059,.189,.044,grey)
        }
      }
      box(p,0,3.384,1.02,3.95,.151,1.991,0x293438)
      for(const a of both){
        box(p,1.881*a,1.48,1.44,.157,2.91,.18,black)
        box(p,1.852*a,1.405,1.536,.051,.893,.046,brass)
      }
      if(s>0&&j===3){
        const lock=frame(m,3.896,0,18,0,-pi/2)
        box(lock,0,1.44,.025,2.52,2.88,.22,black)
        for(const a of both){
          box(lock,a*.585,1.321,.16,1.104,2.58,.137,white)
          box(lock,a*.596,1.76,.246,.692,.62,.06,blue)
          box(lock,a*1.171,1.26,.278,.053,2.38,.06,sun,0,lamp)
        }
        plaque(k,frame(lock,0,2.81,.32),2.57,.371,'月面气闸   /   EVA',black,amber)
        continue
      }
      box(p,0,1.38,.067,3.89,2.79,.16,j%2?blue:steel)
      if(j===1||j===4||j===6){
        workstation(k,frame(p,0,0,.43),2.74)
        if(j!==1||s>0)box(p,0,.334,1.24,1.64,.67,.452,foam,.035)
      }else if(j<4)bunk(k,frame(p,0,0,.161),j+Number(s>0))
      else{
        for(const a of both)rack(k,frame(p,a*.88,0,.416),1.69)
      }
      box(p,0,2.84,.73,3.44,.056,.72,white)
      box(p,0,2.785,.73,2.94,.042,.18,j%2?ice:sun,0,lamp)
      label(p,0,2.976,1.102,1.8,.18,j===1||j===4||j===6?'SYSTEMS  /  控制':'CREW  /  乘员')
    }
    for(let j=0;j<=8;j++){
      const z=4.868+4*j
      box(m,s*2.433,1.62,z,.215,3.24,.217,steel)
      box(m,s*2.306,1.52,z,.055,2.439,.142,grey)
      box(m,s*2.264,1.622,z,.047,.644,.125,brass)
      box(frame(m,s*1.923,3.092,z,0,0,s*.994),0,0,0,.248,1.362,.229,steel)
      box(m,s*3.22,1.52,z,1.45,3.04,.12,steel)
      for(const h of [.29,2.42]){
        box(m,s*2.346,h,z,.263,.344,.266,black)
        box(m,s*2.194,h,z,.047,.222,.177,grey)
        box(m,s*2.168,h+.061,z,.013,.047,.101,brass)
      }
      for(const a of both)box(m,s*2.39,1.014+a*.357,z,.31,.074,.203,black)
      box(m,s*2.237,1.014,z,.057,.746,.074,brass)
    }
  }
  for(const [z,title] of [[5.6,'YX-15    /    航务甲板'],[15.1,'←   EVA      月面气闸'],[27.7,'环舱   /   HABITAT    ↑'],[36.2,'重力转向   /   MAG DECK']]){
    plaque(k,frame(m,0,2.881,z,0,pi),2.93,.51,title,black,amber)
    plaque(k,frame(m,0,2.881,z),2.93,.51,'驾驶舱   /   FLIGHT DECK    ↑')
  }
  // Last two metres taper into the magnetic quarter-turn.
  for(const s of both){
    box(m,s*1.78,1.57,37.96,.25,3.18,2.11,steel)
    box(m,s*2.859,1.89,36.99,2.4,3.78,.172,blue)
  }
  box(m,0,3.29,37.96,3.54,.814,2.14,steel)
}

// The same quarter-circle as haloLayout.map. A continuous handrail, paired
// magnetic tracks and the ceiling tubes wrap around the change of gravity.
function bend(k){
  const {box,lamp}=k,n=16,a=pi/(2*n)
  for(let i=0;i<n;i++){
    const u=(i+.5)*a
    const m=frame(origin,0,rimStart-radius*Math.cos(u),turn+radius*Math.sin(u),-u)
    const span=h=>2*(radius-h)*Math.tan(a*.5)
    box(m,0,-.081,0,3.48,.161,span(-.16),i%2?steel:0x445158)
    k.floor(m,0,.002,0,2.32,span(0),0x647074,2,1)
    box(m,0,2.97,0,3.48,.183,span(2.85),grey)
    for(const s of both){
      box(m,s*1.71,1.42,0,.161,3.07,span(-.18),steel)
      box(m,s*.826,.005,0,.056,.01,span(0),grey)
      box(m,s*1.21,.005,0,.056,.01,span(0),brass)
      box(m,s*1.56,1.01,0,.084,.09,span(.94),brass)
      box(m,s*1.59,1.94,0,.083,.38,span(1.7),blue)
      box(m,s*1.569,.427,0,.136,.352,span(.242),black)
      box(m,s*1.493,.489,0,.031,.062,span(.505)*.76,ice,0,lamp)
      box(m,s*1.462,2.61,0,.316,.184,span(2.52),black)
      if(i%2)box(m,s*1.242,.016,0,.22,.019,.089,brass)
      box(m,s*1.1,2.85,0,.11,.063,span(2.81),ice,0,lamp)
      if(i%4===0){
        box(m,s*1.54,1.55,0,.146,2.84,.085,grey)
        box(m,s*1.451,1.916,0,.033,.341,.06,sun,0,lamp)
      }
    }
    if(i%4===1)arrow(k,m,0,.012,0)
  }
}
function junction(k){
  const m=plane,{box,lamp}=k
  box(m,.75,-.11,6.04,7.64,.22,4.57,steel)
  k.floor(m,.75,.002,6.04,7.64,4.57,0x67757a,7,4)
  box(m,.75,3.2,6.04,7.64,.28,4.57,grey)
  for(const s of both){
    box(m,s*1.314,.008,6.104,.055,.011,4.106,brass)
    box(m,2.962,.008,6+s*1.22,2.99,.011,.055,0x479f94)
    box(m,s*1.697,1.44,8.282,.184,2.94,.181,black)
    box(m,s*1.697,1.54,8.183,.093,1.14,.062,sun,0,lamp)
    box(m,4.473,1.44,6+s*1.57,.188,2.938,.223,black)
    box(m,4.37,1.54,6+s*1.57,.073,1.137,.09,ice,0,lamp)
  }
  box(m,-3.1,1.55,6,.19,3.28,4.71,blue)
  box(m,-2.33,1.55,rimStart,1.44,3.1,.18,grey)
  box(m,3.05,1.55,rimStart,2.91,3.1,.18,grey)
  box(m,0,2.97,rimStart,3.32,.19,.14,white)
  box(m,0,3.11,8.3,3.49,.462,.21,steel)
  box(m,0,2.986,7.662,.144,.275,.123,black)
  box(m,4.52,3.11,6,.14,.451,3.29,steel)
  box(m,-2.35,1.55,8.3,1.34,3.1,.18,grey)
  box(m,3.127,1.55,8.3,2.976,3.1,.18,blue)
  for(const s of both){
    box(m,4.51,1.55,6+s*1.91,.16,3.1,.81,grey)
    box(m,.74,2.98,6+s*1.61,7.31,.061,.108,sun,0,lamp)
  }
  workstation(k,frame(m,-2.97,0,6,0,pi/2),2.42,0)
  k.contact(m,-2.549,.004,6,1.94,3.76)
  rack(k,frame(m,3.02,0,8.17,0,pi),1.56)
  plaque(k,frame(m,0,2.71,7.662,0,pi),2.76,.413,'A  /  观景廊   ↑')
  plaque(k,frame(m,4.31,2.71,6,0,-pi/2),2.69,.414,'B  /  生态园   ↑')
  plaque(k,frame(m,0,2.69,4.01),2.76,.41,'驾驶舱   ↑',black,amber)
  for(const x of [1,2,3,4])arrow(k,m,x,.023,6,pi/2)
  arrow(k,m,0,.023,6.9)
  arrow(k,m,0,.023,4.99)
}
function spoke(k,p,glass){
  const {box,lamp}=k
  const m=frame(plane,p.x,0,p.z,0,p.yaw),len=p.span
  const count=p.bays,d=len/count
  // Extend the jambs under the angled joint, sealing the corners of the
  // rectangular hub against the two skew radial corridors.
  for(const s of both){
    const reach=p===spokeA&&s<0?.88:.24
    box(m,s*1.56,1.51,-reach/2,.228,3.08,reach+.06,steel)
    box(m,s*1.515,1.48,len-.115,.234,3.03,.386,grey)
    box(m,s*1.361,1.49,len-.115,.088,1.64,.11,ice,0,lamp)
  }
  box(m,0,-.128,len*.5,3.16,.242,len+1.48,steel)
  box(m,0,2.994,len*.5,3.16,.221,len+1.48,grey)
  box(m,0,3.061,0,3.21,.23,.08,steel)
  for(const s of both){
    box(m,s*1.534,1.51,len*.5,.046,2.14,len+.21,0x99ccda,0,glass)
    for(const h of [.27,2.654])box(m,s*1.529,h,len*.5,.181,.675,len+.27,steel)
    box(m,s*1.37,.976,len*.5,.069,.072,len,brass)
    box(m,s*1.452,.59,len*.5,.14,.082,len,white)
    box(m,s*.94,.001,len*.5,.047,.01,len,brass)
    box(m,s*.59,2.849,len*.5,.204,.169,len,black)
  }
  for(let i=0;i<count;i++){
    const z=(i+.5)*d
    box(m,0,-.041,z,1.34,.082,d-.032,black)
    k.floor(m,0,.002,z,2.874,d-.022,0x59666b,3,3)
    box(m,0,2.847,z,.898,.112,d-.02,0x303c43)
    for(const a of both)box(m,a*.36,2.78,z,.031,.029,d-.114,steel)
    for(const s of both){
      box(m,s*1.473,1.49,i*d,.206,2.94,.204,grey)
      box(m,s*1.377,1.53,i*d,.055,1.618,.111,steel)
      for(const h of [.391,2.452]){
        box(m,s*1.451,h,i*d,.294,.277,.29,black)
        box(m,s*1.301,h,i*d,.029,.184,.203,steel)
        box(m,s*1.279,h,i*d,.02,.06,.124,brass)
      }
      box(m,s*1.44,.359,z,.155,.057,d,black)
      box(m,s*1.46,2.296,z,.127,.057,d,black)
      box(m,s*1.346,.976,i*d,.173,.115,.167,black)
      box(m,s*.713,2.717,z,.105,.096,d-.056,steel)
      if(!(i%3)){
        box(m,s*1.234,2.292,i*d,.327,.113,.119,steel)
        box(m,s*1.15,2.229,i*d,.137,.036,.117,sun,0,lamp)
        box(m,s*.92,.012,z,.205,.014,.364,black)
        box(m,s*.92,.024,z,.093,.015,.239,p===spokeA?sun:ice,0,lamp)
      }
      box(m,s*.596,2.768,z,.092,.035,d*.83,ice,0,lamp)
      box(frame(m,s*1.272,2.536,i*d,0,0,s*.83),0,0,0,.159,.744,.203,grey)
      box(m,s*1.344,.122,z,.083,.096,d*.62,sun,0,lamp)
    }
    arrow(k,m,.39,.019,z)
    arrow(k,m,-.39,.019,z,pi,ice)
  }
  for(const [i,z] of [d,d*(count-2)].entries()){
    const sign=frame(m,0,0,z,0,i?0:pi)
    k.label(frame(sign,0,.022,0,-pi/2),0,0,0,1.64,.385,
      p===spokeA?'A   /   OBS':'B   /   ECO','#e2d7ba','#20323a')
  }
  plaque(k,frame(m,0,2.603,len-1,0,pi),2.46,.359,p===spokeA?'01   /   观景廊':'02   /   生态园')
  for(const z of [len*.36,len*.72])
    plaque(k,frame(m,0,2.583,z),2.46,.357,'驾驶舱   ↑',black,amber)
}


// Sweeping the strips along the ellipse keeps the floor seamless, even on
// the tight east and west turns where straight tiles would overlap.
function strip(k,inner,outer,y,color,mat,ceiling=false){
  const pos=[],ids=[],uv=[]
  for(let i=0;i<=160;i++){
    const a=theta+(i-1)*step/2,s=Math.sin(a),c=Math.cos(a)
    const d=Math.hypot(X*c,Z*s)
    for(const r of [Math.min(inner,outer),Math.max(inner,outer)]){
      pos.push(X*s+Z*s*r/d,y,Z*c+X*c*r/d)
      uv.push(i,r)
    }
    if(i){
      const j=2*i
      ids.push(j-2,j-1,j,j,j-1,j+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ceiling?ids.reverse():ids)
  g.computeVertexNormals()
  k.part(plane,g,color,mat,mat===k.tread?{x:0,y:0,w:1,h:1.065}:null)
}
// A gently folded leaf with a raised midrib and a tapering blade.
function blade(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -.087,.174,.017, .087,.174,.017, 0,.21,.085,
    -.062,.302,.025, .062,.302,.025, 0,.428,-.036
  ],3))
  const faces=[0,3,1,0,2,3,1,3,4,2,5,3,4,3,6,3,5,6]
  g.setIndex(faces)
  g.computeVertexNormals()
  g.setIndex(faces.concat([...faces].reverse()))
  return g
}
const leaf=blade()
function garden(k,m,trays,seed){
  const {box,lamp,metal}=k
  // Low common nutrient tank. Propagation racks carry two shallow crops;
  // the taller evergreen beds keep the full canopy height for each plant.
  box(m,0,.292,.601,3.481,.596,1.147,0x264346)
  box(m,0,.12,.607,3.586,.131,1.226,steel)
  for(const x of [-1.08,0,1.08]){
    box(m,x,.375,1.17,1.047,.343,.078,grey)
    box(m,x,.463,1.216,.312,.037,.033,black)
  }
  box(m,0,.39,1.218,.611,.34,.057,black)
  k.display(m,0,.394,1.25,.533,.271,'bio')
  for(const s of both){
    box(m,s*1.706,1.61,.632,.087,2.156,.116,grey,0,metal)
    box(m,s*1.621,1.532,.635,.038,1.961,.061,s>0?brass:blue)
    for(const y of [.828,2.22])box(m,s*1.665,y,.629,.194,.097,.148,steel)
  }
  const palette=trays?[0x6d993c,0x98b74c,0x538333,0x88a341]:[0x447335,0x6c8a41,0x385d37,0x88a94b]
  for(const y of trays?[.626,1.554]:[.626]){
    const top=y+(trays?.836:1.791)
    box(m,0,y,.631,3.549,.141,1.284,white)
    box(m,0,y+.078,.641,3.237,.048,1.093,black)
    box(m,0,top+.055,.638,3.567,.109,.794,steel)
    for(const s of both){
      box(m,0,top-.015,.633+s*.251,3.189,.046,.157,trays?0xffdfd7:0xfff1d5,0,lamp)
      box(m,s*1.328,y,1.282,.399,.065,.016,foam)
    }
    for(let j=0;j<8;j++){
      const x=(j-3.5)*.391,z=j%2?.868:.394
      const phase=j*5.17+y+seed
      const h=trays?.078:.374+.348*(1+Math.sin(phase))
      box(m,x,y+.107,z,.307,.092,.302,0x353d34)
      box(m,x,y+.115+h/2,z,.023,h,.022,0x6a7c39)
      const n=trays?4:8
      for(let i=0;i<n;i++){
        const a=frame(m,x,y+.117+h*(1-.57*i/n),z,.287+i/n*1.14,phase+i*2.39)
        const scale=trays?.641+.217*Math.sin(i+phase):.867+.303*Math.cos(phase+i)
        k.part(a.scale(new T.Vector3(scale,scale,scale)),leaf,palette[(j+i)%4],k.rubber)
      }
    }
  }
}
function lounge(k,m,salon,variant){
  const {box,lamp,disk,fabric,metal,rubber}=k
  const trim=salon?wood:grey,pad=salon?0x8d5737:0x265560
  // A central table doubles as a stowage pedestal. The cushions, shoulder
  // harnesses and head restraints mount on separate shock-isolated frames.
  box(m,0,.317,.678,.599,.646,.694,steel)
  box(m,0,.337,1.017,.529,.512,.068,trim)
  box(m,0,.456,1.058,.197,.046,.039,black)
  box(m,0,.66,.644,.642,.068,.887,black)
  box(m,0,.703,.644,.616,.036,.866,wood)
  box(m,0,.671,1.096,.244,.019,.014,sun,0,lamp)
  const flask=frame(m,variant%2?.15:-.15,.721,.431,-pi/2)
  disk(flask,0,0,.017,.107,.033,black,rubber,10)
  disk(flask,0,0,.137,.071,.221,salon?white:steel,metal,10)
  disk(flask,0,0,.251,.076,.039,black,rubber,10)
  if(salon){
    const book=frame(m,.053,.741,.85,0,.183)
    box(book,0,0,0,.261,.039,.332,white)
    box(book,0,.022,0,.273,.012,.339,blue)
    box(book,0,.028,-.093,.17,.006,.051,brass)
  }
  for(const s of both){
    const seat=frame(m,s*.94,0,.654,0,s*(salon?-.245:.063))
    box(seat,0,.234,0,.857,.479,.776,black)
    box(seat,0,.243,.389,.774,.325,.043,trim)
    box(seat,0,.344,.423,.243,.044,.037,black)
    box(seat,0,.51,.009,.871,.161,.789,pad,.067,fabric)
    const back=frame(seat,0,.462,-.21,-.16)
    box(back,0,.444,-.115,.878,.991,.151,steel)
    box(back,0,.497,.02,.762,.869,.172,pad,.075,fabric)
    box(back,0,.966,.054,.558,.262,.194,salon?0xc39e79:0xc3c7bd,.073,fabric)
    for(const a of both){
      box(back,.389*a,.382,.053,.071,.754,.214,trim)
      box(back,.249*a,.452,.11,.068,.677,.017,0x222a2b,0,fabric)
      box(back,.249*a,.226,.126,.09,.058,.016,grey,0,metal)
      box(seat,a*.467,.593,.029,.098,.317,.698,steel)
      box(seat,a*.467,.781,.029,.143,.086,.742,black,0,rubber)
      box(seat,a*.467,.778,.408,.089,.037,.023,brass)
      box(seat,a*.352,.623,.134,.084,.058,.197,black)
      box(seat,a*.347,.661,.163,.071,.026,.07,a===1?brass:grey)
      box(seat,a*.274,.18,.54,.036,.183,.348,steel)
    }
    box(seat,0,.231,.676,.631,.049,.212,black,0,rubber)
    box(seat,0,.209,.773,.587,.011,.033,ice,0,lamp)
  }
}
// Stiffening hoops sit against the shell. At each district boundary a
// deeper rib carries the pressure seal and the illuminated route number.
function ringRib(k,m,w,sector,paint,index){
  const {box,lamp}=k,main=index%5===0
  const hoop=frame(m,-w*.5,0,0,0,pi/2)
  const hot=sector===3||sector===6?sun:ice
  box(hoop,0,3.458,0,7.61,.233,.203,steel)
  for(const side of both){
    const sideBay=frame(hoop,side*3.458,0,0)
    box(sideBay,0,1.61,0,.189,3.41,.257,steel)
    box(sideBay,-.102*side,1.44,0,.067,1.741,.14,black)
    const brace=frame(hoop,side*2.855,3.037,0,0,0,side*1.001)
    box(brace,0,0,0,.204,1.413,.253,white)
    box(brace,0,0,0,.106,1.309,.271,steel)
    if(!main)continue
    box(sideBay,-side*.133,1.534,0,.203,3.129,.382,black)
    box(sideBay,-side*.246,1.478,0,.166,1.693,.327,paint)
    box(sideBay,-side*.342,1.57,0,.039,1.117,.127,hot,0,lamp)
    box(sideBay,-side*.196,.312,0,.51,.61,.52,steel)
    box(sideBay,-side*.198,.61,0,.521,.107,.537,brass)
  }
  if(!main)return
  box(hoop,0,3.235,0,5.957,.284,.355,black)
  for(const s of both){
    box(hoop,s*2.08,3.074,0,1.021,.069,.226,hot,0,lamp)
    box(hoop,s*1.291,.013,0,.373,.015,.245,paint)
  }
}

function habitat(k,glass,furniture){
  const {box,lamp}=k
  strip(k,-3.85,3.86,-.003,0x495155,k.tread)
  strip(k,-1.407,1.407,.001,0x758287,k.tread)
  strip(k,-3.88,3.94,3.67,grey,k.enamel,true)
  for(const s of both){
    strip(k,1.315*s,1.372*s,.007,brass)
    strip(k,1.02*s,1.06*s,.007,white)
  }
  // Sector colours double as continuous navigation cues in the two lanes.
  const colors=[blue,foam,brass,blue,foam,0x963f37,wood,steel]
  for(let i=0;i<80;i++){
    const a=theta+i*step,c=Math.cos(a),s=Math.sin(a),d=Math.hypot(X*c,Z*s)
    const u=Math.cos(step/2),w=2*d*Math.sin(step/2)
    const m=frame(plane,X*s*u,0,Z*c*u,0,Math.atan2(Z*s,X*c))
    const sector=Math.floor(i/10),paint=colors[sector],door=i===0||i===16
    // Width increment for a parallel curve at 3.74 m offset.
    const gap=3.74*step*X*Z/(d*d)
    const inner=w-gap,outer=w+gap
    const pane=(side,span)=>{
      const z=3.74*side
      box(m,0,1.718,z,span+.021,2.366,.045,0x9edcff,0,glass)
      box(m,0,.311,z,span+.078,.662,.217,grey)
      box(m,0,3.235,z,span+.078,.972,.213,steel)
      box(m,0,1.072,side*3.626,span+.043,.061,.069,brass)
      box(m,-span*.5,1.77,z,.242,3.8,.266,white)
      for(const y of [.638,2.583]){
        box(m,-span*.5,y,z-.092*side,.304,.259,.214,steel)
        box(m,-span*.5,y,z-.207*side,.188,.089,.035,brass)
      }
      box(m,-span*.5,1.781,z-.141*side,.126,1.693,.05,steel)
      box(m,-span*.5,1.894,z-.172*side,.049,.075,.022,ice,0,lamp)
      box(m,0,2.872,side*3.591,span-.13,.108,.116,paint)
      box(m,0,2.682,side*3.595,span-.13,.068,.152,black)
      box(m,0,.619,side*3.593,span-.13,.083,.183,black)
      box(m,0,.223,side*3.585,span-.13,.157,.149,0x273033)
      box(m,0,.224,side*3.506,span*.44,.029,.013,sector===6?sun:ice,0,lamp)
    }
    if(!door)pane(-1,inner)
    else{
      const portal=frame(m,0,0,-3.645)
      for(const side of both)box(portal,side*.8,3.162,.44,.076,.831,.079,steel)
      for(const sign of both)box(portal,sign*(inner*.25+.756),1.897,0,inner*.5-1.46,3.82,.21,grey)
      box(portal,0,3.313,0,3.13,.81,.19,steel)
      plaque(k,frame(portal,0,2.671,.442),2.821,.427,i?'B   /   驾驶舱   ↑':'A   /   驾驶舱   ↑',black,amber)
    }
    const outside=frame(m,0,0,3.643,0,pi)
    if(door||sector===0||sector===1||sector===4||sector===6||i%3===0)pane(1,outer)
    else{
      box(m,0,1.801,3.753,outer+.082,3.794,.196,steel)
      box(m,0,2.961,3.629,outer-.07,.59,.123,paint)
      for(const sign of both){
        box(m,sign*outer*.246,1.318,3.636,outer*.48,2.6,.069,0x899092)
        box(m,sign*outer*.441,1.323,3.587,.113,2.57,.046,0x354147)
        box(m,sign*outer*.44,1.81,3.558,.055,.384,.033,brass)
      }
    }
    if(i%2===0||i%5===0)ringRib(k,m,w,sector,paint,i)
    furniture.push(()=>{
      k.contact(outside,0,.003,.69,Math.min(outer,4.4),2.47)
      if(door){
        // Route map opposite each spoke, fixed to the two window rails.
        for(const a of both){
          box(outside,a*.798,1.63,.21,.062,2.615,.112,steel)
          box(outside,a*.798,.534,.19,.131,.281,.294,white)
        }
        box(outside,0,1.637,.295,2.31,1.32,.121,steel)
        box(outside,0,1.637,.367,2.186,1.192,.059,black)
        k.display(outside,0,1.637,.402,2.102,1.051,sector)
        plaque(k,frame(outside,0,2.576,.273),3.34,.429,i?'02    ECO   /   生态园':'01    SKY   /   观景廊')
        arrow(k,m,0,.013,-1.9,pi)
      }else if(sector===0||sector===6){
        if(i%4!==2)lounge(k,outside,sector===6,i)
        else workstation(k,outside,1.82)
      }else if(sector===1||sector===4)garden(k,outside,sector===4,i)
      else if(sector===3)bunk(k,outside,i)
      else if(sector===5){
        if(i%2)workstation(k,outside,2.66,'med')
        else{
          // Patient cradle on a telescopic plinth, with a liftable headrest,
          // side rail, diagnostics display and a ceiling task-light arm.
          const bed=frame(outside,0,0,.824)
          box(bed,0,.068,0,1.634,.148,.812,steel)
          box(bed,0,.277,0,.931,.325,.517,white)
          box(bed,0,.502,0,.704,.138,.477,grey,0,k.metal)
          box(bed,0,.659,0,2.345,.194,.945,white,.042)
          box(bed,0,.72,.481,1.312,.035,.026,0x98443a)
          box(bed,-.334,.835,0,1.558,.167,.852,foam,.059,k.fabric)
          const head=frame(bed,.431,.839,0,0,0,.381)
          box(head,.365,0,0,.739,.171,.852,foam,.056,k.fabric)
          box(head,.472,.126,0,.345,.114,.659,white,.049,k.fabric)
          for(const s of both){
            box(bed,s*1.159,.766,0,.061,.335,.964,grey)
            box(bed,-.317,1.043,s*.49,1.217,.051,.064,grey,0,k.metal)
            for(const x of [-.893,.241])box(bed,x,.862,s*.49,.053,.343,.061,grey)
          }
          box(outside,-1.315,1.234,.132,.142,2.463,.16,white)
          box(outside,-1.315,2.438,.538,.127,.164,.877,steel)
          box(outside,-.473,2.438,.912,1.674,.101,.108,grey)
          box(outside,.35,2.317,.912,.086,.334,.081,steel)
          box(outside,.35,2.118,.912,.931,.132,.421,white)
          box(outside,.35,2.048,.912,.789,.023,.32,ice,0,lamp)
          box(outside,-.883,1.692,.253,.987,.612,.139,black)
          k.display(outside,-.883,1.692,.326,.907,.513,'med')
          box(outside,.965,1.121,.035,.139,2.252,.107,steel)
          box(outside,.965,1.777,.06,.813,.814,.123,0x953f35)
          box(outside,.965,1.777,.138,.174,.639,.083,white)
          box(outside,.965,1.777,.14,.639,.174,.083,white)
        }
      }else if(i%3)rack(k,outside,2.87,2.45,sector===7)
      else workstation(k,outside,2.58,sector===7?'pwr':'sys')
    })
    box(m,0,3.591,0,w+.081,.204,2.38,steel)
    box(m,0,3.471,0,w-.123,.061,.49,paint)
    for(const s of both){
      box(m,0,3.409,s*.699,w-.084,.135,.181,black)
      box(m,0,3.322,s*.699,w-.124,.048,.058,grey)
    }
    box(m,w*.5,.004,0,.04,.006,7.36,black)
    for(const sign of both){
      box(m,0,3.456,sign*.946,w-.183,.099,.113,sector===3||sector===6?sun:ice,0,lamp)
      if(i%2===0){
        box(m,w*.45,3.331,sign*2.347,.142,.214,2.745,white)
        box(m,0,3.286,sign*2.555,w*.79,.079,.185,sun,0,lamp)
      }
      if(i%5===0){
        const panel=frame(m,0,2.968,0,0,sign*pi/2)
        for(const s of both)box(panel,s*1.121,.389,0,.049,.498,.089,steel)
        plaque(k,panel,2.93,.482,'0'+(sector+1)+'   /   '+sectors[sector]+'    '+zoneCodes[sector],paint)
        const stencil=frame(m,-sign*.887,0,0,0,sign*pi/2)
        k.label(frame(stencil,0,.019,0,-pi/2),0,0,0,1.39,.399,
          'YX-15    /    0'+(sector+1),'#f2e6cb','#283846')
      }
    }
    // Each arrow points back to the nearest spoke exit.
    if(!door&&i%2===0)arrow(k,m,0,.016,0,i<8||i>=16&&i<48?-pi/2:pi/2,ice)
  }
}

export function haloDeck(scene,transfer=false){
  const room=new T.Group()
  room.name='YX-15  /  回环'
  const k=habitatKit(room)
  instruments(k)
  const glass=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.052,depthWrite:false})
  const core=new T.Group(),rim=new T.Group(),bays=[],furniture=[]
  room.add(core,rim)
  passage(k,transfer)
  k.build(core)
  bend(k)
  junction(k)
  k.build()
  for(const p of [spokeA,spokeB]){
    spoke(k,p,glass)
    k.build(rim)
  }
  habitat(k,glass,furniture)
  k.build(rim)
  // Keep the outer hull, pressure frames and glazing continuous. Detailed
  // equipment is batched in five-bay arcs behind the observation windows.
  for(let i=0;i<furniture.length;i+=5){
    const group=new T.Group(),a=theta+(i+2)*step
    for(const fit of furniture.slice(i,i+5))fit()
    k.build(group)
    rim.add(group)
    bays.push({group,x:X*Math.sin(a),z:Z*Math.cos(a)})
  }
  room.updateInterior=eye=>{
    // All positions here are in the ship's frame, including after docking.
    // The bend hides the radial corridors until the observer approaches.
    rim.visible=eye.z>34
    core.visible=eye.x**2+eye.y**2<23**2
    if(!rim.visible)return
    for(const bay of bays)
      bay.group.visible=(eye.x-bay.x)**2+(eye.y-bay.z)**2<47**2
  }
  scene.add(room)
  return room
}

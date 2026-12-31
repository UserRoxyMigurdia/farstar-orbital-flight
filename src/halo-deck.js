import * as T from 'three'
import {origin,frame,cabinKit} from './cabin-kit.js'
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
function workstation(k,m,w=2){
  const {box,lamp}=k
  box(m,0,.41,.17,w,.77,.4,steel)
  box(m,0,.852,.31,w+.04,.102,.78,white,.028)
  box(m,0,1.494,.041,w,1.06,.15,black)
  box(m,0,1.49,.13,w-.145,.912,.075,blue)
  for(let i=0;i<8;i++){
    const x=(i-3.5)*w*.103,v=.14+.33*((i*3)%8)/8
    box(m,x,1.16+v*.5,.173,w*.061,v,.015,i===2?brass:ice,0,lamp)
  }
  for(let i=0;i<2;i++)box(m,0,1.78+i*.081,.173,w*.8,.023,.018,ice,0,lamp)
  box(m,0,.93,.44,w*.69,.063,.31,black)
  for(const s of both){
    box(m,s*(w*.5-.07),1.46,.19,.074,1.19,.094,steel)
    box(m,s*w*.435,.94,.42,.052,.07,.11,brass)
  }
}
function rack(k,m,w,h=2.45){
  const {box,lamp}=k
  box(m,0,h*.5,.27,w,h,.54,steel)
  for(const s of both){
    const x=w*.237*s
    box(m,x,h*.51,.573,.45*w,.94*h,.09,white)
    box(m,x,h*.7,.623,.39*w,.41,.025,blue)
    box(m,x-s*.12,h*.49,.67,.066,.39,.093,black)
    box(m,x,h*.61,.645,.19,.033,.018,ice,0,lamp)
    for(let i=0;i<4;i++)box(m,x,h*.18+i*.062,.63,w*.33,.027,.023,steel)
  }
}
function bunk(k,m){
  const {box,lamp,rubber}=k
  box(m,0,1.39,0,2.84,2.78,.17,blue)
  for(const s of both)box(m,s*1.345,1.4,.66,.13,2.8,1.34,steel)
  for(const y of [.18,1.42]){
    box(m,0,y,.71,2.65,.124,1.41,white)
    box(m,0,y+.168,.68,2.4,.21,1.18,0xb1b7b4,.07,rubber)
    box(m,.83,y+.3,.66,.55,.116,.77,white,.045,rubber)
    box(m,-.38,y+.31,.681,1.46,.087,1.09,foam,.03,rubber)
    box(m,.65,y+1.073,.216,1,.054,.09,sun,0,lamp)
    for(let j=0;j<5;j++)box(m,-1.24+.077*j,y+.658,1.33,.059,1.14,.091,j%2?brass:wood)
  }
  for(let i=0;i<5;i++)box(m,1,.42+i*.284,1.49,.38,.046,.052,grey)
  for(const x of [.79,1.21])box(m,x,1.2,1.49,.055,2.41,.053,grey)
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
    box(m,0,3.51,z,2.72,.158,1.97,grey)
    for(const s of both){
      for(const x of [.826,1.21])box(m,s*x,.006,z,.045,.01,1.99,x>1?brass:grey)
      box(m,s*1.343,3.394,z,.091,.055,1.88,ice,0,lamp)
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
      }else if(j<4)bunk(k,frame(p,0,0,.161))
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
    box(m,0,2.97,0,3.48,.183,span(2.85),grey)
    for(const s of both){
      box(m,s*1.71,1.42,0,.161,3.07,span(-.18),steel)
      box(m,s*.826,.005,0,.056,.01,span(0),grey)
      box(m,s*1.21,.005,0,.056,.01,span(0),brass)
      box(m,s*1.56,1.01,0,.084,.09,span(.94),brass)
      box(m,s*1.59,1.94,0,.083,.38,span(1.7),blue)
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
  box(m,.75,3.2,6.04,7.64,.28,4.57,grey)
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
  workstation(k,frame(m,-2.97,0,6,0,pi/2),2.42)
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
    box(m,0,-.041,z,1.34,.082,d-.032,i%2?0x465057:0x39454b)
    for(const s of both){
      box(m,s*1.473,1.49,i*d,.206,2.94,.204,grey)
      box(m,s*.596,2.768,z,.092,.035,d*.83,ice,0,lamp)
      box(frame(m,s*1.272,2.536,i*d,0,0,s*.83),0,0,0,.159,.744,.203,grey)
      box(m,s*1.344,.122,z,.083,.096,d*.62,sun,0,lamp)
    }
    arrow(k,m,.39,.019,z)
    arrow(k,m,-.39,.019,z,pi,ice)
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
  k.part(plane,g,color,mat)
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
function garden(k,m){
  const {box,lamp}=k
  box(m,0,.398,.622,3.474,.792,1.245,foam)
  box(m,0,.79,.62,3.59,.108,1.34,white)
  for(const x of [-1.08,0,1.08]){
    box(m,x,.411,1.256,1.027,.521,.05,0x234043)
    box(m,x,.562,1.298,.567,.039,.044,ice,0,lamp)
    box(m,x,.335,1.306,.288,.037,.052,grey)
  }
  box(m,0,.841,.62,3.32,.052,1.17,black)
  for(const s of both)box(m,s*1.714,1.628,.554,.069,1.77,.069,white)
  box(m,0,2.531,.56,3.53,.112,.729,grey)
  box(m,0,2.471,.54,3.316,.043,.38,0xffdfda,0,lamp)
  for(let j=0;j<11;j++){
    const x=(j-5)*.291,y=1.01+.13*Math.sin(j*5),z=j%2?.91:.4
    box(m,x,1.018,z,.043,.39,.036,0x6b8939)
    for(let n=0;n<5;n++){
      const a=frame(m,x,y-.099,z,.321+n*.16,j*1.7+n*2.39,(j%3-1)*.1)
      k.part(a,leaf,[0x87ad4d,0x789a33,0x3f793b,0x91ab45,0x63933b][n],k.rubber)
    }
  }
}
function lounge(k,m){
  const {box,rubber,lamp}=k
  box(m,0,.241,.482,3.14,.482,.981,black)
  for(let j=-1;j<=1;j++){
    box(m,j,.275,.982,.949,.372,.054,wood)
    box(m,j,.367,1.018,.224,.046,.029,black)
    box(m,j,1.06,.16,.954,1.067,.271,foam,.086,rubber)
    box(m,j,.58,.605,.959,.187,.912,foam,.072,rubber)
    box(m,j,1.388,.332,.796,.316,.172,0xb3b4aa,.078,rubber)
    for(const t of both){
      box(m,j+t*.337,.94,.319,.065,.576,.024,steel)
      box(m,j+t*.337,.723,.447,.081,.052,.26,black)
      box(m,j+t*.337,.761,.583,.094,.072,.086,brass)
    }
  }
  for(const s of both){
    box(m,s*1.49,.681,.59,.112,.345,1.099,grey)
    box(m,s*1.49,.877,.619,.152,.092,1.076,black,.034,rubber)
    box(m,s*1.49,.656,1.15,.059,.062,.024,ice,0,lamp)
  }
}
function habitat(k,glass){
  const {box,lamp}=k
  strip(k,-3.85,3.86,-.003,0x394347)
  strip(k,-1.407,1.407,.001,0x586567)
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
    else box(m,0,1.801,3.753,outer+.082,3.794,.196,paint)
    if(door){
      plaque(k,frame(outside,0,2.263,.184),3.51,.697,i?'02    ECO   /   生态园':'01    SKY   /   观景廊')
      arrow(k,m,0,.013,-1.9,pi)
    }else if(sector===0||sector===6){
      if(i%3)lounge(k,outside)
      else workstation(k,outside,1.82)
    }else if(sector===1||sector===4)garden(k,outside)
    else if(sector===3)bunk(k,outside)
    else if(sector===5){
      if(i%2)workstation(k,outside,2.66)
      else{
        box(outside,0,.41,.78,2.38,.812,1.118,white)
        box(outside,0,.884,.78,2.42,.172,1.21,foam)
        box(outside,0,2.01,.22,.237,.861,.089,white)
        box(outside,0,2.01,.221,.854,.237,.09,white)
      }
    }else if(i%3)rack(k,outside,2.87)
    else workstation(k,outside,2.58)
    box(m,0,3.591,0,w+.081,.204,2.38,steel)
    box(m,0,3.471,0,w-.123,.061,.49,paint)
    box(m,w*.5,.004,0,.04,.006,7.36,black)
    for(const sign of both){
      box(m,0,3.456,sign*.946,w-.183,.099,.113,sector===3||sector===6?sun:ice,0,lamp)
      if(i%2===0){
        box(m,w*.45,3.331,sign*2.347,.142,.214,2.745,white)
        box(m,0,3.286,sign*2.555,w*.79,.079,.185,sun,0,lamp)
      }
      if(i%5===0){
        const panel=frame(m,0,2.968,0,0,sign*pi/2)
        box(panel,0,.548,0,.087,.579,.086,black)
        plaque(k,panel,2.61,.539,'0'+(sector+1)+'    /    '+sectors[sector],paint)
      }
    }
    // Each arrow points back to the nearest spoke exit.
    if(!door&&i%2===0)arrow(k,m,0,.016,0,i<8||i>=16&&i<48?-pi/2:pi/2,ice)
  }
}

export function haloDeck(scene,transfer=false){
  const room=new T.Group()
  room.name='YX-15  /  回环'
  const k=cabinKit(room)
  const glass=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.074,depthWrite:false})
  passage(k,transfer)
  bend(k)
  junction(k)
  spoke(k,spokeA,glass)
  spoke(k,spokeB,glass)
  habitat(k,glass)
  k.build()
  scene.add(room)
  return room
}

import * as T from 'three'
import {origin,frame,meshAt,cabinKit} from './cabin-kit.js'
import {flightRoom} from './ship-decks.js'
import {layoutOf} from './deck-layout.js'
import {glazing} from './cabin-glass.js'
import {flightDeck} from './cabin-screens.js'
const black=0x11161b,seal=0x15191c,lining=0x343b40,ash=0x626763,alloy=0xa5a9aa,
      ivory=0xbbb9aa,red=0xab321a,yellow=0xc78a2d
const both=[-1,1],pi=Math.PI

// Aluminium pressure shell, inset compression gaskets and two load paths
// along each front mullion. The side panes continue behind the seat.
function canopy(k){
  const {box,disk,tube,fastener,plate,label,metal,rubber,lamp}=k
  box(origin,0,.67,-.27,2.42,.15,1.96,lining,.024)
  box(origin,0,-.693,-.982,2.43,.765,.218,black,.028)
  box(origin,0,-.999,0,2.44,.1,2.4,lining)
  box(origin,0,-.325,-.905,1.89,.227,.09,0x13181c,.012,rubber)
  box(origin,0,-.219,-.876,1.84,.014,.054,0x424547,.006)
  for(let i=-10;i<=10;i++)fastener(origin,i*.085,-.219,-.849,.004)
  for(const side of both){
    const m=frame(origin,.847*side,.047,-1.092,0,0,.407*side)
    // Layered inner and outer frames, including the stepped window reveal.
    box(m,0,0,-.085,.126,1.18,.095,ash,.008)
    box(m,0,0,-.052,.137,1.19,.047,seal,.008,rubber)
    box(m,0,0,-.004,.108,1.19,.057,0x888d8b,.006,metal)
    box(m,0,0,.021,.097,1.19,.04,black,.004,rubber)
    box(m,0,0,.047,.087,1.19,.043,0x4b5153,.006)
    for(const s of both){
      box(m,s*.048,0,.039,.008,1.14,.008,alloy,0,metal)
      for(let i=-5;i<=5;i++)fastener(m,s*.032,i*.09,.069,.0046)
    }
    box(m,.003*side,0,.072,.033,1.05,.008,0x202629,.003)
    const wire=(x,z,r,col,mat)=>tube(m,[[x*1.4,.52,z-.032],[x,.39,z],[x,.12,z],[x,-.19,z],[x,-.38,z],[x+.044*side,-.52,z+.016]],r,col,mat)
    wire(.01*side,.083,.009,0x949695,metal)
    wire(-.008*side,.081,.006,black,rubber)
    wire(-.017*side,.081,.0035,side<0?red:0xaa743d,rubber)
    for(const y of [-.414,-.208,.02,.258,.407]){
      box(m,0,y,.085,.063,.023,.022,ash,.003,metal)
      box(m,0,y,.096,.044,.011,.004,0x888680)
      fastener(m,.023*side,y,.097,.004)
    }
    // Yellow pull tab and worn location markings by the lower lock.
    plate(m,0,-.307,.097,.081,.119,lining)
    label(m,0,-.285,.098,.046,.017,side<0?'L 01':'R 01')
    label(m,0,-.323,.098,.058,.018,'锁 销','#ecb66b')
    box(m,0,-.35,.098,.064,.006,.002,yellow)
    box(m,0,.343,.084,.089,.075,.04,0x393e40,.007)
    label(m,0,.344,.105,.062,.029,'▲','#babfbd')
    // Roof beams run aft. The aft rib and equipment well stay visible on head turns.
    for(const a of both){
      const sign=frame(m,-side*.043,a*.153,.073,0,0,-side*pi/2)
      box(sign,0,0,0,.14,.013,.007,black,.001)
      label(sign,0,0,.004,.123,.0114,a>0?'NO STEP   /   04':'PRESSURE   SEAL','#d7d6c2')
    }
    const wall=frame(origin,side*1.159,0,-.154,0,-side*pi/2)
    box(wall,0,-.643,0,1.92,.811,.156,ash,.012)
    box(wall,0,.519,0,1.93,.221,.149,ash,.012)
    box(wall,-side*.734,.064,0,.48,1,.163,lining,.022)
    box(wall,.687*side,.073,.036,.379,.791,.068,black,.009,rubber)
    box(wall,.701*side,.075,.09,.26,.772,.045,lining,.008)
    for(const z of [-.921,-.32,.43]){
      box(origin,side*1.106,.057,z,.102,.93,.101,black,.024,rubber)
      box(origin,side*1.078,.057,z,.082,.92,.078,ash,.012)
      for(let i=-2;i<4;i++)fastener(wall,side*(z+.154),.115*i,.122,.007)
      for(const i of both)box(wall,side*(z+.154)+i*.042,.065,.086,.013,.74,.059,alloy,.004,metal)
    }
    for(let i=0;i<3;i++){
      const y=.43+i*.047
      tube(origin,[[side*(.586+.061*i),.566,-1.126],[side*.92,.541,-.996],[side*1.053,y,-.707],[side*1.054,y,.51]],
        .017,i===1?0x937041:lining,i===1?metal:rubber)
    }
    for(let j=-1;j<=0;j++){
      box(wall,side*(.386+.713*j),-.208,.111,.681,.025,.026,0x50565c,.004)
      for(let i=-2;i<=2;i++)fastener(wall,side*(.386+.713*j)+.127*i,-.208,.125,.005)
    }
    for(const v of [-1,1])box(wall,0,v*.326+.08,.087,1.78,.049,.055,black,.008,rubber)
    for(let i=0;i<3;i++){
      const p=frame(wall,side*(.45-i*.381),-.466,.116)
      plate(p,0,0,0,.368,.364,i%2?lining:ash,.011)
      for(let j=-4;j<=4;j++)box(p,0,.059+j*.014,.004,.24,.007,.009,black,.002)
      for(let j=-1;j<=1;j++){
        disk(p,.09*j,-.093,.022,.032,.041,alloy)
        disk(p,.09*j,-.093,.047,.028,.011,black,rubber)
        tube(p,[[.09*j,-.093,.051],[.09*j,-.089,.145],[.093*j,-.226,.186],[.16*j,-.48,.158]],.016,j===0?0x744530:black,rubber,4)
      }
    }
    // Return bevels on the side panes.
    const brow=frame(origin,side*.827,.517,-.942,0,-.294*side,.167*side)
    box(brow,0,0,0,.674,.126,.209,lining,.012)
    box(brow,0,-.046,.092,.654,.058,.054,black,.007,rubber)
    for(let j=-3;j<=3;j++)fastener(brow,.081*j,-.043,.121,.007)
  }
  const brow=frame(origin,0,.477,-1.069,.128)
  box(brow,0,.056,-.056,1.41,.196,.166,black,.016,rubber)
  box(brow,0,.014,.026,1.24,.131,.109,ash,.009)
  box(brow,0,-.055,.052,1.231,.017,.052,black,.003,rubber)
  box(brow,0,-.066,.039,1.21,.008,.052,alloy,.002,metal)
  box(brow,0,-.073,.022,1.215,.008,.035,seal,.002)
  plate(brow,0,.009,.093,.384,.117,lining)
  // Shaded reading light and a bank of corrugated ducts over the glare shield.
  box(brow,0,-.035,.101,.276,.026,.032,black,.003,rubber)
  box(brow,0,-.036,.118,.241,.006,.002,0xd9c19e,0,lamp)
  for(const s of both){
    plate(brow,.39*s,.009,.09,.366,.115,0x292f32)
    for(let i=0;i<12;i++){
      const x=(.278+i*.011)*s
      box(brow,x,.006,.097,.008,.075,.019,black,.002,rubber)
      box(brow,x,.006,.107,.002,.067,.003,ash)
    }
    for(let i=0;i<5;i++)fastener(brow,s*(.092+.103*i),-.06,.082,.004)
    box(brow,s*.473,.003,.096,.11,.071,.019,black,.005)
    label(brow,s*.473,.012,.107,.097,.019,s<0?'应急照明':'座舱加温')
    label(brow,s*.473,-.014,.107,.079,.013,s<0?'EMER LGT':'CAB HEAT','#d1ad79')
    const rail=frame(origin,s*.552,.564,-.25,pi/2)
    box(rail,0,0,-.029,.158,1.327,.132,lining,.021,rubber)
    tube(rail,[[0,.456,.07],[0,.327,.157],[0,-.312,.157],[0,-.429,.07]],.019,0x958267,metal,4)
    for(let i=-3;i<4;i++)box(rail,0,i*.055,.157,.04,.02,.039,black,.005,rubber)
    for(const side of both)for(let j=-4;j<=4;j++)
      fastener(rail,.061*side,.119*j,.038,.005)
    for(const y of [.52,.491]){
      const pipe=frame(origin,s*.743,y,-.936,0,-.28*s)
      tube(pipe,[[s*.268,.011,.028],[s*.133,-.022,.083],[0,-.013,.053],[-s*.132,.007,.015]],.011,
        y===.52?ivory:0x795a3d,metal,4)
    }
  }
  const roof=frame(origin,0,.569,-.32,pi/2)
  for(let i=-1;i<=1;i++){
    const p=frame(roof,.262*i,0,0)
    plate(p,0,0,0,.25,.894,0x41464a,.01)
    label(p,0,-.407,.001,.188,.032,['ELECTRICAL','CREW  /  环控','THERMAL'][i+1])
    for(let j=-2;j<=2;j++){
      box(p,0,j*.152,.008,.218,.128,.015,black,.004)
      for(let a=-1;a<=1;a++){
        const x=.066*a,y=j*.152
        disk(p,x,y,.025,.024,.014,ash)
        tube(p,[[x,y,.03],[x,y+.022,.078]],.009,ivory)
        box(p,x,y-.04,.019,.029,.009,.003,(a+i+j)%3?0x9dbea8:0x594637,0,lamp)
      }
    }
  }
}

// The two recessed switches each have a steel guard. Hit volumes are
// separate from the visible parts to keep even the small rotaries usable.
function dashboard(k,scene,deck,control){
  const {box,disk,tube,fastener,plate,label,metal,rubber,lamp}=k
  const blocks=[],sticks=[],instruments=[]
  function casework(m,width,height,face,side){
    box(m,0,0,-.097,width+.014,height+.03,.163,black,.01,rubber)
    box(m,0,0,-.026,width,height,.048,lining,.008)
    plate(m,0,0,0,width-.009,height-.008,side?0x3a4246:0x505455,.006)
    box(m,0,0,.005,face+.021,height-.046,.012,0x96999a,.002,metal)
    box(m,0,0,.011,face+.02,height-.047,.011,black,.004,rubber)
    box(m,0,0,.016,face+.008,height-.061,.004,0x080b0d,.002)
    const y=height*.5
    // Glare shield with a rolled edge over each display.
    box(m,0,y+.001,-.07,width+.009,.028,.23,seal,.01,rubber)
    box(m,0,y-.002,.04,width+.01,.027,.029,0x2d3336,.009,rubber)
    box(m,0,y-.015,.04,width-.026,.003,.011,black)
    for(const s of both){
      for(const x of [-.5,-.32,.32,.5])fastener(m,x*(width-.034),s*(y-.016),.002,.0033)
      for(let i=-2;i<=2;i++){
        const x=(.5*width-.015)*s
        box(m,x,i*.027,.003,.016,.021,.008,black,.002,rubber)
        box(m,x,i*.027,.008,.011,.014,.004,0x596066,.001)
        box(m,x,i*.027,.0104,.006,.0014,.001,ivory,0,lamp)
      }
    }
    for(let j=-2;j<=2;j++){
      box(m,.032*j,-y+.021,.005,.026,.013,.01,black,.002,rubber)
      box(m,.032*j,-y+.021,.011,.013,.002,.001,j===0?0x7ebbaa:ash,0,lamp)
    }
    deck.display(m,side,face,height-.07)
    instruments.push({m,width,y,side})
  }
  const centre=frame(origin,0,-.3,-.732,-.38)
  casework(centre,.329,.235,.279,0)
  // The centre pedestal continues down to the backup controls below the sill.
  const pedestal=frame(origin,0,-.51,-.537,-.988)
  box(pedestal,0,-.042,-.128,.363,.495,.225,lining,.024)
  box(pedestal,0,-.275,-.113,.32,.033,.179,black,.014,rubber)
  for(const s of both){
    tube(pedestal,[[.146*s,-.205,.005],[.146*s,-.18,.038],[.146*s,-.004,.038],[.146*s,.008,.004]],.009,alloy)
    for(let j=0;j<3;j++)tube(pedestal,[[.088*s,-.264,-.088+j*.023],[.07*s,-.41,-.084+j*.026],[.22*s,-.55,-.12+j*.025]],
      .011,j===0?0x916d43:black,rubber,5)
  }
  plate(pedestal,0,-.06,0,.345,.42,ash,.012)
  plate(pedestal,0,.064,.012,.309,.132,0x1b2327)
  for(let j=-2;j<=2;j++){
    const x=j*.054
    const lever=frame(pedestal,x,.077,.016)
    disk(lever,0,0,.006,.017,.009,alloy,metal,6)
    tube(lever,[[0,0,.012],[0,j%3?.016:-.016,.047]],.005,alloy)
    label(lever,0,-.036,0,.042,.014,['BUS A','RCS','TLM','RAD','BUS B'][j+2])
    box(lever,0,.028,.001,.016,.006,.001,j===-1?0x72532f:0x9ccdb4,0,lamp)
  }
  for(let j=0;j<4;j++)for(let i=-2;i<=2;i++){
    const x=.047*i,y=-.046-.044*j
    box(pedestal,x,y,.011,.042,.037,.024,black,.004,rubber)
    label(pedestal,x,y,.024,.033,.018,['SYS','NAV','FCS','COM','ENV','1','2','3','UP','ACK','4','5','6','DN','SET','7','8','9','0','ENT'][5*j+i+2])
  }
  for(const s of both){
    const m=frame(origin,s*.308,-.278,-.676,-.38,-.365*s)
    casework(m,.297,.215,.248,s)
    const out=frame(origin,s*.52,-.249,-.573,-.36,-.704*s)
    box(out,0,0,-.089,.19,.221,.181,black,.014,rubber)
    plate(out,0,0,.006,.178,.212,ash,.006)
    box(out,0,.109,-.031,.207,.028,.129,lining,.009,rubber)
    const bay=frame(out,-s*.039,.003,.008)
    plate(bay,0,0,.006,.078,.179,0x252b2e)
    const dial=frame(bay,0,.03,.007)
    disk(dial,0,0,.006,.033,.013,black,rubber,32)
    disk(dial,0,0,.014,.031,.003,alloy,metal,32)
    disk(dial,0,0,.016,.029,.002,black,rubber,32)
    for(let i=-5;i<=5;i++){
      const a=frame(dial,0,0,.018,0,0,i*.409)
      box(a,0,.025,0,.0015,i%2?.004:.007,.001,i===5?red:ivory,0,lamp)
    }
    disk(dial,0,0,.021,.019,.011,lining,rubber,16)
    disk(dial,0,0,.03,.014,.008,0x858883,metal,12)
    const knob=meshAt(scene,frame(dial,0,0,.034),new T.BoxGeometry(.008,.046,.011),
      new T.MeshStandardMaterial({color:0xd5d4c6,roughness:.57,metalness:.37}))
    blocks.push({knob,orientation:knob.quaternion.clone(),s})
    label(bay,0,-.016,.007,.055,.014,s<0?'舱 灯':'推 力')
    const button=frame(bay,0,-.05,.01)
    box(button,0,0,.008,.052,.035,.025,black,.004,rubber)
    box(button,0,0,.021,.045,.029,.006,0x535857,.002)
    label(button,0,0,.0245,.038,.012,s<0?'LAMP':'DAMP')
    for(let i=-2;i<=2;i++){
      box(out,s*.042,i*.029,.015,.053,.021,.018,black,.002)
      deck.indicator(frame(out,s*.042,i*.029,.0245),2-i+(s===1?5:0))
    }
    // A pair of half-round rails protect the outer controls from a glove.
    for(const a of both)tube(out,[[.076*a,.077,.01],[.076*a,.054,.045],[.076*a,-.054,.045],[.076*a,-.077,.01]],.005,alloy)
    if(s===-1){
      control('lamp',dial,0,0,.027,.073,.075)
      control('lamp',button,0,0,.017,.065,.045)
      control('targetButton',m,0,0,.017,.244,.141)
    }else{
      control('powerLimit',dial,0,0,.027,.073,.075)
      control('damping',button,0,0,.02,.065,.045)
    }
    // The angled sill, demister grille, trim and the safety pin stripe.
    box(origin,.649*s,-.35,-.913,.823,.204,.249,0x373b3d,.016)
    const base=frame(origin,s*.784,-.274,-.569,-.52,-.587*s)
    box(base,0,0,-.103,.535,.261,.208,lining,.018)
    box(base,0,.122,-.018,.558,.042,.182,seal,.016,rubber)
    plate(base,0,0,.008,.471,.203,0x535856)
    for(let i=0;i<21;i++)box(base,s*(.015+i*.009),.054,.013,.005,.068,.008,black,.001)
    label(base,0,-.056,.01,.174,.025,s<0?'应 急   供 氧':'备 用   电 源')
    for(let i=0;i<2;i++){
      const x=(-.168+.097*i)*s
      disk(base,x,.033,.021,.042,.021,black,rubber,24)
      disk(base,x,.033,.032,.037,.011,alloy,metal,24)
      disk(base,x,.033,.046,.03,.036,i?red:ash,rubber,12)
      box(base,x,.054,.064,.004,.015,.002,ivory)
    }
    const link=frame(origin,.576*s,-.503,-.359,-.982,-.634*s)
    box(link,0,0,-.152,.467,.443,.28,black,.027)
    for(let j=0;j<2;j++){
      const bank=frame(link,.107*s*(2*j-1),0,0)
      plate(bank,0,0,0,.207,.395,j?ash:lining)
      for(let i=-2;i<=2;i++){
        const y=.064*i
        disk(bank,0,y,.003,.021,.005,black)
        disk(bank,0,y,.013,.015,.015,alloy,metal,6)
        tube(bank,[[0,y,.019],[0,y+.019,.054]],.005,i===2?red:ivory)
        for(const a of both)box(bank,.057*a,y,.004,.034,.012,.008,i===-2&&a===1?yellow:0x617a73,.003,lamp)
      }
    }
    const arm=frame(origin,s*.341,-.512,-.363,-.41)
    box(arm,0,-.114,0,.15,.158,.165,lining,.022)
    for(let j=0;j<7;j++)disk(frame(arm,0,-.044+j*.011,0,-pi/2),0,0,0,.064-j*.005,.012,black,rubber,24)
    for(let j=-2;j<3;j++)box(arm,0,-.089+j*.016,.083,.095,.006,.004,j===1?yellow:0x8d9497)
    const stick=k.joint(arm,()=>{
      box(origin,0,.072,0,.063,.169,.072,0x24272b,.024,rubber)
      box(origin,0,.148,-.006,.094,.066,.102,lining,.018)
      disk(origin,0,.155,.046,.017,.012,black,rubber)
      disk(origin,0,.155,.053,.014,.01,s===1?red:ash)
      for(const a of both)fastener(origin,a*.036,.128,.045,.004)
      for(let j=0;j<5;j++)box(origin,0,.019+.017*j,.031,.061,.006,.015,seal,.003,rubber)
      label(origin,0,.126,.046,.044,.012,s<0?'TRANS':'ATT')
    })
    sticks.push({s,stick,base:stick.quaternion.clone()})
  }
  // Replaceable display hoods. Batch the three identification rails as
  // one hardware set and keep it off the other ships' panels.
  const rails=k.joint(origin,()=>{
    for(const {m,width,y,side} of instruments){
      const rail=frame(m,0,y-.002,.055)
      box(rail,0,0,0,width-.005,.024,.005,0x252b2e,.002)
      const code=['01    NAV','02    ATT','03    PWR'][side+1]
      label(rail,0,0,.003,.084,.014,code,'#d8d4bf','#181c1d')
      for(const s of both){
        const x=s*(width*.5-.017)
        fastener(rail,x,0,.003,.004)
        box(rail,x-s*.018,0,.003,.007,.018,.002,0xb67f39)
        for(let i=0;i<3;i++)box(rail,s*.082,(i-1)*.005,.003,.062,.002,.0015,0x111619,0,rubber)
      }
    }
  })
  return (f,light)=>{
    rails.visible=f.hull==='heavy'
    // The left column follows translation and the right follows the
    // attitude jets, including the counter-thrust while damping rotation.
    for(const {s,stick,base} of sticks){
      const cmd=s<0?f.burn:f.helm.torque
      stick.quaternion.copy(base)
      stick.rotateX(.22*Math.tanh((s<0?cmd.z:cmd.x)*2))
      stick.rotateZ(.23*Math.tanh((s<0?-cmd.x:cmd.y)*2))
      stick.rotateY(.24*Math.tanh((s<0?cmd.y:cmd.z)*2))
    }
    for(const {knob,s,orientation} of blocks){
      knob.quaternion.copy(orientation)
      knob.rotateZ(s<0?light*.93-.93:1-f.helm.index*.4)
    }
  }
}


// Powered interlocks draw the two pressure rings together. The levers
// pivot at the ends of the cross rail, above the pilot's field of fire.
function interlocks(scene,k){
  const {box,disk,fastener,label,metal,rubber}=k
  const lamps=new T.MeshBasicMaterial({toneMapped:false})
  const parts=[]
  for(const s of both){
    const m=frame(origin,s*.692,.314,-.989,0,0,.407*s)
    box(m,0,.021,0,.092,.219,.067,lining,.01)
    box(m,0,.017,.035,.071,.156,.016,0x101315,.003,rubber)
    for(let i=0;i<5;i++)box(frame(m,0,.034+i*.015,.044,0,0,.45),0,0,0,.051,.007,.003,yellow)
    disk(m,0,-.031,.055,.031,.021,alloy,metal,16)
    disk(m,0,-.031,.066,.026,.006,black,rubber,12)
    for(const a of both)fastener(m,.03*a,.11,.034,.004)
    label(m,0,-.069,.036,.06,.019,s<0?'L  /  1':'R  /  2')
    meshAt(scene,frame(m,0,-.082,.035),new T.BoxGeometry(.044,.007,.002),lamps)
    const pivot=k.joint(frame(m,0,-.031,.076),()=>{
      box(origin,0,.043,0,.022,.103,.021,alloy,.005,metal)
      disk(origin,0,0,.006,.021,.019,ash,metal,24)
      disk(origin,0,0,.017,.015,.005,black,rubber)
      disk(origin,0,0,.023,.009,.009,alloy,metal,6)
      const cap=frame(origin,0,0,0,pi/2)
      disk(cap,0,0,-.094,.018,.082,0x99341d,rubber,24)
      for(let i=0;i<6;i++)disk(cap,0,0,-.064-.012*i,.019,.003,0x321e1a,rubber,24)
      disk(cap,0,0,-.128,.019,.011,0xbd4d20,metal)
      disk(cap,0,0,-.134,.016,.003,alloy,metal)
      disk(cap,0,0,-.137,.01,.003,0x212327,rubber)
    })
    parts.push({s,pivot,start:pivot.quaternion.clone()})
  }
  return (f,closed)=>{
    lamps.color.setHex(!f.heavy?0x3e4848:closed===1?0x81d9b6:closed>0?0xe3a343:0x73432e)
    for(const {s,pivot,start} of parts){
      pivot.quaternion.copy(start)
      pivot.rotateZ(s*.94*(1-closed))
    }
  }
}

// Docked walkers use the flight hardware and instrument texture in the same
// metric frame as the deck, without adding the flight camera or its lights.
export function berthedCockpit(room,f){
  const kit=cabinKit(room)
  canopy(kit)
  const deck=flightDeck(room)
  const dials=dashboard(kit,room,deck,()=>{})
  kit.build()
  dials(f,true)
  deck.update(f,f.time,true)
}

export function cabinModel(compact){
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.013,180)
  const key=new T.DirectionalLight(),sky=new T.HemisphereLight(0xcbdffe,0x41566a,.66)
  const consoleLight=new T.PointLight(0x90c6db,.054,1.02)
  const cabinBounce=new T.DirectionalLight(0xa5bbd1,1.19)
  cabinBounce.position.set(-.86,.21,1.9)
  const lamp=new T.PointLight(0xffddba,.37,2.5)
  const entry=new T.PointLight(0xff6e2b,0,3.9)
  key.castShadow=true
  key.shadow.mapSize.setScalar(compact?512:1024)
  Object.assign(key.shadow.camera,{left:-1.6,right:1.6,bottom:-1.6,top:1.6,near:.02,far:6})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.0017;key.shadow.bias=-.00018;key.shadow.radius=1.1
  key.target.position.set(0,0,-.48)
  consoleLight.position.set(0,-.181,-.422)
  lamp.position.set(.134,.366,.138)
  entry.position.set(0,.1,-1.41)
  scene.add(cabinBounce,key,key.target,sky,consoleLight,lamp,entry)
  const targets=[],pick=new T.Raycaster(),deck=flightDeck(scene)
  const control=(id,m,x,y,z,w,h)=>{
    const transform=frame(m,x,y,z)
    const plane=new T.Mesh(new T.PlaneGeometry(w,h))
    plane.name=id
    plane.matrixWorld.copy(transform)
    targets.push(plane)
  }
  const k=cabinKit(scene)
  canopy(k)
  const rear=k.joint(origin,()=>k.box(origin,0,0,.728,2.4,1.86,.09,lining))
  const rooms=new Map()
  let bridge
  const latch=interlocks(scene,k),glass=glazing(scene)
  const dials=dashboard(k,scene,deck,control)
  k.build()
  const finishes={heavy:0xfffdf9,tower:0xb9d9df,cargo:0xffd3a2,halo:0xc4d3f5,
    keel:0xd1e3de,falcon:0xe8c4ad,transport:0xc2d1aa,sail:0xffead1,torch:0xe2c9af}
  let modern=false
  function pickControl(x,y){
    pick.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},eye)
    const id=pick.intersectObjects(targets,false)[0]?.object.name
    return id&&(modern||id==='lamp'||id==='targetButton'||id==='powerLimit')?id:''
  }
  const inverse=new T.Quaternion(),probeFrame=new T.Quaternion()
  function draw(renderer,cam,f,time,sun,environment,light,walk,offset){
    modern=f.modern
    k.enamel.color.setHex(finishes[f.hull])
    if(eye.aspect!==cam.aspect||eye.fov!==cam.fov){
      eye.aspect=cam.aspect;eye.fov=cam.fov;eye.updateProjectionMatrix()
    }
    inverse.copy(f.q).invert()
    eye.quaternion.multiplyQuaternions(inverse,cam.quaternion)
    const glow=f.air?.glow||0
    const turn=f.spin
    eye.position.set(-.027*turn.y,.019*turn.x,0)
    if(offset)eye.position.add(offset)
    if(f.air)eye.position.y+=.0027*f.air.buffet*Math.sin(time*78)
    if(walk)eye.position.copy(walk.eye)
    // Leave the forward-only flight view as light as the compact cockpit.
    const glance=eye.quaternion.y**2+eye.quaternion.z**2
    const aftVisible=f.heavy&&(!!walk||glance>.065)
    rear.visible=!f.heavy
    if(aftVisible){
      const layout=layoutOf(f.hull)
      if(bridge)bridge.room.visible=false
      if(!rooms.has(layout))rooms.set(layout,flightRoom(scene,f.hull,compact))
      bridge=rooms.get(layout)
      bridge.update(walk,f,time,light)
    }
    if(bridge)bridge.room.visible=aftVisible
    scene.environment=environment
    probeFrame.copy(inverse)
    if(sun.probeRotation)probeFrame.multiply(sun.probeRotation)
    scene.environmentRotation.setFromQuaternion(probeFrame)
    scene.environmentIntensity=(light?.88:.36)*(sun.probeGain??1)+glow*.14
    key.position.copy(sun.position).applyQuaternion(inverse).setLength(3).add(key.target.position)
    key.color.copy(sun.color)
    key.intensity=sun.intensity*.79
    sky.intensity=(light?1.16:.27)+.012*sun.intensity
    cabinBounce.intensity=light?1.19:.26
    lamp.intensity=light?1.52:.082
    consoleLight.intensity=light?.129:.059
    entry.intensity=glow**2*(1.16+.13*Math.sin(time*49)+.065*Math.sin(time*87))
    if(aftVisible){
      // The pressure shell blocks direct sun aft of the pilot's windows.
      const shade=walk?1:T.MathUtils.smoothstep(glance,.19,.87)
      key.intensity*=1-.945*shade
      const dim=walk||light?1:.36
      sky.intensity=T.MathUtils.lerp(sky.intensity,.88*dim,shade)
      cabinBounce.intensity=T.MathUtils.lerp(cabinBounce.intensity,.63*dim,shade)
      scene.environmentIntensity=T.MathUtils.lerp(scene.environmentIntensity,.59*dim,shade)
    }
    latch(f,glass(f,eye,key,light,walk))
    dials(f,light)
    deck.update(f,time,light)
    renderer.clearDepth()
    renderer.render(scene,eye)
  }
  return {draw,pickControl}
}

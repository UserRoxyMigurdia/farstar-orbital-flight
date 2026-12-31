import * as T from 'three'
import {frame,origin as o} from './cabin-kit.js'
import {habitatKit} from './habitat-kit.js'
import {cases,dividers,lounge,operations,suits,dispensers,ledge} from './terminal-layout.js'

const pi=Math.PI,sides=[-1,1]
const dark=0x192029,steel=0x505c66,ash=0x8a969b,white=0xd1d1c5,cream=0xe4dfcd,
  gold=0xd78434,orange=0xb95322,lead=0x35434d,ink=0x0b141d,red=0xa93f2d,
  blue=0x304353,ice=0xade8fb,glow=0xffd199

// The orbital shadow map is far coarser than the walls of this room.
// Evaluate the ceiling rails in room coordinates, so the sun cannot shine
// through the roof. Reuse the cabin kit's paint, decals and worn floor UVs.
function indirectLight(root){
  const shared=new Map()
  root.traverse(m=>{
    if(!m.isMesh)return
    m.castShadow=m.receiveShadow=false
    const mat=m.material
    if(!mat.isMeshStandardMaterial)return
    if(!shared.has(mat)){
      const paint=new T.MeshBasicMaterial({map:mat.map,vertexColors:true,toneMapped:false,
        transparent:mat.transparent,depthWrite:mat.depthWrite})
      if(!mat.transparent)paint.onBeforeCompile=shader=>{
        const inputs='varying vec3 roomP,roomN;\n'
        shader.vertexShader=inputs+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          roomP=position;
          roomN=normal;
        `)
        shader.fragmentShader=inputs+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 p=roomP, n=normalize(roomN);
          bool lock=p.z>-3.38 && abs(p.x)<2.7;
          float stepX=lock?1.5:4.5;
          float dx=mod(p.x,stepX)-stepX*.5;
          vec3 rail=vec3(-dx,max(.15,(lock?3.3:4.15)-p.y),0.);
          float diffuse=.24+.55*max(0.,dot(n,normalize(rail)));
          float light=1./(1.+.46*dx*dx);
          float dz=mod(p.z+.46,4.)-2.;
          float pool=1./(1.+.28*dz*dz);
          float spill=1.-smoothstep(-16.4,-15.,p.z);
          vec3 ambient=vec3(.25,.34,.42)+vec3(.87,.91,.94)*(light+.34*pool);
          vec3 warm=vec3(.81,.45,.22)*smoothstep(-.8,1.,n.x)*(.25+.41*pool);
          float edge=min(abs(p.x+13.43),abs(p.x-6.43));
          float ao=.36+.64*smoothstep(.0,.71,p.y+n.y);
          ao*=.65+.35*smoothstep(.0,.47,edge+abs(n.x));
          outgoingLight*=ao*(ambient*diffuse+warm+vec3(.19,.27,.32)*spill);
          #include <opaque_fragment>
        `)
      }
      shared.set(mat,paint)
    }
    m.material=shared.get(mat)
  })
}

function interlock(k){
  const {box,disk,label,lamp}=k
  for(const s of sides){
    const m=frame(o,s*1.78,0,-.98,0,-s*pi/2)
    box(m,0,1.66,0,3.36,3.33,.16,lead)
    for(let i=-1;i<=1;i++){
      const x=i*1.06
      box(m,x,1.72,.092,1.025,2.72,.062,white)
      box(m,x,.66,.133,1.03,.095,.033,gold)
      for(const y of [.33,2.63]){
        box(m,x,y,.161,.83,.32,.07,dark)
        for(let j=-2;j<=2;j++)box(m,x,y+.051*j,.207,.8,.022,.044,ash)
      }
      box(m,x,1.46,.138,.305,1.23,.044,steel)
      box(m,x,1.46,.17,.044,1.09,.04,ice,0,lamp)
      for(const y of [.92,1.99]){
        for(const dx of [-.38,.38])disk(m,x+dx,y,.144,.048,.046,dark,k.enamel)
      }
    }
    box(o,s*.91,.056,-.8,.064,.013,4.6,gold)
    box(o,s*.72,3.233,-.8,.13,.034,3.13,ice,0,lamp)
  }
  box(o,0,3.341,-.8,3.58,.16,4.6,steel)
  k.floor(o,0,.046,-.81,3.52,4.58,lead,3,4)
  const indicators=[]
  for(const z of [1.4,-3]){
    const outer=z>0
    box(o,0,.061,z,2.51,.028,.34,steel)
    for(const s of sides)box(o,0,.08,z+s*.116,2.51,.025,.039,dark)
    for(let j=-6;j<=6;j++)box(frame(o,j*.19,.064,z+.32,0,.49),0,0,0,.103,.012,.2,gold)
    const beacon=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
    indicators.push(beacon)
    for(const s of sides){
      if(!outer){
        box(o,s*2,1.63,z,1.495,3.29,.53,lead)
        box(o,s*1.419,1.64,z,.294,3.22,.58,ash)
        box(o,s*2.093,1.677,z-.272,.793,2.96,.067,steel)
        for(let i=0;i<5;i++)box(o,s*2.09,1.049+i*.094,z-.319,.593,.044,.057,dark)
        box(o,s*2.09,1.67,z-.318,.601,.343,.061,ink)
        label(frame(o,s*2.09,1.67,z-.356,0,pi),0,0,0,.531,.185,'AUTO','#b5dcee')
        k.tube(o,[[s*1.79,.192,z-.336],[s*1.79,.288,z-.461],
          [s*1.79,2.197,z-.461],[s*1.79,2.298,z-.336]],.037,gold,k.enamel)
      }
      if(outer){
        box(o,s*1.527,1.641,.632,.554,3.26,.16,ash)
        box(o,s*1.315,1.72,.544,.063,2.75,.019,0xffffff,0,beacon)
      }
      box(o,s*1.315,1.72,z,.063,2.75,.615,0xffffff,0,beacon)
    }
    if(!outer)box(o,0,3.64,z,5.49,.87,.56,lead)
  }
  for(const [z,yaw,text] of [[-2.694,0,'03   /   TRANSIT     ↑    转运大厅'],
    [.549,pi,'EVA     ↑    月面出口'],[-3.338,pi,'A–03     /     EVA     月面出口']]){
    const m=frame(o,0,0,z,0,yaw)
    const high=z< -3
    box(m,0,high?3.61:2.968,.024,high?4.5:2.44,high?.63:.38,.059,ink)
    label(m,0,high?3.61:2.968,.062,high?4:2.31,high?.41:.205,text)
    box(m,0,high?3.307:2.806,.069,2.37,.025,.014,gold,0,lamp)
  }
  // Mirrored panels share one mesh. Set the joint's X offset every
  // frame from the physical clear width, including partly open states.
  const leaf=k.joint(o,()=>{
    box(o,.637,1.609,0,1.274,3.159,.17,dark)
    for(const s of sides){
      const m=frame(o,.64,0,0,0,s<0?pi:0)
      box(m,0,1.61,.082,1.173,3.038,.038,white,.015)
      box(m,0,.756,.105,1.171,.152,.016,orange)
      box(m,0,1.449,.104,.76,.12,.013,steel)
      box(m,0,.342,.107,.89,.161,.018,ash)
      for(const [r,z,c] of [[.407,.11,lead],[.371,.119,ash],[.324,.126,ink],[.26,.13,blue]]){
        disk(m,0,2.142,z,r,.018,c,k.enamel,32)
      }
      for(let j=0;j<10;j++){
        const a=pi*j/5
        disk(m,.347*Math.sin(a),2.142+.347*Math.cos(a),.137,.016,.016,dark,k.enamel,6)
      }
      for(let i=0;i<3;i++)box(m,.29*s,1.08+i*.056,.115,.21,.025,.019,steel)
      for(const x of [-.504,.504]){
        box(m,x,1.629,.109,.064,2.812,.017,ash)
        box(m,x,1.43,.145,.073,.49,.063,lead)
      }
    }
  })
  const doors=[]
  for(const z of [1.4,-3])for(const s of sides){
    const part=doors.length?leaf.clone():leaf
    part.scale.x=s
    part.position.z=z
    if(doors.length)leaf.parent.add(part)
    doors.push(part)
  }
  return (outer=0,inner=0)=>{
    for(let i=0;i<2;i++){
      const amount=i?inner:outer
      indicators[i].color.setHex(amount>.92?0x82ffcf:amount>.01?0xffb04e:glow)
      doors[2*i].position.x=-amount*1.25
      doors[2*i+1].position.x=amount*1.25
    }
  }
}

function hall(k){
  const {box,floor,label,lamp,contact}=k
  const width=19.86
  floor(o,-3.5,.045,-8.5,width,16.11,steel,17,14)
  box(o,-3.5,4.58,-8.5,width,.41,16.4,dark)
  for(const x of [-11.25,-6.75,-2.25,2.25]){
    for(let i=0;i<4;i++){
      const z=-2.47-4*i
      if(i===0&&Math.abs(x)<3)continue
      box(o,x,4.332,z,4.45,.183,3.91,lead)
      for(const s of sides){
        box(o,x+1.18*s,4.237,z,1.69,.07,3.79,ash)
        box(o,x+.211*s,4.17,z,.082,.094,3.93,steel)
      }
      box(o,x,4.177,z,.33,.13,3.61,dark)
      box(o,x,4.11,z,.199,.057,3.29,ice,0,lamp)
    }
  }
  for(const s of sides){
    const m=frame(o,-3.5+s*10.01,0,-8.51,0,-s*pi/2)
    box(m,0,2.3,0,16.58,4.61,.18,lead)
    for(let j=0;j<8;j++){
      const x=-7.075+2.02*j
      box(m,x,2.19,.123,1.913,3.83,.118,white)
      box(m,x,2.66,.194,1.943,.24,.052,gold)
      box(m,x,.71,.19,1.928,.51,.047,steel)
      box(m,x-.95,2.21,.214,.133,4.31,.179,ash)
      box(m,x-.95,2.21,.316,.064,3.44,.048,lead)
      box(m,x,3.777,.204,1.53,.201,.091,lead)
      for(let l=-1;l<=1;l++)box(m,x,3.783+l*.052,.255,1.49,.021,.017,ash)
      if(j%2===0)box(m,x-.95,2.931,.347,.036,1.68,.056,ice,0,lamp)
    }
    box(m,0,.24,.14,16.51,.36,.29,dark)
    box(m,0,.374,.297,16.51,.032,.043,glow,0,lamp)
    contact(o,-3.5+s*9.78,.051,-8.5,.97,19.8)
    const side=frame(o,s*1.961,0,-1.688,0,s*pi/2)
    box(side,0,2.33,0,2.147,4.331,.331,lead)
    box(side,0,2.39,.161,1.953,3.871,.03,steel)
    for(let j=-2;j<=2;j++)box(side,j*.33,1.68,.173,.201,2.749,.046,ash)
    box(side,0,2.231,.201,1.712,.541,.06,dark)
    label(side,0,2.231,.237,1.591,.244,'A-03   /   O₂','#ffc773')
  }
  // Supply and return runs tucked against the ceiling at the far wall.
  for(const x of [4.74,5.16,5.58]){
    k.disk(o,x,4.194,-8.49,.145,15.74,x===5.16?gold:ash,k.enamel)
  }
  for(let j=0;j<8;j++){
    box(o,5.149,4.19,-1.45-2*j,1.312,.387,.158,lead)
    box(o,5.149,4.008,-1.45-2*j,1.34,.041,.172,steel)
  }
  box(o,4.41,4.121,-2.282,3.858,.117,3.888,steel)
  box(o,4.414,4.029,-2.284,.206,.076,3.584,ice,0,lamp)
  box(o,4.32,3.373,-.669,4.274,2.001,.084,lead)
  box(o,-2.918,2.367,-.678,1.871,4.103,.081,steel)
  // A continuous blue lane terminates at the windows. The amber crossing
  // remains clear through both rows of cargo racks and the crew seating.
  for(const s of sides){
    box(o,s*.914,.059,-9.35,.076,.012,11.94,ice)
    box(o,s*1.053,.057,-9.35,.019,.008,11.94,ash)
    box(o,-7.2,.057,-8+s*1.144,11.88,.01,.084,gold)
    box(o,-7.2,.057,-8+s*1.283,11.88,.01,.026,ash)
    for(let j=0;j<4;j++){
      box(o,s*.915,.072,-5.12-2.65*j,.117,.022,.211,ice,0,lamp)
    }
    box(frame(o,s*.185,.065,-4.58,0,.47*s),0,0,0,.135,.026,.42,white)
  }
  for(const z of [-4.24,-8.5,-12.73]){
    box(o,-3.5,4.235,z,width,.324,.24,steel)
    box(o,-3.5,4.087,z,width,.055,.296,lead)
  }
  // Cargo partition, overhead services, and wayfinding.
  for(const d of dividers){
    const {x,z,halfZ}=d
    box(o,x,2.22,z,.47,4.42,2*halfZ,lead)
    for(const s of sides){
      const m=frame(o,x,0,z,0,s*pi/2)
      for(let i=-1;i<=1;i++){
        box(m,i*halfZ*.66,2.266,.254,.643*halfZ,3.91,.073,ash)
        box(m,i*halfZ*.66,1.364,.311,.641*halfZ,.175,.062,orange)
      }
      box(m,0,.296,.262,2*halfZ,.381,.14,dark)
      box(m,0,3.78,.321,2*halfZ,.347,.121,steel)
      const back=z<-8
      label(m,0,2.41,.306,3.57,.84,back?'QF   03':'A   /   02','#24303b')
      label(m,0,1.82,.309,3.71,.222,back?'QIANFAN    /    LUNAR YARD':'LOGISTICS    /    货运站','#24303b')
      const end=halfZ*s
      box(o,x,2.06,z+end,.622,4.12,.147,dark)
      box(o,x,1.82,z+end+s*.078,.092,3.15,.044,glow,0,lamp)
    }
    contact(o,x,.05,z,1.73,halfZ*2.62)
  }
  box(o,-4.13,3.89,-8,.65,1.136,4.39,lead)
  for(const s of sides){
    const m=frame(o,-4.13,0,-8,0,s*pi/2)
    box(m,0,3.777,.332,3.72,.641,.08,dark)
    label(m,0,3.777,.389,3.4,.32,s===1?'02  /  FREIGHT   货运':'03  /  TRANSIT   候乘')
  }
  box(o,-4.13,3.318,-8,.278,.058,3.15,glow,0,lamp)
}

function panorama(k){
  const {box,label,lamp}=k
  const glass=new T.MeshBasicMaterial({color:0x668da3,opacity:.126,transparent:true,
    depthWrite:false,side:T.DoubleSide,toneMapped:false})
  box(o,1.1,.508,-16.58,10.57,1.017,.274,steel)
  box(o,1.1,3.971,-16.49,10.68,1.081,.217,lead)
  box(o,1.1,3.686,-16.354,10.71,.528,.153,dark)
  label(o,1.1,3.709,-16.272,8.99,.379,'千 帆    /    QIANFAN     •     NORTH APRON    01 – 09')
  for(let j=0;j<5;j++){
    const x=-4.12+j*2.61
    box(o,x,2.197,-16.521,.206,2.79,.299,steel)
    box(o,x,2.204,-16.34,.082,2.45,.111,ash)
    if(j===4)continue
    for(const y of [1.036,3.38])box(o,x+1.305,y,-16.455,2.49,.118,.513,steel)
    box(o,x+1.305,3.388,-16.175,2.42,.033,.049,glow,0,lamp)
    k.panel(o,x+1.305,2.18,-16.586,2.52,2.62,glass)
    box(o,x+1.305,.521,-16.235,2.539,.84,.454,ash)
    box(o,x+1.305,.521,-15.993,2.374,.63,.078,lead)
    for(let i=-2;i<=2;i++)box(o,x+1.305,.519+i*.099,-15.934,2.29,.049,.102,steel)
  }
  const {x,z,halfX,halfZ}=ledge
  box(o,x,.957,z,halfX*2,.11,halfZ*2,white)
  box(o,x,.889,z+halfZ-.078,halfX*2,.045,.147,dark)
  k.contact(o,x,.056,z,halfX*2.43,halfZ*4)
  for(const dx of [-3.48,1.42,3.5]){
    const m=frame(o,x+dx,1.048,z+.1,-1.175)
    box(m,0,0,0,.87,.36,.076,ink,.021)
    label(m,0,.069,.042,.764,.096,'STAND   •   DIRECTORY','#9ee7ef')
    label(m,0,-.053,.043,.801,.098,'01    02    03    04    05    06    07    08    09')
  }
}

function passengers(k){
  const {box,disk,label,lamp,contact}=k
  for(const {x,z,halfX,halfZ} of lounge){
    const m=frame(o,x,0,z,0,pi/2)
    contact(m,0,.073,0,halfZ*2.6,halfX*2.9)
    box(m,0,.278,0,3.1,.335,1.27,dark)
    box(m,0,.416,0,3.324,.067,1.4,ash)
    box(m,0,.735,0,3.226,.781,.222,steel)
    for(const s of sides){
      const a=frame(m,0,0,0,0,s*pi/2+pi/2)
      box(a,0,.315,.642,3.134,.024,.045,gold)
      for(let i=-1;i<=1;i++){
        const x=i*1.08
        box(a,x,.491,.406,.986,.127,.606,blue,.059,k.fabric)
        box(a,x,.823,.143,.987,.596,.142,blue,.067,k.fabric)
        box(a,x,.95,.19,.795,.166,.092,ash,.045,k.fabric)
        box(a,x,.626,.131,.966,.113,.241,lead,.04,k.fabric)
        for(const dx of [-.37,.37]){
          box(a,x+dx,.764,.224,.048,.57,.024,dark)
          box(a,x+dx,.532,.241,.083,.142,.082,gold)
        }
      }
      for(const j of [-1.5,-.5,.5,1.5]){
        box(a,j*1.064,.603,.381,.068,.363,.45,steel)
        box(a,j*1.064,.772,.372,.094,.067,.551,ash)
      }
    }
  }
  // Paired umbilicals and dust shields keep the suit lockers off the deck.
  const rack=frame(o,suits.x,0,suits.z,0,pi)
  box(rack,0,1.37,0,suits.halfX*2,2.652,1.06,lead)
  box(rack,0,2.53,.575,3.41,.33,.097,gold)
  label(rack,0,2.53,.631,3.11,.229,'EVA    /    SUIT  SERVICE','#221b16')
  for(let i=-1;i<=1;i++){
    const x=i*1.118
    box(rack,x,1.191,.55,1.06,2.23,.123,ash)
    box(rack,x,1.258,.62,.87,1.941,.045,dark)
    box(rack,x,1.24,.646,.756,1.787,.037,lead)
    box(rack,x,1.355,.663,.15,.051,.023,gold)
    label(rack,x,1.986,.668,.394,.13,'S-0'+(i+2))
    for(let j=0;j<5;j++)box(rack,x,.501+j*.065,.668,.541,.028,.036,dark)
    for(const s of sides){
      box(rack,x+s*.29,1.486,.689,.073,.66,.059,ash)
      disk(rack,x+s*.28,1.763,.732,.09,.081,dark,k.enamel)
      disk(rack,x+s*.28,1.763,.792,.051,.078,gold,k.enamel)
      k.tube(rack,[[x+s*.277,1.76,.81],[x+s*.315,1.32,.87],[x+s*.27,.947,.802],[x+s*.162,.915,.693]],.026,steel,k.enamel)
    }
  }
  const m=frame(o,dispensers.x,0,dispensers.z,0,-pi/2)
  box(m,0,1.378,0,dispensers.halfZ*2,2.693,1.044,lead)
  box(m,0,2.49,.528,3.41,.343,.071,cream)
  label(m,0,2.492,.578,3.17,.209,'CREW    /    休息区','#272f32')
  for(const [s,text] of [[-1,'POTABLE  WATER'],[1,'MEAL   HEATER']]){
    const x=s*.854
    box(m,x,1.161,.521,1.608,2.249,.071,ash)
    box(m,x,1.483,.562,1.387,1.039,.044,dark)
    box(m,x,1.491,.591,1.221,.743,.022,ink)
    label(m,x,2.139,.568,1.223,.126,text,'#20292e')
    box(m,x,.992,.632,1.374,.044,.243,cream)
    box(m,x,1.891,.601,.803,.021,.028,glow,0,lamp)
    for(let j=0;j<3;j++){
      box(m,x,.29+.247*j,.576,1.411,.221,.051,steel)
      box(m,x,.36+.247*j,.612,.884,.034,.035,lead)
    }
    if(s<0){
      for(const dx of [-.261,.261]){
        box(m,x+dx,1.68,.623,.17,.212,.121,ash)
        box(m,x+dx,1.579,.649,.091,.092,.099,steel)
      }
    }else{
      box(m,x,1.249,.666,1.21,.036,.188,ash)
      box(m,x,1.461,.666,1.21,.036,.188,ash)
    }
  }
  const wall=frame(o,6.192,0,-10.23,0,-pi/2)
  box(wall,0,2.256,.044,5.799,2.21,.133,lead)
  box(wall,0,2.259,.106,5.534,2.021,.081,ink)
  label(wall,0,2.821,.166,5.04,.391,'QF    •    03      /      TRANSIT','#edab58')
  label(wall,0,2.277,.166,5.08,.337,'←    NORTH APRON      观景廊')
  label(wall,0,1.841,.166,5.08,.337,'月面出口      EVA     /     A-03    →')
  box(wall,0,1.406,.167,5.092,.026,.035,gold,0,lamp)
}

function logistics(k){
  const {box,label,lamp,contact}=k
  for(const [index,b] of cases.entries()){
    const {x,z,halfX:w,halfZ:d,height}=b
    const m=frame(o,x,0,z)
    contact(m,0,.063,0,2.75*w,2.66*d)
    box(m,0,.142,0,2*w,.199,2*d,dark)
    for(let level=0;level<(height>2?2:1);level++){
      const y=.762+level*1.16
      box(m,0,y,0,2*w-.106,1.038,2*d-.127,index%2?ash:cream)
      box(m,0,y+.488,0,2*w-.034,.122,2*d-.034,steel)
      box(m,0,y-.47,0,2*w-.034,.097,2*d-.034,steel)
      for(const s of sides){
        const end=frame(m,0,y,d*s,0,s>0?0:pi)
        box(end,0,0,-.055,1.756,.746,.065,index%2?lead:orange)
        label(end,0,.11,-.019,1.263,.257,'QF   /   0'+(1+level+index*2))
        label(end,0,-.155,-.019,1.664,.118,index%2?'CRYO   •   KEEP UPRIGHT':'EQUIPMENT   •   CLASS  II')
        const side=frame(m,s*w,y,0,0,pi*s/2)
        for(let j=-4;j<=4;j++)box(side,j*d*.202,0,-.054,.113,.854,.056,ash)
        for(const dx of [-.72,.72]){
          box(side,dx*d,0,-.03,.088,1.115,.062,index%2?orange:lead)
          box(side,dx*d,.16,-.011,.123,.223,.041,dark)
        }
        for(const t of sides)box(m,s*(w-.046),y,t*(d-.043),.11,1.169,.101,lead)
      }
    }
  }
  const shutter=frame(o,-8.93,0,-.66,0,pi)
  box(shutter,0,2.221,0,8.94,4.43,.085,dark)
  for(let j=0;j<13;j++)box(shutter,0,.229+j*.328,.069,8.742,.311,.082,j===7?orange:steel)
  label(shutter,0,2.531,.119,5.31,.23,'FREIGHT   02       /       PRESSURE SEAL')
  const {x,z,halfX:w}=operations
  const m=frame(o,x,0,z)
  contact(m,0,.059,0,w*2.5,2.74)
  box(m,0,1.276,-.412,w*2,2.541,.598,lead)
  box(m,0,.536,.04,w*2,.94,1.23,dark)
  box(m,0,1.019,.038,w*2,.121,1.34,white)
  for(let j=-1;j<=1;j++){
    const dx=j*2.49
    box(m,dx,1.749,-.077,2.374,1.244,.271,steel)
    box(m,dx,1.769,.068,2.213,1.048,.095,ink)
    label(m,dx,2.117,.119,1.765,.112,['02   /   载荷清单','LRV   •   SERVICE','03   /   设备状态'][j+1],'#f1ab5e')
    for(let i=0;i<5;i++){
      box(m,dx-.54,1.962-i*.128,.119,.754,.018,.007,blue)
      box(m,dx+.432,1.962-i*.128,.119,.903,.018,.007,blue)
      box(m,dx+.021,1.962-i*.128,.122,.151+.107*((i+2*j+3)%5),.044,.011,i===4?glow:ice,0,lamp)
      box(m,dx-.861,1.962-i*.128,.126,.111,.049,.018,ice,0,lamp)
    }
    box(m,dx,1.095,.298,.884,.039,.342,lead)
    for(let i=0;i<4;i++)box(m,dx,1.124,.183+i*.068,.821,.02,.045,ash)
    for(const s of sides){
      box(m,dx+s*.61,.534,.628,1.189,.865,.067,steel)
      box(m,dx+s*.61,.817,.685,.771,.064,.042,ink)
    }
  }
  label(o,-8.764,3.428,-16.541,6.69,.674,'QF    /    LOGISTICS    02')
}

export function lunarTerminal(){
  const root=new T.Group()
  root.name='Qianfan • A-03 transit hall'
  if(typeof document==='undefined')return {root,update(){}}
  const k=habitatKit(root)
  const update=interlock(k)
  hall(k)
  panorama(k)
  passengers(k)
  logistics(k)
  k.build()
  indirectLight(root)
  return {root,update}
}

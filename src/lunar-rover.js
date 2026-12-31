import * as T from 'three'
import {cabinKit,frame,origin as o,meshAt} from './cabin-kit.js'
import {roverEye,wheelRadius,axle,track} from './rover-spec.js'

const sides=[-1,1],pi=Math.PI,V=(...p)=>new T.Vector3(...p)
const ivory=0xd3cfc1,ash=0xadaea8,alloy=0x858990,iron=0x555e66,dark=0x333a40,
  seal=0x151b20,navy=0x15283a,orange=0xd06326,gold=0xdb9b38,warm=0xffb441,cold=0xd1f2ff
const axles=[-axle,0,axle]

// One packed wheel and six moving transforms. The knuckle is the pivot for
// steering and jounce. Roll the rim inside that frame, including in reverse.
function runningGear(root,k){
  const {box,disk,enamel}=k
  const wheel=new T.Group(),rim=frame(o,0,0,0,0,pi/2)
  for(const [x,r,d,c] of [[0,.558,.446,0x323538],[0,.482,.481,iron],[0,.431,.503,dark],
    [0,.348,.529,ash],[.24,.293,.079,iron],[.28,.222,.056,seal],[.3,.174,.058,orange],
    [.327,.106,.044,iron],[.351,.071,.021,dark]])disk(rim,0,0,x,r,d,c,enamel,32)
  for(let j=0;j<36;j++){
    const m=frame(o,0,0,0,j*pi/18)
    for(const s of sides)box(frame(m,.114*s,.564,0,0,s*.22),0,0,0,.245,.052,.037,j%4?iron:alloy)
    if(j%3===0){
      box(m,.273,.315,0,.038,.149,.055,alloy)
      disk(frame(m,0,.268,0,0,pi/2),0,0,.3,.019,.018,ivory,enamel,6)
      box(m,.241,.451,0,.022,.094,.031,0x777a7b)
    }
  }
  box(o,.289,.314,0,.048,.155,.053,gold)
  k.build(wheel)
  const wheels=new T.InstancedMesh(wheel.children[0].geometry,enamel,6)
  wheels.name='LRV  /  hub motors'
  wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
  wheels.boundingSphere=new T.Sphere(V(0,.6,0),3.45)
  // One draw for all the wishbones, half-shafts and paired dampers.
  // The inner hinges are at x=.65; shear the outer joints through the
  // measured suspension travel without sliding the hinges up the hull.
  const links=new T.Group()
  for(const a of sides)for(const y of [.49,.71])
    k.beam(.65,y+.25,.37*a,1.2,y,0,.044,y<.6?dark:alloy)
  k.beam(.65,.55,0,1.2,.55,0,.114,iron)
  k.beam(.65,1.26,-.41,1.03,.776,-.127,.078,orange)
  k.beam(.65,1.26,-.41,1.2,.56,0,.044,ivory)
  k.build(links)
  const arms=new T.InstancedMesh(links.children[0].geometry,enamel,6)
  arms.name='LRV  /  suspension'
  arms.instanceMatrix.setUsage(T.DynamicDrawUsage)
  arms.boundingSphere=wheels.boundingSphere.clone()
  root.add(wheels,arms)
  const matrix=new T.Matrix4(),turn=new T.Euler(),phase=[0,0,0,0,0,0]
  let last=0,previousSteer
  return ({steer=0,distance=0,suspension,driving})=>{
    if(!driving&&steer===previousSteer&&distance===last)return
    previousSteer=steer
    const angle=(distance-last)/wheelRadius,curvature=Math.tan(steer)/axle
    last=distance
    let i=0
    for(const z of axles)for(const s of sides){
      // Ackermann geometry also gives each hub its own distance travelled.
      const across=1+s*track*curvature,along=-z*curvature
      phase[i]=(phase[i]-angle*Math.hypot(across,along))%(2*pi)
      turn.set(s*phase[i],Math.atan2(along,across)+(s<0?pi:0),0,'YXZ')
      const h=suspension?.[i]??0
      matrix.makeRotationFromEuler(turn).setPosition(s*track,wheelRadius+h,z)
      wheels.setMatrixAt(i,matrix)
      const shear=h/.55
      matrix.set(s,0,0,0, shear,1,0,-.65*shear, 0,0,s,z, 0,0,0,1)
      arms.setMatrixAt(i++,matrix)
    }
    wheels.instanceMatrix.needsUpdate=true
    arms.instanceMatrix.needsUpdate=true
  }
}

// The yard's shadow frustum spans kilometres. Keep the short-range, soft
// contact of each tread in vehicle coordinates, independent of solar angle.
function footprint(root,k,utility){
  const c=document.createElement('canvas')
  c.width=128;c.height=192
  const ctx=c.getContext('2d')
  function ellipse(x,z,w,d,alpha){
    ctx.save();ctx.translate(64+x*28,96+z*28);ctx.scale(w*28,d*28)
    const g=ctx.createRadialGradient(0,0,.04,0,0,1)
    g.addColorStop(0,'rgba(0,0,0,'+alpha+')');g.addColorStop(1,'rgba(0,0,0,0)')
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  for(const z of [-1.6,0,1.6])ellipse(0,z,1.99,1.83,.84)
  for(const z of axles)for(const s of sides){
    ellipse(s*track,z,.58,.65,.92);ellipse(s*track,z,.36,.31,1)
  }
  const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false})
  const mesh=meshAt(root,frame(o,0,.026,0,-pi/2),new T.PlaneGeometry(128/28,192/28),mat)
  mesh.renderOrder=3
  // Collapse low-poly occluders along the incident ray. Only the model
  // matrix moves. A slight slope preserves face culling on each convex
  // shape without touching the geometry or rebuilding a canvas per frame.
  // The same patch can lie beneath a wheel and the cabin. Min blending
  // keeps their overlap from repeatedly darkening a single solar shadow.
  const matSun=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,
    blending:T.CustomBlending,blendEquation:T.MinEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor})
  const shade=new T.Color(0x212631)
  const cast=k.joint(o,()=>{
    k.box(o,0,.921,0,2.14,.681,5.625,0,0,matSun)
    k.box(o,0,2.077,-1.293,2.424,1.529,2.47,0,0,matSun)
    const h=utility?.754:1.556
    k.box(o,0,1.32+h*.5,1.35,2.306,h,2.487,0,0,matSun)
    for(const s of sides)for(const z of axles)
      k.disk(frame(o,s*track,wheelRadius,z,0,pi/2),0,0,0,wheelRadius,.49,0,matSun,12)
  })
  const direction=V(),inverse=new T.Quaternion()
  cast.matrixAutoUpdate=false
  return (light,q)=>{
    cast.visible=!!light&&light.intensity>.1
    if(!cast.visible)return
    inverse.copy(q).multiply(root.quaternion).invert()
    direction.copy(light.position).normalize().applyQuaternion(inverse)
    cast.visible=direction.y>.06
    if(!cast.visible)return
    matSun.color.setScalar(1).lerp(shade,T.MathUtils.smoothstep(direction.y,.06,.19))
    const d=-1/Math.max(.15,direction.y)
    cast.matrix.set(1,d*direction.x,0,0, 0,.00001,0,.018, 0,d*direction.z,1,0, 0,0,0,1)
    cast.matrixWorldNeedsUpdate=true
  }
}

function chassis(k){
  const {box,beam,lamp}=k
  box(o,0,.91,0,1.58,.62,5.26,dark,.082)
  box(o,0,1.268,0,1.91,.254,5.43,iron,.055)
  for(const s of sides){
    for(const z of axles){
      box(o,1.207*s,1.397,z,.75,.09,1.42,ash,.026)
      box(o,1.576*s,1.384,z,.052,.124,1.394,iron)
      box(o,1.608*s,1.384,z,.016,.047,.53,z===0?ivory:orange)
    }
    for(const z of [-1,1]){
      box(o,1.156*s,1.38,z,.64,.093,.55,dark)
      for(let j=0;j<5;j++)box(o,1.175*s,1.425,z+(j-2)*.089,.56,.018,.034,alloy)
    }
    for(const a of sides){
      beam(s*1.44,.42,-1+a*.231,s*1.44,1.4,-1+a*.231,.024,orange)
      beam(a*.695,.69,2.46*s,a*.695,.69,2.89*s,.073,alloy)
      box(o,a*1.145,1.066,s*2.716,.4,.427,.146,iron,.04)
      box(o,a*1.145,1.087,s*2.798,.25,.174,.049,seal)
      box(o,a*1.145,1.087,s*2.825,.158,.086,.022,s<0?cold:0x931e19,0,lamp)
      box(o,a*1.145,.926,s*2.799,.31,.061,.049,orange)
    }
    for(const y of [.45,.77,1.09])box(o,1.44*s,y,-1,.152,.047,.516,alloy)
    beam(-1.465,.676,s*2.892,1.465,.676,s*2.892,.067,alloy)
    box(o,0,1.025,s*2.672,1.89,.608,.246,dark,.063)
    for(let j=0;j<4;j++)box(o,0,.893+j*.09,s*2.808,1.58,.038,.08,iron)
    for(const a of sides){
      box(o,a*.737,.706,s*2.866,.274,.226,.139,orange,.03)
      beam(a*.749,.714,s*2.92,a*.749,1.246,s*2.795,.032,alloy)
    }
  }
}

// Sloped pressure glass, peripheral views and a central driving station.
// The outside anti-glare coating is front-facing only. It never darkens
// the landscape through the helmet camera.
function cabin(k,id){
  const {box,beam,disk,label,lamp}=k
  const pane=new T.PlaneGeometry(),uv={x:0,y:0,w:1,h:1}
  const glass=new T.MeshStandardMaterial({color:0x29455b,metalness:.59,roughness:.17,
    transparent:true,opacity:.57,depthWrite:false})
  const screen=frame(o,0,2.22,-2.567,.322)
  k.part(frame(screen,0,0,0,0,pi).scale(V(2.322,1.045,1)),pane,0xffffff,glass,uv)
  box(screen,0,.436,0,2.319,.088,.08,iron)
  box(screen,0,-.485,0,2.325,.128,.119,dark)
  box(o,0,1.412,-1.395,2.392,.09,2.557,dark,.03)
  box(o,0,1.561,-2.414,2.392,.388,.519,ivory,.072)
  for(const s of sides)box(o,s*1.119,1.561,-1.292,.154,.388,2.386,ivory,.032)
  box(o,0,1.55,-2.689,2.38,.28,.134,iron,.041)
  box(o,0,1.563,-2.762,1.58,.185,.018,seal)
  label(frame(o,0,1.563,-2.773,0,pi),0,0,0,1.34,.15,'ITA    LRV  /  '+id)
  box(o,0,2.763,-1.244,2.57,.198,2.517,ivory,.063)
  box(o,0,2.685,-1.312,2.354,.05,2.366,dark)
  box(o,0,2.741,-2.453,2.57,.121,.273,iron,.035)
  box(o,0,2.875,-2.29,1.967,.136,.172,dark,.025)
  for(let j=-5;j<=5;j++)box(o,.17*j,2.883,-2.381,.132,.072,.025,cold,0,lamp)
  box(o,0,2.143,-.117,2.318,1.48,.185,dark,.051)
  // Helmet recess, harness and head restraint sit behind the camera.
  box(o,0,1.997,-.483,.715,.852,.25,seal,.09)
  box(o,0,2.373,-.47,.62,.36,.222,iron,.078)
  box(o,0,1.793,-.848,.761,.19,.813,dark,.049)
  for(const s of sides){
    const x=s*1.143
    box(screen,x,0,0,.11,1.068,.148,dark)
    box(screen,s*1.162,-.014,.092,.086,1.062,.237,iron)
    box(o,s*1.15,1.771,-1.36,.131,.062,2.527,iron)
    for(let j=0;j<5;j++)box(o,s*1.195,1.515,-2.415+.115*j,.021,.084,.051,iron)
    for(const a of sides){
      box(o,s*.982,2.917,-1.235+a*.783,.241,.102,.213,dark,.012)
      box(o,s*.982,2.992,-1.235+a*.783,.132,.048,.128,warm,0,lamp)
    }
    box(screen,x+s*.035,0,-.028,.085,1.067,.124,ash)
    beam(1.26*s,1.413,-2.74,1.26*s,2.61,-2.353,.032,alloy)
    beam(1.26*s,2.61,-2.353,1.26*s,2.766,-2.183,.032,alloy)
    box(o,1.041*s,1.553,-2.777,.265,.191,.092,seal)
    for(const a of sides)box(o,s*1.041+a*.056,1.553,-2.834,.081,.093,.036,cold,0,lamp)
    const side=frame(o,1.168*s,2.191,-1.283,0,s*pi/2)
    k.part(frame(side,s*.08,0,0).scale(V(2.198,.945,1)),pane,0xffffff,glass,uv)
    box(side,-.891*s,0,0,.568,1.007,.121,ash)
    box(side,-.874*s,0,.068,.43,.976,.041,iron)
    label(side,-.893*s,.024,.095,.352,.268,id)
    for(const x of [-.545,.38,.998])box(side,s*x,0,0,.077,1.027,.1,dark)
    box(side,0,-.413,0,2.297,.105,.12,iron)
    box(side,-.08*s,-.601,.041,.845,.274,.05,ash)
    box(side,-.338*s,-.574,.072,.222,.055,.029,seal)
    beam(1.292*s,1.506,-.608,1.292*s,2.443,-.608,.026,orange)
    for(const y of [1.537,2.407])beam(1.149*s,y,-.608,1.29*s,y,-.608,.034,iron)
    beam(1.25*s,2.529,-2.251,1.523*s,2.272,-2.264,.03,alloy)
    box(o,1.546*s,2.223,-2.235,.146,.224,.176,iron,.03)
    box(o,1.546*s,2.223,-2.143,.136,.203,.024,navy)
    box(o,s*.235,2.098,-.62,.074,.626,.066,orange)
    box(o,.805*s,1.797,-.678,.459,.664,.94,iron,.047)
    box(o,.805*s,2.13,-.675,.411,.019,.819,dark)
    box(o,.805*s,2.154,-.756,.162,.054,.235,alloy)
    for(let j=0;j<5;j++)box(o,.805*s,2.162,-.494-j*.072,.298,.018,.02,dark)
    box(o,.805*s,1.804,-1.153,.375,.471,.024,dark)
    box(o,.781*s,2.197,-.414,.443,.16,.255,alloy)
    box(o,.781*s,2.212,-.547,.333,.061,.013,cold,0,lamp)
    for(const t of sides)beam(.873*s,2.902,-1.21+t*.65,.873*s,2.839,-1.21+t*.65,.024,iron)
    beam(.873*s,2.915,-1.89,.873*s,2.915,-.524,.024,alloy)
  }
  disk(frame(o,0,2.865,-1.23,pi/2),0,0,0,.522,.096,iron)
  disk(frame(o,0,2.917,-1.23,pi/2),0,0,0,.45,.049,ash)
  box(o,0,2.948,-1.23,.21,.046,.104,orange)
}

// Enclosed survey laboratory on 07, sample pallets and folded manipulator
// on 12. The roof rails and exposed hinges clear the charger on both.
function payload(k,id){
  const {box,beam,disk,label,lamp}=k
  box(o,0,1.438,1.376,2.49,.167,2.678,iron,.045)
  if(id==='12'){
    for(const s of sides){
      beam(s*1.228,1.934,.074,s*1.228,1.934,2.64,.041,orange)
      for(const z of [.104,1.311,2.619])beam(s*1.228,1.47,z,s*1.228,1.932,z,.032,alloy)
      for(const [z,w,h,c] of [[.804,.562,.439,ash],[2.164,.983,.689,s<0?orange:ash]]){
        const x=s*(1.14-.5*w),y=1.509+h/2
        box(o,x,y,z,w,h,.937,c,.05)
        box(o,x,y+h*.35,z,w+.019,.053,.961,iron)
        box(o,x,y+h*.46,z,w,.056,.937,ivory)
        for(const u of sides)box(o,x+w*.329*u,y,z,.076,h+.048,.958,dark)
        box(o,x,y,z+.481,w*.48,h*.41,.033,seal)
        label(o,x,y,z+.499,w*.43,h*.226,z>1?'SMP  /  12':'ITA')
      }
    }
    const arm=frame(o,0,1.73,.558,pi/2)
    disk(arm,0,0,0,.434,.428,dark)
    disk(arm,0,0,-.19,.397,.143,alloy)
    disk(arm,0,0,-.286,.329,.083,orange)
    for(const s of sides){
      const x=.188*s
      beam(x,1.964,.472,x,2.587,2.391,.092,gold)
      beam(x,2.585,2.391,x,2.86,.58,.053,ivory)
      beam(x,2.86,.58,x*.5,2.902,.237,.048,iron)
      beam(x,2.077,.803,x,2.564,1.334,.043,alloy)
    }
    for(const [z,y,r] of [[.495,2,.15],[2.372,2.597,.187],[.579,2.86,.13]]){
      beam(-.278,y,z,.278,y,z,r,dark)
      beam(-.302,y,z,.302,y,z,.68*r,alloy)
    }
    box(o,0,1.802,2.624,2.381,.396,.135,iron,.037)
    label(o,0,1.792,2.694,1.736,.247,'LRV  /  12   UTILITY')
  }else{
    box(o,0,2.18,1.365,2.368,1.541,2.525,ash,.137)
    box(o,0,2.611,1.367,2.405,.148,2.458,orange)
    for(const s of sides){
      const side=frame(o,1.204*s,2.027,1.075,0,s*pi/2)
      box(side,0,0,0,1.635,.899,.114,iron,.04)
      box(side,0,0,.072,1.499,.791,.049,ivory,.018)
      label(side,0,.027,.099,1.366,.359,'MESA  07','#242c35')
      label(side,0,-.229,.099,1.083,.078,'LUNAR   SURVEY   /   ITA','#242c35')
      box(o,1.2*s,2.095,2.214,.239,1.16,.566,dark,.054)
      for(let j=0;j<11;j++)box(o,1.336*s,1.601+j*.098,2.214,.081,.043,.475,iron)
      beam(.737*s,1.478,2.671,.737*s,2.753,2.671,.155,alloy)
      for(const y of [1.615,2.179,2.629])beam(.737*s,y,2.671,.737*s,y+.079,2.671,.169,dark)
      beam(.968*s,1.528,2.568,1.142*s,2.622,2.654,.034,orange)
    }
    box(o,0,2.944,1.355,2.058,.096,2.147,iron)
    for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++)
      box(o,i*.279,2.998,1.355+j*.674,.265,.022,.659,navy)
    box(o,0,2.145,2.645,1.042,1.453,.122,dark,.056)
    box(o,0,2.151,2.702,.928,1.326,.098,ivory,.047)
    disk(o,0,2.379,2.766,.246,.058,iron)
    disk(o,0,2.379,2.8,.199,.037,navy)
    label(o,0,1.909,2.759,.763,.15,'LRV  /  07','#222c33')
    // The aft face is also the crew's service hatch. Offset dogs and
    // pressure taps distinguish the two removable oxygen bottles.
    for(const s of sides){
      for(const y of [1.76,2.47]){
        box(o,s*.436,y,2.767,.129,.162,.09,iron,.013)
        beam(s*.418,y-.092,2.822,s*.418,y+.092,2.822,.026,alloy)
      }
      for(let i=0;i<2;i++){
        box(o,s*.97,1.725+i*.487,2.638,.17,.386,.043,iron)
        for(let j=0;j<5;j++)box(o,s*.97,1.589+i*.487+j*.065,2.669,.152,.026,.039,dark)
      }
      box(o,s*.742,2.778,2.687,.163,.08,.151,dark)
      beam(s*.742,2.821,2.687,s*.534,2.821,2.685,.027,gold)
      box(o,s*.737,1.934,2.829,.146,.222,.013,ivory)
      label(o,s*.737,1.954,2.838,.126,.067,s>0?'O2/B':'O2/A','#2c323c')
      box(o,s*.737,1.883,2.841,.149,.039,.013,orange)
      box(o,s*.951,2.723,2.647,.171,.103,.095,dark)
      box(o,s*.951,2.724,2.699,.108,.048,.014,warm,0,lamp)
    }
    for(let j=0;j<12;j++){
      const a=j*pi/6
      disk(o,.226*Math.cos(a),2.379+.226*Math.sin(a),2.8,.011,.017,ash,k.enamel,6)
    }
    box(o,0,1.732,2.76,.56,.081,.066,orange)
    box(o,0,1.727,2.805,.207,.083,.041,dark,.011)
    beam(-.09,1.728,2.848,.09,1.728,2.848,.022,alloy)
    box(o,0,2.797,2.744,.706,.057,.042,cold,0,lamp)
  }
}

// A single low-rate readout. Once the driver steps out the display parks
// and stops redrawing. Wheel bars correspond to the six actuators.
function readout(root,id){
  const c=document.createElement('canvas')
  c.width=640;c.height=224
  const g=c.getContext('2d'),map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=false;map.minFilter=T.LinearFilter
  const mat=new T.MeshBasicMaterial({map,toneMapped:false})
  meshAt(root,frame(o,0,1.816,-2.02,-.409),new T.PlaneGeometry(.673,.236),mat)
  const white='#d2e7eb',amber='#ffbe63',blue='#6595a2',mint='#73d9bf'
  function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function text(value,x,y,h,color=white){
    g.font='bold '+h+'px Consolas,monospace'
    g.fillStyle=color;g.fillText(value,x,y)
  }
  let next=-1,active=false
  return ({clock=0,first=false,driving=false,speed=0,pitch=0,roll=0,brake=false,steer=0,suspension})=>{
    if(active===driving&&next>0&&(!first||clock<next&&clock>next-.4))return
    active=driving
    next=clock+.08
    rect(0,0,640,224,'#061318')
    rect(0,0,640,44,'#15303b')
    text('LRV  '+id,21,32,26,amber)
    text('TRACTION',263,32,23)
    text('6 × 6',491,32,23)
    text(Math.abs(speed*3.6).toFixed(1).padStart(4,'0'),17,139,81)
    text('km/h',21,182,26,blue)
    text(!driving?'PARK':brake?'BRAKE':speed<-.01?'REV':'DRIVE',120,182,26,brake?amber:mint)
    for(let j=0;j<24;j++)rect(21+j*9,197,6,9,j<Math.abs(speed)*1.333?mint:'#24404a')
    rect(243,60,2,145,'#234652')
    for(const [i,a] of [pitch,roll].entries()){
      text(i?'ROLL':'PITCH',263,93+i*78,23,blue)
      text((a*180/pi).toFixed(1)+'°',263,127+i*78,31)
    }
    rect(416,60,2,145,'#234652')
    for(const [i,z] of axles.entries()){
      const y=85+i*48
      rect(499,y,73,3,blue)
      if(i<2)rect(534,y,3,47,blue)
      for(const s of sides){
        const x=535+37*s,j=i*2+(s>0?1:0)
        g.save();g.translate(x,y);g.rotate(steer*z/2)
        g.fillStyle=white;g.fillRect(-9,-17,18,34);g.restore()
        rect(x+s*23,y+4,s*25,-7,mint)
        rect(x+s*23,y-2-(suspension?.[j]??0)*61,s*25,6,amber)
      }
    }
    map.needsUpdate=true
  }
}

function controls(k){
  const {box,beam,disk,label,lamp}=k
  box(o,0,1.706,-2.364,2.233,.245,.578,dark,.057)
  box(o,0,1.831,-2.345,2.201,.12,.337,seal,.03)
  const console=frame(o,0,1.798,-2.061,-.409)
  box(console,0,0,-.066,.795,.342,.196,iron,.022)
  box(console,0,0,.022,.719,.28,.035,seal,.012)
  for(const s of sides){
    const rack=frame(o,s*.708,1.781,-1.98,-.46,-s*.264)
    box(rack,0,0,-.078,.58,.333,.179,iron,.028)
    box(rack,0,0,.013,.532,.297,.022,dark)
    label(rack,0,.105,.029,.445,.049,s>0?'POWER   /   BUS':'EVA   /   CABIN')
    for(let i=-2;i<=2;i++){
      box(rack,i*.096,.041,.029,.072,.029,.013,seal)
      box(rack,i*.096,.041,.039,.046,.012,.016,i===2?warm:cold,0,lamp)
      disk(rack,i*.096,-.044,.026,.035,.017,seal)
      disk(rack,i*.096,-.044,.046,.019,.048,alloy)
      box(rack,i*.096,-.044,.078,.016,.056,.031,i===2?orange:ivory)
    }
    for(const t of sides)box(rack,t*.227,0,.046,.013,.111,.069,alloy)
    beam(.966*s,1.858,-2.028,1.097*s,2.092,-2.169,.023,orange)
    beam(1.097*s,2.092,-2.169,1.097*s,2.492,-2.125,.023,orange)
    beam(1.097*s,2.492,-2.125,1.15*s,2.537,-2.226,.023,orange)
    box(o,.604*s,2.639,-2.33,.817,.094,.181,iron,.013)
    label(o,.604*s,2.639,-2.235,.561,.062,s<0?'OXYGEN   /   MAIN':'COMM   /   SURFACE')
  }
  box(o,0,1.541,-1.966,.301,.268,.281,iron,.04)
  box(o,0,1.58,-1.822,.237,.186,.106,dark,.03)
  for(const s of sides){
    box(o,s*.604,1.486,-1.697,.677,.062,.963,dark,.014)
    for(let j=0;j<8;j++)box(o,s*.603,1.525,-1.297-.084*j,.562,.019,.03,iron)
    beam(.227*s,1.546,-1.753,.334*s,1.571,-1.814,.046,alloy)
    box(o,.367*s,1.564,-1.835,.127,.049,.261,dark,.014)
    for(let j=0;j<5;j++)box(o,s*.367,1.594,-1.914+.04*j,.118,.019,.011,alloy)
    box(o,s*.807,1.605,-1.648,.373,.279,.704,dark,.036)
    box(o,s*.811,1.753,-1.634,.326,.029,.583,iron,.008)
    for(let j=0;j<5;j++){
      box(o,s*.811,1.779,-1.437-j*.105,.246,.023,.061,seal)
      box(o,s*.794,1.797,-1.437-j*.105,.139,.013,.025,j===1?orange:alloy)
    }
  }
  return k.joint(frame(o,0,1.61,-1.684,-.29),()=>{
    disk(o,0,0,-.12,.089,.291,iron,k.enamel)
    box(o,0,0,0,.523,.09,.091,iron,.019)
    for(const s of sides){
      box(frame(o,.295*s,.046,0,0,0,-s*.11),0,0,0,.06,.201,.074,seal,.023)
      box(o,.291*s,.129,.038,.036,.037,.016,s>0?orange:alloy)
      box(o,.202*s,.027,.023,.077,.079,.061,dark)
    }
  })
}

export function lunarRover(id){
  const root=new T.Group(),eye=V(...roverEye)
  root.name='Qianfan • LRV '+id
  const k=cabinKit(root,true)
  const unit=new T.CylinderGeometry(1,1,1,10),up=V(0,1,0)
  k.beam=(x,y,z,u,v,w,r,c)=>{
    const dir=V(u-x,v-y,w-z),length=dir.length()
    const m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
    m.setPosition((x+u)*.5,(y+v)*.5,(z+w)*.5).scale(V(r,length,r))
    k.part(m,unit,c)
  }
  const roll=runningGear(root,k)
  chassis(k)
  cabin(k,id)
  payload(k,id)
  const yoke=controls(k)
  const lamps=k.joint(o,()=>{
    for(const s of sides){
      k.box(o,1.145*s,1.087,2.847,.222,.121,.021,0xff2d14,0,k.lamp)
      k.box(o,1.013*s,1.318,2.767,.368,.042,.054,0xff4721,0,k.lamp)
    }
  })
  const driver=k.joint(o,()=>{
    k.box(o,0,2.013,-.899,.558,.425,.432,ash,.115)
    k.part(frame(o,0,2.309,-1.023),new T.SphereGeometry(.213,16,12),ivory)
    k.box(o,0,2.316,-1.152,.322,.222,.233,navy,.091)
    for(const s of sides){
      k.beam(s*.248,2.092,-.935,s*.331,1.875,-1.218,.106,ash)
      k.beam(s*.331,1.875,-1.218,s*.291,1.73,-1.63,.089,ivory)
      k.box(o,s*.29,1.717,-1.633,.119,.135,.14,dark,.039)
    }
  })
  k.build()
  const shadow=footprint(root,k,id==='12')
  const instruments=readout(root,id)
  function update(state,light,q){
    roll(state)
    shadow(light,q)
    lamps.visible=!!state.brake
    driver.visible=!!state.driving&&!state.first
    yoke.rotation.z=(state.steer??0)*.68
    instruments(state)
  }
  update({})
  return {root,eye,wheelRadius,update}
}

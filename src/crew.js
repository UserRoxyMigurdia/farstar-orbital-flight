import * as T from 'three'
import {origin,frame,cabinKit} from './cabin-kit.js'
import {stepLength} from './deck-walk.js'

const bone=0xd8d5c7,white=0xf0eee2,slate=0x3a4449,black=0x1a2025,seal=0x10161a,
  orange=0xdd5927,grey=0x9aa4a6,brass=0xb1875b
const pi=Math.PI,both=[-1,1]
const scale=(x,y,z)=>new T.Matrix4().makeScale(x,y,z)

// Tailored cross sections with shallow folds around the sewn joints.
// The suit faces +Z. The hip origin follows the planted boot, in metres.
function cloth(rows){
  const g=new T.BufferGeometry(),p=[],index=[],sides=24
  for(const [i,[y,rx,rz,cx=0,cz=0,fold=0]] of rows.entries()){
    for(let j=0;j<sides;j++){
      const a=j*2*pi/sides,k=1+.013*Math.sin(7*a+y*8)+.018*Math.cos(5*a-y*10)
      p.push(cx+rx*k*Math.cos(a),y+fold*Math.cos(a*2+y*16),cz+rz*k*Math.sin(a))
      const b=i*sides+j,c=i*sides+(j+1)%sides
      if(i)index.push(b-sides,b,c,c,c-sides,b-sides)
    }
  }
  for(let j=1,n=p.length/3-sides;j<sides-1;j++)index.push(0,j,j+1,n,n+j+1,n+j)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

export function pressureSuit(){
  const root=new T.Group(),k=cabinKit(root)
  const {part,box,tube,disk,label,joint,metal,rubber,lamp}=k
  const suit=(rows,c=bone)=>part(origin,cloth(rows),c,rubber)
  const ball=(m,x,y,z,w,h,d,c,mat=rubber)=>
    part(frame(m,x,y,z).multiply(scale(w,h,d)),new T.SphereGeometry(1,20,14),c,mat)
  const band=(y,rx,rz,h,c,mat=rubber)=>part(frame(origin,0,y,0).multiply(scale(rx,h,rz)),new T.CylinderGeometry(1,1,1,28),c,mat)
  function boneAt(parent,name,x,y,z,build){
    const node=joint(frame(origin,x,y,z),build)
    node.name=name;parent.add(node)
    return node
  }
  // Two sets of decals share the same kit and geometry across the crew.
  const marks=[]
  const badge=(m,x,y,z,w,h,prefix,col)=>{
    for(const n of ['07','12']){
      const decal=joint(m,()=>label(origin,x,y,z,w,h,prefix+n,col))
      decal.name='badge'+n
      marks.push(decal)
    }
  }
  const body=boneAt(root,'chest',0,0,0,()=>{
    suit([[-.088,.123,.103],[.014,.179,.131],[.102,.153,.113],[.182,.151,.109],[.28,.193,.127],[.409,.211,.125],[.445,.211,.102],[.493,.105,.092]],slate)
    for(let i=0;i<4;i++)band(.116+i*.022,.169+i*.003,.129,.011,black)
    band(.062,.194,.152,.074,black)
    band(.064,.197,.154,.009,grey,metal)
    box(origin,0,.067,.158,.097,.062,.021,grey,.006,metal)
    box(origin,0,.067,.17,.065,.044,.008,black,.002)
    box(origin,0,.067,.176,.023,.036,.009,orange,.003)
    suit([[.188,.17,.123],[.224,.184,.136,0,0,.012],[.35,.206,.153],[.428,.22,.139],[.46,.203,.12],[.49,.11,.096]])
    for(const s of both){
      // Restraint harness and oxygen hoses.
      const strap=frame(origin,s*.133,.339,.115,-.02,0,-s*.08)
      box(strap,0,0,0,.047,.258,.038,black,.009,rubber)
      box(strap,0,.061,.021,.054,.047,.014,grey,.004,metal)
      box(strap,0,.061,.03,.039,.016,.006,black,.001)
      box(strap,0,-.053,.021,.043,.064,.009,orange,.002)
      disk(origin,s*.099,.174,.131,.03,.042,grey,metal)
      tube(origin,[[s*.099,.174,.159],[s*.125,.112,.181],[s*.207,.124,.086],[s*.215,.188,-.102],[s*.152,.219,-.193]],.018,black,rubber,6)
      box(origin,s*.185,.04,.035,.052,.119,.092,0x847c69,.01,rubber)
      box(origin,s*.191,.076,.035,.055,.019,.099,brass,.002)
    }
    box(origin,0,.319,.159,.202,.173,.064,slate,.018)
    box(origin,0,.329,.193,.181,.121,.016,black,.008)
    badge(origin,0,.349,.203,.13,.03,'远 星   /   ')
    for(let j=-2;j<=2;j++)box(origin,j*.03,.305,.203,.017,.008,.006,j<1?0x93d6dc:0xe19252,0,lamp)
    band(.49,.151,.147,.05,seal)
    band(.505,.151,.148,.017,grey,metal)
    band(.531,.137,.134,.051,black)
    band(.546,.14,.14,.008,grey,metal)
    // Low-profile life support pack, rear stencil and service access.
    const pack=frame(origin,0,.256,-.115,0,pi)
    box(pack,0,0,.04,.362,.442,.128,black,.043,rubber)
    box(pack,0,.032,.094,.326,.352,.113,0xb0b0a4,.028)
    box(pack,0,.034,.146,.282,.292,.032,bone,.016)
    box(pack,0,.073,.164,.277,.023,.005,orange)
    label(pack,0,.121,.164,.195,.045,'远  星   /   EVA','#252a2a')
    badge(pack,0,-.005,.164,.14,.111,'','#242a2c')
    box(pack,0,-.072,.164,.169,.009,.002,grey)
    for(let j=-3;j<=3;j++)box(pack,.031*j,.176,.165,.018,.016,.004,slate)
    for(const s of both){
      box(pack,s*.103,-.013,.164,.019,.103,.006,slate)
      for(let j=-2;j<=2;j++)box(pack,s*.103,j*.018-.015,.169,.015,.004,.003,grey)
      box(pack,s*.169,.035,.108,.028,.205,.062,grey,.009,metal)
      tube(pack,[[s*.139,.184,.106],[s*.177,.216,.042],[s*.19,.136,.031],[s*.188,-.058,.034],[s*.179,-.122,.086],[s*.15,-.156,.111]],.011,0x665f54,rubber,4)
    }
    box(pack,0,-.127,.128,.23,.06,.056,slate,.009)
    for(let j=-4;j<=4;j++)box(pack,.02*j,-.127,.158,.009,.037,.012,black)
    for(const s of both){
      box(pack,s*.14,.003,.155,.019,.273,.017,slate,.005,metal)
      box(pack,s*.087,-.18,.078,.132,.041,.062,orange,.008)
      for(const y of [-.082,.16])disk(pack,s*.14,y,.165,.007,.005,white)
      disk(pack,s*.104,.116,.166,.008,.005,s>0?0xbaffff:0xff6025,lamp)
    }
  })
  for(const mark of marks)body.add(mark)
  const visor=new T.MeshStandardMaterial({metalness:.57,roughness:.175,vertexColors:true,envMapIntensity:2.6})
  boneAt(body,'helmet',0,.682,.008,()=>{
    ball(origin,0,0,0,.155,.169,.166,bone,k.enamel)
    const lens=(w,h,d,a,b,c,mat)=>part(scale(w,h,d),new T.SphereGeometry(1,36,20,pi/2-a,2*a,1.52-b,2*b),c,mat)
    lens(.166,.177,.184,1.354,.817,slate,rubber)
    lens(.168,.178,.191,1.277,.736,0xbb8452,metal)
    lens(.17,.179,.195,1.232,.682,0x745637,visor)
    // Reflected overhead strips follow the curvature of the visor.
    for(const a of [-.78,.17])part(scale(.171,.18,.196),
      new T.SphereGeometry(1,16,3,pi/2+a,.58,1.055,.024),0xafa48e,lamp)
    part(scale(.171,.18,.196),new T.SphereGeometry(1,28,4,.61,1.93,1.04,.016),0xae8d5c,metal)
    band(-.136,.121,.125,.037,black)
    const back=frame(origin,0,0,0,0,pi)
    box(back,0,-.038,.156,.118,.043,.023,black,.007)
    label(back,0,-.038,.17,.082,.02,'O₂  /  EVA')
    for(let i=-1;i<=1;i++)box(back,i*.021,.01,.163,.014,.009,.008,0xff974c,0,lamp)
    for(const s of both){
      const side=frame(origin,s*.147,0,-.019,0,s*pi/2)
      disk(side,0,0,0,.081,.036,slate,rubber)
      disk(side,0,0,.018,.068,.022,bone,k.enamel)
      disk(side,0,0,.032,.041,.008,grey)
      disk(side,0,0,.037,.033,.006,black,rubber)
      box(side,0,.066,.023,.13,.036,.039,slate,.009)
      box(side,-s*.066,.066,.023,.004,.021,.026,0xfff0d6,0,lamp)
    }
  })
  for(const s of both){
    const shoulder=boneAt(body,'arm'+s,s*.227,.399,0,()=>{
      ball(origin,0,-.016,0,.096,.102,.104,bone)
      band(-.044,.094,.103,.009,slate)
      suit([[-.299,.066,.063],[-.249,.073,.073,0,0,.008],[-.234,.068,.069],[-.207,.079,.081,0,0,.014],[-.187,.077,.072],[-.058,.096,.09],[0,.094,.089]])
      band(-.11,.093,.094,.059,orange)
      band(-.073,.096,.095,.012,black)
      const badge=frame(origin,s*.091,-.111,0,0,s*pi/2)
      box(badge,0,0,0,.106,.086,.017,black,.006)
      label(badge,0,0,.01,.078,.043,s<0?'FS':'EVA')
      band(-.276,.074,.073,.044,slate)
    })
    boneAt(shoulder,'elbow'+s,0,-.308,0,()=>{
      ball(origin,0,0,0,.073,.074,.076,black)
      for(let j=-2;j<=2;j++)band(j*.015,.074,.079,.008,slate)
      suit([[-.258,.05,.056],[-.188,.065,.062,0,0,.01],[-.174,.057,.062],[-.153,.068,.067,0,0,.012],[-.112,.074,.073],[-.035,.069,.068]])
      band(-.226,.062,.062,.032,black)
      band(-.205,.064,.065,.013,grey,metal)
      ball(origin,0,-.295,0,.048,.079,.053,slate)
      box(origin,s*.035,-.288,-.004,.033,.076,.079,bone,.012)
      for(let i=-1.5;i<2;i++){
        ball(origin,-s*.009,-.354,i*.023,.022,.043,.013,black)
        ball(origin,-s*.024,-.379,i*.023,.022,.026,.013,slate)
      }
      ball(origin,-s*.029,-.307,.046,.022,.047,.023,black)
    })
    const hip=boneAt(root,'hip'+s,s*.11,0,0,()=>{
      ball(origin,0,0,0,.096,.103,.105,slate)
      suit([[-.385,.077,.071],[-.327,.083,.083,0,0,.009],[-.311,.074,.076],[-.29,.087,.089,0,0,.01],[-.186,.097,.094],[-.093,.098,.112],[0,.095,.102]])
      for(const y of [-.091,-.229])band(y,.104,.112,.032,slate)
      const panel=frame(origin,s*.099,-.163,0,0,s*pi/2)
      box(panel,0,0,.008,.136,.159,.05,0xb6b3a3,.018,rubber)
      box(panel,0,.043,.038,.139,.048,.017,bone,.005)
      box(panel,0,0,.036,.028,.147,.012,black,.004)
      band(-.372,.084,.086,.036,black)
      band(-.344,.087,.084,.011,grey)
      box(origin,0,-.186,-.104,.133,.113,.037,slate,.012,rubber)
      box(origin,0,-.174,-.123,.117,.094,.016,0xa9a99f,.005,rubber)
      box(origin,0,-.163,-.135,.071,.016,.008,black)
    })
    const knee=boneAt(hip,'knee'+s,0,-.409,0,()=>{
      ball(origin,0,0,0,.081,.085,.088,black)
      box(origin,0,0,.074,.131,.16,.067,slate,.031)
      box(origin,0,.003,.104,.104,.107,.021,grey,.01,metal)
      suit([[-.361,.062,.074],[-.303,.074,.087,0,0,.011],[-.263,.072,.076],[-.246,.076,.086],[-.127,.083,.092,0,-.009],[-.057,.08,.081]])
      band(-.119,.086,.104,.038,orange)
      band(-.154,.086,.104,.011,grey)
      band(-.328,.076,.081,.035,slate)
      band(-.355,.076,.084,.015,grey,metal)
    })
    boneAt(knee,'boot'+s,0,-.417,0,()=>{
      ball(origin,0,-.011,0,.073,.096,.093,slate)
      box(origin,0,-.038,.046,.15,.103,.26,black,.034,rubber)
      box(origin,0,-.031,.128,.146,.084,.108,grey,.026)
      box(origin,0,-.086,.046,.16,.037,.281,black,.012,rubber)
      for(let i=-3;i<=4;i++)box(origin,0,-.108,.036+i*.033,.158,.012,.023,slate,.003)
    })
  }
  const other=root.clone(true)
  root.traverse(node=>{if(node.name==='badge12')node.visible=false})
  other.traverse(node=>{if(node.name==='badge07')node.visible=false})
  return {player:root,operator:other}
}

// Distance, rather than frame time, sets cadence. During stance each boot
// remains flat on the deck. Solve the two segments back from the ankle.
export function animateSuit(root){
  const get=name=>root.getObjectByName(name)
  const chest=get('chest'),head=get('helmet')
  const limbs=both.map(s=>({s,hip:get('hip'+s),knee:get('knee'+s),boot:get('boot'+s),arm:get('arm'+s),elbow:get('elbow'+s)}))
  return (p,working=false)=>{
    const t=p.clock,a=p.stride,phase=p.distance/(stepLength*2)%1,angle=phase*2*pi
    const grip=p.grip||0
    const height=.931-a*(.018+.05*Math.cos(angle)**2)-.117*grip
    root.position.set(p.x,p.floor+height,p.z)
    root.rotation.y=p.facing
    chest.rotation.set((working?.112:.045)+a*.08,-.025+.097*Math.cos(angle)*a,.012*Math.sin(t*1.6)+a*.021*Math.sin(angle))
    chest.position.y=.002*Math.sin(t*2.4)
    chest.rotation.x+=grip*.112
    head.rotation.set((working?.26:.006)+.027*Math.sin(t*1.8),.13*Math.sin(.86*t),0)
    for(const {s,hip,knee,boot,arm,elbow} of limbs){
      const cycle=(phase+(s===1?.5:0))%1,u=2*cycle-1
      const reach=s*Math.cos((p.rung||0)*pi)
      const step=T.MathUtils.lerp(.052*s*(1-a)+a*(u<0?stepLength*(.5-2*cycle):-stepLength*.5*Math.cos(pi*u)),.328-.082*(1-reach**2),grip)
      const lift=T.MathUtils.lerp(u<0?0:.112*a*Math.sin(pi*u)**2,.115+reach*.149,grip)
      const drop=height-.114-lift,d=Math.min(.8259,Math.hypot(step,drop))
      const bend=Math.acos((d*d-.409**2-.417**2)/(2*.409*.417))
      hip.rotation.x=-Math.atan2(step,drop)-Math.atan2(.417*Math.sin(bend),.409+.417*Math.cos(bend))
      knee.rotation.x=bend
      boot.rotation.x=-hip.rotation.x-bend
      const touch=working&&s>0?.5+.5*Math.sin(t*.7):0
      arm.rotation.set(working?-.53-touch*.69:.062-.298*s*a*Math.cos(angle)+.027*s,0,s*(working?.055:.134))
      elbow.rotation.x=working?-.922+.042*Math.sin(2*t+s)-touch*.07:-.347-.15*a+.046*s
      if(grip){
        arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-1.368+.52*reach,grip)
        elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,-1.57-.42*reach,grip)
      }
    }
  }
}

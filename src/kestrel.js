import * as T from 'three'
import {kit,glow} from './hardware.js'
import {paint} from './canvas.js'
import {finish as skin,contactShadows} from './surfaces.js'

const pi=Math.PI, V=(...xyz)=>new T.Vector3(...xyz)
const polar=(a,r,z,side=0)=>[r*Math.cos(a)-side*Math.sin(a),r*Math.sin(a)+side*Math.cos(a),z]
const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false})

// A closed segment of a body of revolution. Each radial section is in (r,z)
// order. The jackets really do follow the winding, even at grazing incidence.
function segment(profile,start,span,steps=8){
  const p=[],uv=[],normals=[],index=[]
  function vert(a,[r,z],nr,nz,nt,u,v){
    p.push(...polar(a,r,z))
    normals.push(...polar(a,nr,nz,nt))
    uv.push(u,v)
  }
  for(let j=0;j<profile.length;j++){
    const from=profile[j],to=profile[(j+1)%profile.length]
    const dz=to[1]-from[1],dr=to[0]-from[0],len=Math.hypot(dz,dr)
    for(let k=0;k<=steps;k++){
      const a=start+span*k/steps,i=p.length/3
      vert(a,from,dz/len,-dr/len,0,k/steps,0)
      vert(a,to,dz/len,-dr/len,0,k/steps,1)
      if(k)index.push(i-2,i,i+1,i-2,i+1,i-1)
    }
  }
  if(span<2*pi){
    for(const side of [-1,1]){
      const a=side>0?start+span:start,i=p.length/3
      for(const q of profile)vert(a,q,0,0,side,...q)
      for(let j=2;j<profile.length;j++){
        if(side>0)index.push(i,i+j,i+j-1)
        else index.push(i,i+j-1,i+j)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}

// Outer micrometeoroid bumpers. A few separate access panels, fasteners,
// foil patches, vent slots and test markings on a worn ceramic coat.
function bumper(){
  const tex=paint(768,(c,n)=>{
    let seed=7277
    const rand=()=>((seed=seed*16807%2147483647)/2147483647)
    const pix=c.createImageData(n,n)
    for(let i=0;i<pix.data.length;i+=4){
      const g=213+rand()*40
      pix.data[i]=pix.data[i+1]=pix.data[i+2]=g
      pix.data[i+3]=255
    }
    c.putImageData(pix,0,0)
    for(let i=0;i<5700;i++){
      c.fillStyle='rgba(36,28,20,'+(.095*rand())+')'
      c.fillRect(rand()*n,rand()*n,rand()*28,rand()*5)
    }
    for(const [x,y,w,h] of [[0,0,n,n],[42,124,186,377],[538,560,246,150],[560,582,125,84]]){
      c.lineWidth=x?4:18
      c.strokeStyle='#656867'
      c.strokeRect(x,y,w,h)
      c.strokeStyle='white'
      c.lineWidth=3
      c.strokeRect(x+4,y+4,w-8,h-8)
      c.fillStyle='rgba(22,25,27,.072)'
      c.fillRect(x,y,w,h)
      c.fillStyle='#55595a'
      for(let j=20;j<w;j+=51)for(const k of [y+17,y+h-17])c.fillRect(x+j,k,6,6)
      for(let j=40;j<h;j+=56)for(const k of [x+16,x+w-16])c.fillRect(k,y+j,5,7)
    }
    c.fillStyle='#282c30'
    for(let j=0;j<5;j++)c.fillRect(102,223+j*21,67,12)
    c.fillRect(500,72,123,17)
    c.fillStyle='#9f3b12'
    c.fillRect(639,72,63,17)
    c.fillStyle='#282c30'
    for(let j=0;j<8;j++)c.fillRect(503,102+j*8,rand()*84+34,3)
  })
  const gray=tex.clone()
  gray.colorSpace=T.NoColorSpace
  return new T.MeshStandardMaterial({color:0xf4f3ef,roughness:.64,metalness:.2,map:tex,
    bumpMap:gray,bumpScale:.008,roughnessMap:gray})
}

function markings(){
  const map=paint(768,c=>{
    c.fillStyle='white'
    c.font='bold 212px Arial'
    c.fillText('YX-08',43,468)
    c.fillRect(54,238,157,25)
    c.fillRect(224,238,45,25)
    c.font='bold 36px Arial'
    c.fillText('ORBITAL   /   08',397,263)
    c.fillRect(54,490,614,7)
    for(let x=57;x<298;x+=8)c.fillRect(x,522,x%5+1,35)
    c.font='bold 40px Microsoft YaHei, sans-serif'
    c.fillText('远 星     航 天',395,560)
  })
  return new T.MeshStandardMaterial({map,alphaTest:.3,color:0x191c1e,roughness:.72})
}

export function kestrel(){
  const root=new T.Group()
  root.name='YX-08'
  const {add,box,cyl,line,ring,finish}=kit(root)
  const {nickel,alloy,wrap,graphite,dark,tile,silver,foil,glass,liner}=skin
  const ivory=bumper(),serial=markings()
  const titanium=alloy.clone(),copper=skin.burnt.clone(),red=skin.stripe.clone()
  copper.color.setHex(0xbb7146)
  titanium.color.setHex(0x828a8e)
  titanium.metalness=.62
  red.color.setHex(0xb94d29)
  const lamps=basic(0xbcd6df),mouth=basic(0x141418)
  const fieldFore=basic(0x151922),fieldAft=fieldFore.clone()
  const jets=[],blink=[]
  const slab=(m,a,r,z,radial,width,length,side=0)=>
    box(m,...polar(a,r,z,side),radial,width,length,0,0,0,a)
  const hoop=(m,r,z,t,s=88)=>ring(m,0,0,z,r,t,s)
  const drum=(m,r,z,h,r0=r,n=40)=>cyl(m,0,0,z,r,h,r0,n)
  const jacket=(m,a,span,r,thick,z,len,ch=.07,n=6)=>{
    const front=z-.5*len,rear=z+.5*len
    add(m,segment([[r,front],[r+thick-ch,front],[r+thick,front+ch],
      [r+thick,rear-ch],[r+thick-ch,rear],[r,rear]],a-span/2,span,n))
  }
  // Forward pressure cabin. Docking loads go to the axial pressure bulkhead,
  // not through the two spaced layers of impact shielding outside it.
  drum(graphite,1.93,-7.69,3.64)
  drum(silver,1.896,-9.64,.42,1.69)
  drum(tile,1.72,-10.15,.62,1.05)
  drum(titanium,1.115,-10.53,.22)
  drum(dark,.97,-10.78,.43)
  hoop(nickel,.938,-11.002,.045,48)
  hoop(titanium,.71,-10.994,.048,48)
  drum(graphite,.64,-11,.035,.64,24)
  drum(glass,.23,-11.026,.03,.23,24)
  for(let i=0;i<12;i++){
    const a=i*pi/6
    slab(i%3?alloy:tile,a,.907,-10.933,.225,.134,.223)
    if(i%3===1)slab(lamps,a,1.098,-10.65,.06,.138,.045)
    if(i%3!==2){
      // The dark pressure windows are flush with the sloping forward shield.
      const section=(m,span,r,z,d)=>add(m,segment([[r-.09,z],[r+.044,z],[r+.044+d,z+d],[r-.09+d,z+d]],a-span/2,span,4))
      section(graphite,.404,1.151,-10.384,.451)
      section(glass,.324,1.22,-10.339,.341)
    }
  }
  for(let i=0;i<10;i++){
    const a=i*pi/5
    jacket(i===7?titanium:ivory,a,.604,1.932,.184,-7.974,2.846,.063)
    jacket(i%5===1?red:alloy,a,.592,1.931,.134,-6.367,.274,.045)
    if(i%5===0){
      // Tangent plaques with registration and alignment bars.
      slab(tile,a,2.092,-7.958,.145,1.107,2.39)
      const g=new T.PlaneGeometry(2.22,1.785)
      g.rotateY(pi/2).rotateZ(a)
      add(serial,g,...polar(a,2.168,-7.959))
      slab(red,a,2.169,-6.865,.011,1.112,.14)
    }
    if(i%5===2){
      slab(graphite,a,2.128,-7.57,.081,.638,1.65)
      for(let j=0;j<8;j++)slab(alloy,a,2.178,-8.26+j*.193,.044,.575,.081)
    }
  }
  for(const z of [-9.453,-6.141,-5.913])hoop(nickel,1.956,z,.073,48)
  drum(silver,1.53,-5.626,.501,1.932)
  // Optical navigation rail, star tracker, high gain antenna and whips.
  box(graphite,0,2.084,-7.681,.928,.246,2.35,.054)
  for(const side of [-1,1]){
    box(alloy,.384*side,2.223,-7.681,.071,.079,2.195)
    cyl(titanium,.186*side,2.305,-8.278,.168,.61,.193,16)
    cyl(glass,.186*side,2.305,-8.592,.146,.022,.152,16)
    line(nickel,.044,[.23*side,1.9,-6.51],[.65*side,3.69,-5.61])
    line(alloy,.021,[.65*side,3.69,-5.61],[.796*side,4.301,-5.313],5)
  }
  line(alloy,.093,[-1.15,1.097,-6.18],[-2.035,2.335,-5.655])
  const dish=V(-2.13,2.42,-5.715),n=V(-.575,.654,-.633).normalize()
  const dq=new T.Quaternion().setFromUnitVectors(V(0,1,0),n)
  const local=(x,y,z)=>V(x,y,z).applyQuaternion(dq).add(dish)
  add(tile,new T.LatheGeometry([[.02,0],[.248,.015],[.544,.077],[.795,.198],[.8,.172],[.536,.031],[.025,-.073]]
    .map(([r,h])=>new T.Vector2(r,h)),32).applyQuaternion(dq),...dish)
  for(let i=0;i<3;i++)line(alloy,.018,local(.771*Math.cos(i*2*pi/3),.174,.771*Math.sin(i*2*pi/3)),local(0,.765,0),5)
  line(graphite,.064,local(0,.672,0),local(0,.844,0))

  // Welded thrust frame and four saddle-mounted insulated propellant tanks.
  // Longitudinal loads run directly from the engine mounts to the forebody.
  drum(graphite,.896,-.865,9.27,.896,12)
  for(const z of [-5.22,.242,3.394])drum(titanium,1.328,z,.29,1.328,12)
  for(let i=0;i<4;i++){
    const a=i*pi/2,diagonal=a+pi*.25
    const p=(r,z,d=0)=>polar(a,r,z,d)
    const q=(r,z,d=0)=>polar(diagonal,r,z,d)
    line(titanium,.148,q(1.43,-5.452),q(1.43,3.84))
    for(const side of [-1,1]){
      line(side>0?copper:nickel,.071,q(1.59,-5.372,.19*side),q(1.59,3.72,.19*side))
      line(alloy,.058,q(1.43,-5.107),q(1.43,-2.51,.62*side))
      line(alloy,.058,q(1.43,-2.51,.62*side),q(1.43,.24))
    }
    const center=p(1.724,-1.176)
    cyl(i%2===1?wrap:silver,...center,.754,5.893,.754,24)
    for(const side of [-1,1]){
      const z=center[2]+2.939*side
      add(i%2===1?silver:foil,new T.SphereGeometry(.753,24,12),...p(1.724,z))
      cyl(titanium,...p(1.724,z),.781,.155,.781,24)
      cyl(nickel,...p(1.724,z+side*.722),.167,.18,.161,12)
      line(alloy,.055,p(1.724,z+side*.781),p(1.182,z+side*1.305))
    }
    for(const z of [-3.649,-1.084,1.271]){
      cyl(titanium,...p(1.724,z),.776,.114,.776,24)
      slab(alloy,a,2.497,z,.059,.178,.184)
    }
    for(const s of [-1,1])line(i%2?alloy:nickel,.035,p(2.48,-3.787,.11*s),p(2.48,1.391,.11*s))
    // Converging yokes leave enough clearance between tanks and the ring
    // to inspect both blankets. Forward thrust reversers vent past the cabin.
    for(const s of [-1,1]){
      line(titanium,.127,q(1.42,-2.761),q(4.863,-.36,s*.43))
      line(alloy,.098,q(1.42,2.974),q(4.863,.982,s*.43))
      line(nickel,.066,q(1.451,.262,s*.32),q(4.867,.255,s*.433))
      line(titanium,.052,q(2.38,-1.994),q(2.38,2.361,s*.224))
      line(copper,.049,q(1.43,-.208,s*.181),q(4.84,-.208,s*.266))
    }
    slab(graphite,diagonal,3.664,.254,.881,.893,1.673)
    slab(titanium,diagonal,3.71,.82,1.18,.961,.27)
    // Roll couples act on the longer 4.2 m arm of the coil yokes. The
    // outlets sit aft of the ring so the jets clear its thermal blankets.
    slab(alloy,diagonal,4.2,1.24,.34,.532,.661)
    for(const side of [-1,1]){
      const axis=V(...q(0,0,side))
      const tip=V(...q(4.2,1.432,.449*side))
      const rotation=new T.Quaternion().setFromUnitVectors(V(0,0,1),axis)
      line(graphite,.123,q(4.2,1.432,.23*side),tip,12)
      add(nickel,new T.TorusGeometry(.119,.015,4,12).applyQuaternion(rotation),...tip)
      tip.addScaledVector(axis,.007)
      add(dark,new T.CircleGeometry(.108,12).applyQuaternion(rotation),...tip)
      jets.push({type:'roll',tip,axis,r:.108,reach:1.78})
    }
    cyl(nickel,...q(3.68,-.643),.38,.332,.399,24)
    cyl(graphite,...q(3.68,-.926),.339,.391,.456,24)
    ring(alloy,...q(3.68,-1.13),.401,.042,24)
    cyl(dark,...q(3.68,-1.129),.368,.018,.368,24)
    jets.push({tip:V(...q(3.68,-1.158)),axis:V(0,0,-1),r:.358,reach:5.8,type:'retro'})
  }

  // The steel hoop takes circumferential tension. Separate front and rear
  // banks of field windings sit in replaceable, individually shielded bays.
  jacket(graphite,0,2*pi,4.802,.986,.28,1.29,.099,128)
  for(const side of [-1,1]){
    const f=z=>.28+z*side
    hoop(titanium,4.802,f(.545),.112)
    hoop(nickel,4.738,f(.535),.044)
    hoop(side<0?fieldFore:fieldAft,4.786,f(.682),.059,128)
    for(let j=0;j<3;j++)hoop(j===1?copper:skin.burnt,5.051+j*.246,f(.669),.095,112)
    hoop(alloy,5.698,f(.563),.127)
    hoop(nickel,5.807,f(.601),.043)
  }
  hoop(copper,5.829,.174,.067,128)
  hoop(titanium,5.795,.389,.063,128)
  for(let i=0;i<16;i++){
    const a=i*pi/8,b=a+pi/16
    const service=i%4===2
    const covering=service?titanium:i%8===7?alloy:ivory
    for(const s of [-1,1]){
      const f=z=>.28+z*s
      jacket(covering,a,service?.295:.364,5.679,.318,f(.562),.88,.109)
      // Thick face plates with ventilation cutouts exposing manifold pipes.
      if(!service){
        const span=i%4===0?.282:.171
        jacket(i%4===0?ivory:alloy,a,span,4.944,.86,f(.803),.329,.068)
        jacket(graphite,a,.124,5.084,.22,f(.993),.051,.012,3)
        for(let j=-1;j<=1;j++)slab(j?nickel:titanium,a+.028*j,5.187,f(1.035),.242,.071,.044)
        slab(i%4===0?lamps:dark,a-.055,5.526,f(.989),.061,.195,.036)
      }
      slab(graphite,b,5.314,f(.766),1.142,.148,.243)
      slab(alloy,b,5.303,f(.91),1.198,.116,.093)
      slab(nickel,b,5.707,f(.963),.091,.212,.051)
      slab(dark,b,5.936,f(.509),.127,.129,.772)
      if(service){
        for(let j=-2;j<=2;j++)slab(j===-2?red:alloy,a+j*.046,6.005,f(.546),.066,.121,.659)
        jacket(red,a,.258,5.633,.346,f(.924),.176,.032,5)
        slab(i===2||i===10?lamps:alloy,a,5.413,f(.811),.068,.488,.048)
      }
    }
    if(i%4===0){
      slab(titanium,a,5.96,.28,.119,.412,2.002)
      slab(nickel,a,6.028,.28,.039,.058,1.85)
      const color=i===0?0x86e3cf:i===8?0xff5e31:0xfff1ce
      blink.push(glow(root,...polar(a,6.077,.28),.888,color,.47))
    }else{
      for(let j=0;j<2;j++)slab(alloy,b,5.864,-.216+j*.986,.112,.145,.106)
    }
  }

  // Reactor shielding, turbopump skids and paired heat pipes. The radiating
  // surfaces are black ceramic panels with no luminous material when cold.
  drum(graphite,1.58,3.997,.876,1.109,24)
  drum(silver,1.713,4.742,.753,1.698,32)
  drum(titanium,1.831,5.423,.656,1.831,32)
  drum(graphite,1.263,6.676,1.93,1.649)
  for(const z of [4.317,5.16,5.727])hoop(nickel,1.766,z,.091,48)
  for(let i=0;i<4;i++){
    const a=i*pi*.5+.109
    const outer=i%2?4.09:5.643,inner=1.821,h=outer-inner
    const span=i%2?3.165:4.184
    const z=5.501
    const p=(r,d,b=0)=>polar(a,r,d,b)
    slab(titanium,a,1.929,z,.593,.519,1.785)
    slab(silver,a,2.058,z,.57,.543,.926)
    slab(dark,a,inner+h/2,z,h,.092,span)
    for(const side of [-1,1]){
      const edge=z+side*span/2
      line(nickel,.048,p(inner,edge),p(outer,edge))
      line(alloy,.053,p(outer,edge),p(outer,z))
      line(copper,.063,p(1.921,edge,.119*side),p(1.921,z+.095*side,.119*side))
      line(titanium,.091,p(1.41,z+.327*side),p(2.625,edge))
    }
    for(let j=-2;j<=2;j++){
      const zz=z+j*span/5
      slab(graphite,a,inner+h/2,zz,h-.092,.123,span/5-.031)
      for(const s of [-1,1]){
        slab(titanium,a,inner+h/2,zz+s*span*.096,h,.131,.029)
        for(let k=-2;k<=2;k++)slab(skin.burnt,a,inner+h*.5+h*k/5,zz,.024,.016,span*.189,s*.064)
      }
    }
  }

  // A centreline bell with a dark inner wall and a regenerative cooling jacket.
  // The plumbing terminates at the throat, with expansion joints on the bell.
  for(let i=0;i<12;i++){
    const a=i*pi/6
    const p=(r,z,s=0)=>polar(a,r,z,s)
    cyl(i%3===1?foil:titanium,...p(1.578,6.413),.277,1.184,.32,12)
    cyl(nickel,...p(1.577,7.032),.194,.125,.208,12)
    line(i%2?copper:alloy,.067,p(1.578,7.049),p(.841,7.787,.166))
    line(alloy,.09,p(1.744,5.21),p(1.934,6.687,-.079))
    line(titanium,.072,p(1.934,6.687,-.079),p(1.21,8.274))
    slab(i%4?alloy:red,a,1.842,5.449,.165,.319,.521)
    line(titanium,.034,p(1.134,8.087),p(1.741,10.789))
  }
  drum(titanium,.92,7.501,.73,1.311)
  // An open throat: a capped cylinder here hides the injector face.
  add(copper,segment([[.715,7.795],[.89,7.795],[.885,7.922],[.742,7.922]],0,2*pi,48))
  for(const [r,z] of [[1.391,7.223],[1.236,7.394],[1.025,7.63],[.901,7.86]])hoop(nickel,r,z,.047,48)
  const bell=[[.714,7.858],[.866,7.852],[1.26,8.608],[1.575,9.661],
              [1.808,10.873],[1.707,10.873],[1.464,9.673],[1.13,8.645]]
  add(graphite,segment(bell,0,2*pi,72))
  add(liner,new T.LatheGeometry([[.712,7.86],[1.123,8.657],[1.45,9.671],[1.7,10.87]]
    .map(([r,h])=>new T.Vector2(r,h)),72).rotateX(pi/2))
  drum(mouth,.72,7.87,.05,.72,48)
  for(const r of [.681,.548,.398])hoop(graphite,r,7.904,.014,40)
  for(let i=0;i<36;i++){
    const a=i*pi/18
    const p=(r,z)=>polar(a,r,z)
    for(let j=1;j<4;j++){
      const [r0,z0]=bell[j],[r1,z1]=bell[j+1]
      line(i%3===0?titanium:skin.burnt,.041,p(r0,z0),p(r1,z1),5)
    }
  }
  for(const [r,z] of [[1.285,8.625],[1.61,9.684],[1.791,10.594],[1.813,10.832]])hoop(titanium,r,z,.065,64)
  hoop(nickel,1.782,10.91,.032,64)
  jets.push({type:'main',tip:V(0,0,10.909),axis:V(0,0,1),r:1.514,reach:18})

  // Orthogonal thruster pairs at either end provide yaw, pitch and translation.
  for(const s of [-1,1])for(const x of [-1,1])for(const y of [-1,1]){
    const z=s*7.74,base=V(x*1.669,y*1.669,z)
    if(s>0){
      for(const d of [-1,1])line(alloy,.071,[x*1.163,y*1.163,6.065+d*.347],base)
      line(titanium,.075,[x*.606,y*.606,7.927],base)
      line(copper,.036,[x*1.252,y*1.251,6.196],[x*1.815,y*1.512,z])
    }else line(alloy,.244,[x*1.253,y*1.253,z],base)
    box(titanium,...base,.492,.492,.901,.048)
    box(ivory,...base,.554,.554,.541,.038)
    for(const axis of [V(x,0,0),V(0,y,0)]){
      const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),axis)
      const tip=base.clone().addScaledVector(axis,.376)
      add(graphite,new T.CylinderGeometry(.131,.093,.148,12).rotateX(pi/2).applyQuaternion(q),...tip)
      tip.addScaledVector(axis,.081)
      add(nickel,new T.TorusGeometry(.124,.013,4,12).applyQuaternion(q),...tip)
      add(dark,new T.CircleGeometry(.111,12).applyQuaternion(q),...tip)
      jets.push({type:'rcs',tip,axis,r:.111,reach:3.61})
    }
  }
  finish()
  // The shared voxel occlusion baker works in a 14 m cube. Bake at half
  // scale and restore the hull to exact dimensions in the object transform.
  for(const child of root.children)if(child.isMesh){
    if(child.material.isMeshStandardMaterial)child.material=child.material.clone()
    child.geometry.scale(.5,.5,.5)
    child.scale.setScalar(2)
  }
  contactShadows(root)
  const brighten=plumes(root,jets)
  const windings=corona(root)
  const spill=new T.PointLight(0xc4dfff,0,9)
  spill.position.set(0,0,10.802)
  root.add(spill)
  const cold=new T.Color(0x151922),ice=new T.Color(0xc2e7ff)
  const charcoal=new T.Color(0x141418),hot=new T.Color(0xfff7dc)
  root.animate=(t,burn,torque,cruising)=>{
    // Field mode couples to the whole craft. Firing the rocket in this mode
    // would incorrectly imply a reaction impulse from the high-Δv system.
    const power=cruising?Math.min(1,burn.length()/2.6):0
    const forward=cruising?0:Math.min(1,Math.max(0,-burn.z))
    const fore=burn.z>=0?1:.38,aft=burn.z<=0?1:.38
    fieldFore.color.copy(cold).lerp(ice,cruising?.115+power*.885*fore:0)
    fieldAft.color.copy(cold).lerp(ice,cruising?.115+power*.885*aft:0)
    mouth.color.copy(charcoal).lerp(hot,Math.sqrt(forward))
    windings(power*fore,power*aft)
    spill.position.z=cruising?.28+1.38*(aft-fore):10.802
    spill.intensity=cruising?power*7:34*forward
    for(const light of blink)light.material.opacity=.185+.82*Math.pow(Math.max(0,Math.cos(3.27*t)),39)
    brighten(t,burn,torque,cruising)
  }
  return root
}

// Local optical scatter on the live side of each winding. Projected arc
// length compensates for foreshortening at tangency. No screen-space trail.
function corona(parent){
  const geo=new T.InstancedBufferGeometry(),samples=[]
  const quad=new T.PlaneGeometry(2,2)
  geo.setAttribute('position',quad.attributes.position)
  geo.setIndex(quad.index)
  const n=176
  for(const side of [-1,1])for(let i=0;i<n;i++){
    const a=2*pi*i/n
    samples.push(Math.cos(a),Math.sin(a),side)
  }
  geo.setAttribute('arc',new T.InstancedBufferAttribute(new Float32Array(samples),3))
  geo.instanceCount=n*2
  const energy=new T.Vector2()
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{power:{value:energy}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform vec2 power;
      attribute vec3 arc;
      varying vec2 offset;
      varying float strength;
      void main(){
        vec4 eye=modelViewMatrix*vec4(arc.xy*4.718,.28+arc.z*.777,1.);
        vec3 tangent=mat3(modelViewMatrix)*vec3(-arc.y,arc.x,0.);
        float side=length(cross(normalize(eye.xyz),normalize(tangent)));
        strength=(arc.z<0.?power.x:power.y)*(.12+.88*side);
        offset=position.xy;
        eye.xy+=offset*.95;
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 offset;
      varying float strength;
      void main(){
        #include <logdepthbuf_fragment>
        float d=dot(offset,offset);
        vec3 core=vec3(.16,.32,.5)*exp(-42.*d);
        vec3 haze=vec3(.017,.044,.09)*exp(-6.*d);
        gl_FragColor=vec4((core+haze)*strength,1.);
      }`
  }))
  mesh.frustumCulled=false
  mesh.visible=false
  parent.add(mesh)
  return (front,rear)=>{
    energy.set(front,rear)
    mesh.visible=front+rear>.01
  }
}

// Sparse cross-sections of a vacuum plume. Thruster duty is driven by the
// commanded body torque and force at each nozzle, independent of rotation rate.
function plumes(parent,jets){
  const geo=new T.InstancedBufferGeometry(),p=[],indices=[]
  for(let i=0;i<24;i++){
    const z=(i/23)**1.44,j=i*4
    p.push(-1,-1,z,1,-1,z,1,1,z,-1,1,z)
    indices.push(j,j+1,j+2,j,j+2,j+3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setIndex(indices)
  const stream=()=>new T.InstancedBufferAttribute(new Float32Array(jets.length*4),4).setUsage(T.DynamicDrawUsage)
  const start=stream(),flow=stream()
  geo.setAttribute('source',start)
  geo.setAttribute('stream',flow)
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 source,stream;
      varying vec2 uvJet;
      varying vec3 intensity;
      void main(){
        float h=position.z;
        vec4 eye=modelViewMatrix*vec4(source.xyz+h*stream.xyz,1.);
        float side=length(cross(normalize(eye.xyz),normalize(mat3(modelViewMatrix)*stream.xyz)));
        float energy=stream.w*(.164+.836*side)*pow(1.-h,2.5)/(1.+3.*h);
        intensity=mix(vec3(1.,.844,.628),vec3(.356,.63,1.),smoothstep(.012,.305,h))
          *energy*smoothstep(.63,4.,-eye.z);
        uvJet=position.xy;
        eye.xy+=uvJet*(source.w*1.94+.277*h*length(stream.xyz));
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 uvJet;
      varying vec3 intensity;
      void main(){
        #include <logdepthbuf_fragment>
        float r2=dot(uvJet,uvJet);
        gl_FragColor=vec4(intensity*(exp(-6.94*r2)+.15*exp(-3.92*r2)),1.);
      }`
  }))
  mesh.frustumCulled=false
  mesh.visible=false
  parent.add(mesh)
  const reaction=V(),couple=V()
  return (t,burn,torque,field)=>{
    let count=0
    for(const jet of jets){
      const {type,tip,axis,r,reach}=jet
      let strength=field?0:-axis.dot(burn)
      if(type==='rcs'||type==='roll'){
        strength=type==='roll'?0:strength/.242
        if(torque){
          // A nozzle expels gas along its axis. The ship receives the opposite
          // torque. Normalise the available pitch/yaw and roll lever arms.
          reaction.copy(axis).negate()
          couple.crossVectors(tip,reaction)
          strength+=type==='roll'?couple.z*torque.z/4.2:(couple.x*torque.x+couple.y*torque.y)/7.74
        }
      }else if(type==='retro')strength/=.715
      if(strength<.008)continue
      const power=Math.min(1.32,Math.sqrt(strength)),length=reach*(.29+.71*power)
      start.setXYZW(count,tip.x,tip.y,tip.z,r)
      flow.setXYZW(count,axis.x*length,axis.y*length,axis.z*length,
        power*(.576+.036*Math.sin(72*t+3*tip.x+tip.z)))
      count++
    }
    mesh.visible=count>0
    geo.instanceCount=count
    if(count)flow.needsUpdate=start.needsUpdate=true
  }
}

import * as T from 'three'
import {kit,glow} from './hardware.js'
import {fieldLights,winding} from './field-light.js'
import {paint} from './canvas.js'
import {finish as skin,contactShadows} from './surfaces.js'
import {exhaust} from './transport.js'
const V=(...a)=>new T.Vector3(...a),pi=Math.PI

// Lofted, chamfered pressure vessels and separate outer plates. Stations
// specify longitudinal position, centre, half beam and half height in metres.
function shell(stations){
  const p=[],uv=[]
  function face(a,b,c,d){
    for(const v of [a,b,c,a,c,d])p.push(...v)
    uv.push(0,0,0,1,1,1,0,0,1,1,1,0)
  }
  let prev
  for(const [z,x,y,w,h,k=.64] of stations){
    const row=[[-k,1],[k,1],[1,.21],[.96,-.44],[.65,-1],[-.65,-1],[-.96,-.44],[-1,.21]]
      .map(([a,b])=>[x+w*a,y+h*b,z])
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      if(prev)face(prev[i],row[i],row[j],prev[j])
      else face([x,y,z],row[i],row[j],[x,y,z])
    }
    prev=row
  }
  const [z,x,y]=stations.at(-1)
  for(let i=0;i<8;i++)face([x,y,z],prev[(i+1)%8],prev[i],[x,y,z])
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

const ceramic=skin.tile.clone(),slate=skin.alloy.clone(),titanium=skin.nickel.clone()
ceramic.color.setHex(0xf1f3ee)
ceramic.roughness=.37
slate.color.setHex(0x818993)
slate.metalness=.65
titanium.roughness=.34
// Ceramic service panels. The darker lap joints also recess the surface
// under grazing sunlight. Micrometeoroid shields are less glossy than glass.
const plate=paint(768,(c,w)=>{
  let seed=77341
  const next=()=>((seed=seed*16807%2147483647)/2147483647)
  const pixels=c.createImageData(w,w)
  for(let i=0;i<pixels.data.length;i+=4){
    const n=225+next()*24
    pixels.data.set([n,n,n,255],i)
  }
  c.putImageData(pixels,0,0)
  for(const [x,y,a,b] of [[0,0,768,768],[28,28,712,712],[0,196,232,382],[536,355,239,173],[91,98,190,172]]){
    c.fillStyle='rgba(28,32,36,.055)'
    c.fillRect(x,y,a,b)
    c.lineWidth=x===28?1.8:4
    c.strokeStyle=x===28?'#a9aba8':'#4b5259'
    c.strokeRect(x,y,a,b)
    c.strokeStyle='#ffffff';c.lineWidth=1.7
    c.strokeRect(x+3,y+3,a-6,b-6)
    for(let k=11;k<a;k+=71)for(const j of [y+11,y+b-11]){
      c.fillStyle='#64666a'
      c.fillRect(x+k,j,6,6)
    }
  }
  c.fillStyle='#595e62'
  for(const x of [44,580]){
    for(let j=0;j<4;j++)c.fillRect(x,421+j*15,87,6)
    c.fillRect(x,504,25,12)
  }
  c.fillStyle='#9d3b19'
  c.fillRect(636,82,55,17)
  c.fillStyle='#61666a'
  for(let i=0;i<6;i++)c.fillRect(615,116+i*6,79*next()+10,2)
})
ceramic.map=plate
ceramic.bumpMap=plate.clone()
ceramic.bumpMap.colorSpace=T.NoColorSpace
ceramic.bumpScale=.009
ceramic.roughnessMap=ceramic.bumpMap
const copper=skin.burnt.clone()
copper.color.setHex(0xc07241)
const enamel=skin.stripe.clone()
enamel.color.setHex(0xdd4c18)
const glass=skin.glass.clone()
glass.color.setHex(0x1f3948)
glass.metalness=.47
glass.envMapIntensity=3.9
const stencil=paint(512,(c,w)=>{
  c.fillStyle='white'
  c.font='bold 198px Arial'
  c.fillText('07',2,248)
  c.font='600 49px Consolas,monospace'
  c.fillText('YX    /    S',11,318)
  for(let x=11;x<295;x+=10)c.fillRect(x,344,3+x%7,26)
  c.beginPath()
  c.moveTo(330,350);c.lineTo(381,93);c.lineTo(400,93);c.lineTo(387,350)
  c.moveTo(406,350);c.lineTo(422,93);c.lineTo(443,93);c.lineTo(462,350)
  c.fill()
})
const serial=new T.MeshStandardMaterial({map:stencil,color:0x161a1e,alphaTest:.42,roughness:.61})

export function starship(){
  const root=new T.Group()
  root.name='YX-07S'
  const {dark,graphite,alloy,nickel,rails}=skin
  const {add,cyl,ring,line,box,finish}=kit(root)
  const hull=(material,...stations)=>add(material,shell(stations))
  const jets=[],cores=[],markers=[]
  const light=new T.MeshBasicMaterial({color:0xceecff,toneMapped:false})
  const idle=new T.MeshBasicMaterial({color:0x6895ad,toneMapped:false})
  const throat=new T.MeshBasicMaterial({color:0x406a81,toneMapped:false})
  const rcs=(x,y,z,axis,r=.083)=>{
    const n=V(...axis).normalize(),p=V(x,y,z)
    const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),n)
    add(graphite,new T.CylinderGeometry(r*1.35,r*1.66,r*1.7,12).rotateX(pi/2).applyQuaternion(q),...p)
    p.addScaledVector(n,r*.89)
    add(nickel,new T.TorusGeometry(r,.013,5,16).applyQuaternion(q),...p)
    add(dark,new T.CircleGeometry(r,16).applyQuaternion(q),...p)
    jets.push({tip:p,axis:n,radius:r,reach:r*16,mode:'rcs'})
  }

  // Pressure keel, nose ablative shield and split ceramic cheeks.
  hull(graphite,[-7.95,0,-.13,.315,.142],[-5.4,0,.06,.895,.47],[-2.8,0,0,1.32,.68],
       [.85,0,0,1.73,.956],[3.83,0,0,1.57,.87],[5.14,0,0,1.08,.62])
  hull(slate,[-8.14,0,-.14,.31,.17],[-7.39,0,-.067,.56,.3])
  hull(ceramic,[-7.36,0,-.07,.57,.3],[-5.35,0,.07,1.07,.58],[-4.8,0,.1,1.16,.63])
  hull(ceramic,[-4.765,0,.1,1.15,.64],[-2.6,0,.07,1.55,.86],[-1.8,0,.05,1.62,.91])
  hull(ceramic,[-1.76,0,.05,1.62,.91],[.57,0,0,1.93,1.09],[1.12,0,0,1.89,1.05])
  hull(slate,[1.15,0,0,1.88,1.05],[3.69,0,0,1.64,.92],[5.24,0,0,1.11,.66])
  hull(dark,[-5.58,0,.53,.53,.077],[-3.46,0,.8,1,.57,.49],[-1.5,0,.897,1.01,.68,.56],[.88,0,.97,.77,.34])
  // Faceted canopy with a narrow structural hoop and dorsal fairing.
  hull(glass,[-5.26,0,.62,.482,.089],[-3.45,0,.928,.974,.482,.49],[-2.49,0,1.,1.003,.542,.525])
  hull(glass,[-2.43,0,1.,1.004,.552,.53],[-1.47,0,1.05,1.003,.58,.56],[-.82,0,1.05,.946,.51,.57])
  hull(ceramic,[-.78,0,1.08,1,.526,.59],[.22,0,1.06,.871,.46],[1.75,0,.944,.63,.236])
  hull(enamel,[1.77,0,.938,.62,.235],[2.01,0,.924,.61,.205])
  hull(graphite,[2.03,0,.903,.596,.208],[3.9,0,.78,.371,.104])
  for(let j=0;j<10;j++)box(slate,0,1.096-j*.021,2.14+j*.167,.74-.027*j,.065,.088,.009,.24)
  const coils=[]
  for(const side of [-1,1]){
    const s=side,x=2.77*s
    // Swept shoulder spars support a pair of independent field assemblies.
    hull(graphite,[-5.34,.94*s,.012,.083,.135],[-2.52,1.685*s,.023,.542,.359],
      [.1,2.51*s,.064,1.67,.47],[3.69,2.86*s,.04,2.11,.35],[4.65,2.52*s,0,1.32,.18])
    hull(ceramic,[-5.76,.91*s,.03,.095,.14],[-2.95,1.57*s,.08,.46,.34],
      [-1.62,2.04*s,.12,.76,.49])
    hull(ceramic,[-1.58,2.04*s,.12,.76,.49],[.07,2.57*s,.085,1.21,.535],
      [1.34,3.34*s,.045,1.24,.415])
    hull(slate,[.015,3.475*s,.04,.193,.227],[2.65,4.31*s,.06,.91,.264],
      [4.09,4.46*s,.04,.89,.185],[4.79,4.67*s,.02,.64,.103])
    hull(ceramic,[.25,3.545*s,.12,.17,.23],[2.18,4.215*s,.15,.859,.245],
      [3.36,4.36*s,.135,.913,.209])
    hull(enamel,[3.4,4.38*s,.134,.91,.205],[3.63,4.405*s,.122,.89,.195])
    for(let j=0;j<7;j++)box(graphite,4.32*s,.277-j*.008,3.76+j*.106,.86,.076,.052,0,.1)
    // Raked, double-skinned heat vanes. Exposed dark radiating faces and
    // narrow leading edges pick up very different light during a roll.
    hull(graphite,[.96,3.94*s,.32,.085,.06],[2.92,4.277*s,.98,.13,.847],
      [4.43,4.6*s,1.328,.099,1.239],[4.995,4.645*s,1.073,.06,.492])
    hull(ceramic,[1.02,3.965*s,.41,.102,.074],[3.05,4.333*s,1.542,.15,.451],
      [4.37,4.61*s,2.14,.123,.422],[4.71,4.65*s,1.853,.095,.338])
    hull(enamel,[3.925,4.544*s,2.005,.149,.386],[4.158,4.583*s,2.105,.145,.384])
    for(let j=0;j<5;j++)line(slate,.028,[4.25*s,.576+j*.116,2.67+j*.136],[4.5*s,.6+j*.211,4.474])
    box(titanium,4.775*s,.299,2.68,.216,.06,1.25,.015)
    box(light,4.786*s,.35,2.99,.109,.043,.45)
    const lamp=s<0?0xfb5538:0x92f9ce
    markers.push(glow(root,s*5.31,.09,4.19,.71,lamp,.76))
    box(new T.MeshBasicMaterial({color:lamp}),5.303*s,.069,4.176,.105,.095,.155)

    // Ceramic cowlings over the field windings, broken by inspection gaps.
    hull(graphite,[-3.61,x,0,.365,.225],[-1.96,x,.045,.655,.512],[.62,x,.06,.958,.934],
      [4.49,x,.01,1.16,1.11],[5.4,x,0,1.008,1.01])
    hull(ceramic,[-3.7,x,0,.424,.29],[-2.96,x,.03,.59,.481],[-.51,x,.09,.975,.897])
    hull(enamel,[-.485,x,.09,.975,.9],[-.24,x,.097,.994,.93])
    hull(ceramic,[-.21,x,.09,1.002,.94],[.71,x,.08,1.102,1.055],[1.81,x,.07,1.143,1.126])
    hull(ceramic,[1.866,x,.069,1.143,1.125],[3.39,x,.041,1.228,1.161])
    hull(slate,[3.424,x,.038,1.224,1.167],[3.772,x,.017,1.228,1.15])
    for(let j=0;j<3;j++){
      const z=3.94+j*.252
      cyl(graphite,x,0,z,1.158,.226,1.195,24)
      ring(j===0?copper:alloy,x,0,z,1.164,.055)
      if(j!==1)coils.push(winding(1.205,z,j-1,x))
    }
    for(let j=0;j<10;j++){
      const a=j*pi*.2
      const dx=Math.cos(a),dy=Math.sin(a)
      line(nickel,.039,[x+dx*1.174,dy*1.174,3.74],[x+dx*1.212,dy*1.212,4.65])
    }
    box(graphite,x,1.206,2.64,1.09,.044,1.23,.018)
    for(let j=0;j<9;j++)box(alloy,x,1.247,2.12+j*.128,.966,.043,.07,0,-.49)
    add(serial,new T.PlaneGeometry(1.01,1.02),x,1.182,1.044,-pi/2+.057)
    box(enamel,x-.481*s,1.178,1.165,.079,.038,.812,.005,-.048)
    for(let j=0;j<6;j++){
      const z=.07+j*.544
      line(titanium,.025,[x+s*.58,1.091+j*.015,z],[x+s*.58,1.109+j*.015,z+.396])
    }
    cyl(dark,x,0,-3.673,.241,.16,.246,20)
    ring(nickel,x,0,-3.754,.249,.034)
    jets.push({tip:V(x,0,-3.76),axis:V(0,0,-1),radius:.213,reach:4.53,mode:'retro'})

    // Recessed chamber and layered thrust-vectoring nozzle petals.
    cyl(alloy,x,0,4.74,1.172,.29,1.209,32)
    cyl(dark,x,0,4.914,.997,.125,.917,48)
    cyl(throat,x,0,4.991,.66,.02,.65,48)
    ring(light,x,0,5.015,.627,.023)
    ring(copper,x,0,5.021,.894,.046)
    for(let j=0;j<4;j++)ring(j===2?idle:slate,x,0,5.065+j*.226,.825-j*.034,.041,48)
    for(let j=0;j<24;j++){
      const a=2*pi*j/24
      const d=V(Math.cos(a),Math.sin(a),0)
      const pivot=V(x,0,5.49).addScaledVector(d,.973)
      const g=new T.BoxGeometry(.101,.23,1.206).rotateY(-.248).rotateZ(a)
      add(j%3===0?graphite:slate,g,...pivot)
      const joint=V(x,0,5.314).addScaledVector(d,1.079)
      add(j%4===0?copper:titanium,new T.BoxGeometry(.064,.073,.694).rotateY(-.242).rotateZ(a),...joint)
    }
    ring(nickel,x,0,6.065,.822,.035)
    ring(idle,x,0,6.056,.714,.036)
    for(let j=0;j<10;j++){
      const a=j*pi/5,dx=Math.cos(a),dy=Math.sin(a)
      add(alloy,new T.BoxGeometry(.142,.096,.107).rotateZ(a),x+dx*.82,dy*.82,6.092)
    }
    for(let j=0;j<3;j++)ring(idle,x,0,5.012,.16+j*.14,.011)
    cyl(graphite,x,0,5.05,.194,.137,.23,16)
    ring(nickel,x,0,5.13,.17,.023,24)
    jets.push({tip:V(x,0,6.104),axis:V(0,0,1),radius:.662,reach:12.3,mode:'main'})
    cores.push(glow(root,x,0,6.131,3.1,0x7dc3ff,.12))
    for(const dir of [1,-1]){
      rcs(.94*s,.39*dir,-5.04,[s,0,0])
      rcs(.66*s,.52*dir,-5.1,[0,dir,0])
      rcs(4.91*s,.26*dir,3.73,[0,dir,0])
      rcs(5.25*s,.084*dir,3.91,[s,0,0])
    }
    // Exposed heat-exchanger rails, inspection ports, and cable looms.
    for(let j=0;j<4;j++){
      const a=s*(1.028+.135*j)
      line(j===1?copper:nickel,.036,[a,1.028,1.14],[a,.918,3.99])
      line(slate,.049,[a,.92,3.96],[s*.75,.395,5.32])
    }
    for(let j=0;j<4;j++)box(slate,1.207*s,1.038-j*.028,1.4+j*.73,.58,.056,.105,.014)
    box(light,.743*s,.325,5.248,.376,.052,.042)
    box(enamel,.724*s,-.38,5.22,.279,.083,.14)
    box(nickel,1.746*s,.88,1.19,.157,.184,.714,.024)
  }
  // Central docking hardpoint and instrument housing between the bells.
  cyl(dark,0,0,5.26,.527,.25)
  cyl(alloy,0,0,5.393,.452,.055)
  ring(titanium,0,0,5.432,.371,.027)
  cyl(graphite,0,0,5.453,.305,.09,.331,12)
  for(let i=0;i<8;i++)cyl(nickel,.421*Math.cos(i*pi/4),.421*Math.sin(i*pi/4),5.43,.026,.019,.023,8)
  for(const s of [-1,1]){
    box(slate,s*.739,-.108,5.263,.368,.382,.105,.046)
    for(let j=0;j<4;j++)box(graphite,s*.74,-.206+j*.066,5.33,.305,.037,.046)
    for(let j=0;j<4;j++)line(alloy,.03,[s*(.376+.07*j),.881,3.954],[s*(.459+.088*j),.57,5.268])
    // Canopy coaming and the two nose sensor blisters.
    line(slate,.035,[s*.44,.71,-5.287],[s*.95,1.012,-3.44])
    line(titanium,.04,[s*.948,1.05,-3.46],[s*.952,1.213,-.86])
    line(slate,.039,[s*.531,1.55,-2.462],[s*1.013,1.15,-2.462])
    line(graphite,.038,[s*.53,1.55,-2.462],[0,1.557,-2.462])
    box(slate,s*.38,.472,-6.058,.174,.091,.608,.021,-.171)
  }
  box(light,0,.017,-8.149,.298,.051,.025)
  finish()
  // Volume occlusion is local to this hull. Shared installation and
  // transport materials must keep their own shader state.
  for(const child of root.children)if(child.isMesh&&child.material.isMeshStandardMaterial)
    child.material=child.material.clone()
  contactShadows(root)
  const plume=exhaust(root,jets)
  const spill=new T.PointLight(0x9bcfff,0,7)
  const lightCoils=fieldLights(root,spill,coils,1.12,[2.77,1.61,4.2])
  root.add(spill)
  const hot=new T.Color(0xebfaff),coast=V()
  root.animate=(t,burn,spin,cruising)=>{
    const field=lightCoils(t,burn,cruising)
    const drive=cruising?0:Math.max(0,-burn.z)
    const strength=Math.min(1,drive)
    throat.color.setHex(cruising?0x759bc3:0x2c465d).lerp(hot,strength)
    idle.color.setHex(0x577084).multiplyScalar(1+drive).lerp(field.tint,field.peak)
    for(const c of cores)c.material.opacity=.07+.78*strength+.36*field.peak
    for(const c of markers)c.material.opacity=.21+.77*Math.pow(Math.max(0,Math.cos(t*3.43)),22)
    if(!cruising){
      spill.position.set(0,.6,6.6)
      spill.intensity=drive*9
    }
    plume(t,cruising?coast:burn,spin)
  }
  return root
}

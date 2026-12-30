import { stationFrame,portalRadius } from './flight.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const PI=Math.PI, V=(...args)=>new T.Vector3(...args)
import { paint } from './canvas.js'
import { finish as insulation } from './surfaces.js'
let seed=37
const rand=()=>{seed=(seed*16807)%2147483647; return seed/2147483647}
const wear=paint(1024,(c,w)=>{
  const im=c.createImageData(w,w)
  for(let i=0;i<w*w*4;i+=4){
    const tone=204+rand()*50
    im.data[i]=tone; im.data[i+1]=tone; im.data[i+2]=tone; im.data[i+3]=255
  }
  c.putImageData(im,0,0)
  for(let i=0;i<3700;i++){
    c.fillStyle='rgba(22,25,29,'+(rand()*.083)+')'
    c.fillRect(rand()*w,rand()*w,rand()*6,rand()*38)
  }
  for(let i=0;i<1800;i++){
    c.strokeStyle='rgba(17,18,21,'+rand()*.25+')'; c.lineWidth=rand()*2
    const x=rand()*w, y=rand()*w
    c.beginPath(); c.moveTo(x,y); c.lineTo(x+rand()*7,y+rand()*17);c.stroke()
  }
  // Fitted thermal panels, lap seams, tie-downs and small access covers.
  for(let j=0;j<8;j++){
    let x=0
    while(x<w){
      const y=j*128,b=Math.min(w-x,64*(1+Math.floor(rand()*4)))
      c.fillStyle=rand()<.13?'rgba(27,24,20,.39)':'rgba(55,52,49,'+(rand()*.245)+')'
      c.fillRect(x,y,b,128)
      c.strokeStyle='#363432';c.lineWidth=2;c.strokeRect(x,y,b,128)
      c.strokeStyle='#faf6ee';c.lineWidth=1;c.strokeRect(x+2,y+2,b-4,124)
      c.fillStyle='#524e46'
      for(let k=7;k<b;k+=24)for(const h of [6,121])c.fillRect(x+k,y+h,1.8,2.3)
      if(rand()<.21){
        c.fillStyle='#655f58';c.fillRect(x+10,y+11,31,44)
        c.fillStyle='#b9b6af';c.fillRect(x+12,y+13,27,40)
        c.fillStyle='#565653'
        for(let k=0;k<5;k++)c.fillRect(x+15,y+21+k*5,21,2.8)
      }
      x+=b
    }
  }
})
const panelDepth=wear.clone()
panelDepth.colorSpace=T.NoColorSpace
function metal(color,metalness,roughness,extra={}){
  return new T.MeshStandardMaterial({color,metalness,roughness,map:wear,bumpMap:panelDepth,bumpScale:.038,roughnessMap:panelDepth,...extra})
}
const ivory=metal(0xe5dfd1,.19,.88), gray=metal(0xa5a197,.69,.76),
  pale=metal(0xbdbcb4,.37,.84), iron=metal(0x645e56,.72,.72), chrome=metal(0xb4b2a9,.86,.58),
  dark=metal(0x292924,.62,.78),black=metal(0x111215,.25,.89), orange=metal(0xaf4920,.35,.68),
  gold=metal(0xcb9659,.76,.63),
  foil=insulation.silver.clone(),kapton=insulation.foil.clone(),
  light=c=>new T.MeshBasicMaterial({color:c,toneMapped:false}),
  white=light(0xe8e2d7),blue=light(0xbdd2df),red=light(0xff401f)
foil.normalScale.setScalar(.36)
kapton.normalScale.setScalar(.46)
kapton.color.setHex(0xc68d43)
const glowTex=paint(128,(ctx,w)=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [x,a] of [[0,1],[.08,.88],[.17,.55],[.38,.19],[.6,.063],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,w,w)
})
export function glow(root,x,y,z,size,color,opacity=1){
  const mat=new T.SpriteMaterial({map:glowTex,color,opacity,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false})
  const s=new T.Sprite(mat)
  root.add(s); s.position.set(x,y,z);s.scale.setScalar(size)
  return s
}
// Static pieces are combined per material once, keeping the draw call count low.
export function kit(root){
  const pieces=new Map()
  function add(mat,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    if(g.index){const old=g;g=old.toNonIndexed();old.dispose()}
    if(!g.attributes.normal)g.computeVertexNormals()
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)))
    g.translate(x,y,z)
    if(mat.map===wear||mat===foil||mat===kapton){
      const a=g.attributes.position, n=g.attributes.normal, u=[]
      for(let i=0;i<a.count;i++){
        const nx=Math.abs(n.getX(i)), ny=Math.abs(n.getY(i)), nz=Math.abs(n.getZ(i))
        const s=mat.map===wear?.039:.145
        u.push((nx>ny&&nx>nz?a.getY(i):a.getX(i))*s,(nz>nx&&nz>ny?a.getY(i):a.getZ(i))*s)
      }
      g.setAttribute('uv',new T.Float32BufferAttribute(u,2))
    }
    if(!pieces.has(mat))pieces.set(mat,[])
    pieces.get(mat).push(g)
  }
  function box(mat,x,y,z,w,h,d,b=0,rx=0,ry=0,rz=0){
    add(mat,b?new RoundedBoxGeometry(w,h,d,1,b):new T.BoxGeometry(w,h,d),x,y,z,rx,ry,rz)
  }
  function cyl(mat,x,y,z,r,d,r2=r,sides=32,rx=PI/2,rz=0){
    add(mat,new T.CylinderGeometry(r,r2,d,sides),x,y,z,rx,0,rz)
  }
  function ring(mat,x,y,z,r,t,sides=48,rx=0,ry=0){
    add(mat,new T.TorusGeometry(r,t,8,sides),x,y,z,rx,ry)
  }
  function line(mat,r,a,b,n=8){
    const start=V(...a),end=V(...b),mid=start.clone().lerp(end,.5)
    const g=new T.CylinderGeometry(r,r,start.distanceTo(end),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),end.sub(start).normalize()))
    add(mat,g,...mid)
  }
  function finish(){
    for(const [m,arr] of pieces){
      const geo=mergeGeometries(arr)
      geo.userData.partSizes=arr.map(g=>g.attributes.position.count)
      const mesh=new T.Mesh(geo,m)
      mesh.castShadow=mesh.receiveShadow=!m.isMeshBasicMaterial
      root.add(mesh)
      arr.forEach(g=>g.dispose())
    }
    pieces.clear()
  }
  return {box,cyl,line,ring,finish,add}
}
const cells=paint(512,(c,w)=>{
  c.fillStyle='#bc9d67';c.fillRect(0,0,w,w)
  for(let i=0;i<8;i++)for(let j=0;j<18;j++){
    c.fillStyle=['#1c3557','#1a3055','#243c5e','#1d3558'][Math.floor(rand()*4)]
    c.fillRect(i*64+1,j*w/18+.6,62,w/18-1.2)
    c.fillStyle='rgba(192,222,255,.21)'
    for(let k=1;k<6;k++)c.fillRect(i*64+k*10.66,j*w/18+.6,.71,w/18-1.2)
  }
})
const cellMat=new T.MeshPhysicalMaterial({map:cells,roughness:.29,metalness:.31,clearcoat:.85,clearcoatRoughness:.12})
export function makeStation(){
  const root=new T.Group()
  root.name='station'
  const {box,cyl,line,ring,finish}=kit(root)
  const beacons=[]
  // Docking axis, handrails and capture beacons. Origin is just ahead of the port.
  const z=-86
  cyl(dark,0,0,z,14,65,14,16)
  for(let i=0;i<5;i++){
    const depth=z-29+i*14
    cyl(i===3?gold:ivory,0,0,depth,15,11.5,15,16)
    ring(gray,0,0,depth+5.7,15,.65)
  }
  cyl(gray,0,0,-49,9,11,14,16)
  cyl(iron,0,0,-32,7.6,30)
  for(let i=0;i<3;i++){
    cyl(ivory,0,0,-39+i*7,8.15,6.4,8.15,20)
    ring(gray,0,0,-36+i*7,8.23,.3)
  }
  cyl(dark,0,0,-13,9.5,8,8,32)
  ring(chrome,0,0,-9,9.5,.64)
  ring(blue,0,0,-8.69,8.47,.164)
  cyl(black,0,0,-9,6.81,1.2)
  ring(gray,0,0,-8.399,5.47,.62)
  cyl(gray,0,0,-8.339,4.71,.32)
  ring(orange,0,0,-8.06,4.24,.26)
  cyl(iron,0,0,-8,3.85,.24,3.85,24)
  cyl(gray,0,0,-7.84,3.56,.22,3.56,24)
  ring(chrome,0,0,-7.77,3.46,.099)
  for(const s of [-1,1]){
    box(pale,s*1.39,0,-7.685,2.69,3.8,.18,.068)
    box(dark,s*1.59,.21,-7.565,.99,.4,.1,.039)
    for(let i=0;i<5;i++)box(i===2?orange:iron,s*1.2,-1-.1*i,-7.581,1.45,.056,.11)
    line(gold,.087,[s*.418,-.69,-7.307],[s*.418,.79,-7.307])
    for(const d of [-1,1])box(dark,s*.418,d*.768,-7.487,.34,.161,.451,.032)
    for(let j=0;j<2;j++)box(chrome,s*2.705,-.96+j*1.89,-7.529,.62,.28,.272,.056)
  }
  for(let i=0;i<12;i++){
    const r=i*PI/6,x=Math.cos(r),y=Math.sin(r)
    box(pale,x*8.04,y*8.04,-9.12,2.46,1.4,3.47,.21,0,0,r)
    box(blue,x*8.04,y*8.04,-7.29,1.48,.41,.31,0,0,0,r)
    cyl(iron,x*5.01,y*5.01,-7.83,.283,.461,.312,8)
    cyl(chrome,x*5.01,y*5.01,-7.57,.166,.18,.156,6)
    box(black,x*6.24,y*6.24,-8.38,.52,.9,.79,.03,0,0,r)
    box(i%3===0?white:gray,x*6.24,y*6.24,-7.93,.28,.64,.088,0,0,0,r)
    const a=r+PI/12
    box(iron,Math.cos(a)*9.19,Math.sin(a)*9.19,-8.59,1.31,2.23,.79,.11,0,0,a)
    for(let j=-1;j<=1;j++)box(gray,Math.cos(a)*9.19-j*.47*Math.sin(a),Math.sin(a)*9.19+j*.47*Math.cos(a),-8.04,.89,.22,.44,.046,0,0,a)
    if(i%3===0){
      line(chrome,.23,[x*8.5,y*8.5,-9],[x*10.9,y*10.9,-4])
      beacons.push(glow(root,x*10.9,y*10.9,-4,5,0x53f9ff,2))
    }
  }

  // The pressurised access spine connects the docking pier to the rotating city.
  for(let i=0;i<9;i++){
    const zz=-133-i*34
    cyl(i%3?gray:iron,0,0,zz,15.6,35,15.6,24)
    cyl(i%3?ivory:gold,0,0,zz,16.5,26,16.5,24)
    ring(chrome,0,0,zz+13,16.5,.9)
    for(let j=0;j<8;j++){
      const a=PI*j/4
      const p=(b,h)=>[18*Math.cos(b),18*Math.sin(b),h]
      line(gray,1.13,p(a,zz+17),p(a,zz-17))
      line(iron,.83,p(a,zz+16),p(a+PI/4,zz-16))
    }
  }
  for(const s of [-1,1]){
    for(const j of [-1,1])for(const k of [-1,1])
      line(pale,1.07,[11*s,j*3.8,z+k*3.8],[s*143,j*3.8,z+k*3.8])
    for(let i=0;i<16;i++){
      const start=s*(12+i*8)
      line(gray,.73,[start,(i%2?1:-1)*3.9,z+3.8],[start+s*8,(i%2?-1:1)*3.9,z+3.8])
      box(chrome,start,0,z,1,8.6,8.6)
    }
    cyl(white,s*142,0,z,1.32,5,1.32,10,0,PI/2)
    beacons.push(glow(root,s*143,0,z,15,0xff572d,2.3))
    for(let i=0;i<2;i++){
      const x=s*(72+i*26)
      box(ivory,x,0,z,11,12,12,1)
      box(iron,x,0,z+5.98,8,8,.7,.11)
      for(let j=0;j<5;j++)box(gray,x,3-j*1.5,z+6.48,7.5,.61,.51)
      for(const side of [-1,1]){
        const a=.21
        line(gold,.73,[x,0,z],[x,side*53,z+side*61*Math.sin(a)])
        for(const j of [-1,1]){
          const xx=x+j*5.99
          box(gold,xx,side*30,z+side*30*Math.sin(a),11.32,43,.69,0,a)
          box(cellMat,xx,side*30,z+side*30*Math.sin(a),10.51,42.4,.95,0,a)
          for(let r=0;r<5;r++)
            box(chrome,xx,side*(9.6+r*10.26),z+side*(9.6+r*12.22)*Math.sin(a),11.34,.445,1.14,0,a)
        }
      }
    }
    for(let side of [-1,1]){
      box(gray,53*s,side*15,z,8.1,22.54,7,.32)
      for(let k=0;k<6;k++)box(pale,53*s,side*(7+k*3.21),z+3.45,8.7,2.74,.84)
    }
    cyl(ivory,0,s*32,z-22,6.5,49,6.5,16,0)
    cyl(gray,0,s*60,z-22,4,9,4,12,0)
    line(chrome,.48,[0,s*58,z-22],[0,s*75,z-22])
    line(chrome,.34,[0,s*68,z-22],[s*16,s*68,z-22])
    box(red,0,s*75,z-22,1,1.8,1)
    beacons.push(glow(root,0,s*75,z-22,12,0xff3412))
  }
  finish()
  const apron=new T.Group()
  apron.rotation.z=-.213
  apron.add(...root.children.slice())
  root.add(apron)
  const city=makeHabitat()
  root.add(city)
  root.animate=t=>{
    beacons.forEach((b,i)=>b.material.opacity=i<4?1.75:.6+Math.pow(Math.max(0,Math.sin(t*3.4)),10)*2.5)
    city.animate(t)
  }
  return root
}


// Large assemblies repeat one engineered sector on a bearing. Hardware is
// instanced per material, including individual hull plates and window strips.
function sectors(parent,count,build,axis='y',phase=0){
  const sample=new T.Group()
  const tools=kit(sample)
  build(tools);tools.finish()
  const turn=new T.Matrix4()
  for(const piece of sample.children){
    const mesh=new T.InstancedMesh(piece.geometry,piece.material,count)
    for(let i=0;i<count;i++){
      const a=i*PI*2/count+phase
      axis==='y'?turn.makeRotationY(a):turn.makeRotationZ(a)
      mesh.setMatrixAt(i,turn)
    }
    mesh.receiveShadow=piece.receiveShadow
    mesh.castShadow=piece.castShadow
    if(piece.material.isMeshStandardMaterial){
      for(let i=0;i<count;i++){
        const v=.68+.32*rand()
        mesh.setColorAt(i,new T.Color(v,v*(.98+.04*rand()),v*(.945+.07*rand())))
      }
    }
    parent.add(mesh)
  }
}
const lamps=light(0xffce89),ice=light(0xd3e5ef)
const ribbon=paint(1024,(c,n)=>{
  c.fillStyle='#000';c.fillRect(0,0,n,n)
  for(let k=0;k<5;k++){
    for(let j=0;j<48;j++){
      if(rand()<.48||j%12>=9)continue
      const value=rand()
      c.fillStyle=value<.14?'#b7c5c8':value<.52?'#e69b53':value<.63?'#fff1cc':'#6d553e'
      c.fillRect(j*21.33,k*205+45,rand()*6+6,rand()*22+48)
    }
  }
})
ribbon.repeat.set(18,1)
const windows=new T.MeshStandardMaterial({color:0x0e1113,roughness:.32,metalness:.64,emissiveMap:ribbon,emissive:0xfff2e4,emissiveIntensity:2.05,side:T.DoubleSide})
const vent=metal(0x343433,.65,.69)

function makeHabitat(){
  const hub=new T.Group()
  hub.name='Tianshu'
  hub.position.z=-stationFrame.depth
  hub.rotation.set(stationFrame.tilt,0,stationFrame.roll,'ZXY')
  const {cyl,ring,box,line,finish}=kit(hub)
  function drum(m,y,r,h,r2=r){cyl(m,0,y,0,r,h,r2,56,0)}
  function flange(m,y,r,d){ring(m,0,y,0,r,d,80,PI/2)}
  // Non-rotating axial transfer tunnel. The two bearing stacks turn independently.
  drum(iron,0,28,391)
  for(const [y,len,r,m] of [[-169,42,34,foil],[-124,39,35,pale],[-88,19,37,gray],
      [-13,33,41,ivory],[89,26,38,kapton],[132,56,33,gray],[177,27,32,foil]]){
    drum(m,y,r,len)
    for(const s of [-1,1])flange(chrome,y+s*len/2,r,1.1)
  }
  for(const y of [41,-60]){
    drum(iron,y,51,49)
    drum(dark,y,65,30)
    for(const s of [-1,1]){
      drum(gray,y+s*15,67,5)
      drum(foil,y+s*20.5,58,5.5)
      flange(chrome,y+s*10,66,1.1)
      flange(gold,y+s*24,51,1.6)
    }
  }
  // Communications deck and radiators. Dish supports and coax masts break up
  // the profile at distances where individual pressure panels are subpixel.
  for(let j=0;j<12;j++){
    const a=j*PI/6,cs=Math.cos(a),sn=Math.sin(a)
    const p=(r,h)=>[r*cs,h,r*sn]
    const height=193+rand()*34
    for(const s of [-1,1]){
      const length=42+rand()*55
      const y=s*(99+length/2)
      cyl(j%3===0?foil:pale,...p(39,y),6.2,length,6.2,12,0)
      for(const h of [s*102,s*(96+length)])cyl(gray,...p(39,h),6.65,2,6.65,12,0)
      line(chrome,1,p(47,s*101),p(47,height*s))
      line(gray,.66,p(47,height*s),p(22,209*s))
    }
    if(j%3===1){
      line(gray,1.32,p(32,166),p(76,166))
      cyl(pale,...p(75,181),13.1,6.3,3,32,0)
      cyl(gray,...p(75,177),4,19,3.4,12,0)
      for(let k=0;k<3;k++){
        const b=k*PI*2/3
        line(iron,.31,[75*cs+Math.cos(b)*13,184,75*sn+Math.sin(b)*13],p(75,195))
      }
      cyl(iron,...p(75,195),1.3,4,1.2,12,0)
    }
  }
  for(const s of [-1,1]){
    drum(gray,203*s,21,35)
    drum(foil,219*s,17,28)
    drum(iron,245*s,11,34)
    drum(pale,268*s,8,22)
    for(let j=0;j<4;j++){
      const a=j*PI/2,cs=Math.cos(a),sn=Math.sin(a)
      const p=(r,h)=>[r*cs,h*s,r*sn]
      line(pale,1.12,p(25,201),p(11,256))
      line(chrome,.74,p(8,271),p(2,319))
      line(iron,1,p(12,218),p(26,228))
      cyl(j%2?kapton:foil,...p(24,220),4.3,21,4.3,14,0)
      for(let i=0;i<4;i++)line(gray,.42,p(11,247+i*9),p(10,258+i*9))
    }
    line(gray,.81,[0,276*s,0],[0,336*s,0])
    line(chrome,.48,[-26,302*s,0],[26,302*s,0])
    box(red,0,336*s,0,1.5,1.8,1.5)
    glow(hub,0,337*s,0,12,0xff5522,.82)
  }
  // The power wings share a fixed truss rather than turning with the habitat.
  for(const s of [-1,1]){
    const y=225
    for(const a of [-1,1])for(const b of [-1,1])
      line(gray,.83,[0,y+5*a,b*5],[s*205,y+5*a,b*5])
    for(let i=0;i<18;i++){
      const x=s*(17+i*10.3)
      for(const z of [-5,5])line(foil,.59,[x,y+z,z],[x+10.3*s,y-z,z])
      line(pale,.55,[x,y+5,-5],[x,y+5,5])
      if(i%4===0)box(foil,x,y,0,7,13,12)
    }
    for(let j=0;j<3;j++){
      const x=s*(101+j*45)
      box(iron,x,y,0,12,14,12,.6)
      cyl(foil,x,y,0,7.6,18,7.6,12,PI/2)
      for(const sign of [-1,1]){
        const dy=sign*43
        line(gold,.8,[x,y,1],[x,y+sign*79,1])
        for(const d of [-1,1]){
          const xx=x+d*9.38
          box(gold,xx,y+dy,0,17.6,68,.42)
          box(cellMat,xx,y+dy,0,16.96,67.73,.58)
          for(let k=-3;k<=3;k++)box(gray,xx,y+dy+9.65*k,0,17.5,.38,.73)
        }
      }
    }
    // Heat-rejection panels and service booms below the lower wheel.
    for(let j=0;j<2;j++){
      const x=s*(60+j*42)
      line(gray,1.06,[0,-181,0],[x+s*19,-181,0])
      line(iron,.83,[x,-181,0],[x,-243,0])
      for(let k=0;k<8;k++)box(j?gray:pale,x,-186-k*7,0,37.5,6.5,.84,0,0,.22*s)
    }
  }
  finish()
  const bearings=[wheel(333,41,72),wheel(254,-60,56)]
  hub.add(...bearings)
  hub.animate=t=>{
    bearings[0].rotation.y=t*.018
    bearings[1].rotation.y=-t*.022+.24
  }
  return hub
}

function wheel(r,h,count){
  const rotor=new T.Group(),k=kit(rotor)
  rotor.position.y=h
  const torus=(m,rd,y,w)=>k.ring(m,0,y,0,rd,w,176,PI/2)
  const band=(m,rd,y,height)=>k.add(m,new T.CylinderGeometry(rd,rd,height,240,1,true),0,y,0)
  torus(iron,r,0,15.6)
  torus(iron,r-36,0,3.67)
  torus(chrome,r-40,0,1)
  band(windows,r+16.2,0,12)
  band(windows,r-16.3,0,7)
  for(let s of [-1,1]){
    torus(gray,r+16,6.5*s,1.1)
    torus(iron,r-15,8*s,2.1)
    torus(chrome,r+7,14*s,1.5)
    torus(gold,r-9,14*s,.8)
    torus(iron,r-27,3*s,1.3)
  }
  k.finish()
  const span=r*PI*2/count
  sectors(rotor,count,({box,line})=>{
    for(const s of [-1,1]){
      box(gray,r+1,10.1*s,0,30,6.9,span*.983)
      box(pale,r+15.6,9.43*s,0,3.7,5.3,span*.963)
      box(foil,r-13.6,9.2*s,0,5.1,6.6,span*.961)
      box(iron,r+3,13.68*s,0,13,.8,span*.99)
      for(let i=-1;i<=1;i++){
        const z=span*i*.32
        box(i===-1?gray:ivory,r+3,14.2*s,z,11.2,1.2,span*.307)
        box(vent,r-6,14*s,z,4,.78,span*.257)
      }
      line(iron,.67,[r-14,s*7,-span*.45],[r-36,0,span*.5])
      line(gray,.64,[r-14,s*7,span*.45],[r-36,0,span*.5])
    }
    box(iron,r+16.9,0,-span*.447,1.72,22,1.62)
    box(foil,r-36,0,0,8,8,span*.41)
    line(chrome,.61,[r-20,-7,0],[r-20,7,0])
  })
  // Offset exterior service pods; the large decks don't repeat every sector.
  for(let j=0;j<count;j++){
    if(rand()>.51)continue
    const a=2*PI*(j+.25)/count,cs=Math.cos(a),sn=-Math.sin(a)
    const s=rand()<.5?1:-1
    const depth=2+rand()*4
    k.box(j%4?gray:foil,(r+7)*cs,s*(15+depth/2),(r+7)*sn,13,depth,18,0,0,a)
    k.box(j%3?vent:pale,(r+7)*cs,s*(15.1+depth),(r+7)*sn,10,.38,14,0,0,a)
    if(j%5===0){
      k.line(chrome,.48,[(r+6)*cs,17*s,(r+6)*sn],[(r+6)*cs,31*s,(r+6)*sn])
      k.box(lamps,(r+6)*cs,31*s,(r+6)*sn,1.6,.8,1.4)
    }
  }
  k.finish()
  sectors(rotor,8,({box,cyl,line})=>{
    line(iron,6.2,[46,0,0],[r-12,0,0],16)
    box(gray,r-1,0,0,60,39,21,.48)
    box(iron,r+20,0,0,17,33,23)
    box(foil,r+28,0,0,5,26,18)
    for(let i=-2;i<=2;i++)box(i===1?lamps:vent,r+30.7,i*3.8,0,.65,.74,11)
    for(const s of [-1,1]){
      box(pale,r+6,s*20.7,0,32,4.2,18)
      box(foil,r-11,s*18,0,9,7,15)
      box(chrome,r+14,0,s*11.4,18,29,1.2)
      for(let b of [-1,1]){
        line(gray,1.1,[55,s*8,b*9],[r-13,s*8,b*9])
        line(chrome,.56,[52,s*9,b*10.5],[r-13,s*9,b*10.5])
      }
      for(let j=0;j<14;j++){
        const dx=(r-80)/14
        line(pale,.61,[56+dx*j,8*s,9*s],[56+dx*(j+1),8*s,-9*s],5)
        line(gray,.52,[56+dx*j,-8,9*s],[56+dx*(j+1),8,9*s],5)
      }
      for(const j of [88,r*.6,r-52]){
        box(iron,j,0,0,14,18,21)
        box(foil,j,s*9,0,12,4.5,20)
        box(pale,j,s*11.5,0,9,.65,17)
      }
    }
    cyl(iron,r-29,0,0,6.1,45,6.1,14,0)
    cyl(foil,r-29,23,0,6.6,8,6.6,14,0)
    box(ice,r-29,27,0,1.8,.8,1.8)
  })
  for(let j=0;j<8;j++){
    const a=j*PI/4,p=r+31.1
    glow(rotor,p*Math.cos(a),3.8,p*Math.sin(a),10,0xffbd85,.65)
  }
  return rotor
}

export function makeGate(){
  const root=new T.Group(),lamps=[]
  root.name='Transit'
  const k=kit(root),r=portalRadius
  const core=new T.MeshBasicMaterial({color:0x87949a,toneMapped:false})
  const coil=metal(0xc98b56,.81,.57)
  // Circumferential coolant headers and separated sets of superconducting coils.
  k.ring(dark,0,0,0,r+8.8,8.18,192)
  k.ring(core,0,0,0,r-.28,.34,192)
  for(const s of [-1,1]){
    k.ring(iron,0,0,5.5*s,r+3.2,2.9,192)
    k.ring(chrome,0,0,5.9*s,r+.56,.69,192)
    k.ring(foil,0,0,8*s,r+7,2.24,192)
    k.ring(gray,0,0,8*s,r+15.6,1.94,192)
    k.ring(iron,0,0,2.1*s,r+25.5,1.18,192)
    k.ring(gray,0,0,2.1*s,r+28,.46,192)
    k.ring(chrome,0,0,9.5*s,r+17.1,.56,192)
    for(let i=0;i<4;i++)k.ring(coil,0,0,10.1*s,r+9.1+i*1.12,.54,192)
  }
  k.finish()
  // A continuous web of radial braces sits behind the segmented shielding.
  sectors(root,96,({line,box})=>{
    box(iron,r+12,0,0,12,7.94,16)
    for(const s of [-1,1]){
      line(gray,.37,[r+16,-4,s*7],[r+25.5,4.5,s*2],6)
      line(chrome,.21,[r+17,4,s*8],[r+25.5,4.5,s*2],6)
      box(pale,r+3,0,s*8.1,4.4,7.22,1.2)
      box(vent,r+3,0,s*8.84,2.9,5.66,.33)
      box(gray,r+2.62,0,s*9.13,.6,6.34,.46)
      box(iron,r+11.2,3.9,s*10.65,11,.61,1.44)
    }
    box(iron,r+25.5,0,0,2.55,.76,6.6)
    box(gray,r+.35,0,0,1.62,7.26,8)
  },'z')
  sectors(root,24,({box,cyl,line})=>{
    for(const s of [-1,1]){
      box(iron,r+10,0,s*11.38,15.4,7.3,3.13)
      box(foil,r+8,0,s*13.22,8.2,6.74,1.32)
      box(vent,r+8,0,s*13.96,6.2,4.24,.43)
      box(core,r+5.6,0,s*14.23,.59,2.7,.32)
      for(let j of [-1,1]){
        line(chrome,.42,[r+1.7,j*4.2,s*7.45],[r+5,j*4.2,s*13.25])
        line(iron,.68,[r+5,j*4.2,s*13.25],[r+17,j*4.2,s*13.25])
        line(gray,.68,[r+17,j*4.2,s*13.25],[r+23,j*4.2,s*3.2])
      }
      cyl(iron,r+15,0,s*13.1,2.46,2.1,2.46,16)
      cyl(gray,r+15,0,s*14.29,2.23,.48,2.23,16)
      cyl(black,r+15,0,s*14.58,1.42,.17,1.42,12)
    }
  },'z',PI/24)
  // Independent pump skids, insulated accumulators and radiator louvres.
  // Each service arc has a different extent and a clear grid of pipework.
  for(const [index,len] of [[0,2],[4,3],[8,1],[11,3],[15,2],[19,1],[21,2]]){
    const a=index*PI/12,cs=Math.cos(a),sn=Math.sin(a)
    const p=(x,y,z)=>[(r+x)*cs-y*sn,(r+x)*sn+y*cs,z]
    const box=(m,x,y,z,w,h,d)=>k.box(m,...p(x,y,z),w,h,d,0,0,0,a)
    const width=len*8.4
    box(iron,20,0,0,9,width+1.8,16)
    box(gray,26,0,0,8,width,12)
    for(let s of [-1,1]){
      box(foil,20,0,s*10,12,width,4)
      box(gray,16,0,s*13,16,width+1,1.36)
      for(let i=0;i<len;i++){
        const off=8.4*i-width/2+4.2
        box(i===0?kapton:pale,16,off,s*14.42,14,7.9,2.1)
        box(vent,15,off,s*15.71,9,7,.7)
        for(let j=0;j<7;j++)box(gray,15,off-2.8+j*.91,s*16.28,8.2,.39,.56)
        k.cyl(foil,...p(25,off,s*10),2.85,11.3,2.85,12)
        k.cyl(iron,...p(25,off,s*15.75),2.23,.87,2.23,12)
      }
      k.line(gray,.38,p(24,-width*.58,13*s),p(24,width*.58,13*s))
      k.line(iron,.63,p(8,-width*.55,12*s),p(8,width*.55,12*s))
      k.line(chrome,.37,p(8,-width*.55,12*s),p(22,-width*.55,15*s))
      // Bundle the feed lines around the ends of each removable service rack.
      for(let j=0;j<3;j++){
        const d=width*.5+j*.77
        const path=[p(11,d+8,s*10),p(11,d+3,s*12.1),p(13,d+1.6,s*14.7),
          p(22,d+1.6,s*14.5),p(28,d+1,s*10),p(29,d-1,s*5)]
        const route=new T.CatmullRomCurve3(path.map(v=>V(...v)))
        k.add(j===0?coil:j===1?gray:dark,new T.TubeGeometry(route,20,.31,6,false))
      }
    }
    if(len===2){
      for(const s of [-1,1]){
        k.cyl(foil,...p(32,4*s,0),3.04,14,3.04,16)
        for(const z of [-1,1]){
          k.add(gray,new T.SphereGeometry(2.87,12,8),...p(32,4*s,z*6.96))
          k.cyl(iron,...p(32,4*s,z*4.2),3.22,.75,3.22,16)
        }
      }
    }else if(len===3){
      box(vent,30,0,0,3,width,6)
      for(let j=-1;j<=1;j++)k.line(chrome,.29,p(31,3*j,0),p(j?36:39,j*2,0))
      box(red,39,0,0,.62,1.13,1.05)
      glow(root,...p(39.6,0,0),6.8,0xff5826,.66)
    }
  }
  k.finish()
  for(let i=0;i<24;i++){
    const a=(i+.5)*PI/12
    for(const s of [-1,1])lamps.push(glow(root,Math.cos(a)*(r+5.6),Math.sin(a)*(r+5.6),s*14.56,8.1,0xb4dcff))
  }
  root.animate=(t,charge)=>{
    lamps.forEach((l,i)=>l.material.opacity=.4+charge*(.74+.6*Math.cos((i>>1)*PI/6-t*2.15)))
    core.color.setRGB(.37+.51*charge,.49+.51*charge,.6+.4*charge)
  }
  return root
}

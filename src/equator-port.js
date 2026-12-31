import * as T from 'three'

const pi=Math.PI,tau=2*pi,both=[-1,1]
const steel=0x717d81,dark=0x303e44,cream=0xd6d2c2,blue=0x144461,glass=0x193644
const amber=0xd68d29,safety=0xc94f26,light=0xffcd83,led=0xc8efff,red=0xff4e24
const cargo=[0x2f647a,0x9f472e,0x727971,0xbb7934,0x306967,0xa5abb0]
const V=(...v)=>new T.Vector3(...v)
const up=V(0,1,0)

// Box, round, foliage and light batches share buffers across whole piers.
// The two moving trucks share the same master assembly.
function palmFronds(){
  const canvas=document.createElement('canvas')
  canvas.width=128;canvas.height=256
  const c=canvas.getContext('2d')
  c.fillStyle='#dfdecb';c.fillRect(62,0,4,256)
  for(let j=0;j<31;j++)for(const s of both){
    const y=245-7*j,bend=39-12*Math.cos(j)
    const x=s*(16+42*Math.sin(j*.109))
    c.beginPath();c.moveTo(64,y+6)
    c.lineTo(64+.52*x,y-9)
    c.lineTo(64+x,y-bend)
    c.lineTo(64+.47*x,y-15);c.lineTo(64,y-3)
    c.fillStyle=j%3===0?'#efefdb':j%2?'#c3bbb2':'#ffffff';c.fill()
  }
  const leaf=new T.CanvasTexture(canvas)
  leaf.colorSpace=T.SRGBColorSpace
  const material=new T.MeshStandardMaterial({map:leaf,alphaTest:.32,side:T.DoubleSide,roughness:.9})
  const shape=new T.PlaneGeometry(2,2,2,8)
  const attr=shape.attributes.position
  for(let i=0;i<attr.count;i++){
    const u=attr.getX(i),v=attr.getY(i)
    attr.setXYZ(i,u,.9-v*v-.42*Math.abs(u),v)
  }
  shape.computeVertexNormals()
  return {shape,material}
}

function yard(parent,detail){
  const batches=new Map(),q=new T.Quaternion(),m=new T.Matrix4(),e=new T.Euler()
  const color=new T.Color(),p=V(),scale=V(),dir=V()
  function place(kind,x,y,z,w,h,d,tone){
    if(!batches.has(kind))batches.set(kind,{poses:[],colors:[],sizes:[]})
    const {poses,colors,sizes}=batches.get(kind)
    if(detail)sizes.push(Math.hypot(w,h,d))
    m.compose(p.set(x,y,z),q,scale.set(w,h,d)).toArray(poses,poses.length)
    color.setHex(tone).toArray(colors,colors.length)
  }
  function box(x,y,z,w,h,d,tone,ry=0,rx=0,rz=0){
    q.setFromEuler(e.set(rx,ry,rz,'YXZ'))
    place(tone===light||tone===led||tone===red?'lamp':'box',x,y,z,w,h,d,tone)
  }
  function beam(x,y,z,a,b,c,r,tone){
    dir.set(a-x,b-y,c-z)
    const len=dir.length()
    q.setFromUnitVectors(up,dir.normalize())
    place('round',(x+a)*.5,(y+b)*.5,(z+c)*.5,r,len,r,tone)
  }
  function crown(x,y,z,w,h,d,tone,angle,tilt){
    q.setFromEuler(e.set(tilt,angle,0,'YXZ'))
    place('crown',x,y,z,w,h,d,tone)
  }
  function build(){
    const paint=new T.MeshStandardMaterial({metalness:.22,roughness:.74})
    for(const [kind,{poses,colors,sizes}] of batches){
      const lamp=kind==='lamp'
      const palm=kind==='crown'?palmFronds():null
      const mat=lamp?new T.MeshBasicMaterial({toneMapped:false}):palm?.material??paint
      const geo=kind==='round'?new T.CylinderGeometry(1,1,1,12):
        palm?.shape??new T.BoxGeometry()
      const mesh=new T.InstancedMesh(geo,mat,poses.length/16)
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors.length),3)
      if(detail){
        // Largest first. Shrinking the draw count avoids rebuilding any
        // buffers or material batches as the viewing distance changes.
        const order=sizes.map((_,i)=>i).sort((a,b)=>sizes[b]-sizes[a])
        for(let i=0;i<order.length;i++){
          const j=order[i]
          mesh.setMatrixAt(i,m.fromArray(poses,16*j))
          mesh.setColorAt(i,color.fromArray(colors,3*j))
        }
        const extent=Float32Array.from(order,i=>sizes[i])
        detail.push(minimum=>{
          // A direct jump to the base can beat the preparation queue.
          // Cache the full bounds before clipping the instance range.
          if(minimum>0&&!mesh.boundingSphere)mesh.computeBoundingSphere()
          let a=0,b=extent.length
          while(a<b){
            const mid=(a+b)>>1
            if(extent[mid]>=minimum)a=mid+1
            else b=mid
          }
          mesh.count=a
          mesh.visible=a>0
        })
      }else{
        mesh.instanceMatrix.array.set(poses)
        mesh.instanceColor.array.set(colors)
      }
      mesh.castShadow=mesh.receiveShadow=!lamp
      parent.add(mesh)
    }
    batches.clear()
  }
  return {box,beam,crown,build}
}

const road=new T.CurvePath()
{
  // Metres in the XZ plane. The track is also the guide for the paint.
  const corners=[[66,-54],[66,152],[-66,152],[-66,-54]]
  const r=22
  for(let i=0;i<4;i++){
    const [x,z]=corners[i],a=(i-1)*pi/2,b=a+pi/2
    const arc=new T.EllipseCurve(x,z,r,r,a,b,false)
    road.add(arc)
    const [u,v]=corners[(i+1)%4]
    road.add(new T.LineCurve(arc.getPoint(1),new T.Vector2(u+r*Math.cos(b),v+r*Math.sin(b))))
  }
}

// The deck texture is laid out in island metres. Mipmaps keep seams and
// road dashes stable over the long transition from orbit to the lift stop.
function apron(group,random){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const c=canvas.getContext('2d')
  c.scale(2048/480,2048/440)
  c.translate(240,140)
  c.fillStyle='#686e6c';c.fillRect(-240,-140,480,440)
  for(let i=0;i<30;i++)for(let j=0;j<44;j++){
    const x=i*16-240,z=j*10-140,b=137+Math.floor(17*random())
    c.fillStyle='rgb('+b+','+(b+3)+','+(b+2)+')'
    c.fillRect(x+.09,z+.09,15.82,9.82)
  }
  for(let i=0;i<5400;i++){
    c.fillStyle='rgba(42,39,29,'+random()*.12+')'
    c.fillRect(470*random()-235,430*random()-135,random()*5,.14+random()*1.8)
  }
  function stroke(width,tone,dashes=[]){
    c.strokeStyle=tone;c.lineWidth=width;c.setLineDash(dashes);c.stroke()
  }
  c.beginPath()
  for(const point of road.getPoints(52))c.lineTo(point.x,point.y)
  c.closePath()
  stroke(16,'#5e6668');stroke(13.7,'#dfd6ac');stroke(13.1,'#444d51')
  stroke(.35,'#efad35',[5,3])
  c.setLineDash([])
  c.fillStyle='#505858';c.fillRect(102,-51,48,41)
  c.fillStyle='#fecc68'
  for(let k=0;k<14;k++)c.fillRect(104+k*3.32,-49,1.3,4)
  c.font='bold 13px Consolas';c.textAlign='center';c.fillText('C  04',126,-23)
  for(const [x,z,w] of [[-240,-29,144],[96,91,144]]){
    c.fillStyle='#3c494d';c.fillRect(x,z-12,w,24)
    c.fillStyle='#ecdbaf';c.fillRect(x,z-11,w,.42);c.fillRect(x,z+11,w,.42)
    c.fillStyle='#ce9837'
    for(let k=0;k<14;k++)c.fillRect(x+k*10,z,6,.55)
  }
  for(const side of both){
    for(let i=0;i<16;i++){
      c.fillStyle=i%2?'#b3772e':'#404647'
      c.fillRect(side*237-1.4,-114+i*25,2.8,24)
    }
    // Broad ambient occlusion under the terminal and utility platforms.
    const edge=side*63
    const grad=c.createLinearGradient(edge,0,edge+side*10,0)
    grad.addColorStop(0,'rgba(19,25,29,.67)');grad.addColorStop(1,'rgba(19,25,29,0)')
    c.fillStyle=grad;c.fillRect(edge,5,side*10,142)
  }
  // Twin VTOL pads and a pedestrian route from the sea wall.
  for(const s of both){
    c.beginPath();c.arc(s*65,-107,22,0,tau);c.fillStyle='#485961';c.fill()
    stroke(1.1,'#ddab54');c.beginPath();c.arc(s*65,-107,15,0,tau);stroke(.53,'#fff0c7')
    c.fillStyle='#fff0c7';c.font='bold 21px Consolas';c.fillText('H',s*65,-100)
    c.fillStyle='#9e7628';c.fillRect(6*s-.23,-140,.46,114)
  }
  c.fillStyle='#223c48';c.fillRect(-38,-123,76,17)
  c.fillStyle='#e7dcb9';c.font='bold 9px Consolas';c.fillText('EQUATOR  01',0,-112)
  c.fillStyle='#e7e6df'
  for(let i=-4;i<=4;i++)c.fillRect(-4.4,-76.43+i*1.52,8.8,.8)
  // Contact shading under the static structures on the island deck.
  // Cast shadows are only resolved inside the 64 m moving shadow box.
  for(const [x,z,w,d] of [[-151,54,85,84],[-154,125,78,40],[132,72,52,34],[136,133,55,59],
    [-112,246,87,67],[112,246,87,67],[-174,-66,76,80],[196,163,58,49],[0,236,112,96],
    [178,-52,31,102],[0,-30,96,66],[-121,-2,24,21]]){
    for(let k=0;k<10;k++){
      const span=12*Math.pow(k*.1,2)
      c.fillStyle='rgba(16,24,24,.082)'
      c.fillRect(x-w/2-span,z-d/2-span,w+2*span,d+2*span)
    }
  }
  // Recessed inspection lane running between the two load cradles.
  c.fillStyle='#26373e';c.fillRect(-5,-62,10,64)
  for(let i=0;i<21;i++){
    c.fillStyle=i%2?'#34404b':'#36434c'
    c.fillRect(-4.62,-61.77+i*3,9.24,2.92)
    c.fillStyle='#c99b50';c.fillRect(-.094,-61.77+i*3,.188,1.74)
  }
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(480,440),new T.MeshStandardMaterial({map:t,roughness:.93}))
  mesh.rotation.x=-pi/2;mesh.position.set(0,-7,80)
  mesh.receiveShadow=true;group.add(mesh)
}

function tractor(){
  const group=new T.Group(),{box,beam,build}=yard(group)
  box(0,.86,0,2.68,.55,12,dark)
  box(0,2,-4.18,2.64,2.34,3,cream)
  box(0,2.53,-4.31,2.68,.94,2.84,glass)
  box(0,3.27,-4.08,2.7,.22,3.2,amber)
  box(0,2.56,1.77,2.55,2.79,8.15,blue)
  for(const s of both){
    box(s,1.05,-5.81,.47,.27,.12,led)
    box(s,1,6.08,.41,.23,.1,red)
    for(let k=0;k<8;k++)box(s*1.3,2.6,-2+k, .09,2.7,.14,steel)
  }
  for(const z of [-4.4,-1.68,3.75,5.16])beam(-1.44,.62,z,1.44,.62,z,.62,0x151b1c)
  build()
  return group
}

// The keel, bridge, hold and mast rise out of the sea plane at -22 m.
function freighter(){
  const group=new T.Group(),{box,beam,build}=yard(group)
  box(0,-19,0,28,7,142,dark)
  box(0,-21.45,0,28.3,1.12,142.3,0x7c3623)
  for(let i=0;i<6;i++){
    const w=27-i*3.81,z=-72-i*3.8
    box(0,-19,z,w,7.1,4,dark)
    box(0,-15.25,z,w,.64,4,steel)
  }
  box(0,-15.3,0,28.3,.84,141,steel)
  box(0,-8,53,19,14,13,cream)
  for(let i=0;i<4;i++){
    box(0,-11+3*i,53,19.12,1.13,13.19,glass)
    box(0,-10+3*i,53,19.77,.34,13.91,cream)
  }
  box(0,1,51,26.8,2.14,10,glass)
  box(0,2.4,51,27,.74,11,cream)
  box(0,-3,63,6,23,5,safety)
  box(0,7.8,63,6.25,2.74,5.35,dark)
  beam(0,2,50,0,13,50,.38,cream)
  box(0,12,50,8,.45,.42,cream);box(0,13,50,.51,.65,.55,red)
  for(let i=0;i<8;i++)for(let j=0;j<6;j++){
    const count=2+(3*i+j)%4
    for(let l=0;l<count;l++)box(-10+j*4,-13.45+l*2.96,-58+i*13.2,3.84,2.89,12.8,cargo[(i+2*j+5*l)%6])
  }
  build()
  return group
}



// Small scale references on the apron, seen through the glazing. Keep the
// ramp crew in the same three geometry batches as the high-lift trailers.
function ramp(kit,x,z,y,heading,marshaller=false){
  const {beam,box}=kit
  const a=Math.cos(heading),b=Math.sin(heading)
  function limb(u,v,w,i,j,k,r,tone){
    beam(x+a*u+b*w,y+v,z-b*u+a*w,x+a*i+b*k,y+j,z-b*i+a*k,r,tone)
  }
  function part(u,v,w,d,h,len,tone){
    box(x+a*u+b*w,y+v,z-b*u+a*w,d,h,len,tone,heading)
  }
  for(const s of both){
    const foot=s*.174
    part(foot,.07,.068,.17,.14,.32,dark)
    limb(foot,.1,0,s*.13,.53,.01,.088,blue)
    limb(s*.13,.51,.01,s*.11,.94,0,.108,blue)
    limb(foot,.18,0,foot,.245,0,.093,cream)
    const arm=marshaller&&s===1?1.58:1.09
    const hand=marshaller&&s===1?1.88:.94
    limb(s*.193,1.38,0,s*.339,arm,.06,.081,blue)
    limb(s*.339,arm,.06,s*.329,hand,.254,.068,dark)
    part(s*.33,hand,.25,.11,.12,.15,amber)
  }
  part(0,1.132,0,.42,.573,.33,marshaller?amber:safety)
  part(0,1.08,0,.432,.081,.342,cream)
  part(0,.883,0,.44,.085,.36,dark)
  limb(0,1.4,0,0,1.74,0,.133,0x985f49)
  limb(0,1.665,0,0,1.81,0,.168,cream)
  part(0,1.68,.077,.35,.038,.331,cream)
  part(0,1.62,.095,.27,.056,.105,dark)
}

// Outboard decks are separate caissons linked by pile-supported roll-on
// bridges. Their lanes meet the main apron at the same -7 m datum.
function outports(group,kit,random,hangar){
  const {box,beam}=kit
  const froth=[]
  function quay(x,z,w,d){
    box(x,-15.1,z,w-3,16,d-3,dark)
    box(x,-8.4,z,w,2.75,d,steel)
    box(x,-13,z,w-2,1.01,d-2,0x95532c)
    for(const s of both){
      const a=x+s*(w-2)/2,b=z+s*(d-2)/2
      for(let k=-d/2+7;k<d/2;k+=22){
        box(a,-15,z+k,4,16,4,0x465251)
        box(a,-6.8,z+k,2,.42,8,amber)
        box(a,-6.18,z+k,1.2,.94,2,led)
      }
      for(let k=-w/2+7;k<w/2;k+=22){
        box(x+k,-15,b,4,16,4,0x465251)
        box(x+k,-6.7,b,8,.6,2,cream)
      }
      froth.push([a+s, z, d, 0, s], [x, b+s, w, pi/2, s])
    }
  }
  function link(x0,z,x1){
    const x=(x0+x1)/2,d=x1-x0
    box(x,-9,z,d,4,26,dark)
    box(x,-6.93,z,d,.12,.31,amber)
    for(const s of both){
      box(x,-6.95,z+s*10.9,d,.2,.45,cream)
      box(x,-6.3,z+s*12.6,d,1.68,1,steel)
      box(x,-6,z+s*13.16,d,.68,.35,safety)
      for(let a=x0+14;a<x1;a+=29){
        beam(a,-23,z+s*8,a,-10,z+s*8,2.4,steel)
        box(a,-9.88,z+s*8,8,2,10,dark)
        box(a,-5.2,z+s*12.6,2,.51,.72,light)
      }
    }
  }
  // Service yard on the west pier. A pair of mobile, high-clearance
  // gantries straddles the recessed ship cradle and the rail transporter.
  quay(-486,-114,286,408)
  link(-343,-29,-240)
  const x=-458
  box(x,-6.91,-128,113,.18,343,dark)
  for(const s of both){
    box(x+47*s,-6.61,-121,1.4,.58,330,steel)
    box(x+40*s,-6.77,-121,.68,.16,330,amber)
    for(let j=0;j<16;j++)box(x+32*s,-6.72,-284+j*20,1.1,.2,12,cream)
    for(let j=0;j<6;j++){
      const z=-177+j*15
      box(x+s*12,-4.61,z,9,4,12,steel)
      box(x+s*12,-2.3,z,5,1.2,12,amber)
    }
  }
  // A medium transport in overhaul, with exposed aft thrust frames.
  beam(x,10,-170,x,10,-112,12,0xb3b4aa)
  for(let j=0;j<6;j++)beam(x,10,-113+j*2.7,x,10,-110+j*2.7,12-j*1.63,j===1?glass:cream)
  for(let j=0;j<5;j++)beam(x,10,-159+j*10,x,10,-158+j*10,12.6,j===0?amber:steel)
  for(const s of both){
    box(x+12*s,10,-145,9,14,54,steel)
    for(let j=0;j<5;j++)box(x+12*s,17,-162+j*9.6,7,1.56,8.82,j===0?safety:cream)
    for(const y of [4,16]){
      beam(x+7*s,y,-181,x+7*s,y,-166,5.74,dark)
      beam(x+7*s,y,-179,x+7*s,y,-174,5.91,0x956339)
    }
    box(x+9*s,20,-155,2.21,12,21,cream,0,-.43)
  }
  for(const z of [-223,-87]){
    for(const s of both){
      const a=x+s*47
      box(a,-4.1,z,9,5,33,dark)
      for(const end of both){
        beam(a,-2,z+end*12,a,46,z+end*3,2.57,safety)
        beam(a,42,z+end*3,a-s*22,49,z+end*3,1.3,cream)
      }
      box(a,48,z,9,9,12,cream)
      box(a,53,z,1.62,1.32,1.8,red)
    }
    box(x,50,z,94,7,8,safety)
    box(x,54,z,108,1.3,11,steel)
    box(x+8,47,z,17,6,12,dark)
    for(const a of [4,12])beam(x+a,47,z,x+a,29,z,.37,steel)
    box(x+8,29,z,13,2,6,amber)
  }
  hangar(-567,-224,95,124,37)
  hangar(-571,-88,76,91,23)
  // Leeward passenger pier and a long bonded container depot.
  quay(524,115,316,292)
  link(240,91,366)
  hangar(449,14,128,61,26)
  hangar(619,47,81,109,45)
  box(501,-6.94,91,269,.15,22,dark)
  for(let j=0;j<12;j++)box(377+j*22,-6.8,91,13,.2,.72,amber)
  for(let i=0;i<13;i++)for(let j=0;j<6;j++){
    const a=396+20*i,z=125+20*j
    if((i===6||i===7)||j===3)continue
    const height=1+Math.floor(random()*3)
    for(let l=0;l<height;l++)box(a,-5+4*l,z,15,3.94,11,cargo[Math.floor(random()*6)])
  }
  // Tapered control tower, panoramic operations floor and radar mast.
  const tx=-121,tz=-2
  for(const s of both)for(const a of both){
    beam(tx+11*s,-7,tz+11*a,tx+6*s,66,tz+6*a,2.44,cream)
    box(tx+s*13.44,83,tz+a*13.44,1.12,1,1.2,red)
  }
  for(const [a,b,r,tone] of [[-7,62,9,steel],[19,24,11,blue],[55,63,14,blue],[63,66,19,cream],
    [66,74,17,glass],[74,76,19,dark],[76,81,17,glass],[81,83,20,cream],[83,89,9,steel],
    [89,96,2,cream],[96,99,3,safety],[99,113,.5,steel]]){
    beam(tx,a,tz,tx,b,tz,r,tone)
  }
  box(tx,113,tz,1.07,1.48,1.07,red)
  for(let i=0;i<12;i++){
    const a=tau*i/12,dx=tx+17*Math.sin(a),dz=tz+17*Math.cos(a)
    beam(dx,65,dz,dx,82,dz,.52,cream)
    box(dx,75,dz,.9,.71,.9,light)
  }
  // Pair of navigation moles flanking the deep-water approach.
  for(const s of both){
    for(let i=0;i<7;i++){
      const a=s*(189+44*i),z=-384-11*i
      box(a,-19,z,47,8,16,steel,s*.245)
      box(a,-14.7,z+3,47,2,6,dark,s*.245)
      box(a,-13,z+3,2,.72,2,s===1?red:led)
      for(let j=-2;j<=2;j++)box(a+j*8,-19,z-s*j*2-9,10,7,9,0x585f5d,random(),.43*random(),.49*random())
    }
    const x=s*185,z=-382
    beam(x,-22,z,x,-6,z,11,steel)
    beam(x,-6,z,x,19,z,4.7,cream)
    for(const y of [-3,7,17])beam(x,y,z,x,y+4,z,4.93,safety)
    beam(x,19,z,x,22,z,6,dark)
    beam(x,22,z,x,27,z,3,glass)
    box(x,27,z,6,2,6,s===1?red:led)
  }
  // Broken white water at the external quay faces and at the fast ferry.
  // Batch all eight foam strips in a single draw, with independent UVs.
  const foamCanvas=document.createElement('canvas')
  foamCanvas.width=128;foamCanvas.height=512
  const c=foamCanvas.getContext('2d')
  for(let i=0;i<6500;i++){
    const x=random()**3*123
    c.fillStyle='rgba(206,242,239,'+random()*.37+')'
    c.fillRect(x,random()*512,1+random()*14,1+random()*6)
  }
  const foam=new T.CanvasTexture(foamCanvas)
  foam.colorSpace=T.SRGBColorSpace
  foam.wrapT=T.RepeatWrapping
  const material=new T.MeshBasicMaterial({map:foam,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.61})
  material.forceSinglePass=true
  const breaks=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,froth.length)
  const pose=new T.Object3D()
  froth.forEach(([x,z,len,angle,s],i)=>{
    pose.position.set(x+Math.cos(angle)*s*6,-21.87,z+Math.sin(angle)*s*6)
    pose.rotation.set(-pi/2,0,0)
    pose.rotateZ(-angle+(s<0?pi:0))
    pose.scale.set(12,len,1)
    pose.updateMatrix()
    breaks.setMatrixAt(i,pose.matrix)
  })
  group.add(breaks)
  // A catamaran follows a wide loop outside the breakwaters.
  const launch=new T.Group(),boat=yard(launch)
  for(const s of both){
    boat.box(s*6,1,0,5,4,44,cream)
    boat.box(s*6,.6,-23,3.5,3,8,dark)
    boat.box(s*6,1,-26,2.4,3,5,cream)
    const wake=new T.Mesh(new T.PlaneGeometry(12,99),material)
    wake.rotation.set(-pi/2,s*.19,0,'YXZ')
    wake.position.set(18*s,.21,67)
    if(s<0)wake.geometry.scale(-1,1,1)
    launch.add(wake)
  }
  boat.box(0,3.7,0,17,2.5,39,steel)
  boat.box(0,6,0,14,4,28,cream)
  boat.box(0,7,0,14.2,1.24,28.21,glass)
  boat.box(0,9,-5,12,3.7,13,cream)
  boat.box(0,10,-5,12.26,1.72,13.35,glass)
  boat.box(0,11,-5,13,.5,14,amber)
  boat.beam(0,11,-5,0,16,-5,.18,dark)
  boat.box(0,16,-5,2,.63,.45,led)
  boat.build()
  group.add(launch)
  return t=>{
    const a=t*.017
    launch.position.set(882*Math.sin(a),-22+Math.sin(t*1.6)*.17,-662*Math.cos(a))
    launch.rotation.set(.013*Math.sin(t*1.6),Math.atan2(-882*Math.cos(a),-662*Math.sin(a)),.019*Math.cos(t*.71),'YXZ')
    foam.offset.y=-t*.047
  }
}

export function equatorPort(){
  const group=new T.Group()
  group.name='Equatorial anchor • marine terminal'
  let seed=1742
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const detail=[]
  const {box,beam,crown,build}=yard(group,detail)
  apron(group,random)
  // Caissons, girder belts and breakwaters. Keep the sea approach open.
  box(0,-15,80,474,15.9,434,0x555d5d)
  box(0,-8.16,80,480,1.2,440,0x818887)
  box(0,-17.1,80,476,1.3,436,dark)
  box(0,-3.55,76,126,7,144,steel)
  box(0,-.41,76,127,.78,145,cream)
  // Roll-on berth and shock mounts for each of the external car modules.
  for(const s of both){
    box(s*26,-6.92,-29,40,.12,69,dark)
    for(const a of [2.85,3.64]){
      box(s*a,-6.71,-29,.41,.57,63,steel)
      box(s*a,-6.39,-29,.32,.096,63,0x929895)
    }
    for(let j=0;j<9;j++){
      box(4.79*s,-4.22,-57+j*7,.84,.87,2.82,dark)
      box(4.34*s,-4.1,-57+j*7,.15,.24,1.86,j%3?light:led)
      box(4.59*s,-3.38,-57+j*7,.29,1.4,.21,steel)
      box(4.59*s,-2.73,-57+j*7,.31,.23,.25,safety)
    }
    box(s*4.59,-2.68,-29,.16,.19,57,amber)
    box(s*49,-3.58,-26,5.4,6.75,56,steel)
    for(let j=0;j<11;j++){
      box(49*s,-.15,-51+5*j,5.42,.2,1.78,j%2?amber:dark)
      box(46.44*s,-1,-51+5*j,.45,.28,2,led)
    }
    for(const x of [6,39]){
      box(x*s,-5.53,-29,3.6,2.88,63,dark)
      box(x*s,-3.91,-29,3,.34,63,amber)
      for(let i=0;i<9;i++)box(x*s,-3.28,-57+i*7,2,1,3,steel)
    }
  }
  for(const s of both){
    for(let i=0;i<24;i++){
      const z=-132+i*18.1
      box(s*238,-15.8,z,4.2,17,2.89,dark)
      box(s*239,-6.78,z,1.78,.51,2.97,amber)
      if(i%2===0)box(s*239,-6.32,z,.76,.49,1.28,led)
      const x=i*20-229
      box(x,-15.3,80+s*218,3,16,4,steel)
      box(x,-6.42,80+s*218,2,1.1,.91,dark)
      box(x,-5.76,80+s*218,1.7,.19,.86,light)
    }
    for(let i=0;i<7;i++){
      const z=10+i*21
      box(s*63,-3.54,z,2.5,6.85,2.2,dark)
      box(s*63,-1.2,z,2.7,.17,2.22,light)
    }
  }

  // Floodlights at the perimeter and raised service conduits.
  for(const s of both){
    for(const x of [18,104]){
      beam(x*s,-7,-129,x*s,8,-129,.27,dark)
      box(x*s,8.32,-129,4.2,.81,.73,dark)
      box(x*s,8.26,-128.59,3.79,.58,.12,led)
      box(x*s,9,-129,.47,.59,.55,red)
    }
    for(let i=0;i<16;i++){
      const a=tau*i/16
      box(s*65+23*Math.cos(a),-6.78,-107+23*Math.sin(a),.89,.45,.88,led)
    }
    for(const z of [-28,-17]){
      box(s*60,-5.7,z,14,2.5,5,dark)
      for(let k=0;k<4;k++)beam(s*53,-4.7,z-2+k*1.3,s*67,-4.7,z-2+k*1.3,.57,k===1?amber:steel)
      for(let k=0;k<3;k++)box(s*(54+6*k),-4.67,z,.66,1.38,6,cream)
    }
  }

  // Glazed workshops with clerestories, service shafts and roof vents.
  function hangar(x,z,w,d,h){
    box(x,-7+h*.5,z,w,h,d,cream)
    box(x,-6.02,z,w+.4,1.93,d+.4,dark)
    for(let i=0;i<h-4;i+=4.2){
      box(x,-4+i,z,w+.26,2.58,d+.26,glass)
      box(x,-2.6+i,z,w+.91,.3,d+.91,steel)
      for(let j=0;j<d-4;j+=4)if(random()>.31)
        box(x-Math.sign(x)*(w*.5+.19),-3.44+i,z-d*.5+2.1+j,.28,.31,2.91,random()>.58?led:light)
    }
    for(let j=0;j<=d;j+=6)box(x,-7+h*.5,z-d*.5+j,w+1.14,h,.58,cream)
    box(x,h-7,z,w+1.74,1.12,d+1.65,steel)
    for(let j=0;j<d-4;j+=7)box(x,h-6,z-d*.5+j+3,w-4,1.06,3,0x344c53)
    for(const s of both){
      box(x+s*(w/2-4),h-5.5,z,4.9,2.91,d*.68,0xb4b5ab)
      box(x+s*(w/2-4),h-3.97,z,3.8,.26,d*.6,dark)
      box(x+s*w/2,h-6.18,z-d/2,.87,.82,.88,red)
    }
  }
  hangar(-151,54,85,84,28)
  hangar(-154,125,78,40,18)
  hangar(132,72,52,34,17)
  hangar(136,133,55,59,32)
  for(const s of both)hangar(s*112,246,87,67,21)

  // Gantry cranes above the east quay. A suspended spreader hangs under
  // each trolley, clear of the highest container tier on the ship.
  for(const z of [-66,-9,32]){
    for(const s of both){
      for(const x of [198,228]){
        box(x,-6,z+11*s,6,2,9,dark)
        beam(x,-5,z+11*s,x,27,z+7*s,1.65,safety)
        beam(x,27,z+7*s,x,54,z+3*s,.84,cream)
        beam(x,54,z+3*s,291,32,z+3*s,.23,dark)
        beam(x,54,z+3*s,171,32,z+3*s,.23,dark)
      }
      beam(198,27,z+7*s,228,27,z+7*s,1.43,safety)
      box(229,29,z+4*s,130,2.34,2.4,safety)
      box(229,32,z+4*s,130,.4,.6,cream)
      box(293,32,z+4*s,1.12,.65,.62,red)
      for(let j=0;j<18;j++)box(169+j*7,30.75,z+4*s,.65,3.3,.65,cream)
    }
    box(214,54,z,34,1.72,8,cream)
    box(212,55,z,.76,1.17,.82,red)
    box(178,33,z,24,7.9,12,cream)
    const tx=z<0?265:218
    box(tx,27,z,9,2.8,12,dark)
    box(tx-3,23.5,z,3.46,4.55,5.66,glass)
    for(const s of both)beam(tx,26,z+4.8*s,tx,10,z+4.8*s,.13,steel)
    box(tx,10,z,5,1,14,amber)
  }
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){
    const x=166+4.3*i,z=-95+14.5*j
    const n=1+Math.floor(random()*3)
    for(let k=0;k<n;k++)box(x,-5.52+k*3,z,3.89,2.91,13,cargo[Math.floor(random()*6)])
  }
  const ship=freighter()
  ship.position.set(266,0,-14);group.add(ship)

  // Refrigerated tank farm and the converter station.
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const x=-200+i*26,z=-94+j*28,h=18+(i+j)%2*5
    beam(x,-7,z,x,h-7,z,11.7,cream)
    for(const y of [-5.8,1,h-8])beam(x,y,z,x,y+.76,z,11.91,y===1?blue:steel)
    beam(x,h-7,z,x,h-6,z,9.15,steel)
    beam(x,h-6,z,x,h-4,z,2.91,dark)
    box(x,h-3.9,z,.95,.57,.94,red)
    if(i<2)beam(x,h-4.7,z,x+26,h-4.7,z,.82,steel)
  }
  for(let i=0;i<4;i++){
    const x=175+i*15
    box(x,2,163,12,18,49,steel)
    box(x,12,163,9,1.95,46,dark)
    for(let j=0;j<9;j++)beam(x,12,144+j*4.6,x,15,144+j*4.6,1.64,cream)
  }

  // Palm clusters behind protective curbs between the roads and the
  // concourse. Keep the apron itself clear for container movements.
  for(const s of both)for(let i=0;i<11;i++){
    const x=72*s,z=11+i*12.5
    box(x,-6.53,z,8,.97,11.96,steel)
    box(x,-6,z,7.44,.24,11.67,0x465d3d)
    const h=9+random()*6
    beam(x,-6,z,x+.71,h-6,z+1,.42,0x655443)
    for(let j=0;j<17;j++){
      const a=j*2.4+i,b=2.32*(.76+random()*.57)
      crown(x+.71+Math.sin(a)*b,h-6+random()*.85,z+1+Math.cos(a)*b,
        .91,1.17,b*1.2,j%3===0?0x809a47:j%3===1?0x688740:0x477034,a,-.36+random()*.97)
    }
    if(i%2===0){
      beam(x+5*s,-7,z,x+5*s,3.8,z,.17,dark)
      box(x+6*s,3.8,z,2.6,.34,.58,dark)
      box(x+6.9*s,3.54,z,.95,.23,.48,led)
    }
  }
  // Solar field, perimeter lights and radio masts on the north apron.
  for(let i=-2;i<=2;i++)for(let j=0;j<9;j++){
    const x=23*i,z=193+j*11
    box(x,-5.67,z,16,2.66,.47,steel)
    box(x,-4.08,z,21.6,.45,9,0x193957,0,-.17)
    for(let k=-2;k<=2;k++)box(x+4.28*k,-3.78,z,.12,.12,9,steel,0,-.17)
  }
  for(const x of [-185,-124,176]){
    const z=x<0?185:248
    box(x,-2,z,21,10,23,cream)
    for(const s of both){
      beam(x+s*4,1,z,x,61,z,.62,steel)
      for(let i=0;i<8;i++){
        const y=4+i*6
        beam(x+s*(4-i*.4),y,z,x-s*(3.6-i*.4),y+6,z,.21,steel)
      }
      box(x+s*2,46,z,1.3,9,2.2,cream)
    }
    beam(x,53,z,x,71,z,.4,safety);box(x,71,z,1,1.1,1,red)
    for(const y of [16,35,52])box(x,y,z,11,.78,6.9,steel)
  }
  for(const s of both){
    const x=s*122,z=-111
    box(x,-1,z,13,12,17,steel)
    box(x,8,z,8,8,12,cream)
    beam(x,11,z,x,21,z,2.12,dark)
    const axis=.84*s
    for(let k=0;k<12;k++){
      const a=k*tau/12
      const dx=9*Math.cos(a),dy=9*Math.sin(a)
      const px=x+dx,py=21+dy*.64,pz=z-4.7-dy*.77
      beam(x,20,z,px,py,pz,.45,cream)
      const b=(k+1)*tau/12
      beam(px,py,pz,x+9*Math.cos(b),21+5.76*Math.sin(b),z-4.7-6.93*Math.sin(b),.32,cream)
      if(k%3===0)beam(px,py,pz,x,28,z-11,.16,steel)
    }
    box(x,28,z-11,1.45,1.71,1.81,cream,axis)
  }
  // White service vans in the two delivery bays; the ramp marshals face
  // inward and stand outside the clear lanes and the truck circuit.
  for(const s of both){
    const x=11*s,z=-94
    box(x,-5.75,z,2.63,1.67,5.8,cream)
    box(x,-5.42,z+1.86,2.7,.76,2.21,glass)
    box(x,-4.96,z,2.61,.22,5.84,cream)
    box(x,-5.72,z-1,2.68,.18,3.41,safety)
    box(x,-4.76,z+1,1.74,.21,.51,amber)
    for(const k of both){
      beam(x-1.42,-6.57,z+1.86*k,x+1.42,-6.57,z+1.86*k,.435,dark)
      box(x+k*.92,-6,z+2.92,.51,.26,.11,led)
    }
    ramp({beam,box},s*8,-90,-7,-s*.5,true)
    ramp({beam,box},s*9.1,-90.4,-7,-s*1.26)
    for(let j=0;j<4;j++){
      const a=s*(6.8+2.4*j)
      box(a,-6.95,-87,.82,.09,.82,dark)
      beam(a,-6.9,-87,a,-6.16,-87,.17,safety)
      beam(a,-6.5,-87,a,-6.3,-87,.181,cream)
    }
    ramp({beam,box},s*50,-37,-.11,-s*1.31)
    ramp({beam,box},s*49,-39,-.11,-s*1.28,true)
  }
  const sail=outports(group,{box,beam},random,hangar)
  build()
  const first=tractor(),second=first.clone()
  group.add(first,second)
  const length=road.getLength()
  function move(vehicle,time,reverse){
    const u=T.MathUtils.euclideanModulo((reverse?-1:1)*time*9/length,1)
    const p=road.getPoint(u),v=road.getTangent(u),s=reverse?-1:1
    vehicle.position.set(p.x+s*v.y*3.25,-6.96,p.y-s*v.x*3.25)
    vehicle.rotation.y=Math.atan2(-s*v.x,-s*v.y)
  }
  function update(t,metresPerPixel=0){
    for(const adjust of detail)adjust(.85*metresPerPixel)
    first.visible=second.visible=metresPerPixel<10
    sail(t)
    if(first.visible){move(first,t,false);move(second,t+14,true)}
    ship.position.y=.21*Math.sin(t*.73)
    ship.rotation.z=.004*Math.sin(t*.57)
  }
  update(0)
  return {group,update}
}

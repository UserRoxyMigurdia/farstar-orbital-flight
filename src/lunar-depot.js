import * as T from 'three'
import {lunarDust} from './regolith.js'
import {lunarRover} from './lunar-rover.js'
import {lunarTerminal} from './lunar-terminal.js'
import {berths} from './lunar-berths.js'
import {stationLock,yardRovers} from './lunar-layout.js'

const pi=Math.PI,both=[-1,1],V=(...p)=>new T.Vector3(...p)
const chalk=0xbebbb1,alloy=0x8b8f8c,steel=0x686f76,
  graphite=0x363e46,rubber=0x1f252a,glass=0x101f2e,
  orange=0xc66627,ochre=0xd79936,copper=0xa66e4b,
  warm=0xffae4c,led=0xc6efff

// Only the nearby landing apron needs hand-sized details. Keep this
// separate from the kilometre-scale hull panel shader and shadow frustum.
function kit(){
  const batches=new Map(),signs=[],shadows=[]
  const pos=V(),q=new T.Quaternion(),e=new T.Euler(),m=new T.Matrix4(),tint=new T.Color()
  const up=V(0,1,0)
  let ox=0,oz=0
  function part(shape,x,y,z,w,h,d,c,turn){
    if(c===led||c===warm)shape='lamp'
    if(!batches.has(shape))batches.set(shape,{transforms:[],colors:[]})
    const {transforms,colors}=batches.get(shape)
    m.compose(pos.set(ox+x,y,oz+z),turn,V(w,h,d)).toArray(transforms,transforms.length)
    tint.setHex(c).toArray(colors,colors.length)
  }
  function box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
    part('box',x,y,z,w,h,d,c,q.setFromEuler(e.set(rx,ry,rz,'YXZ')))
  }
  function tube(x,y,z,a,b,f,r,c){
    const dir=V(a-x,b-y,f-z),length=dir.length()
    part('round',(x+a)/2,(y+b)/2,(z+f)/2,r,length,r,c,q.setFromUnitVectors(up,dir.normalize()))
  }
  function sign(x,y,z,w,h,value,ry=0,color='#e7e6da'){
    signs.push({x:ox+x,y,z:oz+z,w,h,value,ry,color})
  }
  function shade(x,y,z,w,h,d){
    shadows.push({x:ox+x,y,z:oz+z,w,h,d})
  }
  function place(x,z){ox=x;oz=z}
  return {box,tube,sign,shade,place,batches,signs,shadows}
}

// The hollow A-03 shell, freight lock and unpressurised vehicle stall.
function entrance(k){
  const {box,tube,sign,shade}=k
  k.place(stationLock.x,stationLock.z)
  shade(-3.5,0,-8.5,20.9,6.61,17)
  shade(0,0,.62,5.5,3.96,1.3)
  // Keep a real opening through the nose and through the observation
  // wall at the back. The pressure doors slide into the two cheek pieces.
  box(-3.5,5.38,-8.5,20.87,1.93,16.92,steel)
  box(-3.5,6.26,-8.5,20.91,.45,17,chalk)
  box(-7.8,2.22,-.42,12.27,4.48,.41,steel)
  box(4.28,2.22,-.42,5.26,4.48,.41,steel)
  box(-9.01,2.2,-16.77,9.86,4.48,.41,steel)
  box(1.4,.48,-16.77,11.08,1,.42,graphite)
  box(1.4,3.98,-16.77,11.08,1,.42,alloy)
  for(const x of [-4.12,-1.51,1.1,3.71,6.32]){
    box(x,2.22,-16.81,.23,2.78,.6,graphite)
    box(x,2.21,-17.11,.086,2.42,.054,alloy)
  }
  for(let i=0;i<8;i++){
    const x=-12.75+i*2.64
    box(x,5.27,-.21,2.56,1.365,.31,chalk)
    for(const z of [-4.31,-12.69])box(x,6.53,z,2.31,.17,8.172,alloy)
    box(x,5.422,-16.96,2.56,1.78,.22,alloy)
  }
  // Equipment wing, louvres and sunshades.
  for(const s of both){
    const x=-3.5+s*10.3
    box(x,2.21,-8.5,.57,4.48,16.99,steel)
    for(let i=0;i<9;i++){
      const z=-1.034-1.837*i
      box(x,3.448,z,.45,5.61,1.762,i%2?alloy:chalk)
      box(x+s*.24,3.33,z,.206,1.93,1.484,graphite)
      for(let j=0;j<9;j++)box(x+s*.335,2.56+j*.19,z,.184,.066,1.34,steel,0,0,s*.46)
      box(x+s*.25,5.422,z,.16,.41,1.78,orange)
    }
  }
  for(const x of [-13.4,-4.16,3.4,6.4]){
    box(x,3.18,-.091,.59,6.31,.71,alloy)
    box(x,.65,.285,.61,1.32,.095,orange)
    box(x,4.332,.34,.16,3.75,.26,graphite)
    box(x,4.18,.482,.06,2.44,.048,led)
  }
  // Freight door with recessed roller slats, retaining channel and stop bars.
  box(-8.78,2.291,-.096,8.35,4.73,.267,rubber)
  for(let i=0;i<13;i++){
    const y=.182+i*.323
    box(-8.78,y,.098,7.454,.308,.161,i===7?orange:alloy)
    box(-8.78,y-.114,.203,7.457,.047,.092,i===7?copper:steel)
  }
  for(const s of both){
    box(-8.78+s*3.85,2.235,.26,.31,4.47,.359,steel)
    box(-8.78+s*3.85,2.235,.45,.073,4.47,.05,ochre)
  }
  box(-8.78,4.624,.267,8.33,.73,.92,graphite)
  sign(-8.78,4.619,.736,5.612,.538,'FREIGHT     /     02')
  box(-8.78,4.314,.655,7.464,.065,.154,warm)
  box(0,3.861,.31,5.39,1.322,1.34,graphite)
  for(const s of both){
    box(s*1.975,1.714,.99,1.44,3.476,.84,graphite)
    box(s*2.169,1.7,.08,.945,3.435,1.23,graphite)
    box(s*1.515,1.62,1.506,.53,3.24,.182,alloy)
    box(2.215*s,1.709,1.575,.941,3.447,.062,steel)
    for(let j=0;j<6;j++){
      box(2.539*s,.34+j*.52,1.626,.218,.294,.083,graphite)
      box(2.539*s,.34+j*.52,1.674,.127,.176,.026,alloy)
    }
    box(1.875*s,1.69,1.62,.048,2.821,.043,warm)
    tube(1.482*s,.013,1.58,1.482*s,1.68,1.58,.056,orange)
    tube(1.482*s,1.68,1.58,1.482*s,1.68,1.173,.056,orange)
  }
  box(2.151,1.5,1.629,.467,.813,.096,graphite)
  box(2.151,1.63,1.682,.374,.267,.028,glass)
  sign(2.151,1.632,1.702,.334,.1,'AUTO',0,'#ffd792')
  box(0,3.638,1.186,5.486,.814,.788,graphite)
  sign(0,3.712,1.587,4.67,.403,'AIRLOCK    /    A-03')
  box(0,3.26,1.43,3.17,.052,.321,led)
  for(const s of both){
    box(s*2.881,2.722,.165,.197,2.819,.286,steel)
    tube(s*2.891,.105,.309,s*2.891,3.627,.309,.081,copper)
    box(s*2.891,1.127,.317,.277,.511,.291,graphite)
    box(s*2.891,3.643,.317,.277,.343,.291,graphite)
    for(let j=0;j<4;j++)box(2.165*s,2.596+j*.157,1.613,.422,.069,.053,graphite)
  }
  box(0,4.166,.762,5.654,.228,1.837,alloy)
  box(.98,5.456,.28,9.36,1.481,.422,orange)
  sign(.98,5.458,.497,8.934,1.13,'QF  /  TRANSIT   03')
  box(4.915,2.31,.052,2.148,3.856,.53,graphite)
  for(let i=0;i<3;i++){
    box(4.726+i*.415,2.416,.35,.31,3.152,.144,steel)
    tube(4.726+i*.415,.809,.483,4.726+i*.415,3.952,.483,.089,i===1?copper:chalk)
  }
  // Service canopy and charging apparatus. Both suit and rover fit under
  // the diagonal braces on the open side of the vehicle stall.
  box(11,5.374,0,8.803,.472,11.6,steel)
  shade(11,5.062,0,8.803,.55,11.6)
  for(const t of both){
    box(15,2.545,t*4.9,.44,5.09,.44,alloy)
    shade(15,0,t*4.9,.44,5.15,.44)
    box(15,1.139,t*4.9,.46,.83,.46,orange)
    tube(15,3.34,t*4.9,13.3,5.14,t*4.9,.132,steel)
    box(11,5.19,t*4.9,8.49,.273,.424,graphite)
    box(11,5.034,t*4.9,5.645,.067,.123,led)
    box(11,5.365,t*5.81,8,.376,.093,ochre)
  }
  for(let j=0;j<5;j++){
    box(11,5.681,-4.44+j*2.211,8.407,.17,2.118,glass)
    for(let i=-3;i<=3;i++)box(11+i*1.13,5.773,-4.44+j*2.211,.037,.026,2.129,alloy)
  }
  box(11,4.876,5.476,3.3,.54,.25,graphite)
  sign(11,4.877,5.612,3,.382,'LRV   /   12')
  for(const x of [-12.64,-4.88,10,12]){
    box(x,.011,5.108,.096,.022,8.69,ochre)
  }
  for(let i=0;i<16;i++)box(-12.45+i*.486,.013,1.293,.273,.023,.743,ochre,0,.55)
}

// One atlas for all painted markings. The headless physics tests omit
// these canvas-only decals but use the same physical meshes and bounds.
function decals(signs){
  const sheet=document.createElement('canvas'),h=54
  sheet.width=768;sheet.height=h*signs.length
  const ctx=sheet.getContext('2d'),vertices=[],uv=[],indices=[]
  ctx.font='bold 45px Consolas, monospace'
  ctx.textBaseline='middle'
  ctx.textAlign='center'
  for(const [i,{x,y,z,w,h:height,value,ry,color}] of signs.entries()){
    const width=Math.min(sheet.width,h*w/height)
    ctx.fillStyle=color
    ctx.fillText(value,width/2,h*i+h*.51,width-4)
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      vertices.push(x+(a-.5)*w*Math.cos(ry),y+(b-.5)*height,z-(a-.5)*w*Math.sin(ry))
      uv.push(a*width/sheet.width,1-(i+1-b)/signs.length)
    }
    indices.push(4*i,4*i+1,4*i+2,4*i,4*i+2,4*i+3)
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return new T.Mesh(geo,new T.MeshStandardMaterial({map,alphaTest:.35,roughness:.8,
    emissiveMap:map,emissive:0x3e3d38}))
}

// The yard shadow texels cover tens of metres. Project a handful of
// occluders onto a flat, local patch of the apron instead. Redraw the
// combined footprint only when the Sun moves, never once per vehicle.
function silhouettes(shadows){
  const map=document.createElement('canvas'),size=1024,span=120
  map.width=map.height=size
  const ctx=map.getContext('2d'),texture=new T.CanvasTexture(map)
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.79})
  const mesh=new T.Mesh(new T.PlaneGeometry(span,span),mat)
  mesh.position.set(-100,.032,-111)
  mesh.rotation.x=-pi/2
  mesh.renderOrder=2
  const direction=V(),inverse=new T.Quaternion()
  let dx=Infinity,dz=Infinity
  function update(light,q){
    direction.copy(light.position).applyQuaternion(inverse.copy(q).invert())
    const k=direction.y>.128?-1/direction.y:0
    const u=direction.x*k,v=direction.z*k
    if(Math.abs(dx-u)+Math.abs(dz-v)<.003)return
    dx=u;dz=v
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,size,size)
    ctx.scale(size/span,size/span)
    ctx.translate(span/2-mesh.position.x,span/2-mesh.position.z)
    for(const {x,y,z,w,h,d} of shadows){
      ctx.save()
      if(y<1){
        ctx.translate(x,z)
        ctx.scale(.71*w+.11,.71*d+.11)
        const g=ctx.createRadialGradient(0,0,.45,0,0,1)
        g.addColorStop(0,'#000b');g.addColorStop(1,'#0000')
        ctx.fillStyle=g
        ctx.fillRect(-1,-1,2,2)
      }
      ctx.restore()
      if(!k)continue
      ctx.save()
      ctx.translate(x+dx*y,z+dz*y)
      ctx.scale(dx<0?-1:1,dz<0?-1:1)
      const a=w/2,b=d/2,c=Math.abs(dx*h),e=Math.abs(dz*h)
      ctx.beginPath()
      ctx.moveTo(-a,-b);ctx.lineTo(a,-b);ctx.lineTo(a+c,e-b)
      ctx.lineTo(a+c,b+e);ctx.lineTo(c-a,b+e);ctx.lineTo(-a,b)
      ctx.closePath()
      ctx.fillStyle='#000'
      ctx.fill()
      ctx.restore()
    }
    texture.needsUpdate=true
  }
  return {mesh,update}
}

// Light-coloured thermal paint over grey primer. A thin coat of compacted
// dust settles on lower panels; machined hubs and glass stay distinct.
function apronPaint(){
  const mat=new T.MeshStandardMaterial({roughness:.64,metalness:.38})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.dust={value:lunarDust()}
    const vars='varying vec3 depotP,depotN;\n'
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      depotP=(instanceMatrix*vec4(position,1.)).xyz;
      depotN=normalize(mat3(instanceMatrix)*normal);
    `)
    shader.fragmentShader=vars+'uniform sampler2D dust;\n'+shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 n=abs(depotN);
      vec2 t=n.y>max(n.x,n.z)?depotP.xz:n.x>n.z?depotP.zy:depotP.xy;
      float res=max(.0001,length(fwidth(t)));
      float near=1.-smoothstep(.025,.16,res);
      float fines=texture2D(dust,t*.38).r-.5;
      float wash=texture2D(dust,t*vec2(.028,.007)).g-.5;
      vec2 k=abs(fract(t*vec2(.78,1.14))-.5);
      float edge=max(k.x,k.y);
      float seam=smoothstep(.486-res*.12,.497,edge)*near;
      float chip=smoothstep(.442,.49,edge)*smoothstep(.06,.15,fines);
      bool pane=diffuseColor.r<.007 && diffuseColor.b>.024;
      if(pane){
        metalnessFactor=.83;
        roughnessFactor=.208;
        diffuseColor.rgb=vec3(.009,.032,.063);
      }else{
        float chalk=smoothstep(.115,.32,diffuseColor.r);
        float low=1.-smoothstep(0.,1.38,depotP.y);
        diffuseColor.rgb*=.56+.77*wash+.53*fines-.27*chalk*seam;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.064,.07,.078),.48*chip);
        diffuseColor.rgb+=low*vec3(.014,.013,.011)*(.64+wash);
        roughnessFactor+=.108*wash+.17*fines+.11*low;
      }
    `).replace('#include <opaque_fragment>',`
      float ao=.52+.48*smoothstep(-.02,1.74,depotP.y);
      outgoingLight*=ao*(pane?.53:.61);
      #include <opaque_fragment>
    `)
  }
  return mat
}

function flightLine({place,box}){
  for(const {x,z,w,d,entry} of berths){
    place(x,z)
    for(const s of both){
      for(const t of both){
        box(s*(w-3),.02,t*d,6,.025,.34,ochre)
        box(s*(w-.17),.02,t*(d-3),.34,.025,6,ochre)
        box(s*(w-.17),.044,t*(d-2),.12,.023,1.6,warm)
      }
      box(s*(w-.17),.018,0,.086,.018,2*d-12,chalk)
      box(s*5.3,.018,d+7,.15,.015,1.86,led)
    }
    place(entry.x,entry.z)
    const ahead=z+d-entry.z
    for(let i=4;i<ahead;i+=3)for(const s of both)
      box(.48*s,.026,i,.14,.02,1.23,ochre,0,s*.91)
    for(const s of both){
      box(s*2.64,.022,2.2,.31,.021,2.51,ochre)
      box(s*2.64,.034,2.2,.107,.019,1.64,led)
    }
  }
  place(0,0)
}
export function* apronStation(root){
  const k=kit()
  entrance(k)
  yield
  const vehicles=[]
  let terminal
  if(typeof document!=='undefined'){
    terminal=lunarTerminal()
    terminal.root.position.set(stationLock.x,0,stationLock.z)
    root.add(terminal.root)
    yield
    for(const r of yardRovers){
      const model=lunarRover(r.id)
      vehicles.push(model)
      root.add(model.root)
      yield
    }
  }
  flightLine(k)
  const paint=apronPaint()
  const lamp=new T.MeshBasicMaterial({toneMapped:false})
  const parts=[]
  function add(mesh,label){
    mesh.name='Qianfan • transit '+label
    parts.push(mesh)
    root.add(mesh)
  }
  for(const [shape,{transforms,colors}] of k.batches){
    const geo=shape==='round'?new T.CylinderGeometry(1,1,1,20):new T.BoxGeometry()
    const mesh=new T.InstancedMesh(geo,shape==='lamp'?lamp:paint,transforms.length/16)
    mesh.instanceMatrix.array.set(transforms)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
    mesh.computeBoundingSphere()
    add(mesh,shape)
    yield
  }
  let shadow
  if(typeof document!=='undefined'){
    add(decals(k.signs),'markings')
    yield
    shadow=silhouettes(k.shadows)
    add(shadow.mesh,'footprints')
  }
  root.userData.apronView=(range,light,q,eye,apron,parked)=>{
    for(const m of parts)m.visible=range<5000
    if(terminal){
      const x=eye.x-stationLock.x,z=eye.z-stationLock.z
      terminal.root.visible=x*x+eye.y*eye.y+z*z<180**2
      if(terminal.root.visible)terminal.update(apron?.outer??0,apron?.inner??0)
    }
    const cars=apron?.cars??parked??yardRovers
    for(let i=0;i<vehicles.length;i++){
      const model=vehicles[i],car=cars[i],m=model.root
      m.visible=(car.x-eye.x)**2+(car.z-eye.z)**2+(car.y-eye.y)**2<720**2
      if(!m.visible)continue
      m.position.set(car.x,car.y,car.z)
      m.rotation.set(car.pitch,car.yaw,car.roll,'YXZ')
      model.update(car,light,q)
    }
    if(!shadow)return
    shadow.mesh.visible=range<960
    if(shadow.mesh.visible)shadow.update(light,q)
  }
}

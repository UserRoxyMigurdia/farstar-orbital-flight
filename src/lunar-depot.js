import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {lunarDust} from './regolith.js'
import {berths} from './lunar-berths.js'
import {stationLock,yardRovers} from './lunar-layout.js'

const pi=Math.PI,both=[-1,1],V=(...p)=>new T.Vector3(...p)
const chalk=0xbebbb1,porcelain=0xe1ddce,alloy=0x8b8f8c,steel=0x686f76,
  graphite=0x363e46,rubber=0x1f252a,seal=0x101518,glass=0x101f2e,
  orange=0xc66627,ochre=0xd79936,copper=0xa66e4b,red=0x832f29,
  warm=0xffae4c,led=0xc6efff,stop=0xff4325

// Only the nearby landing apron needs hand-sized details. Keep this
// separate from the kilometre-scale hull panel shader and shadow frustum.
function kit(){
  const batches=new Map(),signs=[],shadows=[]
  const pos=V(),q=new T.Quaternion(),e=new T.Euler(),m=new T.Matrix4(),tint=new T.Color()
  const up=V(0,1,0)
  let ox=0,oz=0
  function part(shape,x,y,z,w,h,d,c,turn){
    if(c===led||c===warm||c===stop)shape='lamp'
    if(!batches.has(shape))batches.set(shape,{transforms:[],colors:[]})
    const {transforms,colors}=batches.get(shape)
    m.compose(pos.set(ox+x,y,oz+z),turn,V(w,h,d)).toArray(transforms,transforms.length)
    tint.setHex(c).toArray(colors,colors.length)
  }
  function box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,shape='box'){
    part(shape,x,y,z,w,h,d,c,q.setFromEuler(e.set(rx,ry,rz,'YXZ')))
  }
  function pod(x,y,z,w,h,d,c,rx=0){
    box(x,y,z,w,h,d,c,rx,0,0,'pod')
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
  return {box,pod,tube,sign,shade,place,batches,signs,shadows}
}

// Closed-loop independent suspension and wide grousers on a metal mesh
// tyre. The hub drive and the two wishbones stay inboard of the wheel.
function wheel({box,tube,shade},s,z){
  const x=1.275*s,y=.59
  const rim=(a,b,r,c)=>tube(a*s,y,z,b*s,y,z,r,c)
  for(const t of both){
    tube(.7*s,.98,z+.4*t,1.18*s,.64,z,.056,steel)
    tube(.72*s,.68,z+.34*t,1.19*s,.53,z,.044,graphite)
  }
  tube(.8*s,1.06,z-.44,1.15*s,.63,z,.084,copper)
  rim(.87,1.5,.15,steel)
  rim(1.05,1.51,.556,rubber)
  rim(1.03,1.53,.415,graphite)
  rim(1.53,1.56,.314,alloy)
  rim(1.56,1.58,.23,seal)
  rim(1.58,1.635,.155,orange)
  rim(1.635,1.66,.107,steel)
  shade(x,0,z,.52,1.13,1.1)
  for(let i=0;i<32;i++){
    const a=i*pi/16,c=Math.cos(a),d=Math.sin(a)
    box(x,y+.561*c,z+.561*d,.5,.058,.038,i%4?graphite:steel,a,i%2?.17:-.17)
    if(i%4===0){
      box(1.58*s,y+.26*c,z+.26*d,.065,.16,.046,steel,a)
      box(1.625*s,y+.119*c,z+.119*d,.04,.033,.032,porcelain,a)
    }
  }
}

function rover(k,{x,z,id}){
  k.place(x,z)
  const {box,pod,tube,sign,shade}=k
  const hauler=id==='12'
  shade(0,.69,0,2.36,.61,5.47)
  shade(0,1.29,1.24,2.47,1.75,2.64)
  pod(0,.83,0,2.08,.58,5.52,graphite)
  for(const s of both){
    for(const u of [-2,0,2])wheel(k,s,u)
    box(s*1.17,1.19,0,.83,.095,5.62,alloy)
    box(s*1.57,1.178,0,.048,.12,5.49,steel)
    for(let i=-2;i<=2;i++)box(1.601*s,1.2,i,.027,.059,.54,i%2?porcelain:orange)
    for(const u of both){
      box(s*1.36,1.02,u*2.77,.41,.37,.09,steel,-u*.24)
      box(1.24*s,.83,u*2.8,.28,.18,.17,orange)
      tube(.74*s,.87,u*2.71,.74*s,.63,u*2.96,.052,steel)
    }
    tube(-1.3,.63,s*2.96,1.3,.63,s*2.96,.069,alloy)
    box(0,.81,2.813*s,2.18,.27,.16,rubber)
    for(const t of both)box(.91*t,.838,2.903*s,.19,.076,.035,s===1?warm:stop)
  }
  // Pressurised two-seat cab with angled windscreens, sun visor and
  // roll cage. The lower panes give the crew a view of the wheel tracks.
  pod(0,2.016,1.17,2.42,1.74,2.44,porcelain)
  pod(0,1.49,2.32,2.33,.62,.47,chalk)
  box(0,2.17,2.4,2.29,1.08,.31,graphite,-.22)
  box(0,2.22,2.579,.098,.96,.085,alloy,-.22)
  for(const s of both){
    box(.567*s,2.232,2.569,1.006,.87,.039,glass,-.22)
    box(.567*s,2.585,2.51,1.008,.084,.021,0x273e52,-.22)
    tube(.187*s,1.91,2.688,.913*s,2.093,2.652,.017,seal)
    tube(.476*s,2.031,2.663,.795*s,1.796,2.714,.016,steel)
    for(let j=0;j<4;j++)box(.232*s+j*.183*s,1.106,2.804,.104,.082,.052,graphite)
    tube(1.178*s,1.167,2.591,1.178*s,2.63,2.361,.041,alloy)
    tube(1.178*s,2.63,2.361,1.178*s,2.788,2.093,.041,alloy)
    box(.58*s,1.592,2.56,.72,.228,.061,glass)
    box(1.053*s,1.45,2.61,.238,.235,.21,graphite)
    box(1.053*s,1.47,2.726,.16,.108,.04,led)
    for(let j=0;j<8;j++)box(1.026*s,1.022,j*.62-2.2,.387,.117,.038,steel)
    box(1.23*s,2.19,1.65,.088,.96,1.205,graphite)
    box(1.29*s,2.19,1.65,.051,.805,1.04,glass)
    box(1.23*s,1.84,.446,.12,1.09,.82,alloy)
    box(1.301*s,1.84,.446,.04,.967,.69,porcelain)
    box(1.34*s,2.03,.446,.06,.38,.51,glass)
    box(1.35*s,1.665,.446,.04,.06,.27,graphite)
    tube(1.39*s,1.47,.912,1.39*s,2.41,.912,.026,orange)
    tube(1.31*s,2.48,2.061,1.545*s,2.26,2.078,.031,steel)
    box(1.57*s,2.22,2.06,.14,.224,.15,graphite)
    box(1.221*s,2.62,.464,.1,.329,.69,graphite)
    sign(1.276*s,2.62,.464,.51,.285,id,pi/2*s)
  }
  box(0,1.344,2.604,1.52,.197,.05,graphite)
  sign(0,1.344,2.633,1.21,.176,'ITA    LRV  /  '+id)
  pod(0,2.867,1.31,2.62,.17,2.61,steel)
  box(0,2.916,1.35,2.425,.147,1.85,porcelain)
  box(0,2.963,2.4,1.69,.196,.31,rubber)
  for(let i=-4;i<=4;i++)box(.18*i,2.959,2.567,.126,.107,.034,led)
  tube(-.814,2.95,.82,-.814,3.6,.82,.038,steel)
  box(-.814,3.59,.82,.258,.199,.248,graphite)
  box(-.814,3.62,.949,.142,.072,.044,glass)
  tube(.82,2.95,.79,.82,3.16,.79,.093,alloy)
  box(.82,3.187,.79,.16,.111,.161,warm)
  // The utility vehicle has an open rack and folded sample manipulator.
  // The long-range rover has an enclosed lab and radiator pack.
  if(hauler){
    box(0,1.29,-1.4,2.58,.18,2.64,steel)
    for(const s of both){
      tube(1.22*s,1.64,-.12,1.22*s,1.64,-2.71,.047,orange)
      for(const t of [-.12,-1.38,-2.68])tube(1.22*s,1.3,t,1.22*s,1.65,t,.041,steel)
      pod(.53*s,1.717,-2.16,.95,.686,.964,s>0?orange:chalk)
      for(const a of both)box(.53*s+.32*a,1.74,-2.16,.076,.71,1.01,graphite)
    }
    tube(0,1.35,-.66,0,1.92,-.66,.49,graphite)
    tube(0,1.85,-.66,0,2.71,-2.36,.154,ochre)
    tube(0,2.76,-2.34,0,2.96,-.71,.113,alloy)
    tube(-.26,2.735,-2.35,.26,2.735,-2.35,.23,steel)
  }else{
    pod(0,1.997,-1.38,2.382,1.61,2.495,chalk)
    box(0,2.6,-1.36,2.44,.236,2.21,orange)
    for(const s of both){
      box(1.2*s,1.958,-1.117,.126,.976,1.55,graphite)
      box(1.256*s,1.961,-1.117,.054,.84,1.365,chalk)
      sign(1.286*s,1.99,-1.117,1.122,.464,'MESA  '+id,s*pi/2,'#262e34')
      box(1.19*s,1.946,-2.174,.27,1.26,.498,steel)
      for(let j=0;j<10;j++)box(1.35*s,1.492+j*.093,-2.167,.079,.044,.436,rubber)
      tube(.727*s,1.32,-2.64,.727*s,2.67,-2.64,.156,alloy)
      for(let j=0;j<3;j++)tube(.727*s,1.37+j*.57,-2.64,.727*s,1.484+j*.57,-2.64,.17,graphite)
    }
    box(0,2.815,-1.44,1.895,.131,1.98,glass)
    for(let j=-4;j<=4;j++)box(.21*j,2.886,-1.44,.012,.015,1.979,alloy)
    for(const v of [-2.3,-1.4,-.56])box(0,2.886,v,1.895,.016,.013,alloy)
    pod(0,2,-2.648,1.03,1.492,.1,steel)
    box(0,1.995,-2.72,.894,1.338,.086,porcelain)
    tube(0,2.337,-2.761,0,2.337,-2.822,.243,rubber)
    sign(0,1.756,-2.768,.74,.151,'ACCESS',pi,'#2d343b')
  }
}

// Personnel lift down to the shielded transfer galleries. A separate
// freight lock and a roofed, unpressurised charger share the head house.
function entrance(k){
  const {box,tube,pod,sign,shade}=k
  k.place(stationLock.x,stationLock.z)
  shade(-3.5,0,-4.8,20.9,6.75,9.6)
  shade(0,0,.62,5.5,3.96,1.3)
  pod(-3.5,3.12,-4.9,20.8,6.4,9.36,steel)
  box(-3.5,.42,-4.8,20.87,.92,9.62,graphite)
  box(-3.5,6.26,-4.77,20.91,.45,9.55,chalk)
  for(let i=0;i<8;i++){
    const x=-12.75+i*2.64
    box(x,5.27,-.21,2.56,1.365,.31,chalk)
    box(x,6.53,-4.817,2.31,.17,8.357,alloy)
    box(x,5.422,-9.52,2.56,1.78,.22,alloy)
  }
  // Equipment wing, louvres and sunshades.
  for(const s of both){
    const x=-3.5+s*10.3
    for(let i=0;i<5;i++){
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
  // Recessed pressure seal, maintenance keyway and manual wheel.
  box(0,2.145,.271,5.39,4.29,.657,graphite)
  pod(0,1.875,.755,3.105,3.77,1.178,alloy)
  pod(0,1.683,1.272,2.847,3.43,.333,seal)
  pod(0,1.627,1.41,2.416,3.237,.192,chalk)
  box(0,1.616,1.514,.036,3.214,.022,graphite)
  for(const s of both){
    tube(.58*s,2.242,1.46,.58*s,2.242,1.552,.358,steel)
    tube(.58*s,2.242,1.553,.58*s,2.242,1.591,.277,glass)
    box(.636*s,.596,1.53,1.095,.147,.041,orange)
    for(let j=0;j<4;j++){
      box(1.148*s,.482+j*.715,1.53,.313,.243,.217,steel)
      box(1.148*s,.502+j*.715,1.646,.166,.077,.037,ochre)
    }
    for(let j=0;j<6;j++){
      box(1.544*s,.34+j*.52,1.073,.311,.299,.326,graphite)
      box(1.544*s,.34+j*.52,1.241,.127,.176,.047,alloy)
    }
    box(2.15*s,2.225,.648,.841,3.476,.521,chalk)
    box(1.875*s,2.325,.955,.105,2.433,.082,warm)
    tube(1.482*s,.013,1.58,1.482*s,1.68,1.58,.056,orange)
    tube(1.482*s,1.68,1.58,1.482*s,1.68,1.173,.056,orange)
    box(.345*s,1.267,1.542,.183,.785,.046,graphite)
    box(.345*s,1.267,1.603,.093,.585,.098,steel)
  }
  for(let i=0;i<14;i++){
    const a=i*pi/7,b=(i+1)*pi/7
    tube(.249*Math.sin(a),1.267+.249*Math.cos(a),1.719,
      .249*Math.sin(b),1.267+.249*Math.cos(b),1.719,.029,orange)
  }
  tube(0,1.267,1.489,0,1.267,1.746,.078,steel)
  tube(0,1.02,1.719,0,1.516,1.719,.025,orange)
  tube(-.249,1.267,1.719,.249,1.267,1.719,.025,orange)
  box(2.151,1.5,1.008,.51,.813,.25,graphite)
  box(2.151,1.63,1.141,.374,.267,.053,glass)
  sign(2.151,1.632,1.172,.334,.1,'SEALED',0,'#ffd792')
  box(2.151,1.292,1.151,.086,.081,.041,stop)
  box(0,3.701,1.186,5.486,.648,.583,graphite)
  sign(0,3.712,1.489,4.67,.403,'AIRLOCK    /    A-03')
  box(0,3.35,1.23,3.17,.052,.321,led)
  for(const s of both){
    box(s*2.881,2.722,.165,.197,2.819,.286,steel)
    tube(s*2.891,.105,.309,s*2.891,3.627,.309,.081,copper)
    box(s*2.891,1.127,.317,.277,.511,.291,graphite)
    box(s*2.891,3.643,.317,.277,.343,.291,graphite)
    for(let j=0;j<4;j++)box(2.165*s,3.064+j*.157,.955,.511,.069,.073,steel)
  }
  box(0,4.166,.762,5.654,.228,1.837,alloy)
  box(.98,5.456,.28,9.36,1.481,.422,orange)
  sign(.98,5.458,.497,8.934,1.13,'QF  /  TRANSIT   03')
  box(4.915,2.31,.052,2.148,3.856,.53,graphite)
  for(let i=0;i<3;i++){
    box(4.726+i*.415,2.416,.35,.31,3.152,.144,steel)
    tube(4.726+i*.415,.809,.483,4.726+i*.415,3.952,.483,.089,i===1?copper:chalk)
  }
  // Service canopy and charging apparatus. The gate is sealed, but the
  // vehicle stall is open and the suit can walk under its diagonal braces.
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
  for(const r of yardRovers){
    rover(k,r)
    yield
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
    const geo=shape==='pod'?new RoundedBoxGeometry(1,1,1,1,.084):
      shape==='round'?new T.CylinderGeometry(1,1,1,20):new T.BoxGeometry()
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
  root.userData.apronView=(range,light,q)=>{
    for(const m of parts)m.visible=range<5000
    if(!shadow)return
    shadow.mesh.visible=range<960
    if(shadow.mesh.visible)shadow.update(light,q)
  }
}

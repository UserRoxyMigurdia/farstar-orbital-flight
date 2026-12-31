import * as T from 'three'
import {paint} from './canvas.js'
import {seleneOpening} from './lunar-gate-glsl.js'

const pi=Math.PI,deg=pi/180,sides=[-1,1]
const V=(...a)=>new T.Vector3(...a)
const iron=0x5c6268,black=0x181f27,graphite=0x373e47,steel=0xa3a7a7,
  enamel=0xdad9cd,dust=0xbfb9aa,brass=0xa26b42,oxide=0xb04d24,
  amber=0xffb764,signal=0xff5a2b,ice=0xa4c9e5

// The 192 m repeat covers several maintenance bays. The fasteners, soot
// streaks and hatch patterns are part of the hull, never screen-space noise.
function cladding(){
  let seed=27101
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const map=paint(768,(c,n)=>{
    c.fillStyle='#e1ded8';c.fillRect(0,0,n,n)
    for(let y=0;y<n;y+=64){
      let x=0
      while(x<n){
        const d=Math.min(n-x,32*(1+Math.floor(random()*5)))
        c.fillStyle='rgba(52,49,45,'+(.028+random()**3*.38)+')'
        c.fillRect(x,y,d,64)
        c.strokeStyle='#77726b';c.strokeRect(x+.5,y+.5,d-1,63)
        c.fillStyle='#fffbef';c.fillRect(x+2,y+2,d-3,1)
        c.fillStyle='#685e54'
        for(let i=4;i<d;i+=16)for(const j of [5,58])c.fillRect(x+i,y+j,1.5,1.5)
        if(random()<.23){
          c.fillRect(x+6,y+8,20,27)
          c.fillStyle='#c7c6be'
          for(let j=0;j<6;j++)c.fillRect(x+8,y+10+j*4,16,2)
        }
        x+=d
      }
    }
    for(let i=0;i<8500;i++){
      c.fillStyle='rgba(36,34,26,'+(.015+random()*.12)+')'
      c.fillRect(random()*n,random()*n,random()*4,random()**3*52)
    }
  })
  return map
}

function registration(){
  return paint(1024,(c,w)=>{
    c.scale(1,5)
    c.fillStyle='#25292c';c.fillRect(0,0,w,205)
    c.fillStyle='#c66930';c.fillRect(0,0,30,205)
    c.fillStyle='#ddd9c9'
    c.font='bold 125px Arial'
    c.fillText('ITA',68,145)
    c.fillRect(300,32,3,143)
    c.font='bold 122px Arial'
    c.fillText('S E L E N E',342,131,633)
    c.font='bold 25px Consolas,monospace'
    c.fillText('LUNAR TRANSIT   /   APERTURE 4800 M',352,173)
    c.fillStyle='#221d1826'
    let seed=39
    for(let j=0;j<4300;j++){
      seed=seed*48271%2147483647
      c.fillRect(seed%1024,(seed>>11)%205,1+(seed%6),1.6)
    }
  })
}

// One instanced draw per kind of pressure shell, conduit or emitter. All
// lengths, including the cross-sections of the curved shielding, are metres.
function sector(root,materials,count,offset,build){
  const batches=new Map(),palette=new Map()
  const color=new T.Color(),u=V(),v=V(),w=V()
  const tube=new T.CylinderGeometry(1,1,1,8),cube=new T.BoxGeometry()
  const rot=new T.Quaternion(),vertical=V(0,1,0),zAxis=V(0,0,1)
  const transform=new T.Matrix4()
  function batch(kind){
    if(!batches.has(kind))batches.set(kind,{pos:[],uv:[],colors:[],index:[]})
    return batches.get(kind)
  }
  function face(tone,points,kind='plate'){
    if(!palette.has(tone))palette.set(tone,new T.Color(tone))
    const {r,g,b}=palette.get(tone)
    const {pos,uv,colors,index}=batch(kind),i=pos.length/3
    const normal=u.subVectors(points[1],points[0]).cross(v.subVectors(points[2],points[0]))
    const x=Math.abs(normal.x),y=Math.abs(normal.y),z=Math.abs(normal.z)
    for(const p of points){
      pos.push(p.x,p.y,p.z)
      colors.push(r,g,b)
      uv.push((x>y&&x>z?p.y:p.x)/192,(z>y&&z>x?p.y:p.z)/192)
    }
    for(let j=1;j+1<points.length;j++)index.push(i,i+j,i+j+1)
  }
  // Wind a convex radial profile around the optical axis. End caps at
  // the sector boundaries are omitted on closed hoops.
  function arc(tone,profile,a,b,n,kind='plate',caps=true){
    const slice=t=>profile.map(([r,z])=>V(r*Math.cos(t),r*Math.sin(t),z))
    let points=slice(a*deg)
    if(caps)face(tone,points,kind)
    for(let i=1;i<=n;i++){
      const next=slice((a+(b-a)*i/n)*deg)
      for(let j=0;j<points.length;j++){
        const k=(j+1)%points.length
        face(tone,[points[j],next[j],next[k],points[k]],kind)
      }
      points=next
    }
    if(caps)face(tone,points.reverse(),kind)
  }
  function strip(tone,r,z,width,height,start=-15,end=15,n=8,kind='plate'){
    const x=width/2,y=height/2
    arc(tone,[[r-x,z-y],[r+x,z-y],[r+x,z+y],[r-x,z+y]],start,end,n,kind,end-start<30)
  }
  function stamp(tone,geo,kind){
    const {pos,uv,colors,index}=batch(kind)
    const p=geo.attributes.position,i=pos.length/3
    color.setHex(tone)
    for(let j=0;j<p.count;j++){
      w.fromBufferAttribute(p,j).applyMatrix4(transform)
      const point=w
      pos.push(point.x,point.y,point.z)
      colors.push(color.r,color.g,color.b)
      const normal=u.fromBufferAttribute(geo.attributes.normal,j).transformDirection(transform)
      const x=Math.abs(normal.x),y=Math.abs(normal.y),z=Math.abs(normal.z)
      uv.push((x>y&&x>z?point.y:point.x)/192,(z>x&&z>y?point.y:point.z)/192)
    }
    for(const j of geo.index.array)index.push(i+j)
  }
  function box(tone,x,y,z,a,b,c,angle=0,kind='plate'){
    rot.setFromAxisAngle(zAxis,angle*deg)
    transform.compose(V(x,y,z).applyQuaternion(rot),rot,V(a,b,c))
    stamp(tone,cube,kind)
  }
  function rod(tone,r,a,b,kind='metal'){
    u.subVectors(b,a)
    const d=u.length()
    rot.setFromUnitVectors(vertical,u.normalize())
    transform.compose(v.addVectors(a,b).multiplyScalar(.5),rot,V(r,d,r))
    stamp(tone,tube,kind)
  }
  build({arc,strip,box,rod})
  cube.dispose();tube.dispose()
  for(const [kind,{pos,uv,colors,index}] of batches){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    const mesh=new T.InstancedMesh(geometry,materials[kind],count)
    mesh.castShadow=mesh.receiveShadow=kind!=='lamp'&&kind!=='core'
    for(let i=0;i<count;i++)mesh.setMatrixAt(i,transform.makeRotationZ(i*2*pi/count+offset*deg))
    root.add(mesh)
  }
}

// Twelve independently shielded field sections. The two continuous
// copper buses cross the expansion joints on the outboard side, with a
// separated chord-and-web truss carrying loads around the vacuum sump.
function windings({arc,strip,box,rod}){
  arc(graphite,[[2405,-72],[2438,-118],[2570,-118],[2626,-65],
    [2626,65],[2570,118],[2438,118],[2405,72]],-15,15,16,'plate',false)
  strip(ice,2403,0,4,44,-15,15,16,'core')
  strip(black,2691,0,147,147)
  strip(iron,2866,0,62,89)
  strip(graphite,3004,0,56,82)
  for(const s of sides){
    strip(steel,2412,68*s,16,7,-15,15,16,'metal')
    strip(ice,2431,113*s,11,8,-15,15,16,'core')
    for(let j=0;j<3;j++){
      strip(j===1?steel:brass,2572+j*27,(j===0?117:95)*s,18,20,-15,15,12,'metal')
    }
    strip(iron,2721,89*s,66,52)
    strip(steel,2850,59*s,19,25,-15,15,10,'metal')
    strip(steel,3006,52*s,28,18,-15,15,12,'metal')
    for(let i=-5;i<=5;i++){
      const a=i*2.71
      const p=(r,t,h)=>V(r*Math.cos(t*deg),r*Math.sin(t*deg),h*s)
      rod(iron,11,p(2764,a-1.35,44),p(2845,a+1.35,47))
      rod(steel,7,p(2849,a-1.35,50),p(3006,a+1.35,50))
      rod(iron,9,p(2849,a+1.35,43),p(3006,a-1.35,43))
      rod(iron,6,p(3004,a-1.35,44),p(3006,a+1.35,-44))
      strip(i%3===1?steel:enamel,2498,122*s,96,21,a-1.29,a+1.29,2)
      box(graphite,2497,0,133*s,18,89,7,a)
      box(ice,2497,0,138*s,7,34,4,a,'core')
    }
    // Removable winding covers with a raised leading edge.
    for(let i=-2;i<=2;i++){
      const a=i*4.12
      strip(i===-2?oxide:iron,2691,121*s,121,43,a-2.02,a+2.02,4)
      strip(i===2?steel:dust,2683,147*s,102,11,a-1.94,a+1.94,3)
      box(black,2682,0,154*s,64,130,6,a)
      for(let j=-3;j<=3;j++)box(iron,2682,j*17,159*s,56,6,6,a)
      box(i===-2?oxide:enamel,2736,0,152*s,15,165,15,a)
    }
    for(const side of sides){
      const a=side*12.3
      box(iron,2631,0,137*s,392,160,75,a)
      box(dust,2620,0,176*s,334,137,20,a)
      box(graphite,2620,0,189*s,270,96,18,a)
      box(oxide,2511,0,197*s,54,117,13,a)
      box(steel,2598,0,196*s,101,111,19,a)
      box(ice,2474,0,192*s,16,84,8,a,'core')
      for(const y of sides){
        const p=(r,h)=>V(r,70*y,h*s).applyAxisAngle(V(0,0,1),a*deg)
        rod(steel,9,p(2432,124),p(2482,180))
        rod(steel,9,p(2482,180),p(2798,180))
        rod(steel,9,p(2798,180),p(2881,54))
      }
    }
  }
}

// Deep rectangular service tunnels carry detachable high-current switch
// packs. Alternating sectors show either radiator fins or a tank farm.
function service({box,rod,strip},primary){
  const hull=primary?enamel:steel
  const z=primary?262:171
  box(graphite,2901,0,0,291,477,z*1.52)
  box(iron,2875,0,0,178,784,170)
  box(iron,3043,0,0,181,633,z*.87)
  box(graphite,3122,0,0,136,478,z*1.04)
  box(iron,3169,0,0,95,323,z*.88)
  for(const s of sides){
    box(hull,2881,0,z*.79*s,251,440,z*.24)
    box(black,2923,0,z*.926*s,133,375,14)
    box(oxide,2856,0,z*.945*s,28,408,24)
    box(steel,3110,0,z*.513*s,137,476,37)
    for(const side of sides){
      box(iron,2837,side*228,z*.62*s,92,64,z*.92)
      box(hull,2830,side*228,z*1.08*s,75,51,9)
      box(black,2830,side*228,z*1.104*s,28,48,8)
      const p=(x,y,h)=>V(x,y*side,h*s)
      rod(steel,12,p(2780,228,z*.95),p(2631,299,151))
      rod(steel,15,p(2850,235,z*.96),p(3023,376,56))
      rod(brass,12,p(2908,224,z*.78),p(3152,224,z*.48))
      box(steel,2931,side*320,92*s,234,118,17)
      box(graphite,2936,side*320,110*s,199,84,24)
      for(let j=0;j<4;j++)box(dust,2870+j*44,side*320,126*s,29,86,16)
    }
    if(primary){
      box(iron,2960,0,264*s,233,341,123)
      box(enamel,3007,0,329*s,102,336,13)
      box(oxide,3054,0,338*s,12,336,13)
      box(black,2893,0,323*s,96,311,16)
      for(let j=-4;j<=4;j++)box(steel,2893,j*31,337*s,84,13,19)
      for(let j=-2;j<=2;j++){
        box(graphite,3155,74*j,168*s,132,57,111)
        box(dust,3154,74*j,223*s,130,52,18)
        box(steel,3154,74*j,236*s,97,40,8)
      }
    }else{
      for(let j=-2;j<=2;j++){
        const a=j*72
        rod(iron,29,V(2924,a,152*s),V(2924,a,224*s))
        rod(dust,24,V(2924,a,224*s),V(2924,a,235*s))
        rod(black,15,V(2924,a,235*s),V(2924,a,238*s))
      }
      box(graphite,3167,0,128*s,103,422,64)
      box(iron,3160,0,161*s,110,427,10)
      box(oxide,3187,0,170*s,41,434,17)
      box(amber,3139,0,169*s,7,310,8,0,'lamp')
    }
    for(let j=0;j<4;j++){
      const a=7.36+j*1.81
      strip(iron,3062,s*81,177,27,a-.83,a+.83,2)
      strip(black,3068,s*97,139,6,a-.72,a+.72,2)
      for(const q of sides)box(steel,3062,q*16,101*s,142,4,5,a)
    }
    for(const side of sides){
      box(black,3159,side*268,0,108,35,184)
      box(dust,3172,side*268,104*s,95,29,40)
      box(signal,3203,side*268,129*s,22,22,14,0,'lamp')
      box(amber,2825,side*228,(z*1.109+6)*s,8,25,8,0,'lamp')
    }
  }
}

function beacons(){
  const xyz=[],colors=[],offsets=[]
  const add=(a,r,z,tone,index)=>{
    xyz.push(r*Math.cos(a),r*Math.sin(a),z)
    colors.push(...new T.Color(tone))
    offsets.push(index)
  }
  for(let i=0;i<12;i++){
    const a=i*pi/6
    for(const s of sides)for(const b of sides){
      add(a+b*12.3*deg,2474,204*s,ice,i)
      add(a+b*4.76*deg,3216,139*s,signal,i+12)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('beacon',new T.Float32BufferAttribute(offsets,1))
  return new T.Points(g,new T.ShaderMaterial({
    uniforms:{time:{value:0},current:{value:0}},
    transparent:true,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float beacon;
      uniform float time,current;
      varying vec3 flux;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
        float unit=length(modelMatrix[0].xyz);
        float width=unit*projectionMatrix[1][1]*480./max(.01,-eye.z);
        float pulse=.5+.5*cos(time*3.1-beacon*1.0472);
        float radiance=beacon<12.?(.69+.29*pulse+current):.32+.92*pow(pulse,12.);
        gl_PointSize=clamp(134.*width,2.,36.);
        flux=color*radiance*smoothstep(.001,.056,width);
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 flux;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 q=gl_PointCoord-.5;
        float d=dot(q,q);
        gl_FragColor=vec4(flux,exp(-d*204.)+.21*exp(-d*23.));
      }`
  }))
}

// Above 180 km a service hatch covers less than a pixel in the main
// camera. Preserve the pressure hull, twelve yokes and luminous bore.
function silhouette({strip,box}){
  strip(iron,2592,0,358,206)
  strip(ice,2410,0,16,146,-15,15,8,'core')
  strip(steel,3001,0,57,99)
  for(const s of sides){
    strip(dust,2502,111*s,140,23)
    strip(steel,2698,109*s,120,51)
    box(iron,2631,0,136*s,392,151,101,s*12.3)
  }
  box(iron,2881,0,0,277,748,167)
  box(steel,2980,0,0,356,510,383)
  box(graphite,2931,0,0,228,338,642)
  box(dust,3007,0,0,107,337,673)
  box(iron,3155,0,0,122,389,291)
}

export function makeLunarGate(){
  const root=new T.LOD(),local=new T.Group(),far=new T.Group()
  root.name='ITA • Selene'
  const map=typeof document==='undefined'?null:cladding()
  const surface=(roughness,metalness,texture=null)=>new T.MeshStandardMaterial({
    roughness,metalness,map:texture,vertexColors:true
  })
  const emitter=()=>new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const materials={
    plate:surface(.72,.47,map),
    metal:surface(.5,.76),
    core:emitter(),lamp:emitter()
  }
  sector(local,materials,12,0,windings)
  sector(local,materials,6,30,kit=>service(kit,true))
  sector(local,materials,6,0,kit=>service(kit,false))
  sector(far,materials,12,0,silhouette)
  for(const mesh of far.children)mesh.castShadow=mesh.receiveShadow=false
  far.visible=false
  root.addLevel(local,0)
  root.addLevel(far,180000,.08)
  if(map){
    const paintwork=new T.MeshStandardMaterial({map:registration(),metalness:.29,roughness:.78})
    const markings=new T.InstancedMesh(new T.PlaneGeometry(316,66),paintwork,12)
    const label=new T.Object3D()
    let i=0
    for(const s of sides)for(let j=0;j<6;j++){
      const a=pi/6+j*pi/3
      label.position.set(3007*Math.cos(a),3007*Math.sin(a),337*s)
      label.rotation.set(0,0,a-Math.sign(Math.sin(a))*pi/2)
      if(s<0)label.rotateY(pi)
      label.updateMatrix()
      markings.setMatrixAt(i++,label.matrix)
    }
    markings.receiveShadow=true
    local.add(markings)
  }
  const lights=beacons()
  local.add(lights)
  root.animate=(time,phase=-1,charge=0)=>{
    const current=1-seleneOpening(phase)
    materials.core.color.setRGB(.79+.44*current,.88+.5*current,.95+.5*current)
    lights.material.uniforms.time.value=time
    lights.material.uniforms.current.value=current+.51*charge
  }
  return root
}

import * as T from 'three'
import {kit} from './hardware.js'
import {finish as skin,contactShadows} from './surfaces.js'
const pi=Math.PI,tau=2*pi
const V=(...a)=>new T.Vector3(...a)
const P=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z]
const up=V(0,1,0),ahead=V(0,0,1)

// Sample an expanding, optically thin plume with overlapping Gaussian slices.
// All lit nozzles share one draw call, including during compound manoeuvres.
export function exhaust(root,jets){
  const geo=new T.InstancedBufferGeometry(),points=[],indices=[]
  for(let i=0;i<32;i++){
    const u=i/31,z=u*(.54+.46*u),k=i*4
    points.push(-1,-1,z,1,-1,z,1,1,z,-1,1,z)
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  const attr=()=>new T.InstancedBufferAttribute(new Float32Array(jets.length*4),4).setUsage(T.DynamicDrawUsage)
  const mouth=attr(),flow=attr()
  geo.setAttribute('mouth',mouth)
  geo.setAttribute('flow',flow)
  const mat=new T.ShaderMaterial({
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 mouth,flow;
      varying vec2 offset;
      varying vec3 emission;
      void main(){
        float z=position.z;
        vec4 point=modelViewMatrix*vec4(mouth.xyz+flow.xyz*z,1.);
        vec3 axis=normalize(mat3(modelViewMatrix)*flow.xyz);
        float side=length(cross(normalize(point.xyz),axis));
        // More slices overlap when looking directly into the exhaust.
        float energy=flow.w*(.18+.82*side)*pow(1.-z,2.3)/(1.+2.6*z);
        vec3 hue=mix(vec3(1.,.88,.68),vec3(.43,.66,1.),smoothstep(.02,.36,z));
        emission=hue*energy*smoothstep(.85,4.5,-point.z);
        offset=position.xy;
        point.xy+=offset*(1.96*mouth.w+.32*z*length(flow.xyz));
        gl_Position=projectionMatrix*point;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 offset;
      varying vec3 emission;
      void main(){
        #include <logdepthbuf_fragment>
        float d=dot(offset,offset);
        gl_FragColor=vec4(emission*(exp(-7.8*d)+.11*exp(-3.8*d)),1.);
      }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  mesh.visible=false
  root.add(mesh)
  const previous=V(),rate=V(),impulse=V()
  let lastTime=0
  return (t,burn,spin)=>{
    const dt=t-lastTime
    lastTime=t
    // Attitude control fires on angular acceleration and braking, not while
    // coasting at constant angular velocity. Spin is in ship coordinates.
    if(spin){
      if(dt>0&&dt<.18){
        rate.subVectors(spin,previous).multiplyScalar(1/dt).clampScalar(-6,6)
        impulse.lerp(rate,1-Math.exp(-dt*30))
      }else if(dt!==0)impulse.setScalar(0)
      previous.copy(spin)
    }
    let count=0
    const forward=Math.max(0,-burn.z)
    for(const jet of jets){
      const {tip,axis,radius,reach,mode}=jet
      let power
      if(mode==='main')power=forward
      else if(mode==='retro')power=burn.z/.715
      else if(mode==='boost')power=(forward-1)*.7
      else{
        // Opposite ends receive equal translation but opposite differential
        // pressure for yaw/pitch. The side-to-side pair supplies roll torque.
        const x=burn.x/.485+Math.sign(tip.z)*impulse.y*.14-Math.sign(tip.y)*impulse.z*.083
        const y=burn.y/.485-Math.sign(tip.z)*impulse.x*.14+Math.sign(tip.x)*impulse.z*.083
        power=-axis.x*x-axis.y*y
      }
      if(power<.014)continue
      const heat=Math.min(1.36,Math.sqrt(power))
      const length=reach*(.31+.69*heat)
      const flicker=1+.052*Math.sin(83*t+tip.x*3+tip.y)
      mouth.setXYZW(count,tip.x,tip.y,tip.z,radius)
      flow.setXYZW(count,axis.x*length,axis.y*length,axis.z*length,
        flicker*heat*(mode==='main'?.45:.58))
      count++
    }
    geo.instanceCount=count
    mesh.visible=count>0
    if(count)mouth.needsUpdate=flow.needsUpdate=true
  }
}

export function spacecraft(){
  const root=new T.Group()
  root.name='YX-07'
  const {add,cyl,box,line,ring,finish}=kit(root)
  const {alloy,nickel,graphite,burnt,dark,tile,foil,silver,wrap,shroud,rails,ink,glass,array,liner,stripe}=skin
  const emissions=[]
  const pipe=(m,r,...points)=>{
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    add(m,new T.TubeGeometry(path,points.length*3,r,6,false))
  }
  function sleeve(m,z0,z1,r0,r1=r0,angle=0,arc=tau,repeat=1,segments=Math.ceil(88*arc/tau)){
    const g=new T.CylinderGeometry(r1,r0,z1-z0,segments,1,true,pi/2+angle,arc).rotateX(pi/2)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      if(m===ink){
        if(angle>pi/2)uv.setXY(i,v,1-u)
        else uv.setXY(i,1-v,u)
      }
      else uv.setXY(i,u*repeat,v)
    }
    add(m,g,0,0,(z1+z0)/2)
  }
  function radial(m,r,a,z,tan,depth,len,edge=0){
    box(m,...P(r,a,z),depth,tan,len,edge,0,0,a)
  }
  function cylinder(m,p,dir,r,depth,base=r,sub=24,open=false){
    const q=new T.Quaternion().setFromUnitVectors(up,V(...dir).normalize())
    add(m,new T.CylinderGeometry(r,base,depth,sub,1,open).applyQuaternion(q),...p)
  }
  function rim(m,p,dir,r,t,sub=28){
    const q=new T.Quaternion().setFromUnitVectors(ahead,V(...dir).normalize())
    add(m,new T.TorusGeometry(r,t,7,sub).applyQuaternion(q),...p)
  }
  function projection(base,dir,d){return V(...base).addScaledVector(V(...dir),d).toArray()}
  function smallBell(base,direction,size){
    const dir=V(...direction).normalize().toArray(),p=n=>projection(base,dir,n*size)
    cylinder(graphite,p(.17),dir,.4*size,.54*size,.56*size,16)
    cylinder(burnt,p(.94),dir,.81*size,1.12*size,.35*size,24,true)
    cylinder(dark,p(.95),dir,.766*size,1.12*size,.328*size,24)
    rim(alloy,p(1.5),dir,.805*size,.054*size,24)
    rim(alloy,p(.63),dir,.463*size,.047*size,16)
    return p(1.58)
  }
  function thruster(base,direction,size,reach,mode){
    const tip=V(...smallBell(base,direction,size))
    emissions.push({tip,axis:V(...direction).normalize(),radius:size*.8,reach,mode})
  }
  // Forward capture ring, guidance petals and the tapered orbital cabin.
  cyl(graphite,0,0,-6.075,.81,.66,.81,48)
  cyl(nickel,0,0,-6.36,.931,.17,.931,64)
  cyl(dark,0,0,-6.46,.795,.04,.795,64)
  ring(alloy,0,0,-6.492,.702,.042)
  cyl(tile,0,0,-6.49,.62,.035,.62,36)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    radial(i%4===0?alloy:graphite,.847,a,-6.482,i%4===0?.415:.095,.104,i%4===0?.35:.14,.013)
    radial(alloy,.853,a,-6.036,.111,.192,.484,.024)
  }
  cyl(dark,0,0,-4.543,2.051,2.674,.877,72)
  sleeve(silver,-5.944,-5.724,.87,1.052,0,tau,3)
  for(let i=0;i<16;i++){
    const a=tau*i/16,arc=tau/16-.009
    sleeve(i%4===2?tile:wrap,-5.705,-3.384,1.064,2.044,a,arc,1,8)
    line(alloy,.014,P(1.099,a,-5.634),P(2.047,a,-3.385))
    radial(graphite,2.04,a,-3.362,.082,.067,.216,.009)
  }
  sleeve(shroud,-3.35,-3.101,2.068,2.087,0,tau,5)
  ring(nickel,0,0,-3.365,2.041,.037,88)
  // Recessed conical pressure windows with two independent seals.
  for(const a of [pi*.29,pi*.71,pi*1.29,pi*1.71,-.04,pi+.04]){
    const axis=V(...P(1,a,-.422)).normalize().toArray()
    const pos=P(1.649,a,-4.331)
    const p=t=>projection(pos,axis,t)
    cylinder(graphite,p(.011),axis,.394,.138,.45,12)
    cylinder(alloy,p(.085),axis,.332,.061,.362,24)
    cylinder(dark,p(.12),axis,.285,.04,.295)
    cylinder(glass,p(.139),axis,.243,.01,.243,32)
    rim(nickel,p(.146),axis,.273,.015)
    for(let i=0;i<8;i++){
      const angle=tau*i/8
      const pt=V(...p(.111)).addScaledVector(V(...P(1,a+pi/2,0)),.311*Math.sin(angle))
      pt.addScaledVector(V(...P(.422,a,1)).normalize(),.311*Math.cos(angle))
      cylinder(graphite,pt.toArray(),axis,.019,.024,.019,6)
    }
  }
  // Permanent equipment bay with bolted curved cladding and two service hatches.
  cyl(graphite,0,0,-2.122,2.052,1.964,2.052,72)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    sleeve(tile,-3.061,-1.234,2.101,2.101,a+.004,tau/12-.009,1,10)
    for(const z of [-2.939,-1.339]){
      radial(nickel,2.112,a+.067,z,.069,.021,.062)
      radial(graphite,2.114,a-.061,z,.049,.022,.051)
    }
    if(i%3===0){
      const yaw=a+.255
      radial(graphite,2.086,yaw,-2.37,.487,.087,.943,.042)
      for(let k=0;k<9;k++)radial(alloy,2.13,yaw,-2.76+.096*k,.436,.038,.039)
      radial(stripe,2.105,yaw,-1.59,.312,.024,.085)
    }
  }
  for(const z of [-3.096,-1.189])ring(nickel,0,0,z,2.076,.043,80)
  for(const a of [.8,pi-.8,pi*1.5]){
    const n=P(1,a,0)
    const p=r=>P(r,a,-2.152)
    cylinder(graphite,p(2.094),n,.558,.138,.573,32)
    cylinder(alloy,p(2.163),n,.516,.108,.52,36)
    rim(nickel,p(2.219),n,.472,.034)
    cylinder(tile,p(2.213),n,.42,.059,.418,32)
    radial(graphite,2.261,a,-2.156,.323,.038,.096)
    line(rails,.023,P(2.323,a-.069,-2.163),P(2.323,a+.069,-2.163))
    for(let j of [-1,1])radial(alloy,2.276,a+j*.069,-2.163,.068,.126,.092)
  }
  // Insulated utility tunnel, wiring looms and two symmetric array gimbals.
  cyl(dark,0,0,-.65,1.882,1.117,1.903,64)
  sleeve(foil,-1.143,-.12,1.96,1.96,0,tau,6)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    line(i%3?alloy:graphite,.031,P(1.991,a,-1.125),P(2.132,a+.12,-.07))
    if(i%4===1){
      for(let j=0;j<3;j++)pipe([nickel,burnt,graphite][j],.031,P(2.067,a+j*.037,-1.16),P(2.145,a+j*.037,-.931),P(2.145,a+j*.037,-.39),P(2.117,a+j*.037,-.118))
    }
  }
  for(const s of [-1,1]){
    const at=(x,y=0,z=-.639)=>[s*x,y,z]
    const dir=[s,0,0]
    box(shroud,...at(2.031),.517,.836,.857,.064)
    cylinder(nickel,at(2.458),dir,.367,.466,.367)
    cylinder(foil,at(2.738),dir,.391,.375,.391)
    cylinder(graphite,at(3.12),dir,.197,.491)
    for(let i=0;i<4;i++)rim(alloy,at(2.941+i*.076),dir,.206,.023)
    const rot=.362
    const wing=(x,v,e=0)=>at(x,e*Math.cos(rot)-v*Math.sin(rot),-.639+e*Math.sin(rot)+v*Math.cos(rot))
    for(const v of [-1,1]){
      line(alloy,.041,wing(3.28,0),wing(3.887,1.361*v))
      line(graphite,.032,wing(3.28,0),wing(3.91,.577*v))
      line(nickel,.032,wing(3.884,1.383*v),wing(11.362,1.383*v))
      pipe(burnt,.021,at(2.37,.37),at(2.84,.434),at(3.16,.318),wing(3.86,1.31*v))
    }
    for(let i=0;i<3;i++){
      const x=5.112+i*2.501
      // Separate photovoltaic faces, aluminium frame and harness on the back.
      box(graphite,...wing(x,0),2.414,.062,2.681,0,rot)
      add(array,new T.PlaneGeometry(2.395,2.666),...wing(x,0,.034),rot-pi/2)
      for(const sign of [-1,1]){
        line(alloy,.022,wing(x+1.217*sign,-1.39),wing(x+1.217*sign,1.39))
        line(alloy,.017,wing(x-1.206,sign*1.34,-.044),wing(x+1.206,-sign*1.34,-.044))
        box(rails,...wing(x+1.218*sign,.95*sign),.099,.123,.144,.011,rot)
      }
      for(let j=0;j<5;j++)line(j===2?alloy:graphite,.012,wing(x-1.201,-1.34+j*.67,.039),wing(x+1.201,-1.34+j*.67,.039))
    }
    line(nickel,.028,wing(3.31,0),wing(3.912,0))
  }
  // Radiators and the service module's insulated load-bearing cylinder.
  cyl(graphite,0,0,1.802,2.117,3.84,2.117,72)
  sleeve(silver,-.108,.093,2.156,2.231,0,tau,7)
  for(const z of [.091,2.719,3.674])ring(nickel,0,0,z,2.207,.046,84)
  for(let i=0;i<16;i++){
    const a=i*pi/8, arc=pi/8
    sleeve(i%4===0?wrap:tile,.146,2.647,2.218,2.218,a+.008,arc-.016,1,7)
    for(let j of [0,1]){
      const k=a+(j?.037:arc-.037)
      line(alloy,.014,P(2.227,k,.208),P(2.227,k,2.604))
    }
    if(i%4===1||i%4===2){
      for(let j=0;j<8;j++){
        const k=a+.069+j*.037
        line(i%4===2?alloy:graphite,.011,P(2.219,k,.251),P(2.219,k,2.423))
      }
    }
    for(const z of [.294,2.544])radial(alloy,2.209,a,z,.095,.071,.11,.018)
    sleeve(i%4===3?shroud:foil,2.77,3.655,2.173,2.173,a,arc-.004)
    line(nickel,.029,P(2.206,a,2.722),P(2.21,a,3.662))
  }
  for(const a of [0,pi]){
    sleeve(tile,.231,2.534,2.252,2.252,a-.384,.768,1,16)
    sleeve(ink,.238,2.527,2.257,2.257,a-.38,.76,1,16)
  }
  for(const a of [pi/2,pi*1.5]){
    for(let j=-1;j<=1;j++)radial(shroud,2.22,a+j*.208,1.403,.398,.164,2.37,.053)
    for(let i=0;i<3;i++){
      const k=a+(i-1)*.049
      pipe(i===2?rails:nickel,.039,P(2.108,k,-1.28),P(2.341,k,-.85),P(2.393,k,.143),P(2.397,k,2.384),P(2.292,k,3.37),P(2.013,k,3.899))
    }
    for(let k=0;k<6;k++)radial(alloy,2.406,a,.334+k*.393,.441,.077,.069,.01)
  }
  // Fore and aft RCS quads straddle the centre of mass. In each quadrant the
  // two translation bells vent along body X and Y, clear of the solar wings.
  for(let i=0;i<4;i++){
    const a=pi/4+i*pi/2
    for(const end of [-1,1]){
      const z=end*3.152
      radial(graphite,2.254,a,z,.81,.449,.909,.067)
      radial(silver,2.515,a,z,.744,.326,.849,.042)
      radial(alloy,2.666,a,z,.755,.104,.527,.027)
      const base=P(2.563,a,z)
      for(const axis of [[Math.sign(base[0]),0,0],[0,Math.sign(base[1]),0]]){
        thruster(projection(base,axis,.174),axis,.214,3.66,'side')
      }
      for(const j of [-1,1]){
        line(rails,.023,P(2.591,a+j*.132,z-.369),P(2.614,a+j*.132,z+.369))
        // The retro pair is splayed away from the pressure hull.
        thruster(P(2.524,a+j*.077,z+end*.39),P(end<0?.55:.14,a+j*.16,end),
          .199,end<0?4.52:2.56,end<0?'retro':'boost')
      }
    }
    for(const z of [.191,1.162,2.17]){
      radial(nickel,2.247,a,z,.122,.102,.126)
      radial(nickel,2.247,a,z+.133,.122,.102,.126)
    }
    line(rails,.033,P(2.318,a,-.302),P(2.318,a,2.511))
  }
  // Aft equipment deck. Offset the tank saddles and the pressurant vessels.
  cyl(shroud,0,0,3.753,2.159,.175,2.208,80)
  sleeve(foil,3.683,3.905,2.202,2.065,0,tau,8)
  ring(nickel,0,0,3.921,2.061,.034,80)
  cyl(foil,0,0,3.906,1.996,.067,1.996,72)
  cyl(graphite,0,0,4.056,.952,.348,1.145,48)
  ring(alloy,0,0,4.241,.936,.038)
  for(let i=0;i<8;i++){
    const a=i*pi/4
    if(i%2===0){
      add(silver,new T.SphereGeometry(.479,32,22).scale(1,1,1.19),...P(1.464,a,4.127))
      ring(nickel,...P(1.464,a,4.172),.478,.033)
      cyl(burnt,...P(1.464,a,4.703),.095,.123,.13,16)
      pipe(alloy,.031,P(1.464,a,4.734),P(1.37,a+.098,4.763),P(1.172,a+.191,4.693),P(.561,a+.423,4.468))
    }else{
      radial(graphite,1.582,a,4.065,.663,.611,.343,.066)
      radial(foil,1.588,a,4.298,.581,.559,.258,.038)
      for(const j of [-1,1])smallBell(P(1.598,a+j*.094,4.423),P(.115,a,1),.168)
    }
    const k=a+pi/8
    for(const j of [-1,1]){
      line(j===1?nickel:alloy,.04,P(2.011,k+j*.088,3.952),P(.714,k,4.776))
      pipe(j===1?rails:burnt,.028,P(2.027,k+j*.022,3.919),P(1.821,k+j*.022,4.226),P(1.342,k+j*.063,4.198),P(.752,k+j*.025,4.39))
    }
    radial(alloy,2.102,k,3.934,.167,.19,.118,.01)
  }
  // Regeneratively cooled chamber with welded stiffeners and a flared graphite nozzle.
  cyl(burnt,0,0,4.445,.571,.427,.792,48)
  for(let i=0;i<7;i++)ring(i%3===0?nickel:graphite,0,0,4.258+i*.066,.787-.033*i,.047)
  cyl(dark,0,0,4.756,.484,.24,.628,48)
  const profile=[[4.714,.424],[4.821,.429],[4.931,.468],[5.174,.619],[5.403,.757],[5.71,.921],[6.046,1.057],[6.331,1.132],[6.541,1.172]]
  for(let i=1;i<profile.length;i++){
    const [z0,r0]=profile[i-1],[z1,r1]=profile[i]
    sleeve(i<=4?burnt:graphite,z0,z1,r0,r1,0,tau,1,96)
    const shell=new T.CylinderGeometry(r1-.028,r0-.028,z1-z0,96,1,true).rotateX(pi/2)
    const uv=shell.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setY(j,T.MathUtils.mapLinear(uv.getY(j),0,1,(z0-4.71)/1.831,(z1-4.71)/1.831))
    add(liner,shell,0,0,(z0+z1)*.5)
    for(let k=0;k<4;k++)ring(burnt,0,0,z0+(z1-z0)*k/4,r0+(r1-r0)*k/4,.01,72)
    if(i===4||i===6)ring(alloy,0,0,z1,r1+.026,.026,96)
    if(i===8)ring(alloy,0,0,z1,r1-.011,.025,96)
  }
  for(let i=0;i<18;i++){
    const a=tau*i/18
    pipe(i%3===1?burnt:alloy,.016,...profile.slice(0,6).map(([z,r])=>P(r+.026,a,z)))
  }
  // Steerable communications dish on a deployable mast.
  const pole=V(-1.12,3.188,.579),normal=V(-.858,.416,.31).normalize()
  const dish=new T.LatheGeometry([[.001,0],[.18,.015],[.36,.062],[.56,.142],[.704,.231]].map(([r,y])=>new T.Vector2(r,y)),48)
  const glazed=tile.clone();glazed.side=T.DoubleSide
  add(glazed,dish.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,normal)),...pole)
  for(let j of [-1,1]){
    line(nickel,.041,[-.939+j*.322,2.047,.727],[...pole])
    line(graphite,.036,[-1.304,1.881,.74+j*.39],[...pole])
  }
  const center=pole.clone().addScaledVector(normal,.231)
  const focus=pole.clone().addScaledVector(normal,.698)
  rim(alloy,[...center],[...normal],.703,.016,48)
  cylinder(graphite,pole.toArray(),[...normal],.137,.349,.132)
  cylinder(rails,focus.toArray(),[...normal],.099,.158,.091)
  for(let i=0;i<3;i++){
    const offset=V().crossVectors(normal,up).normalize().multiplyScalar(.674).applyAxisAngle(normal,i*tau/3)
    line(alloy,.014,[...center.clone().add(offset)],[...focus])
  }
  line(graphite,.023,[.551,2.176,1.731],[.654,3.5,1.889])
  line(alloy,.009,[.654,3.5,1.889],[.708,4.263,1.971])
  finish()
  // The salvage target and a flyable transport may coexist. Their voxel
  // samplers must not overwrite one another or the shared surface library.
  for(const part of root.children){
    if(part.material?.isMeshStandardMaterial)part.material=part.material.clone()
  }
  contactShadows(root)
  // Only show exhaust when firing. The bell is completely dark during coast.
  const core=new T.Mesh(new T.CircleGeometry(.437,40),new T.MeshBasicMaterial({color:0xfff3d4,toneMapped:false,transparent:true,depthWrite:false}))
  core.position.z=4.882
  root.add(core)
  emissions.push({tip:V(0,0,5.46),axis:ahead,radius:.698,reach:10.4,mode:'main'})
  const vent=exhaust(root,emissions)
  const lamp=new T.PointLight(0xffd5a1,0,5)
  lamp.position.set(0,0,6.065);root.add(lamp)
  root.animate=(t,burn,spin)=>{
    const power=Math.max(0,-burn.z)
    core.visible=power>.014
    core.material.opacity=Math.min(1,power*2.1)
    lamp.intensity=power*3.3
    vent(t,burn,spin)
  }
  return root
}

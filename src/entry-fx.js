import * as T from 'three'
import {prototypes} from './prototypes.js'

const V=(...v)=>new T.Vector3(...v)
const clamp=T.MathUtils.clamp
// Half-width, half-height, bow and stern distances from mass centre.
// The shock is constructed in the air-velocity frame, not camera space.
const sizes={
  transport:[5,4,7,7],falcon:[6,3,8,8],keel:[7,6,11,11],heavy:[9.2,8,27,27],
  tower:[10,40,34,43,-15],cargo:[14,19,24,26,6],halo:[41,33,25,24],
  sail:[7,7,21,21],torch:[6,6,51,51]
}
for(const [hull,spec] of Object.entries(prototypes)){
  if(spec.scale)sizes[hull]=sizes[hull].map(n=>n*spec.scale)
}
export function entryCamera(f,camera,zoom,cloud){
  const {up,direction}=f.air
  const [x,y,bow,aft,offset=0]=sizes[f.hull]
  const length=Math.max(2*y,bow+aft,f.sail?f.rig.spread*114:0,x*1.28)
  const side=V().crossVectors(direction,up)
  if(side.lengthSq()<.0001){
    side.set(1,0,0).applyQuaternion(f.q).projectOnPlane(direction)
    if(side.lengthSq()<.0001)side.set(0,1,0).applyQuaternion(f.q).projectOnPlane(direction)
  }
  side.normalize()
  // Ease around to see the oncoming cloud and leave room behind the hull.
  const eye=side.addScaledVector(direction,.19+.19*cloud).addScaledVector(up,.33-.17*cloud).normalize()
  const focus=V(0,offset,0).applyQuaternion(f.q).addScaledVector(direction,-(.13+.065*cloud)*length)
  const steep=T.MathUtils.smoothstep(Math.abs(direction.dot(up)),.69,.98)
  const distance=length*zoom*Math.max(1.38+.2*cloud+.39*steep,2.0/camera.aspect)
  camera.position.copy(focus).addScaledVector(eye,distance)
  camera.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(camera.position,focus,up))
  camera.rotateZ(-.093)
}

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float elapsed;
uniform vec3 extent;
uniform float bow;
uniform float life;
varying vec2 st;
varying vec3 eye;
varying float layerId;
void main(){
  float u=position.x;
  float z=position.y*position.y*3.4;
  float a=u*6.2831853;
  float t=elapsed;
  float stream=z-t*1.7;
  float shell=position.z;
  float wave=.063*sin(stream*9.+sin(a*5.-t)+a*3.)+.041*cos(13.*a+stream*22.)+.023*sin(29.*a-3.*stream+t*11.);
  float flare=smoothstep(.02,.96,z);
  float radius=sqrt(1.-exp(-z*17.))*(1.11+shell*.14)+z*(.49+shell*.18);
  radius*=1.+wave*flare+.047*sin(a*6.+stream)*smoothstep(.01,.22,z);
  vec2 xy=vec2(cos(a),sin(a))*extent.xy*radius;
  xy+=extent.xy*vec2(.075*sin(stream*6.2),.086*cos(stream*9.7))*z;
  vec3 local=vec3(xy,z*extent.z-bow-extent.z*(.037+.017*shell));
  vec4 p=modelViewMatrix*vec4(local,1.);
  eye=-p.xyz;
  gl_Position=projectionMatrix*p;
  #include <logdepthbuf_vertex>
  st=vec2(u,z);
  layerId=shell;
}
`

const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D eddies;
uniform float elapsed,life,heat;
uniform vec3 gas;
varying vec2 st;
varying vec3 eye;
varying float layerId;
void main(){
  #include <logdepthbuf_fragment>
  float u=st.x,z=st.y;
  float trail=z-elapsed*1.7;
  float bend=.027*sin(9.*trail+sin(6.283*u*5.+elapsed))+.014*cos(7.*trail+layerId*2.);
  float s=u+bend*smoothstep(.02,1.5,z);
  float broader=texture2D(eddies,vec2(s,trail*.12+layerId*.19)).r;
  float finer=texture2D(eddies,vec2(s*3.,trail*.33+broader*.14)).r;
  float streak=texture2D(eddies,vec2(s*5.+broader*.094,trail*.48)).g;
  float edge=1.-abs(dot(normalize(cross(dFdx(eye),dFdy(eye))),normalize(eye)));
  float grazing=pow(clamp(edge,0.,1.),2.);
  float chill=z*(.67+.62*(1.-heat));
  float pattern=clamp(broader*.6+finer*.58+streak*.49-.25,.0,1.25);
  float falloff=1.-smoothstep(.098,1.1+1.9*heat,z+.53*(1.-pattern));
  float filaments=pow(pattern,3.)*(.27+.73*streak);
  float nose=exp(-z*7.);
  float shock=exp(-z*1.92);
  float opacity=(.025+.24*grazing)*shock*(.26+pattern)+.184*nose*(.27+.98*pattern);
  opacity+=(.062+.42*grazing)*filaments*falloff;
  float hot=clamp((.42*shock+.51*nose+.29*grazing+.18*pattern)*(.56+.44*heat)-chill*.22,0.,1.);
  vec3 tint=mix(gas*vec3(1.,.75,.55),vec3(1.,.29,.045),.58*(1.-exp(-z*3.)));
  tint=mix(tint,vec3(1.,.94,.83),pow(hot,4.3)*.74);
  gl_FragColor=vec4(tint,life*opacity*(.37+.88*heat));
}
`

// A seamless elongated noise field. The main shock and its turbulent
// sheath use different advecting coordinates, stable across frame rates.
function turbulence(){
  let seed=31037
  const rand=()=>(seed=seed*16807%2147483647)/2147483647
  const w=512,h=256,data=new Uint8Array(w*h*4),smooth=x=>x*x*(3-2*x)
  for(let l=0;l<5;l++){
    const nx=16<<l,ny=4<<l
    const vals=Float32Array.from({length:nx*ny},rand)
    for(let j=0;j<h;j++){
      const v=j/h*ny,y=Math.floor(v),fy=smooth(v-y)
      for(let i=0;i<w;i++){
        const u=i/w*nx,x=Math.floor(u),fx=smooth(u-x)
        const row=k=>vals[k*nx+x]*(1-fx)+vals[k*nx+(x+1)%nx]*fx
        const t=row(y)*(1-fy)+row((y+1)%ny)*fy,k=4*(j*w+i)
        data[k]+=Math.round(255*[.37,.255,.18,.12,.075][l]*t)
        if(l>=3)data[k+1]+=Math.floor(127*t)
        data[k+3]=255
      }
    }
  }
  const map=new T.DataTexture(data,w,h)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
function sheathGeometry(compact){
  const positions=[],tris=[]
  const n=compact?64:100,m=compact?55:86
  for(const layer of compact?[-.72,.67]:[-1,-.32,.24,1]){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const a=positions.length/3
      positions.push(i/n,j/m,layer)
      if(j<m&&i<n)tris.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(tris)
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  return geo
}

export function entryEffects(scene,compact){
  const group=new T.Group()
  group.visible=false
  scene.add(group)
  const uniforms={extent:{value:V()},bow:{value:1},elapsed:{value:0},life:{value:0},heat:{value:0},
    gas:{value:new T.Color()},eddies:{value:null}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false})
  material.forceSinglePass=true
  const shell=new T.Mesh(sheathGeometry(compact),material)
  shell.frustumCulled=false;shell.renderOrder=4
  const light=new T.PointLight(0xff7031,0,80)
  const count=compact?210:530
  const geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(6*count),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(6*count),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',points);geo.setAttribute('color',colors)
  const sparks=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}))
  sparks.frustumCulled=false;sparks.renderOrder=5
  group.add(shell,light,sparks)
  const noseView=makeNoseView(scene,uniforms)
  const spindrift=makeSpindrift(scene,compact,uniforms.eddies)
  const axisX=V(),axisY=V(),axisZ=V(),m=new T.Matrix4()
  const frac=x=>x-Math.floor(x),random=i=>frac(Math.sin(i*125.93+71.15)*43758.5453)
  const seeds=Array.from({length:count},(_,i)=>[random(i),random(i+count),random(i+count*2),random(i+count*3)])
  return (f,camera,first,elapsed,cloud)=>{
    const a=f.air,age=f.impact?f.wreckTime:0
    const life=a?Math.pow(a.glow,1.6)*Math.exp(-age*2.4):0
    group.visible=life>.003&&!first
    noseView.visible=life>.003&&first
    if(life>.003||cloud>.01)uniforms.eddies.value??=turbulence()
    spindrift(f,cloud,first)
    if(life<=.003)return
    uniforms.elapsed.value=elapsed
    uniforms.heat.value=a.glow
    uniforms.gas.value.setHex(a.profile.plasma).convertLinearToSRGB()
    if(first){
      const forward=noseView.material.uniforms.wind.value
      forward.copy(a.direction).applyQuaternion(camera.quaternion.clone().invert())
      const focal=Math.tan(camera.fov*Math.PI/360)
      noseView.material.uniforms.lens.value.set(camera.aspect*focal,focal)
      return
    }
    const [width,height,nose,tail,offset=0]=sizes[f.hull]
    const dims=V(width,height,(nose+tail)/2)
    if(f.sail)dims.x=dims.y=7+49*f.rig.spread
    axisZ.copy(a.direction).negate()
    axisY.set(0,1,0).applyQuaternion(f.q).projectOnPlane(axisZ)
    if(axisY.lengthSq()<.0001)axisY.set(1,0,0).applyQuaternion(f.q).projectOnPlane(axisZ)
    axisY.normalize()
    axisX.crossVectors(axisY,axisZ)
    group.quaternion.setFromRotationMatrix(m.makeBasis(axisX,axisY,axisZ))
    group.position.set(0,offset,(tail-nose)*.5).applyQuaternion(f.q)
    const inv=f.q.clone().invert()
    const project=v=>v.clone().applyQuaternion(inv).multiply(dims).length()
    const bow=project(axisZ),length=Math.max(2*bow,.65*Math.max(dims.x,dims.y))
    const w=project(axisX),h=project(axisY)
    uniforms.extent.value.set(w,h,length)
    uniforms.bow.value=bow
    uniforms.life.value=life*(compact?1.44:.88)*(1-cloud*.34)
    light.color.setHex(a.profile.plasma)
    light.position.set(0,0,-bow-.155*length)
    light.distance=length*2.1
    light.intensity=length**2*life*2.1
    // Incandescent ablation streaks start on the windward half and
    // accelerate towards the wake. Keep the bright end on the leading tip.
    const visible=Math.floor(count*clamp((a.glow-.31)*1.44,0,1))
    geo.setDrawRange(0,2*visible)
    for(let i=0;i<visible;i++){
      const [phase,angle,velocity,spread]=seeds[i]
      const t=frac(phase+elapsed*(.98+velocity*1.54))
      const az=angle*Math.PI*2
      const r=.78+.42*spread+t*(.6+2*velocity)
      const x=Math.cos(az)*r*w,y=Math.sin(az)*r*h
      const z=-bow+length*(.086+.54*spread+t*(1.76+t))
      const d=length*(.012+.17*t)*(.55+spread)
      points.setXYZ(2*i,x,y,z)
      points.setXYZ(2*i+1,x*(1+.16*t),y*(1+.16*t),z+d)
      const e=(.4+spread)*life*(1-t)**1.4*(.74+.26*Math.sin(i+elapsed*32))
      colors.setXYZ(2*i,e,e*(.35+.47*spread),e*.24)
      colors.setXYZ(2*i+1,e*.21,e*.046,e*.01)
    }
    points.needsUpdate=colors.needsUpdate=true
  }
}

function makeNoseView(scene,uniforms){
  // The camera aperture sits in the stagnation region. Project the viewing
  // rays against the flow so the bright side moves as the pilot turns.
  const mat=new T.ShaderMaterial({uniforms:{...uniforms,wind:{value:V()},lens:{value:new T.Vector2()}},
    depthTest:false,depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`varying vec2 screenUV;
    void main(){screenUV=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 screenUV;
    uniform vec3 wind,gas;
    uniform float heat,elapsed;
    uniform sampler2D eddies;
    uniform vec2 lens;
    void main(){
      vec3 ray=normalize(vec3(screenUV*lens,-1.));
      vec2 flow=ray.xy-wind.xy;
      flow+=.031*vec2(sin(elapsed*2.+flow.y*11.),cos(elapsed*2.5+flow.x*12.));
      float r=length(flow);
      float u=atan(flow.y,flow.x)*.159155;
      float t=r*.41-elapsed*.58;
      float a=texture2D(eddies,vec2(u,t)).r;
      float b=texture2D(eddies,vec2(u*4.+.08*a,t*2.)).r;
      float c=texture2D(eddies,vec2(u*5.+.035*b,t*1.23)).g;
      float front=smoothstep(-.3,.95,dot(wind,ray));
      float edge=dot(screenUV,screenUV);
      float ribbon=pow(clamp(.91*a+.72*b+.57*c-.48,0.,1.),3.)*smoothstep(.02,.43,r);
      vec3 color=mix(gas*vec3(1.,.61,.42),vec3(1.,.93,.74),ribbon*.82);
      float lum=(.056+.156*edge+(.22+edge*.49)*ribbon)*(.15+front*.93);
      gl_FragColor=vec4(color,lum*heat*heat);
    }`})
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  screen.renderOrder=10;screen.frustumCulled=false;screen.visible=false
  scene.add(screen)
  return screen
}

// Nearby condensate and suspended dust sweep past at different depths.
// Keep parcels in the air frame, and project their apparent streaks onto
// the lens plane. Sampling lengths are compressed for the camera shutter.
function makeSpindrift(scene,compact,eddies){
  const geo=new T.BufferGeometry(),points=[],seed=[],indices=[]
  const rand=i=>((i*16807%2147483647)*48271%2147483647)/2147483647
  for(let i=0;i<(compact?95:218);i++){
    const k=i*4,n=i+1
    for(let j=0;j<4;j++){
      points.push(j&1?1:-1,j<2?-1:1,i%4===0?1:0)
      seed.push(rand(n*97),rand(n*241),rand(n*59),rand(n*127))
    }
    indices.push(k,k+1,k+2,k+1,k+3,k+2)
  }
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seed,4))
  const u={eddies,wind:{value:V()},frameX:{value:V()},frameY:{value:V()},
    distanceFlow:{value:0},radius:{value:1},mist:{value:new T.Color()},opacity:{value:0}}
  const material=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    uniform vec3 wind,frameX,frameY;
    uniform float distanceFlow,radius;
    attribute vec4 seed;
    varying vec4 tc;
    varying vec2 parcel;
    void main(){
      float phase=fract(seed.x+distanceFlow*(.71+seed.w*.54));
      vec3 offset=(cos(6.283*seed.y)*frameX+sin(6.283*seed.y)*frameY)*(.18+seed.z*1.4);
      vec3 p=(offset+wind*(3.-6.*phase))*radius;
      vec4 center=viewMatrix*vec4(p,1.);
      vec3 v=mat3(viewMatrix)*wind;
      vec2 x=normalize(v.xy+v.z*center.xy/max(.01,-center.z)+.00001);
      vec2 y=vec2(-x.y,x.x);
      float plume=position.z;
      vec2 scale=mix(vec2(.22,.0026),vec2(.87,.13),plume)*radius*(.39+.85*seed.w);
      center.xy+=x*scale.x*position.x+y*scale.y*position.y;
      gl_Position=projectionMatrix*center;
      #include <logdepthbuf_vertex>
      float fade=smoothstep(.0,.2,phase)*(1.-smoothstep(.8,1.,phase));
      tc=vec4(position.xy,plume,fade*smoothstep(.19,.59,-center.z/radius));
      parcel=seed.zy*1.35+position.yx*vec2(.132,.046)+phase*vec2(.01,.11);
    }`,
    fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec4 tc;
    varying vec2 parcel;
    uniform sampler2D eddies;
    uniform float opacity;
    uniform vec3 mist;
    void main(){
      #include <logdepthbuf_fragment>
      float noise=texture2D(eddies,parcel).r;
      float edge=max(0.,1.-dot(tc.xy,tc.xy));
      float light=mix(.5,1.12,noise);
      float veil=mix(.42,smoothstep(.28,.74,noise)*.54,tc.z);
      gl_FragColor=vec4(mist*light,opacity*veil*edge*edge*tc.w);
    }`})
  const mesh=new T.Mesh(geo,material)
  mesh.visible=mesh.frustumCulled=false
  mesh.renderOrder=9
  scene.add(mesh)
  const pale=new T.Color(.98,.96,.92)
  let last=0
  return (f,cloud,first)=>{
    const a=f.air,t=f.time+f.wreckTime*(f.impact?.rate||0)
    const dt=Math.max(0,t-last)
    last=t
    mesh.visible=cloud>.01&&a.speed>30
    if(!mesh.visible)return
    const [x,y,bow,aft]=sizes[f.hull]
    const radius=Math.max(2*y,x*1.28,bow+aft)
    u.radius.value=radius
    u.wind.value.copy(a.direction)
    u.frameX.value.crossVectors(a.up,a.direction)
    if(u.frameX.value.lengthSq()<.0001)u.frameX.value.set(1,0,0).applyQuaternion(f.q).projectOnPlane(a.direction)
    u.frameX.value.normalize()
    u.frameY.value.crossVectors(a.direction,u.frameX.value)
    u.distanceFlow.value+=Math.min(.95,dt)*Math.min(4.8,Math.sqrt(a.speed/420))
    u.opacity.value=cloud*Math.min(1,a.speed/760)*(first?.75:1)
    u.mist.value.setHex(a.profile.sky).convertLinearToSRGB().lerp(pale,.53)
  }
}

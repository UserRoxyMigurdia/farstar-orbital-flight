import * as T from 'three'

// Curves in ship-local metres. The signed bank favours the forward winding
// under braking and the aft winding under acceleration.
export function winding(radius,z,bank,x=0){
  const points=Array.from({length:65},(_,i)=>{
    const a=i*Math.PI/32
    return new T.Vector3(x+radius*Math.cos(a),radius*Math.sin(a),z)
  })
  return {bank,points}
}

// One instanced pass for the white-hot conductor, cool inner bloom and faint
// outer scatter. Area weights account for spacing and projected foreshortening.
// Depth testing lets ducts, shielding and trusses interrupt the glowing line.
function scatter(parent,paths,radius){
  const geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2)
  geo.setAttribute('position',quad.attributes.position)
  geo.setIndex(quad.index)
  const samples=[],axes=[]
  const spacing=radius*.119
  for(const {bank,points} of paths){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],delta=b.clone().sub(a)
      const length=delta.length(),count=Math.ceil(length/spacing)
      for(let j=0;j<count;j++){
        const p=a.clone().lerp(b,(j+.5)/count)
        samples.push(p.x,p.y,p.z,bank)
        axes.push(delta.x,delta.y,delta.z,length/(count*spacing))
      }
    }
  }
  geo.setAttribute('sampleCoil',new T.InstancedBufferAttribute(new Float32Array(samples),4))
  geo.setAttribute('alongCoil',new T.InstancedBufferAttribute(new Float32Array(axes),4))
  geo.instanceCount=samples.length/4
  const levels=new T.Vector2(),tint=new T.Vector3()
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{levels:{value:levels},tint:{value:tint},radius:{value:radius}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform vec2 levels;
      uniform float radius;
      attribute vec4 sampleCoil,alongCoil;
      varying vec2 uvHalo;
      varying float strength;
      void main(){
        vec4 eye=modelViewMatrix*vec4(sampleCoil.xyz,1.);
        vec3 tangent=normalize(mat3(modelViewMatrix)*alongCoil.xyz);
        vec3 ray=normalize(eye.xyz);
        float projection=length(cross(tangent,ray));
        strength=mix(levels.x,levels.y,.5+.5*sampleCoil.w)*alongCoil.w*(.065+.935*projection);
        uvHalo=position.xy;
        // Offset to the near surface of the conductor, never through a shield.
        eye.xyz-=ray*(radius*.057);
        eye.xy+=uvHalo*radius;
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 uvHalo;
      varying float strength;
      uniform vec3 tint;
      void main(){
        #include <logdepthbuf_fragment>
        float d=dot(uvHalo,uvHalo);
        vec3 core=mix(tint,vec3(1.),.4)*(.64*exp(-90.*d));
        vec3 halo=tint*(.154*exp(-25.*d)+.032*exp(-6.8*d));
        gl_FragColor=vec4((core+halo)*strength,1.);
      }`
  }))
  mesh.frustumCulled=false
  mesh.visible=false
  parent.add(mesh)
  return (front,aft,cruise)=>{
    levels.set(front,aft)
    if(cruise)tint.set(.137,.55,1.)
    else tint.set(1.,.36,.07)
    mesh.visible=front+aft>.005
  }
}

// Reuse the rocket's spill lamp while field propulsion is armed. Two local
// sources pick up relief on the casing without any camera-mounted fill.
export function fieldLights(root,spill,paths,radius,[x,y,z],scale=1){
  const reach=radius*scale
  const bloom=scatter(root,paths,reach)
  const other=new T.PointLight(0xffffff,0,5*reach)
  root.add(other)
  const cold=new T.Color(0xb1e6ff),warm=new T.Color(0xff973d)
  const range=spill.distance,normal=spill.color.clone()
  const state={front:0,aft:0,peak:0,tint:cold}
  return (t,burn,cruise,ready=0,hold=0)=>{
    const load=cruise?burn.length():0
    const power=Math.min(1,1.24*Math.sqrt(load/2.6))
    // The parking field has a steady cold idle, independent of cruise thrust.
    const charging=T.MathUtils.smoothstep(ready,.805,1)*(.4+.085*Math.sin(t*3.6))
    const glow=cruise?.235:Math.max(charging,.18*hold)
    const active=cruise||hold>0&&glow>charging
    const balance=load>0?.29*burn.z/load:0
    state.front=glow+power*(.71+balance)
    state.aft=glow+power*(.71-balance)
    state.peak=Math.max(state.front,state.aft)
    state.tint=active?cold:warm
    bloom(state.front,state.aft,active)
    if(state.peak>0){
      const depth=z+radius*(state.aft-state.front)
      other.position.set(-x,y,depth)
      spill.position.set(x,y,depth)
      spill.distance=other.distance
      spill.color.setHex(active?0x57bfff:0xff8233)
      other.color.copy(spill.color)
      other.intensity=spill.intensity=reach*reach*6.2*state.peak**1.55
    }else{
      spill.color.copy(normal)
      spill.distance=range
      other.intensity=spill.intensity=0
    }
    return state
  }
}

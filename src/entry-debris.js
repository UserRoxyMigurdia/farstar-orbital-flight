import * as T from 'three'
const V=()=>new T.Vector3()

// Analytic quadratic drag over the short breakup replay at the density at
// failure. Track camera-relative displacement in the original ship frame.
// Fragments transfer momentum to the surrounding gas after separation.
export function gasLag(speed,pressure,areaPerMass,t){
  if(speed<=0||t<=0)return 0
  const x=pressure*areaPerMass*t/speed
  return speed*t*(x<.0001?x*(.5-x/3):1-Math.log1p(x)/x)
}

// One dynamic sheet per burst, shared by panels lost in flight and the
// terminal fracture. All distances are measured along the local air stream.
export function fireTrails(parent,color,parts){
  const geometry=new T.BufferGeometry(),uv=[],triangles=[]
  const positions=new T.BufferAttribute(new Float32Array(12*parts.length),3).setUsage(T.DynamicDrawUsage)
  parts.forEach(({phase:h},i)=>{
    const j=4*i
    triangles.push(j,j+1,j+2,j+1,j+3,j+2)
    uv.push(0,-1,h,0,1,h,1,-1,h,1,1,h)
  })
  geometry.setAttribute('position',positions)
  geometry.setAttribute('wake',new T.Float32BufferAttribute(uv,3))
  geometry.setIndex(triangles)
  const tint=new T.Color(color).convertLinearToSRGB()
  const uniforms={age:{value:0},gas:{value:tint},intensity:{value:1}}
  const mat=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 wake;
    varying vec3 coord;
    void main(){
      coord=wake;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 coord;
    uniform float age,intensity;
    uniform vec3 gas;
    void main(){
      #include <logdepthbuf_fragment>
      float t=coord.x,id=coord.z*183.,s=age*14.;
      float offset=coord.y+t*(.18*sin(t*15.-s+id)+.08*sin(36.*t-s*2.+id));
      float core=exp(-abs(offset)*10.);
      float outer=exp(-offset*offset*7.);
      float strength=(.36*outer+.89*core)*pow(1.-t,2.1);
      strength*=smoothstep(0.,.079,t)*(.87+.13*cos(t*78.+id-s*2.));
      vec3 trail=mix(gas*vec3(1.,.71,.47),vec3(1.,.23,.026),.54);
      gl_FragColor=vec4(mix(trail,vec3(1.,.93,.68),core*(1.-t)),strength*intensity);
    }`})
  mat.forceSinglePass=true
  const streaks=new T.Mesh(geometry,mat)
  streaks.frustumCulled=false
  streaks.renderOrder=4
  parent.add(streaks)
  const point=V()
  return {
    set(i,start,axis,side,size,length){
      for(let k=0;k<4;k++){
        const end=k>=2
        point.copy(start).addScaledVector(axis,end?-length:size*.84)
          .addScaledVector(side,(k%2?1:-1)*size*(end?2:1.23))
        positions.setXYZ(i*4+k,point.x,point.y,point.z)
      }
    },
    update(age,intensity){
      uniforms.age.value=age
      uniforms.intensity.value=intensity
      positions.needsUpdate=true
    }
  }
}

export function wakeDebris(f,parent,pieces,event,rand){
  const a=f.air,axis=a.direction
  const surfaces=new Set()
  const fragment=pieces.map(p=>{
    const phase=rand()
    p.group.traverse(o=>{if(o.material?.emissive)surfaces.add(o.material)})
    // Rolled tanks, spars, plates and insulation tumble broadside at
    // different rates. Use projected mass loading rather than equal drag.
    const area=Math.PI*p.radius**2*(.28+.56*rand())
    const ballistic=1.2*area/Math.max(p.mass,.001)
    const out=p.arm.clone().projectOnPlane(axis).normalize()
    const torque=V().crossVectors(axis,out).normalize()
    return {p,ballistic,radius:Math.min(p.radius,event.length*.12),phase,out,torque}
  })
  const trails=fireTrails(parent,a.profile.plasma,fragment)
  const side=V(),center=V(),turn=new T.Quaternion()
  return (camera,age,t)=>{
    const glow=(.94+.12*Math.sin(12*age))*Math.exp(-age*.68)
    for(const m of surfaces)m.emissive.setRGB(.36*glow,.034*glow,.002*glow)
    side.crossVectors(axis,camera.position).normalize()
    center.setScalar(0)
    for(let i=0;i<fragment.length;i++){
      const {p,ballistic,radius,phase,out,torque}=fragment[i]
      const lag=gasLag(a.speed,a.pressure,ballistic,t)
      const start=p.group.position.addScaledVector(axis,-lag)
      // A small offset between centre of pressure and centre of mass
      // torques each fragment. Integrated angular acceleration scales as
      // lag/radius. Tumbling reduces the mean off-axis force over time.
      const bend=2*(Math.sqrt(1+(.06+.19*phase)*lag/p.radius)-1)
      if(torque.lengthSq()>.5){
        p.group.quaternion.premultiply(turn.setFromAxisAngle(torque,bend))
        start.addScaledVector(out,lag*(.06+.11*phase)/(1+.24*bend))
      }
      center.addScaledVector(start,p.mass/event.ship.mass)
      const size=.13+radius*(.36+.61*phase)
      const length=(event.length*(.13+.69*phase)+size*9)*Math.min(1,age*2.8)
      trails.set(i,start,axis,side,size,length)
    }
    trails.update(age,a.glow*(1-.83*T.MathUtils.smoothstep(age,2.3,5.5)))
    return center
  }
}

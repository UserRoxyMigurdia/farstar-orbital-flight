import * as T from 'three'
import {terrainClearance,luna} from './lunar.js'
import {apronRadius} from './lunar-layout.js'
import {lunarDust} from './regolith.js'

const R=luna.radius,V=(...v)=>new T.Vector3(...v)
const pi=Math.PI
// Each band covers a fixed, small window of the Moon. The fine window
// refreshes every couple of metres. Only newly exposed cells cost a
// terrain sample. Side length, window radius, count, size range in metres.
const bands=[
  {spacing:1.55,reach:11,count:8,small:.024,large:.141},
  {spacing:4.6,reach:10,count:4,small:.121,large:.47},
  {spacing:15,reach:9,count:3,small:.43,large:1.66}
]

// A cube projection gives each landing site a metre grid independent of
// the ship's heading. Use one chart throughout a sortie, even at a pole.
export function lunarRocks(landed,frame,home){
  const toMoon=landed.orientation.clone().multiply(frame)
  const fromMoon=toMoon.clone().invert(),origin=landed.offset
  const alignment=new T.Quaternion().setFromUnitVectors(V(0,1,0),origin.clone().normalize()).premultiply(fromMoon)
  const axis=origin.toArray().map(Math.abs)
  const n=axis.indexOf(Math.max(...axis)),u=(n+1)%3,v=(n+2)%3
  const face=Math.sign(origin.getComponent(n))*R
  const sample=V(),rotation=new T.Quaternion(),euler=new T.Euler()
  const layers=bands.map(b=>({...b,tiles:new Map(),x:Infinity,z:Infinity}))
  const near=[]
  let seed
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function generate(b,i,j,k){
    seed=Math.imul(i,6542989)^Math.imul(j,1301081)^Math.imul(n+4*k+Math.sign(face),911459)
    rnd()
    const x=(i+rnd())*b.spacing,z=(j+rnd())*b.spacing
    const count=Math.round(b.count*(.12+.88*rnd()**1.7)),rocks=[]
    for(let a=0;a<count;a++){
      const spread=rnd()**2*b.spacing*.39,angle=rnd()*pi*2
      sample.setComponent(n,face)
      sample.setComponent(u,x+Math.sin(angle)*spread)
      sample.setComponent(v,z+Math.cos(angle)*spread)
      sample.setLength(R)
      if(sample.y>0&&sample.x*sample.x+sample.z*sample.z<(apronRadius+1)**2)continue
      const depth=terrainClearance(sample.x,sample.y,sample.z)
      sample.setLength(R-depth)
      sample.sub(origin).applyQuaternion(fromMoon)
      const width=T.MathUtils.lerp(b.small,b.large,rnd()**2.7)
      const height=width*(.28+.53*rnd()),thick=width*(.47+.41*rnd())
      sample.y-=height*.081
      rotation.setFromEuler(euler.set(rnd()*.65-.325,rnd()*pi*2,rnd()*.73-.365,'YXZ')).premultiply(alignment)
      const matrix=new T.Matrix4().compose(sample,rotation,V(width*.5,height*.5,thick*.5))
      const shade=(.022+.15*rnd()**3.5)*(k===0?.89:1)
      const warm=rnd()
      const color=new T.Color(shade*(.93+warm*.19),shade,shade*(1.05-warm*.18))
      // Leave the area swept by the airlock lift clear for reboarding.
      if((sample.x-home.x)**2+(sample.z-home.z)**2<(k===2?24:2.6))continue
      rocks.push({matrix,color,x:sample.x,y:sample.y,z:sample.z,span:width*.45,top:height*.48})
    }
    return rocks
  }
  function update(x,y,z){
    sample.set(x,y,z).applyQuaternion(toMoon).add(origin)
    const scale=face/sample.getComponent(n)
    const cx=sample.getComponent(u)*scale,cz=sample.getComponent(v)*scale
    const pad=sample.y>0,range=Math.hypot(sample.x,sample.z)
    for(let k=0;k<layers.length;k++){
      const b=layers[k],r=b.reach
      const i=Math.floor(cx/b.spacing),j=Math.floor(cz/b.spacing)
      if(b.x===i&&b.z===j)continue
      b.x=i;b.z=j
      const prior=b.tiles
      b.tiles=new Map()
      if(k===2)near.length=0
      if(pad&&range<apronRadius-(r+2)*b.spacing)continue
      for(let a=-r;a<=r;a++)for(let c=-r;c<=r;c++){
        if(a*a+c*c>r*r)continue
        const key=(a+i)*10000000+c+j
        const tile=prior.get(key)??generate(b,a+i,c+j,k)
        b.tiles.set(key,tile)
        if(k===2&&Math.abs(a)<=2&&Math.abs(c)<=2)
          for(const stone of tile)if(stone.top>.185)near.push(stone)
      }
    }
  }
  function blocked(x,y,z,r){
    for(const a of near){
      if(y>a.y+a.top||y+1.9<a.y)continue
      if((x-a.x)**2+(z-a.z)**2<(a.span+r)**2)return true
    }
    return false
  }
  return {layers,update,blocked}
}

// Split faces keep the planar fractures crisp. Deform each shared vertex
// coherently, so the top can break into facets without opening any cracks.
function shard(k){
  const g=new T.IcosahedronGeometry(1,k===0?0:1)
  const a=g.getAttribute('position'),tint=[]
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    const r=1+.13*Math.sin(33*x+9*y+k)+.087*Math.sin(19*y+77*z+k)
    const h=Math.min(.86,y*r+x*.21+z*.11)
    a.setXYZ(i,x*r+.17*z+z*y*.25,h,z*r-.18*x*y)
    const shade=.19+.87*T.MathUtils.smoothstep(h,-.07,.68)
    tint.push(shade,shade,shade)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.computeVertexNormals()
  return g
}

export function renderRocks(parent){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:.015})
  material.onBeforeCompile=shader=>{
    shader.uniforms.lunarDust={value:lunarDust()}
    const vary='varying vec3 fracture;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fracture=(instanceMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader=vary+'uniform sampler2D lunarDust;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvRock=fracture.xz+fracture.y*vec2(.47,-.64);
      vec2 fines=texture2D(lunarDust,uvRock*2.6).rg-.5;
      float dust=texture2D(lunarDust,uvRock*.42).r-.5;
      diffuseColor.rgb*=max(vec3(.3),1.+vec3(.9,1.,1.1)*dust+1.32*fines.x);
    `)
  }
  const meshes=bands.map(({count,reach},k)=>{
    const mesh=new T.InstancedMesh(shard(k),material,count*(2*reach+1)**2)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    mesh.name='Luna • '+['grit','fragments','ejecta'][k]
    parent.add(mesh)
    return mesh
  })
  const shown=[]
  return field=>{
    for(let i=0;i<meshes.length;i++){
      const mesh=meshes[i],tiles=field.layers[i].tiles
      if(shown[i]===tiles)continue
      shown[i]=tiles
      let n=0
      for(const tile of tiles.values())for(const stone of tile){
        mesh.setMatrixAt(n,stone.matrix)
        mesh.setColorAt(n++,stone.color)
      }
      mesh.count=n
      mesh.visible=n>0
      if(!n)continue
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,n*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
}

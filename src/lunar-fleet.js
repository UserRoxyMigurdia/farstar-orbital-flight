import * as T from 'three'
import {unzlibSync} from 'three/addons/libs/fflate.module.js'
import packed from './lunar-fleet.json' with {type:'json'}
import {AssetCache} from './residency.js'
import {landingGear} from './landing-gear.js'
import {createLift} from './eva-lift.js'
import {berths} from './lunar-berths.js'
import {fleet} from './harbor.js'
import {hullAtlas} from './hull-finish.js'

const zero=new T.Vector3()
// Generated from the game models by design/bake-apron.mjs. Each triangle
// carries one sample from the corresponding thermal blanket or hull panel.
function proxy(hull){
  const string=atob(packed[hull]),bytes=new Uint8Array(string.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=string.charCodeAt(i)
  const {buffer}=unzlibSync(bytes)
  const [n,m]=new Uint32Array(buffer,0,2)
  const v=new Int16Array(buffer,8,n),idx=new Uint16Array(buffer,8+2*n,m)
  const rgb=new Uint8Array(buffer,8+2*(n+m),m)
  const points=new Float32Array(3*m),tints=new Uint8Array(3*m)
  const color=new T.Color()
  for(let i=0;i<m;i++){
    if(i%3===0)color.setRGB(rgb[i]/255,rgb[i+1]/255,rgb[i+2]/255,T.SRGBColorSpace)
    const j=3*idx[i]
    points[i*3]=v[j]/128
    points[i*3+1]=v[j+1]/128
    points[i*3+2]=v[j+2]/128
    tints[i*3]=color.r*255
    tints[i*3+1]=color.g*255
    tints[i*3+2]=color.b*255
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(points,3))
  g.setAttribute('color',new T.BufferAttribute(tints,3,true))
  g.computeVertexNormals()
  const uv=new Float32Array(m*2),normal=g.attributes.normal.array
  const tile=hull==='tower'||hull==='halo'?28:15
  for(let i=0;i<m;i+=3){
    const x=Math.abs(normal[i*3]),y=Math.abs(normal[i*3+1]),z=Math.abs(normal[i*3+2])
    const a=x>y&&x>z?2:0,b=y>x&&y>z?2:1
    for(let j=i;j<i+3;j++){
      uv[j*2]=points[j*3+a]/tile
      uv[j*2+1]=points[j*3+b]/tile
    }
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  return g
}

// One set of markings on the deck for each assigned ship. Leave the code
// in place while its owner is away, but extinguish the boarding lights.
function paint(){
  const sheet=document.createElement('canvas')
  sheet.width=512;sheet.height=128*berths.length
  const c=sheet.getContext('2d'),pos=[],uv=[],index=[]
  c.textAlign='center'
  c.textBaseline='middle'
  for(const [i,b] of berths.entries()){
    const {id,name}=fleet[b.hull]
    const row=128*i
    c.fillStyle='#101a20'
    c.fillRect(0,row,512,128)
    c.fillStyle='#efa94e'
    c.fillRect(0,row,100,128)
    c.fillStyle='#131d21'
    c.font='bold 68px Consolas'
    c.fillText('0'+b.number,50,row+65)
    c.fillStyle='#f3efe0'
    c.font='bold 62px Consolas'
    c.fillText(id,302,row+43)
    c.fillStyle='#a1b9c0'
    c.font='bold 29px "Microsoft YaHei"'
    c.fillText(name+'   /   QIANFAN',302,row+99,390)
    for(const [a,z] of [[0,0],[0,1],[1,1],[1,0]]){
      pos.push(b.x+(a-.5)*16,.024,b.z+b.d+1+4*z)
      uv.push(a,1-(i+z)/berths.length)
    }
    index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return new T.Mesh(g,new T.MeshBasicMaterial({map,toneMapped:false}))
}

function readyLight(){
  const root=new T.Group()
  const mark=new T.Mesh(new T.RingGeometry(2.76,2.96,48),
    new T.MeshBasicMaterial({color:0x94edff,toneMapped:false}))
  mark.rotation.x=-Math.PI/2
  mark.position.y=.066
  root.add(mark)
  const halo=new T.Mesh(new T.CylinderGeometry(2.88,2.88,2.18,48,1,true),
    new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:T.AdditiveBlending,
      vertexShader:`varying float h;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`varying float h;
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          gl_FragColor=vec4(.12,.66,1.,.28*pow(1.-h,5.));
        }`}))
  halo.material.forceSinglePass=true
  halo.position.y=1.09
  root.add(halo)
  return root
}

// The yard's ordinary shadow maps have multi-metre texels. Project the
// parked silhouettes onto one short section of the level deck. This mask
// needs updating only on a vessel change or significant solar movement.
function apronShade(root,lineup){
  const target=new T.WebGLRenderTarget(2048,1024,{depthBuffer:false,generateMipmaps:true,
    minFilter:T.LinearMipmapLinearFilter})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-340,340,172,-172,.1,20)
  camera.position.set(0,10,-178)
  camera.up.set(0,0,-1)
  camera.lookAt(0,0,-178)
  const floor=new T.Mesh(new T.PlaneGeometry(680,344),
    new T.MeshBasicMaterial({map:target.texture,transparent:true,depthWrite:false,opacity:.8}))
  floor.rotation.x=-Math.PI/2
  floor.position.set(0,.017,-178)
  floor.renderOrder=1
  root.add(floor)
  const ink=new T.MeshBasicMaterial({color:0x02060a,side:T.DoubleSide})
  for(const item of lineup){
    const cast=item.cast=new T.Mesh(item.ship.geometry,ink)
    cast.matrixAutoUpdate=false
    cast.frustumCulled=false
    scene.add(cast)
  }
  let last,h=0,k=0
  const saved=new T.Color()
  function update(renderer,hull,sun,range){
    floor.visible=range<1900&&sun.y>.09
    if(!floor.visible)return
    const dx=-sun.x/sun.y,dz=-sun.z/sun.y
    if(hull===last&&Math.abs(h-dx)+Math.abs(k-dz)<.004)return
    last=hull;h=dx;k=dz
    for(const {b,cast} of lineup){
      cast.visible=b.hull!==hull
      cast.matrix.set(-1,dx,0,b.x+b.y*dx, 0,0,0,0, 0,dz,-1,b.z+b.y*dz, 0,0,0,1)
      cast.matrixWorldNeedsUpdate=true
    }
    const before=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(saved)
    renderer.setRenderTarget(target)
    renderer.setClearColor(0,0);renderer.clear()
    renderer.render(scene,camera)
    renderer.setRenderTarget(before)
    renderer.setClearColor(saved,alpha)
  }
  return {update,dispose(){target.dispose();ink.dispose()}}
}

export function parkedFleet(yard,retain,buildHull){
  const root=new T.Group()
  root.name='Qianfan • ready line'
  yard.add(root)
  root.add(paint())
  const finish=new T.MeshStandardMaterial({...hullAtlas(),vertexColors:true,color:0xacaeb0,metalness:.84,roughness:.89,
    side:T.DoubleSide,flatShading:true})
  const beacon=readyLight()
  const lineup=berths.map(b=>{
    const group=new T.Group(),ship=new T.Mesh(proxy(b.hull),finish)
    group.position.set(b.x,b.y,b.z);group.rotation.y=b.yaw
    group.name='Stand 0'+b.number+' / '+fleet[b.hull].id
    const ready=beacon.clone()
    ready.position.set(b.site.x,-b.y,b.site.z)
    group.add(ship,ready)
    root.add(group)
    return {b,group,ship,ready}
  })
  const shadow=apronShade(root,lineup)
  const release=retain(root)
  let lift
  const detail=new AssetCache(2,b=>{
    const ship=buildHull(b.hull),model=new T.Group()
    model.add(ship)
    ship.animate(0,zero,zero,0,false,0,b.site.field?1:0)
    if(!b.site.field){
      landingGear(model)(b,{height:0})
      lift??=createLift()
      lift.update(b,b.site,-b.y,.07-b.y)
      model.add(lift.root.clone())
    }
    model.traverse(o=>{
      if(o.isLight)o.visible=false
      o.castShadow=o.receiveShadow=false
    })
    return {model,dispose:retain(model)}
  })
  const direction=new T.Vector3(),inverse=new T.Quaternion()
  let previous
  function update(f,eye,light,q,focal,renderer){
    direction.copy(light.position).applyQuaternion(inverse.copy(q).invert())
    shadow.update(renderer,f.hull,direction,eye.length())
    let target,best=Infinity
    for(const item of lineup){
      const {b,group,ship,ready}=item
      const distance=eye.distanceTo(group.position)
      group.visible=b.hull!==f.hull&&focal*Math.max(b.d,b.w,b.y)/distance>1.7
      if(!group.visible)continue
      ship.visible=true
      ready.visible=distance<750
      // A field-supported hull can be 138 m above its own boarding
      // circle. Keep its detail active under the lift rather than choosing
      // a closer cockpit on the neighbouring pad.
      const approach=Math.hypot(eye.x-b.x,eye.z-b.z,Math.max(0,eye.y-b.y))
      if(f.landed&&approach<Math.max(b.w+15,b.d+28,62)&&approach<best){
        best=approach;target=item
      }
    }
    if(previous!==target){
      if(previous){
        previous.high.visible=false
        previous.high=null
      }
      if(target){
        target.high=detail.get(target.b).model
        target.group.add(target.high)
        target.high.visible=true
        detail.trim()
      }
      previous=target
    }
    if(target)target.ship.visible=false
  }
  return {root,update,dispose(){detail.clear();shadow.dispose();release()}}
}

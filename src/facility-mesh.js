import * as T from 'three'
import {lunarOpacity} from './lunar-detail.js'
import {padShadow} from './landing-gear.js'
import {createLunarYard,warmLunarYard} from './lunar-yard.js'
import {catalog,modelOf} from '../design/earthworks/catalog.js'
import {beam,box,foil,group,pi,sym,tube} from '../design/earthworks/kit.js'
import {elevator,facilities,facilityState,facilityVisible} from './earthworks.js'
import {AssetCache} from './residency.js'

const V=(...args)=>new T.Vector3(...args)

// The gallery palette identifies curtain walls, radiators and the cut rock.
// Keep the single indexed draw but shade in local metres. Panel joints and
// illuminated decks then stay put while the flight frame rotates and rescales.
function cladding(rock){
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.57,side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.rockShelter={value:rock}
    const vars='varying vec3 siteP,siteN;\n'
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n siteP=position; siteN=normal;')
    shader.fragmentShader=vars+`
      uniform bool rockShelter;
      float cell(vec2 p){
        vec3 a=fract(p.xyx*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float grit(vec2 p){
        vec2 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        return mix(mix(cell(a),cell(a+vec2(1,0)),b.x),
                   mix(cell(a+vec2(0,1)),cell(a+1.),b.x),b.y);
      }
    `+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 face=abs(siteN);
      vec2 wall=face.y>max(face.x,face.z)?siteP.xz:face.x>face.z?siteP.zy:siteP.xy;
      float sizePx=length(fwidth(wall));
      vec3 tone=vColor.rgb;
      if(tone.r<.035){
        vec2 bay=wall/vec2(3.6,4.2);
        float light=cell(floor(bay));
        vec2 pane=abs(fract(bay)-.5);
        vec2 frame=1.-smoothstep(vec2(.27,.145),vec2(.31,.20),pane);
        float lit=frame.x*frame.y*step(.36,light);
        float farGlow=smoothstep(.6,4.,sizePx);
        vec3 glow=mix(vec3(.48,.71,1.),vec3(1.,.65,.31),smoothstep(.45,.64,light));
        totalEmissiveRadiance+=mix(lit*glow,vec3(.068,.055,.046),farGlow);
        roughnessFactor=.24;
        diffuseColor.rgb*=.4;
      }else if(tone.r>.92&&tone.b<.32){
        totalEmissiveRadiance+=vec3(.91,.36,.085);
      }else if(rockShelter&&tone.r>.07&&tone.r<.17&&tone.b-tone.r>.015){
        vec2 ore=siteP.xy+siteP.z*vec2(-.47,.73);
        float mineral=.53*grit(ore*.045)+.32*grit(ore*.23)+.15*grit(ore*1.71);
        diffuseColor.rgb*=vec3(.94,.77,.63)*(.35+mineral);
        roughnessFactor=.95;
        metalnessFactor=.025;
      }else{
        bool solar=tone.r<.05;
        vec2 panel=wall/(solar?vec2(2.,4.):vec2(8.,5.));
        vec2 gaps=abs(fract(panel)-.5);
        float tile=cell(floor(panel));
        float closeUp=1.-smoothstep(.25,5.,sizePx);
        float seam=smoothstep(.466,.494,max(gaps.x,gaps.y));
        float shade=mix(.57,.46+.25*tile-.32*seam,closeUp);
        diffuseColor.rgb*=shade;
        if(solar){
          diffuseColor.rgb*=vec3(.43,.57,1.);
          metalnessFactor=.55;
          roughnessFactor=.31;
        }else{
          roughnessFactor+=closeUp*(.18*seam+.12*(tile-.5));
          float service=step(.985,tile)*step(.46,gaps.y)*step(gaps.x,.29);
          totalEmissiveRadiance+=closeUp*service*vec3(.58,.68,.78);
        }
      }
    `)
  }
  return material
}

// Preserve the separate shafts, open slips and forks when the individual
// girders are subpixel. These stand-ins need no shadow maps or hull shaders.
function silhouette(g,id){
  if(id==='shuangque'){
    for(const s of sym){
      box(g,[24*s,0,0],[2,124,2],.42)
      box(g,[24*s,7*s,0],[14,67,15],.75)
      for(const k of sym)box(g,[40*s,7*s+12*k,0],[10,19,11],foil)
    }
    for(const y of [-14,2,14])box(g,[0,y,0],[46,5,7],.7)
  }else if(id==='dieya'){
    box(g,[0,6,0],[18,130,13],.68)
    box(g,[0,0,-14],[36,87,3],foil)
    for(const [i,y] of [-41,-33,-19,-11,4,14,27,36].entries()){
      const w=[14,22,30,22,25,32,20,18][i]
      box(g,[(i%2?1:-1)*(8+w*.5),y,0],[w,14,25],.74)
    }
  }else if(id==='yangang'){
    for(const s of sym){
      const rock=new T.Mesh(new T.IcosahedronGeometry(1,1))
      rock.position.y=24*s;rock.scale.set(51,21,36)
      rock.userData.tone=.19;g.add(rock)
    }
    for(const s of sym)box(g,[0,-2,27*s],[64,13,13],.75)
    box(g,[0,0,0],[54,12,102],.58)
    box(g,[0,0,0],[125,12,12],.66)
    box(g,[0,43,0],[49,6,16],.58)
    box(g,[0,51,0],[7,23,9],.6)
  }else if(id==='chawan'){
    for(const s of sym){
      beam(g,[-63,0,s*5],[0,3,s*6],8,.78)
      beam(g,[0,3,s*6],[33,1,s*18],8,.78)
      beam(g,[33,1,s*18],[66,-4,s*39],8,.78)
      box(g,[-32,1,s*18],[36,9,12],.68)
      box(g,[-32,0,s*33],[39,4,22],foil)
    }
    box(g,[-13,11,0],[9,31,14],.7)
    box(g,[23,0,0],[56,6,9],.69)
  }else{
    box(g,[0,0,-22],[121,11,14],.44)
    for(const [i,x] of [-37,0,37].entries()){
      const l=[53,79,65][i]
      box(g,[x,14,-21],[9,31,10],.6)
      box(g,[x,28,-21],[13,4,11],.87)
      box(g,[x,36,-21],[1.8,16,1.8],.45)
      box(g,[x,-3,-48],[25,3,24],foil)
      for(const s of sym){
        box(g,[x+10*s,-3,l*.5-14],[5,5,l],.56)
        for(let j=0;j<4;j++)box(g,[x+10*s,1,l*j/3-14],[4,8,4],.77)
      }
      if(i)box(g,[x,0,l*.45-14],[10,11,l*.64],.54)
    }
  }
}

export function makeFacilityModel(site,detail=true){
  if(site.lunar)return createLunarYard()
  const design=catalog.find(item=>item.code===site.code)
  const mesh=modelOf({...design,build(g){
    if(!detail)return silhouette(g,site.id)
    design.build(g)
    if(site.id==='shuangque'){
      // Transition from each four-ribbon shaft to the single long bundle.
      for(const s of sym)for(const k of sym){
        box(g,[s*24,k*61.52,0],[6.65,.96,4.55],.49)
        box(g,[s*24,k*61,0],[6.9,.26,4.72],.83)
      }
    }
  }})
  const size=mesh.geometry.boundingBox.getSize(V())
  const scale=site.span/Math.max(size.x,size.y,size.z)
  mesh.geometry.scale(scale,scale,scale)
  mesh.material=detail?cladding(site.id==='yangang'):new T.MeshStandardMaterial({vertexColors:true,color:0xc9c9c9,metalness:.34,roughness:.6})
  mesh.castShadow=mesh.receiveShadow=detail
  return mesh
}

// The elevator is much longer than the camera's depth range. Clip around
// the closest point to the eye in double precision, then project the near
// run and the two distant continuations separately. Both ends of each run
// and its diameter get the same scale, preserving a continuous silhouette.
function makeTethers(installation){
  const {anchorY,tipY,cableX,cableRadius,tipRadius,anchorRadius}=elevator
  const groupMesh=new T.Group(),matrix=new T.Matrix4(),up=V(0,1,0)
  const wire=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10,1,true),
    new T.MeshStandardMaterial({color:0xa3a8ac,metalness:.64,roughness:.42}),12)
  wire.instanceMatrix.setUsage(T.DynamicDrawUsage)
  groupMesh.add(wire)
  const cap=modelOf({build(g){
    const drum=group(g,[0,0,0],[0,0,pi/2])
    tube(drum,[0,0,0],1.99,.8,.49,.8,18)
    for(let i=-3;i<=3;i++){
      tube(drum,[i*.265,0,0],.235,.94,i%2?.38:.73,.94,18)
      tube(drum,[i*.265-.1,0,0],.05,1,i===-3?.309:.72,1,18)
    }
  }})
  for(const side of [0,-1,1]){
    const body=cap.clone()
    body.castShadow=body.receiveShadow=false
    body.userData.side=side
    groupMesh.add(body)
  }
  const render=installation(groupMesh,12000,0,0)
  return (eye,q,portY,renderer,camera,sun,env,focal)=>{
    wire.count=0
    const reach=Math.min(600000,cableRadius*focal*10)
    function run(x,y,toX,toY){
      const a=V(x,y,0).sub(eye),axis=V(toX-x,toY-y,0)
      const length=axis.length()
      axis.normalize()
      const t=-a.dot(axis)
      if(t+reach<0||t-reach>length)return
      const cross=a.clone().addScaledVector(axis,t).lengthSq()
      if(cross>reach*reach)return
      const turn=new T.Quaternion().setFromUnitVectors(up,axis).premultiply(q)
      const core=Math.min(reach,camera.far*.74)
      for(const [start,end] of [[-reach,-core],[-core,core],[core,reach]]){
        const lo=Math.max(start,-t),hi=Math.min(end,length-t)
        if(hi<=lo)continue
        const range=Math.sqrt(cross+Math.max(lo*lo,hi*hi))
        const scale=Math.min(1,camera.far*.98/(range+cableRadius))
        const center=a.clone().addScaledVector(axis,t+(hi+lo)*.5)
          .applyQuaternion(q).multiplyScalar(scale).add(camera.position)
        matrix.compose(center,turn,V(cableRadius,hi-lo,cableRadius).multiplyScalar(scale))
        wire.setMatrixAt(wire.count++,matrix)
      }
    }
    for(const x of [-cableX,cableX]){
      run(0,anchorY,x,-portY)
      run(x,portY,x,tipY)
    }
    wire.visible=wire.count>0
    if(wire.visible){
      wire.instanceMatrix.needsUpdate=true
      wire.computeBoundingSphere()
    }
    for(const body of groupMesh.children){
      if(body===wire)continue
      const s=body.userData.side,r=s?tipRadius:anchorRadius
      body.position.set(s*cableX,s?tipY:anchorY,0).sub(eye)
      const d=body.position.length()
      body.visible=d<r*focal
      if(!body.visible)continue
      const scale=Math.min(1,camera.far*.98/(d+r*1.5))
      body.position.applyQuaternion(q).multiplyScalar(scale).add(camera.position)
      body.quaternion.copy(q)
      body.scale.setScalar(r*scale)
    }
    if(!groupMesh.children.some(mesh=>mesh.visible))return
    render(renderer,camera,sun,env,false)
    return groupMesh
  }
}

export function makeFacilities(installation,retain,compact){
  const visible=[],coarse=new Map(),detailed=new Set()
  const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere()
  const light=new T.DirectionalLight()
  let tethers
  function build(site,detail){
    const mesh=makeFacilityModel(site,detail)
    const render=installation(mesh,site.span*.71,detail?(compact?768:1536):0,0)
    const release=retain(mesh)
    const ground=site.lunar?mesh.children.find(o=>o.isMesh&&o.name.startsWith('Qianfan')):null
    const shadow=ground?padShadow(ground):null
    return {mesh,render,ground,shadow,dispose(){release();render.dispose()}}
  }
  const local=new AssetCache(2,site=>build(site,true))
  const yard=facilities.find(site=>site.lunar)
  const prepareYard=()=>local.items.has(yard)||warmLunarYard()
  function draw(f,renderer,camera,sun,env,height,moon){
    visible.length=0
    if(f.body!=='earth'||f.arrival||f.air){
      if(local.size){local.clear();detailed.clear()}
      return
    }
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const focal=height*camera.projectionMatrix.elements[5]*.5
    const eye=f.p.clone().add(camera.position)
    let used=0
    for(const site of facilities){
      const {p,q}=facilityState(site.id,f.orbitTime)
      const delta=p.clone().sub(eye),range=delta.length()
      if(site.id==='shuangque'){
        const offset=delta.clone().negate().applyQuaternion(q.clone().invert())
        if(Math.hypot(offset.x,offset.z)<Math.max(elevator.tipRadius*focal,1000)){
          tethers??=makeTethers(installation)
          const mesh=tethers(offset,q,site.span*.5,renderer,camera,sun,env,focal)
          if(mesh)visible.push({mesh,id:site.id})
        }
      }
      const pixels=site.span*focal/Math.max(1,range)
      // At 16× the last few million metres can pass in a handful of
      // frames. Schedule the work earlier for an active landing course.
      if(site.lunar&&(pixels>=.65&&pixels<4||f.autopilot&&f.mark===site.id))prepareYard()
      if(pixels<(site.lunar?4:.85))continue
      const scale=Math.min(1,camera.far*.98/(range+site.span*.71))
      sphere.center.copy(delta).multiplyScalar(scale).add(camera.position)
      sphere.radius=site.span*.71*scale
      if(!frustum.intersectsSphere(sphere)||!facilityVisible(f,site.id,camera.position,p))continue
      let entry
      if(site.lunar||pixels>(detailed.has(site)?33:46)){
        detailed.add(site)
        entry=local.get(site)
        used++
      }else{
        detailed.delete(site)
        if(!coarse.has(site))coarse.set(site,build(site,false))
        entry=coarse.get(site)
      }
      // At high orbit the observer and the destination can be on opposite
      // sides of the terminator. Evaluate the eclipse at the structure.
      const radial=p.add(f.world.radial)
      const limb=-Math.sqrt(Math.max(0,1-(f.world.eq*1000/radial.length())**2))
      light.reflection=radial.normalize()
      light.position.copy(sun.position).normalize()
      light.color.copy(sun.color)
      light.intensity=8.46*T.MathUtils.smoothstep(radial.dot(light.position),limb-.009,limb+.009)
      if(site.lunar){
        // Use the same physical height even at grazing angles where the
        // distance to the apron is much greater than the grid altitude.
        entry.ground.material.opacity=moon?lunarOpacity(moon.altitude):0
        entry.ground.visible=entry.ground.material.opacity>0
        light.reflection=V(0,1,0).applyQuaternion(q)
        light.intensity*=T.MathUtils.smoothstep(light.reflection.dot(light.position),-.015,.015)
        entry.mesh.userData.apronView?.(range,light,q)
      }
      const {mesh,render}=entry
      mesh.position.copy(sphere.center)
      mesh.quaternion.copy(q)
      mesh.scale.setScalar(scale)
      entry.shadow?.(sun,f,range)
      render(renderer,camera,light,env,false,scale)
      visible.push({mesh,id:site.id,tolerance:.014*range*scale})
    }
    // Never evict a model being drawn on this frame, even at high zoom.
    local.capacity=Math.max(used,2)
    local.trim()
  }
  function pick(raycaster){
    let distance=Infinity,id=0
    const {ray}=raycaster
    for(const target of visible){
      const {mesh,tolerance}=target
      const d=tolerance&&ray.distanceToPoint(mesh.position)<tolerance?
        ray.origin.distanceTo(mesh.position):raycaster.intersectObject(mesh,true).find(hit=>hit.object.visible)?.distance
      if(d<distance){id=target.id;distance=d}
    }
    return id
  }
  return {draw,pick,prepareYard}
}

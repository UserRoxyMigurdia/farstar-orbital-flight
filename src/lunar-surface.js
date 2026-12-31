import {lunarDust,warmLunarDust,regolithShader,rockNormals} from './regolith.js'
import * as T from 'three'
import {lunarMaps,lunarOpacity} from './lunar-detail.js'
import {lunarGrid} from './lunar-grid.js'
import {moonRadius} from './lunar-relief.js'
import {yardRadius} from './lunar-layout.js'

// Texture coordinates stay attached to the rocks as the grid streams. Keep
// the short wavelengths separate from the large planet-centred coordinates.
export function lunarSurface(scene,compact,moonMap){
  const material=new T.MeshStandardMaterial({roughness:.98,transparent:true})
  const origin=new T.Vector3(),phase=new T.Vector3(),arm=new T.Vector3()
  let grid,mesh
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,lunarMaps,{
      moonOrigin:{value:origin},grainPhase:{value:phase},albedoMap:{value:moonMap},
      lunarDust:{value:lunarDust()}
    })
    const vars='varying vec3 localRock; varying float elevation;\n'
    shader.vertexShader=vars+'uniform vec3 moonOrigin;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localRock=position;
      elevation=length(moonOrigin+position)-${moonRadius}.;
    `)
    shader.fragmentShader=vars+`
      uniform vec3 moonOrigin,grainPhase;
      uniform sampler2D albedoMap;
      ${regolithShader}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 coord=moonOrigin+localRock;
      float range=length(vViewPosition);
      if(length(coord-vec3(0.,${moonRadius}.,0.))<${yardRadius-1100}. || range>330000.)discard;
      vec3 n=normalize(coord);
      float lon=dot(n.xz,n.xz)>.0000001?atan(n.z,n.x):0.;
      vec2 uv=.5+vec2(lon*.15915494,asin(clamp(n.y,-1.,1.))*.31830989);
      float albedo=texture2D(albedoMap,uv).r;
      float dark=clamp(.98+1.46*(albedo-.57),.32,1.42);
      float relief;
      vec3 chips;
      vec3 soil=regolith(coord,grainPhase+localRock,relief,chips);
      float shade=1.+.22*clamp(elevation/1450.,-1.,1.);
      float region=n.y>0.?smoothstep(158000.,250000.,length(coord.xz)):1.;
      diffuseColor.rgb=soil*mix(1.,dark,region)*shade;
      diffuseColor.a*=1.-smoothstep(220000.,330000.,range);
    `).replace('#include <normal_fragment_maps>',rockNormals)
  }
  return (moon,observer)=>{
    if(!moon){
      if(mesh)mesh.visible=false
      return
    }
    if(!mesh){
      grid=lunarGrid(compact,true)
      mesh=new T.Mesh(grid.geo,material)
      mesh.name='Luna • regolith'
      mesh.receiveShadow=true
      mesh.frustumCulled=false
      mesh.renderOrder=-5
      scene.add(mesh)
    }
    const {pose,local,altitude}=moon
    arm.copy(local)
    arm.y+=moonRadius
    const eye=observer?.clone().applyQuaternion(pose.q.clone().invert()).add(arm)
    grid.update(eye??arm,observer?1:altitude,!!observer)
    // nearMoon is available at 200 km. Use the last 35 km before the
    // opacity ramp to populate the first rings and the shared soil texture.
    mesh.visible=altitude<165000
    if(!mesh.visible){
      const until=performance.now()+1
      while(!warmLunarDust()&&performance.now()<until){}
      return
    }
    origin.copy(grid.anchor)
    phase.set(origin.x%8192,origin.y%8192,origin.z%8192)
    material.opacity=lunarOpacity(altitude)
    mesh.quaternion.copy(pose.q)
    mesh.position.subVectors(origin,arm).applyQuaternion(pose.q)
  }
}

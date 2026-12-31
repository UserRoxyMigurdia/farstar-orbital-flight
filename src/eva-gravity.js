import * as T from 'three'
import {cabinKit,frame,origin} from './cabin-kit.js'
import {skidHeight,terrainClearance} from './lunar.js'

// Ventral lock sills, in flight metres after scaling the two pressure hulls.
// Keep these forward of the swept radiator and the lower rim respectively.
export const fieldSites={
  tower:{x:0,z:-40,top:-13.8,field:true,radius:2.4},
  halo:{x:0,z:-18,top:-10.2,field:true,radius:2.4}
}

const sample=new T.Vector3()
export function fieldFloor(f,x,z){
  const {orientation,offset}=f.landed
  let y=-skidHeight(f)
  for(let i=0;i<5;i++){
    sample.set(x,y,z).applyQuaternion(orientation).add(offset)
    const d=terrainClearance(sample.x,sample.y,sample.z)
    y-=d
    if(Math.abs(d)<.001)break
  }
  return y
}

const steel=0x899297,carbon=0x161f24,grey=0x424f57,white=0xb8b7ab,ochre=0xc08440
const blue=0x9bdeff,amber=0xffbb68

// Build in the door's XY plane. +Z points down towards the approaching
// astronaut. Both leaves retract inside the hull, clear of the suit pack.
function ventralLock(craft){
  const lock=new T.Group()
  lock.name='EVA 02 • Field transfer lock'
  lock.rotation.x=Math.PI/2
  craft.add(lock)
  const {box,disk,label,tube,metal,lamp,rubber,joint,build}=cabinKit(lock)
  box(origin,0,0,-3.87,5.98,4.29,2.96,grey,.23)
  box(origin,0,0,-2.39,2.75,2.75,.18,carbon,.08,rubber)
  disk(origin,0,0,-2.28,.98,.14,grey,metal,24)
  disk(origin,0,0,-2.19,.88,.079,carbon,rubber,24)
  disk(origin,0,0,-2.14,.51,.074,steel,metal,16)
  const doors=[]
  for(const s of [-1,1]){
    box(origin,s*2.22,0,-1.65,1.71,4.22,2.04,grey,.13,metal)
    box(origin,0,s*1.75,-1.24,2.8,.789,2.61,carbon,.07)
    box(origin,0,s*1.71,.115,4.35,.68,.27,white,.07)
    box(origin,0,s*1.73,.249,2.53,.33,.055,carbon,.018,rubber)
    const end=frame(origin,0,s*1.73,.28,0,0,s>0?Math.PI:0)
    label(end,0,0,0,2.01,.211,'EVA   02    /    GRAV')
    // Pressure shell ribs and paired, recessed field windings.
    for(let i=0;i<4;i++){
      box(origin,s*2.26,0,-.69-i*.65,1.81,4.33,.148,i===0?ochre:steel,.042,metal)
      box(origin,s*1.37,0,-.69-i*.46,.115,2.79,.089,steel,.018,metal)
      box(origin,s*1.301,0,-.69-i*.46,.027,1.62,.028,blue,0,lamp)
    }
    box(origin,s*2.43,0,.083,1.11,4.19,.456,grey,.108)
    for(let i=0;i<6;i++){
      const y=(i-2.5)*.623
      box(origin,s*2.49,y,.32,.969,.54,.216,i%3?steel:white,.049)
      box(origin,s*2.49,y,.43,.659,.362,.058,carbon,.021,rubber)
      for(let j=-1;j<=1;j++)
        box(origin,s*2.49,y+j*.094,.466,.49,.054,.033,j===0?blue:grey,0,j===0?lamp:metal)
      for(const k of [-1,1])disk(origin,s*2.908,y+k*.179,.44,.039,.04,carbon,metal,6)
    }
    for(let i=0;i<3;i++){
      const x=s*(1.53+i*.111)
      tube(origin,[[x,-1.56,.06],[x,-1.27,.21],[x,1.27,.21],[x,1.56,.06]],.043,i===1?steel:ochre)
    }
    for(const y of [-1.46,0,1.46]){
      box(origin,s*1.62,y,.277,.59,.172,.203,grey,.027,metal)
      box(origin,s*1.62,y,.382,.307,.057,.018,amber,0,lamp)
    }
    const panel=joint(frame(origin,0,0,-.393),()=>{
      box(origin,s*.69,0,.061,1.374,2.79,.227,carbon,.034,rubber)
      box(origin,s*.687,0,.182,1.29,2.56,.138,steel,.048)
      box(origin,s*.732,0,.252,1.046,2.212,.067,grey,.032)
      box(origin,s*.209,0,.287,.147,2.33,.066,ochre,.012)
      for(const y of [-.863,.863]){
        box(origin,s*.77,y,.292,.721,.257,.099,carbon,.019)
        box(origin,s*.77,y,.343,.531,.052,.024,blue,0,lamp)
      }
      for(let i=-2;i<=2;i++)box(origin,s*.776,i*.208,.31,.69,.133,.042,steel,.012,metal)
    })
    doors.push({panel,s})
  }
  build()
  return {lock,doors}
}

// The regolith and yard are drawn after the hull. Project the ground
// marks and luminous field last, respecting the shared depth buffer.
function projection(){
  const scene=new T.Scene()
  const uniforms={time:{value:0},flow:{value:0},span:{value:0},level:{value:0}}
  function layer(geometry,fragment,blending){
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,blending,side:T.DoubleSide,
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec2 coord;
        varying float incidence;
        void main(){
          vec4 eye=modelViewMatrix*vec4(position,1.);
          incidence=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
          coord=uv;
          gl_Position=projectionMatrix*eye;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <logdepthbuf_pars_fragment>
        uniform float span,time,level,flow;
        varying vec2 coord;
        varying float incidence;
        void main(){
          #include <logdepthbuf_fragment>
          ${fragment}
          #include <colorspace_fragment>
        }`
    })
    material.forceSinglePass=true
    const mesh=new T.Mesh(geometry,material)
    scene.add(mesh)
    return mesh
  }
  const mark=layer(new T.PlaneGeometry(2.4,2.4,8,8).rotateX(-Math.PI/2),`
    vec2 p=(coord-.5)*2.4;
    float r=length(p),w=clamp(fwidth(r),.004,.07);
    float angle=atan(p.y,p.x);
    float index=abs(cos(2.*angle));
    float edge=1.-smoothstep(.009,.009+w,abs(r-.99));
    float band=(1.-smoothstep(.03,.03+w,abs(r-.888)))*smoothstep(.4,.5,index);
    float ticks=(1.-smoothstep(.041,.041+w,abs(r-1.06)))*step(.885,cos(32.*angle));
    float crosshair=(1.-smoothstep(.006,.006+w,min(abs(p.x),abs(p.y))))*
        smoothstep(.11,.15,r)*(1.-smoothstep(.23,.25,r));
    float light=1.-smoothstep(.07,1.04,r);
    float pulse=.5+.5*cos(2.8*time);
    float stripes=max(max(edge,ticks),max(band,crosshair));
    vec3 tint=mix(vec3(.126,.65,1.),vec3(1.,.46,.11),ticks);
    gl_FragColor=vec4(tint,.12*light+stripes*(.66+.19*pulse));
  `,T.NormalBlending)
  const beam=layer(new T.CylinderGeometry(1.18,fieldSites.tower.radius,1,64,1,true),`
    float h=span*coord.y;
    float a=abs(flow);
    float foot=exp(-h*.74);
    float rim=exp(-(span-h)*.71);
    float nearSuit=exp(-.42*abs(h-level-.94))*a;
    float sweep=fract(.135*h-sign(flow)*time*.58);
    float pulse=exp(-42.*sweep)*a;
    float angle=coord.x*6.2831853;
    float stream=pow(.5+.5*sin(26.*angle+.22*sin(h*.9+time*2.)),16.);
    float noise=.5+.5*cos(7.*angle+h*1.1-3.7*time*flow);
    float streaks=stream*(.03+.225*noise*noise);
    float v=.046+.044*a+foot*.09+rim*.15+nearSuit*.16+pulse*.19;
    v+=streaks*(.18+foot+nearSuit+a*.65);
    vec3 tint=mix(vec3(.055,.39,.92),vec3(.55,.89,1.),nearSuit);
    float taper=smoothstep(0.,1.65,span-h)*smoothstep(0.,.28,h);
    gl_FragColor=vec4(tint,v*incidence*taper);
  `,T.AdditiveBlending)
  const previous=new T.Vector3(),rotation=new T.Quaternion()
  let port=null,floor
  function update(f,site,p){
    const {offset,orientation}=f.landed
    if(port!==site||!offset.equals(previous)||!orientation.equals(rotation)){
      previous.copy(offset);rotation.copy(orientation)
      port=site
      floor=fieldFloor(f,site.x,site.z)
      const points=mark.geometry.attributes.position
      for(let i=0;i<points.count;i++){
        const x=site.x+site.radius*points.getX(i),z=site.z+site.radius*points.getZ(i)
        points.setY(i,fieldFloor(f,x,z)-floor)
      }
      points.needsUpdate=true
      mark.geometry.computeBoundingSphere()
      mark.position.set(site.x,floor+.055,site.z)
      mark.scale.set(site.radius,1,site.radius)
      beam.scale.y=uniforms.span.value=site.top-floor
      beam.position.set(site.x,(floor+site.top)/2,site.z)
    }
    uniforms.time.value=p?p.clock:f.time
    uniforms.flow.value=p?.stage==='lower'?-1:p?.stage==='board'?1:0
    uniforms.level.value=p?p.height-floor:0
  }
  return {scene,update}
}

export function gravityDoor(craft){
  let hatch,field,project=false
  return {
    update(f,moon,p){
      const site=fieldSites[f.hull]
      const visible=!!site&&!f.impact&&craft.visible
      project=!!(visible&&moon&&f.landed)
      if(!visible){
        if(hatch)hatch.lock.visible=false
        return
      }
      hatch??=ventralLock(craft)
      hatch.lock.visible=true
      hatch.lock.position.set(site.x,site.top-.09,site.z)
      for(const {panel,s} of hatch.doors)panel.position.x=s*1.374*(p?.open||0)
      if(project){
        field??=projection()
        field.update(f,site,p)
      }
    },
    finish(renderer,camera){
      if(!project||!craft.visible)return
      field.scene.quaternion.copy(craft.quaternion)
      renderer.render(field.scene,camera)
    }
  }
}

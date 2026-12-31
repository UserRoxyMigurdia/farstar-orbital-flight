import {accumulateNormals,normalizeNormals} from './lunar-grid.js'
import {lunarMaps} from './lunar-detail.js'
import {moonRadius} from './lunar-relief.js'
import {lunarDust,warmLunarDust,regolithShader,rockNormals} from './regolith.js'
import * as T from 'three'
import {apronRadius,bedHeight,bridges,rings,sectors,slips,tankFarms,yardGround,yardRadius} from './lunar-layout.js'
import {ferrum,headers,krios,saha,transfers} from './lunar-layout.js'
import {apronStation} from './lunar-depot.js'
export {yardBounds} from './lunar-layout.js'

const pi=Math.PI, both=[-1,1], yAxis=new T.Vector3(0,1,0)
const V=(...a)=>new T.Vector3(...a)
const plate=0xa5a399, alloy=0x83878b, dark=0x353d45, iron=0x59626b, rust=0x915330
const glass=0x081322, amber=0xff8a29, cold=0xacf2ff, warn=0xfd3814

// All detail lives in unscaled metres, even when the distant scene is
// compressed around the camera. Fade subpixel seams rather than aliasing.
const noise=`
  float hash21(vec2 st){
    vec3 p=fract(vec3(st.xyx)*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float grain(vec2 p){
    vec2 i=floor(p),t=fract(p);
    t=t*t*(3.-2.*t);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),t.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),t.x),t.y);
  }
`

function shipyardMetal(){
  const m=new T.MeshStandardMaterial({metalness:.42,roughness:.58})
  m.onBeforeCompile=shader=>{
    const vars='varying vec3 yardP,yardN;\n'
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      yardP=(instanceMatrix*vec4(position,1.)).xyz;
      yardN=normalize(mat3(instanceMatrix)*normal);
    `)
    shader.fragmentShader=vars+noise+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 n=abs(yardN);
      vec2 p=n.y>max(n.x,n.z)?yardP.xz:n.x>n.z?yardP.zy:yardP.xy;
      float res=length(fwidth(p));
      float closeUp=1.-smoothstep(.8,8.,res);
      if(diffuseColor.r<.004){
        vec2 uv=p/vec2(4.6,4.1);
        vec2 f=abs(fract(uv)-.5);
        float v=hash21(floor(uv));
        vec3 glow=mix(vec3(.47,.72,1.),vec3(1.,.59,.21),smoothstep(.56,.65,v));
        float lit=step(.37,v)*step(f.x,.343)*step(f.y,.224);
        totalEmissiveRadiance+=mix(vec3(.12,.105,.091),glow*lit,1.-smoothstep(.4,3.,res));
        roughnessFactor=.3;
      }else{
        vec2 cell=p/vec2(14.,8.);
        vec2 gap=abs(fract(cell)-.5);
        float panel=hash21(floor(cell));
        float seam=smoothstep(.45,.494,max(gap.x,gap.y));
        // A second course of insulation blankets and cable chases stays
        // visible when an 8 m service panel is less than a pixel across.
        vec2 bay=p/vec2(66.,38.);
        bay.x+=.5*mod(floor(bay.y),2.);
        float finish=hash21(floor(bay));
        vec2 edge=abs(fract(bay)-.5);
        float mid=1.-smoothstep(4.,26.,res);
        float rib=smoothstep(.42,.49,max(edge.x,edge.y));
        float dirt=grain(p*vec2(.023,.004));
        float ash=smoothstep(-10.,230.,yardP.y);
        float vent=step(.82,finish)*step(edge.x,.405)*step(edge.y,.28);
        float hatch=step(.72,finish)*step(edge.x,.148)*step(edge.y,.46);
        float cladding=.72+.36*(finish-.45)-.33*rib-.44*vent+.12*hatch;
        diffuseColor.rgb*=mix(.54,1.,ash)*(.73+.34*(dirt-.5))*
          (mix(.7,cladding,mid)+closeUp*(.17*(panel-.5)-.19*seam));
        diffuseColor.rgb=max(diffuseColor.rgb,vec3(.006));
        roughnessFactor+=.19*(dirt-.45)+.22*closeUp*seam+.14*mid*rib;
        // Restrict the tiny light ports to upright walls. Blankets on
        // spherical tanks, dishes and radiators have no occupied decks.
        float wall=step(.999,max(n.x,n.z))*step(.046,diffuseColor.r);
        float port=wall*step(.972,panel)*step(.435,gap.y)*step(gap.x,.29);
        totalEmissiveRadiance+=port*closeUp*vec3(.78,.74,.68);
        float bar=wall*step(.82,finish)*step(edge.x,.29)*step(abs(fract(bay.y)-.19),.047);
        totalEmissiveRadiance+=bar*mid*mix(vec3(.69,.84,1.),vec3(.96,.53,.18),step(.91,finish));
      }
    `)
  }
  return m
}

// Pad, excavated beds and surrounding regolith are one continuous surface.
// The central landing target is flush: raised geometry here causes z-fighting
// at orbital range and would interfere with the first-person touchdown.
function* surface(){
  const material=new T.MeshStandardMaterial({roughness:.94,transparent:true})
  material.onBeforeCompile=shader=>{
    const vars='varying vec3 groundP;\n'
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n groundP=position;')
    Object.assign(shader.uniforms,lunarMaps)
    shader.uniforms.padR={value:apronRadius}
    shader.uniforms.lunarDust={value:lunarDust()}
    shader.uniforms.yardR={value:yardRadius}
    shader.fragmentShader=vars+noise+regolithShader+`
      uniform float padR,yardR;
      float band(float x,float width,float aa){
        return 1.-smoothstep(max(0.,width-aa),width+aa,abs(x));
      }
    `+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec2 p=groundP.xz;
      float r=length(p);
      float res=max(.001,length(fwidth(p))*.53);
      // A narrow overlap with the surrounding relief keeps the industrial
      // shelf continuous, including when viewed from a low grazing angle.
      diffuseColor.a*=1.-smoothstep(yardR-1000.,yardR,r);
      float stones=grain(p*.32)-.5;
      float fine=grain(p*4.2)-.5;
      float dust=grain(p*.0023)*.46+grain(p*.013)*.27+grain(p*.059)*.27;
      float relief;
      vec3 coord=groundP+vec3(0.,${moonRadius}.,0.),chips;
      vec3 rock=regolith(coord,groundP+vec3(0.,${moonRadius%8192}.,0.),relief,chips);
      float graded=1.-smoothstep(10200.,19500.,r);
      rock*=1.+graded*(.18*(dust-.5)+.21*stones*(1.-smoothstep(1.,9.,res)));
      // Compacted haul roads to the northern dishes and the cross-feed
      // line. Dust and erosion break up their shoulders.
      float north=max(abs(p.x+3100.),abs(p.y+12160.)-4210.);
      float fork=max(abs(p.y+17170.-.000041*p.x*p.x),abs(p.x+1200.)-7720.);
      float pipe=max(abs(p.y+602.),abs(abs(p.x)-13300.)-3260.);
      // Compacted freight loop. The two southern exits lead to the long
      // dry docks, the north spur serves the main cross-bay.
      float ringRoad=abs(r-554.);
      float trunk=max(abs(p.y+602.),abs(p.x)-7250.);
      float feed=max(abs(p.x+516.),abs(p.y+1408.)-780.);
      float loading=max(abs(abs(p.x)-1290.),abs(p.y+451.)-785.);
      float south=max(abs(p.y-.49*abs(p.x)-2.),abs(abs(p.x)-2210.)-1770.);
      float lane=min(min(north,fork),min(pipe,min(min(trunk,feed),min(ringRoad,min(south,loading)))));
      float gravel=lane+17.*(dust-.5);
      float tyre=band(lane-7.,1.7,res)*(1.-smoothstep(2.,18.,res));
      float shoulder=band(gravel-43.,5.,res);
      float route=band(gravel,34.,res);
      float paver=grain(p*.108)-.5;
      chips*=1.-.95*band(gravel,54.,res);
      relief*=1.-.82*route;
      rock*=1.-(.47+.12*paver)*route-.21*tyre+.28*shoulder;
      if(r<3100.){
        // Windless radial scour and debris from the launch apron.
        vec2 ray=p/max(r,1.);
        float scatter=grain(ray*94.+.005*p)*.61+grain(ray*342.+.021*p)*.39;
        float fan=1.-smoothstep(453.,1110.+370.*scatter,r);
        rock*=1.+fan*(.58*(scatter-.53)-.15)*(1.-route);
      }
      diffuseColor.rgb=rock;
      relief*=smoothstep(padR,padR+6.,r);
      if(r<padR+2.){
        vec2 tile=p/8.;
        vec2 edge=abs(fract(tile)-.5);
        float seam=smoothstep(.478,.5,max(edge.x,edge.y))*(1.-smoothstep(.15,2.,res));
        float vari=hash21(floor(tile));
        float wear=.89+.14*stones+.21*fine*(1.-smoothstep(.1,1.,res));
        float soot=smoothstep(8.,145.,r+22.*stones);
        float base=(.073+.021*vari-.057*seam)*(.58+.42*soot);
        vec3 deck=base*vec3(.88,1.01,1.23);
        float taxi=abs(p.x+111.+.035*(p.y+170.));
        float bus=smoothstep(152.,167.,-p.y)*(1.-smoothstep(390.,422.,-p.y));
        float tracks=band(taxi-1.15,.26,res)*bus;
        deck*=1.-.36*tracks*(1.-smoothstep(.28,2.,res));
        vec2 q=abs(p);
        float axis=max(q.x,q.y),side=min(q.x,q.y);
        float crossline=band(side,1.25,res)*smoothstep(24.,35.,axis);
        float target=max(band(r-65.,2.,res),band(r-85.,.48,res));
        target=max(target,band(r-338.,2.,res));
        float strip=band(side-22.,1.45,res)*step(axis,38.);
        float heading=step(p.y,-70.)*band(abs(p.x)-(.5*(p.y+133.)),2.35,res)*step(-p.y,133.);
        float edgeMark=max(band(r-414.,2.,res),band(r-438.,1.,res));
        float hatch=band(r-426.,7.,res)*step(.46,fract((r+axis+side)*.077))*(1.-smoothstep(2.,12.,res));
        deck=mix(deck,vec3(.48,.47,.42),max(max(strip,target),crossline));
        deck=mix(deck,vec3(.70,.30,.046),max(max(edgeMark,hatch),heading));
        diffuseColor.rgb=mix(diffuseColor.rgb,deck*wear,1.-smoothstep(padR-1.,padR+1.,r));
        roughnessFactor=.68+.15*vari;
        metalnessFactor=.32;
        if(res<.25){
          // Expansion joints, paired anchors and the sintered grip surface
          // remain legible at boot height without extra apron geometry.
          vec2 h=4.-8.*edge;
          float k=min(h.x,h.y);
          float fade=1.-smoothstep(.042,.25,res);
          float joint=band(k,.018,res);
          float lip=band(k-.038,.012,res);
          vec2 rivet=vec2(k-.19,abs(fract(max(h.x,h.y))-.5));
          float dist=length(rivet);
          float recess=band(dist,.063,res);
          float disk=band(dist,.035,res);
          vec2 grit=texture2D(lunarDust,p*.5).rg-.5;
          float wearLine=band(k-.095,.004,res)+band(k-.113,.004,res);
          float micro=texture2D(lunarDust,p*1.7).g-.5;
          float grip=.38*grit.r+.41*micro;
          diffuseColor.rgb*=1.+fade*(grip-.78*joint+.57*lip-.56*recess+.77*disk-.39*wearLine);
          relief+=fade*(.0015*grit.g+.0016*micro-.009*joint+.003*lip-.011*recess+.009*disk);
          roughnessFactor=clamp(roughnessFactor+fade*(.18*grip-.31*disk+.11*joint),.32,.98);
        }
      }
    `).replace('#include <normal_fragment_maps>',rockNormals)
  }
  const sides=sectors,vertices=1+rings.length*sides
  const pos=new Float32Array(vertices*3),normals=new Float32Array(vertices*3)
  const indices=new Uint16Array((2*rings.length-1)*3*sides)
  let k=0
  for(const [row,radius] of rings.entries()){
    const start=1+row*sides,begin=k
    for(let j=0;j<sides;j++){
      const x=radius*Math.cos(2*pi*j/sides),z=radius*Math.sin(2*pi*j/sides)
      const a=start+j,b=start+(j+1)%sides
      pos[3*a]=x;pos[3*a+1]=bedHeight(x,z);pos[3*a+2]=z
      indices[k++]=row?a-sides:0;indices[k++]=b;indices[k++]=a
      if(row){
        indices[k++]=a-sides;indices[k++]=b-sides;indices[k++]=b
      }
    }
    accumulateNormals(pos,indices,normals,begin,k)
    yield
  }
  for(let i=0;i<normals.length;i+=12288){
    normalizeNormals(normals,normals,i,Math.min(normals.length,i+12288))
    yield
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setIndex(new T.BufferAttribute(indices,1))
  geo.setAttribute('normal',new T.BufferAttribute(normals,3))
  const floor=new T.Mesh(geo,material)
  floor.name='Qianfan • excavated basin'
  floor.receiveShadow=true
  return floor
}

// Batch all four slips, the utility plants and the heavy rail lines together.
// No scene graph nodes or draw calls per girder, lamp or hull panel.
function construction(root){
  const batches=new Map()
  const shapes={
    box:()=>new T.BoxGeometry(),
    drum:()=>new T.CylinderGeometry(1,1,1,12),
    cone:()=>new T.CylinderGeometry(1,.55,1,16),
    rock:()=>new T.IcosahedronGeometry(1),
    sphere:()=>new T.SphereGeometry(1,20,12),
    reflector:()=>{
      // Closed paraboloid with a heavier backing at the central bearing.
      const meridian=[]
      for(let i=0;i<=5;i++)meridian.push(new T.Vector2(i/5,.28*(i/5)**2))
      for(let i=5;i>=0;i--)meridian.push(new T.Vector2(i/5,.32*(i/5)**2-.064))
      return new T.LatheGeometry(meridian.reverse(),32)
    }
  }
  const metal=shipyardMetal(),lights=new T.MeshBasicMaterial({toneMapped:false})
  const frame=new T.Matrix4(),matrix=new T.Matrix4()
  const byAngle=a=>new T.Quaternion().setFromAxisAngle(V(0,0,1),a)
  const east=byAngle(-pi/2),flat=new T.Quaternion()
  const tint=new T.Color()
  function part(shape,x,y,z,w,h,d,color,q=flat){
    const lamp=color===amber||color===cold||color===warn
    const key=lamp?'light':shape
    if(!batches.has(key))batches.set(key,{shape,lamp,matrices:[],colors:[]})
    const {matrices,colors}=batches.get(key)
    matrix.compose(V(x,y,z),q,V(w,h,d)).premultiply(frame)
    matrix.toArray(matrices,matrices.length)
    tint.setHex(color).toArray(colors,colors.length)
  }
  return {
    place(x=0,z=0,s=1,across=true,y=0){
      frame.makeRotationY(across?0:pi/2).scale(V(s,s,s)).setPosition(x,y,z)
    },
    reflector:(x,y,z,r,q)=>part('reflector',x,y,z,r,r,r,plate,q),
    sphere:(x,y,z,r)=>part('sphere',x,y,z,r,r,r,plate),
    hopper:(x,y,z,r,h)=>part('cone',x,y,z,r,h,r,iron),
    box:(...p)=>part('box',...p),
    mast:(x,y,z,r,h,c)=>part('drum',x,y,z,r,h,r,c),
    drum:(x,y,z,r,len,c)=>part('drum',x,y,z,r,len,r,c,east),
    nozzle:(x,y,z,r,len,c)=>part('cone',x,y,z,r,len,r,c,east),
    stone(x,y,z,r,a){
      const q=new T.Quaternion().setFromEuler(new T.Euler(a,a*3,a*1.7))
      part('rock',x,y,z,r,.71*r,.85*r,iron,q)
    },
    beam(x1,y1,z1,x2,y2,z2,w,c,d=w){
      const axis=V(x2-x1,y2-y1,z2-z1)
      const length=axis.length(),q=new T.Quaternion().setFromUnitVectors(yAxis,axis.normalize())
      part('box',(x1+x2)*.5,(y1+y2)*.5,(z1+z2)*.5,w,length,d,c,q)
    },
    *finish(){
      for(const {shape,lamp,matrices,colors} of batches.values()){
        const m=new T.InstancedMesh(shapes[shape](),lamp?lights:metal,matrices.length/16)
        m.name='Qianfan • '+(lamp?'approach lights':shape)
        m.instanceMatrix.array.set(matrices)
        m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
        m.castShadow=m.receiveShadow=!lamp
        root.add(m)
        yield
      }
    }
  }
}

// Pressure hull, removable shielding, exposed forward spine, nested drives.
// Vary the state of assembly so each bed reads differently from high orbit.
function hull({box,beam,drum,nozzle},stage){
  const y=776
  drum(-430,y,0,146,8470,dark)
  for(const s of both){
    box(-430,y+s*172,0,8540,59,220,iron)
    for(const k of both)box(-460,y+s*180,k*147,8190,35,35,alloy)
    for(let i=0;i<33;i++){
      const x=-4480+i*242,t=i%2?1:-1
      beam(x,y+165*t,s*174,x+242,y-165*t,s*174,28,alloy)
    }
  }
  const sections=stage===0?[0,1,2,3,5,10,11,12,13]:
    stage===1?[0,1,2,7,11,12,13]:stage===2?[0,1,2,3,4,5,6,7,8,9,10,11,12,13]:[9,10,11,12,13]
  for(let j=0;j<14;j++){
    const x=-4400+j*595,filled=sections.includes(j)
    const r=j<4?412:j>=10?485:367
    drum(x-273,y,0,r*.92,64,iron)
    if(filled){
      drum(x,y,0,r*.96,534,j%3===1?dark:alloy)
      drum(x-220,y,0,r,49,j===3||j===11?rust:iron)
      for(let k=0;k<12;k++){
        if((j*3+k)%11===4)continue
        const a=k*pi/6,q=new T.Quaternion().setFromAxisAngle(V(1,0,0),a)
        const depth=r*(k%3===0?.163:.081)
        box(x+35,y+r*.96*Math.cos(a),r*.96*Math.sin(a),
          438,depth,.465*r,(j===10&&k%2===0)?rust:k%3===2?iron:j%3?plate:alloy,q)
      }
      for(const s of both){
        box(x+25,y+s*r*.34,r*.936,480,23,44,dark)
        box(x+12,y+s*r*.34,r*.986,342,12,7,glass)
      }
    }else{
      // Unsupported rings need longitudinal stringers as well as the keel.
      for(let k=0;k<10;k++){
        const a=k*pi/5,b=a+pi/5
        const py=y+r*Math.cos(a),pz=r*Math.sin(a)
        beam(x-273,py,pz,x-273,y+r*Math.cos(b),r*Math.sin(b),39,alloy)
        box(x+26,py,pz,602,23,23,k%3?iron:plate)
      }
      for(const s of both){
        drum(x+18,y+207*s,152,85,480,iron)
        for(const k of both)drum(x+163*k,y+207*s,152,91,26,k===1?alloy:dark)
      }
    }
  }
  drum(-4810,y,0,338,257,plate)
  drum(-5000,y,0,224,165,iron)
  drum(-5104,y,0,164,44,dark)
  drum(-5136,y,0,119,26,rust)
  if(stage===0){
    for(const u of [-1,1]){
      const z=u*437
      for(const dy of [-59,59])box(-305,558+dy,z,4640,12,36,alloy)
      for(let j=0;j<42;j++){
        const x=-2615+110*j,k=j%2?1:-1
        beam(x,558+k*55,z,x+110,558-k*55,z,9,alloy)
        box(x,502,z+u*33,65,19,34,j%5===0?rust:dark)
        if(j%4===0)box(x,496,z+u*56,24,5,12,cold)
      }
      for(let i=0;i<6;i++){
        const x=171*i-420
        beam(x,617,z,x,925,z-58*u,13,plate)
        box(x,825,z-25*u,64,205,32,i%2?alloy:iron)
        box(x,920,z,168,28,61,alloy)
        box(x,920,z+34*u,139,11,12,glass)
      }
      drum(-360,1039,z-159*u,33,4140,alloy)
      drum(-202,995,z-151*u,16,3990,rust)
      for(let i=0;i<15;i++)drum(i*270-2060,1039,z-159*u,39,25,dark)
    }
  }
  for(const side of both){
    box(-3800,y+side*414,0,1250,127,385,iron)
    box(-4120,y+side*492,0,528,86,342,plate)
    box(-4150,y+side*493,176,393,32,12,glass)
    box(2990,y+side*482,0,1370,124,405,dark)
  }
  for(const [u,w] of [[0,0],[293,0],[-293,0],[145,256],[145,-256],[-145,256],[-145,-256]]){
    const r=u===0&&w===0?145:132
    drum(3660,y+u,w,r,395,iron)
    drum(3838,y+u,w,r*1.05,74,rust)
    nozzle(4134,y+u,w,r,540,iron)
    drum(4382,y+u,w,r*1.044,60,dark)
    drum(4414,y+u,w,r*.85,7,0x11161a)
  }
}

// Traveling portal with opposed A-frame piers, paired rope runs and hoists.
// Keep the long central opening clear to silhouette the hull during approach.
function portal({box,beam,mast},x,index){
  for(const s of both){
    const z=1155*s
    box(x,146,z,551,103,311,dark)
    box(x,205,z,458,46,279,rust)
    box(x,808,z,117,1210,164,iron)
    for(const k of both){
      beam(x+242*k,211,z+67*s,x+63*k,1485,z-105*s,82,plate,121)
      beam(x+237*k,205,z-104*s,x+43*k,1475,z-104*s,44,alloy)
      beam(x+282*k,184,z-170*s,x+247*k,185,z+141*s,22,alloy)
    }
    for(let j=0;j<8;j++){
      const t=j%2?1:-1,a=232-j*21,y=246+j*150
      beam(x+t*a,y,z+65*s,x-t*(a-21),y+150,z+65*s,24,alloy)
    }
    // Service lifts and illuminated maintenance platforms along the piers.
    box(x+48,810,z+134*s,63,1200,44,alloy)
    box(x+47,816,z+161*s,22,1190,14,dark)
    for(const [j,y] of [335,704,1060,1360].entries()){
      const width=502-69*j
      box(x,y,z,width,35,407,iron)
      box(x,y+32,z+96*s,width*.75,46,208,j===2?rust:alloy)
      box(x,y+37,z+201*s,width*.64,17,8,glass)
      box(x,y-18,z+198*s,73,6,10,cold)
    }
    box(x,1450,z,374,180,450,rust)
    box(x,1478,z+242*s,342,80,51,dark)
    box(x,1470,z+270*s,286,37,12,glass)
    box(x,1538,z+260*s,392,25,93,plate)
    mast(x-126,1650,z+150*s,8,212,alloy)
    box(x-126,1760,z+150*s,16,15,16,warn)
    for(const y of [1490,1640])box(x+121*s,y,0,56,39,2950,alloy)
    for(let i=0;i<18;i++){
      const z0=-1467+i*163,t=i%2?1:-1
      beam(x+121*s,1565+t*70,z0,x+121*s,1565-t*70,z0+163,19,plate)
    }
    box(x+121*s,1692,0,17,17,2910,iron)
  }
  const hook=index%2?483:-291
  box(x,1678,hook,349,124,344,iron)
  box(x,1729,hook,360,41,315,rust)
  for(const a of both){
    box(x+a*122,1450,hook,66,74,246,dark)
    for(const b of both)box(x+112*a,1348,hook+b*93,9,178,9,iron)
  }
  box(x,1258,hook,274,71,245,rust)
}

function buildSlip(kit,layout,i){
  const {box,beam,mast,place}=kit
  place(layout.x,layout.z,layout.scale,layout.across)
  box(0,-18,0,12200,72,2710,iron)
  for(const side of both){
    const z=side*1155
    box(0,48,z,12190,70,411,dark)
    for(const k of both)box(0,101,z+k*139,12200,36,45,alloy)
    box(0,62,side*1357,11800,28,17,glass)
    for(let j=0;j<30;j++){
      const x=-5820+400*j
      box(x,88,z,307,49,210,j%4?alloy:rust)
      box(x,100,z+201*side,38,12,14,j%3?cold:amber)
      box(x,87,607*side,224,136,217,iron)
      beam(x,128,644*side,x,324,239*side,133,alloy,111)
    }
    // Manipulator carriages can reach under the pressure vessel.
    for(const x of [-3540,-2710,-361,716,3250,3930]){
      box(x,152,z,288,93,294,iron)
      const hi=352+(x%5)*25
      const a=900*side,b=661*side
      beam(x,152,z,x,hi,a,85,plate)
      beam(x,hi,a,x+123,hi+186,b,75,alloy)
      beam(x+123,hi+186,b,x+123,hi+82,b-173*side,47,iron)
      mast(x,hi,a,91,109,rust)
      mast(x+123,hi+186,b,72,103,iron)
    }
  }
  for(const [index,x] of bridges.entries())portal(kit,x,index)
  hull(kit,i)
}

function plant({box,mast,beam},x,z){
  box(x,-23,z,1150,72,1210,iron)
  for(const k of both){
    for(let j=0;j<4;j++){
      const a=x+224*k,b=z-392+j*263,r=j===2?94:111
      mast(a,133,b,r,240,j%2?alloy:plate)
      mast(a,238,b,r+3,23,iron)
      mast(a,268,b,r-12,36,alloy)
      mast(a,289,b,r-46,11,dark)
      mast(a,49,b,r+5,47,dark)
      box(a-67*k,97,b,196,15,29,iron)
    }
    const a=x+474*k
    box(a,66,z,136,115,947,alloy)
    box(a,112,z,150,13,954,glass)
    beam(a,69,z+419,x+300*k,81,z+419,42,rust)
    for(let i=0;i<8;i++)box(a,128,z-402+i*115,145,15,57,i%3?iron:rust)
  }
  box(x,38,z,137,66,1150,dark)
  for(const k of [-1,0,1])box(x+39*k,89,z,25,33,1110,k?alloy:rust)
}

// The 9 km hull needs something familiar for scale when viewed from
// ground level. Recess the cargo doors and a row of pressure galleries
// into the main slip. The berth stencil uses the same material as the metal.
function freight({box,beam}){
  const z=-1615
  box(0,47,z-81,2230,114,162,dark)
  box(0,102,z-67,2250,11,186,iron)
  box(-178,56,z+7,299,93,18,0x21303d)
  const letters=[
    [-283,[[0,1,0,5],[0,5,1,6],[1,6,3,6],[3,6,4,5],[4,5,4,1],[4,1,3,0],[3,0,1,0],[1,0,0,1],[2,2,4.5,-.45]]],
    [-227,[[0,0,0,6],[0,6,4,6],[0,3,3,3]]],
    [-154,[[0,1,0,5],[0,5,1,6],[1,6,3,6],[3,6,4,5],[4,5,4,1],[4,1,3,0],[3,0,1,0],[1,0,0,1]]],
    [-102,[[0,6,4,6],[4,6,4,0],[0,0,4,0],[1,3,4,3]]]
  ]
  for(const [x,segments] of letters)for(const [a,b,c,d] of segments)
    beam(x+a*9,30+b*9,z+18,x+c*9,30+d*9,z+18,6,0xe2ddcb)
  beam(-184,26,z+18,-166,90,z+18,5,rust)
  for(const x of [-930,-700,-470,111,341,571,801]){
    box(x,50,z-2,209,90,15,iron)
    box(x,41,z+6,163,72,14,0x192128)
    for(let j=0;j<7;j++)box(x,11+8*j,z+12,153,7,6,j%3?iron:dark)
    for(const s of both){
      box(x+84*s,42,z+22,7,76,32,alloy)
      box(x+75*s,63,z+27,5,21,8,amber)
      box(x+93*s,47,z+38,5,90,6,iron)
    }
    box(x,87,z+17,181,15,23,glass)
    box(x,98,z+25,200,6,42,plate)
    box(x,77,z+29,34,4,12,cold)
  }
  for(let i=0;i<68;i++){
    const x=i*31-1042
    box(x,8,z+62,29,18,18,i%7===2?rust:i%3?iron:alloy)
    if(i%4===0)box(x,24,z+62,29,14,18,iron)
  }
}

function apron({box,beam,mast}){
  for(const s of both){
    const x=940*s,z=-790
    box(x,23,z,310,68,254,iron)
    box(x,101,z,145,97,121,alloy)
    box(x+26*s,100,z+64,24,112,18,dark)
    for(const k of both){
      beam(x+k*122,58,z+47,x+k*38,154,z+47,22,plate)
      box(x+99*k,157,z+63,11,4,11,amber)
    }
    box(x,157,z,240,34,156,dark)
    box(x,172,z,226,16,159,glass)
    box(x,185,z,243,10,184,plate)
    mast(x+53*s,198,z+41,2,20,iron)
    box(x+53*s,209,z+41,4,4,4,warn)
    // A pair of covered mass haulers link the pad to the production lines.
    const lane=1364*s
    box(lane,-27,-3870,95,72,6330,iron)
    box(lane,17,-3870,87,15,6330,dark)
    for(const k of both)box(lane+34*k,27,-3870,6,8,6330,plate)
    box(5370*s,-31,-820,7860,76,99,dark)
    for(const k of both)box(5370*s,12,-820+31*k,7860,18,11,alloy)
    for(let j=0;j<12;j++){
      const a=lane+280*s+j*260*s
      box(a,30,-816,250,30,56,j%3===0?rust:iron)
      box(a,32,-783,202,13,9,glass)
      box(a,49,-801,172,15,31,alloy)
    }
    for(let j=0;j<30;j++){
      const z=505+j*192,x=s*(217+32*j)
      box(x,yardGround(x,z)+2,z,10,7,25,j%4?cold:amber)
    }
  }
  for(let i=0;i<80;i++){
    const a=i*pi/40,s=Math.sin(a),c=Math.cos(a)
    const x=469*s,z=469*c
    mast(x,.69,z,3.75,1.38,iron)
    box(x,1.94,z,5.2,1.27,5.2,i%4?cold:amber)
    if(i%5===0)beam(s*443,.05,c*443,s*400,.05,c*400,4,plate,.1)
  }
}

// Canted photovoltaic blankets are tilted as a bank towards local +Z.
function arrays({box,beam}){
  const q=new T.Quaternion().setFromAxisAngle(V(1,0,0),.55)
  for(const side of both){
    const x=9000*side
    for(let j=0;j<25;j++){
      const z=-4480+j*237
      box(x,47,z,2070,7,168,0x1e2c40,q)
      for(const k of both){
        box(x,47+45*k,z-72*k,2090,7,7,alloy)
        beam(x+k*650,-32,z+21,x+k*650,68,z-39,14,iron)
      }
      for(let i=-6;i<=6;i++)box(x+169*i,51,z,5,5,169,iron,q)
    }
  }
}

// Retaining walls sink to the sampled low point of the site. Keep the
// process kit in pad coordinates, even on a slope below the landing datum.
function foundation({place,box},{x,y,z,w,d,base}){
  place(x,z,1,true,y)
  const h=y-base
  box(0,-h/2,0,w-29,h,d-29,iron)
  box(0,-12,0,w,24,d,alloy)
  for(const s of both){
    box(0,-29,s*(d/2-8),w-40,9,11,dark)
    box(s*(w/2-8),-29,0,11,9,d-40,dark)
  }
}

function antenna(kit,pad){
  const {box,mast,beam,reflector}=kit,{r}=pad
  foundation(kit,pad)
  // The Moon is synchronous. Earth stays at this bearing in the yard
  // frame. The feed sits at f = R²/(4 * depth) ahead of the vertex.
  const q=new T.Quaternion().setFromUnitVectors(yAxis,V(.4152,.5705,-.7086).normalize())
  const vertex=1.04*r
  const point=(a,rad,h)=>{
    const p=V(Math.cos(a)*rad,h,Math.sin(a)*rad).applyQuaternion(q)
    return [r*p.x,vertex+r*p.y,r*p.z]
  }
  mast(0,.08*r,0,.48*r,.16*r,dark)
  mast(0,.19*r,0,.43*r,.072*r,alloy)
  mast(0,.24*r,0,.38*r,.04*r,rust)
  box(0,.051*r,.51*r,1.16*r,.102*r,.176*r,iron)
  box(0,.071*r,.597*r,1.13*r,.029*r,.015*r,glass)
  for(let i=-4;i<=4;i++)box(i*.127*r,.112*r,.51*r,.113*r,i%3?.036*r:.062*r,.158*r,i%3?alloy:dark)
  for(const s of both){
    const x=s*.19*r
    beam(x,.19*r,-.24*r,x,.95*r,.05*r,r*.114,alloy)
    beam(x,.19*r,.24*r,x,.95*r,.05*r,r*.114,alloy)
    box(x,.35*r,0,.19*r,.15*r,.42*r,iron)
    box(x,.37*r,.215*r,.164*r,.034*r,.01*r,glass)
  }
  kit.drum(0,.95*r,.05*r,.13*r,.59*r,dark)
  reflector(0,vertex,0,r,q)
  const focus=point(0,0,1/1.12)
  for(let i=0;i<16;i++){
    const a=i*pi/8,b=a+pi/8
    const rib=point(a,.56,-.06),rim=point(a,1,.256)
    beam(...point(a,.16,-.07),...rib,.042*r,iron)
    beam(...rib,...rim,.028*r,alloy)
    beam(...rib,...point(b,.56,-.06),.025*r,dark)
    beam(...rim,...point(b,1,.256),.036*r,iron)
    if(i%4===0)beam(...point(a,.83,.19),...focus,.024*r,alloy)
  }
  box(...focus,.13*r,.15*r,.13*r,rust,q)
  box(...point(0,0,.975),.08*r,.03*r,.08*r,plate,q)
}

function tank(kit,pad){
  const {box,mast,beam,sphere}=kit,{r}=pad
  foundation(kit,pad)
  sphere(0,r*1.32,0,r)
  mast(0,r*1.32,0,1.057*r,.051*r,iron)
  mast(0,r*.61,0,.766*r,.083*r,alloy)
  mast(0,r*.076,0,.95*r,.152*r,dark)
  for(let i=0;i<8;i++){
    const a=i*pi/4,x=Math.cos(a)*r,z=Math.sin(a)*r
    beam(x*.85,r*.08,z*.85,x*.67,r*.64,z*.67,.125*r,alloy)
    beam(x*.80,r*.55,z*.80,x*1.04,r*1.31,z*1.04,.037*r,iron)
    box(x*1.04,r*1.33,z*1.04,.062*r,.059*r,.062*r,i%2?alloy:rust)
  }
  mast(0,2.3*r,0,.24*r,.093*r,iron)
  mast(0,2.39*r,0,.142*r,.131*r,alloy)
  for(const s of both){
    const z=s*r*.086
    box(r*.52,r*2.42,z,1.07*r,.053*r,.053*r,s>0?alloy:rust)
    box(r*1.04,r*1.22,z,.053*r,2.44*r,.053*r,s>0?alloy:rust)
  }
  box(1.04*r,.48*r,0,.18*r,.96*r,.38*r,iron)
  box(1.04*r,.87*r,0,.19*r,.08*r,.39*r,glass)
  mast(0,2.54*r,0,.022*r,.184*r,iron)
  box(0,r*2.634,0,11,10,11,warn)
}

function refinery(kit,pad){
  const {box,mast,hopper,beam}=kit
  foundation(kit,pad)
  // A bucket elevator delivers ore to paired vacuum reduction vessels.
  box(-1640,555,0,390,1110,442,dark)
  for(const s of both){
    for(const k of both)beam(-1640+391*k,0,430*s,-1640+154*k,1430,188*s,105,alloy)
    for(let i=0;i<7;i++){
      const y=i*173,t=i%2?1:-1
      const r=387-.166*y
      beam(-1640+t*r,y,s*(430-y*.17),-1640-t*(r-29),y+173,s*(401-y*.17),40,iron)
    }
    const x=-40+526*s
    box(x,109,0,931,218,932,dark)
    mast(x,244,0,308,192,alloy)
    hopper(x,431,0,425,312)
    mast(x,647,0,418,144,alloy)
    mast(x,573,0,447,43,rust)
    mast(x,750,0,367,98,iron)
    for(const k of both)box(x+352*k,365,s*241,76,548,91,alloy)
  }
  for(const y of [250,730,1250,1380]){
    const w=915-y*.29
    box(-1640,y,0,w,71,w,iron)
    box(-1640,y+23,0,w+4,13,w+4,rust)
  }
  for(const s of both){
    for(const x of [-1730,-1550])box(x,620,230*s,41,1240,41,x===-1730?rust:alloy)
    for(let j=0;j<6;j++)box(-1640,115+j*178,222*s,311,28,92,alloy)
  }
  box(-1640,1470,0,650,158,645,alloy)
  box(-1640,1481,0,667,52,654,glass)
  box(-1640,1567,0,710,32,714,dark)
  box(-1640,1588,0,24,12,24,warn)
  for(const s of both){
    beam(-1390,1230,s*190,539,817,s*190,118,iron)
    beam(-1390,1290,s*190,539,877,s*190,35,rust)
    // Shielded service galleries flank the furnaces. Leave the platforms
    // between them empty for hauling regolith and replacing crucibles.
    const z=996*s
    box(-293,76,z,2780,152,569,dark)
    box(-293,107,z+s*282,2760,40,34,glass)
    for(let j=0;j<8;j++){
      const x=-1511+j*346
      box(x,180,z,314,66,522,j%3?iron:alloy)
      box(x,211,z+112*s,257,39,161,j%4?alloy:rust)
      box(x,118,z+297*s,242,78,29,iron)
    }
    for(const offset of [-119,-24]){
      kit.drum(-301,246,z+offset*s,31,2660,alloy)
    }
    for(const x of [-566,486])box(x,157,s*596,276,173,378,iron)
  }
  // A vacuum furnace rejects heat through two-sided radiator leaves.
  box(1550,110,0,657,220,2350,iron)
  for(let i=0;i<9;i++){
    const z=-1120+i*280
    box(1620,695,z,850,1040,44,0x273342)
    for(const s of both)box(1620+s*424,695,z,34,1065,64,alloy)
    for(const y of [342,728,1213])box(1620,y,z,865,29,65,y===342?rust:iron)
  }
  box(1002,158,0,587,188,557,iron)
}

function viaduct(kit,pad){
  const {box,beam,place}=kit
  foundation(kit,pad)
  box(0,81,0,4320,162,540,dark)
  box(0,173,0,4210,36,487,alloy)
  for(const s of both){
    box(0,112,s*269,4230,41,22,glass)
    for(let j=0;j<14;j++){
      const x=-1950+j*300
      box(x,218,s*146,234,j%3===0?103:71,144,j%4?iron:rust)
      box(x,168,s*286,175,19,35,plate)
    }
  }
  place()
  const {rail,z,piers}=pad
  // At the array edge the pipes turn down into the protected trench.
  const {x:entry,base:floor}=piers[0]
  box(entry,(rail+floor)/2,z,188,rail-floor,348,dark)
  box(entry,rail+6,z,216,37,422,alloy)
  box(entry,rail+27,z,172,8,404,glass)
  for(const s of both){
    box(entry,rail+53,z+s*117,153,61,138,iron)
    box(entry,rail+81,z+s*117,149,13,107,rust)
  }
  box(Math.sign(entry)*9670,-18,z,910,48,96,dark)
  for(const [i,{x,base}] of piers.entries()){
    box(x,(base+rail)/2,z,95,rail-base,143,iron)
    box(x,rail-51,z,120,36,193,alloy)
    if(!i)continue
    const prev=piers[i-1].x,mid=(x+prev)/2,w=Math.abs(x-prev)
    box(mid,rail,z,w,44,110,dark)
    for(const s of both){
      box(mid,rail+37,z+s*32,w,34,39,s>0?alloy:rust)
      beam(prev,rail-45,z+s*51,mid,rail+24,z+s*51,16,alloy)
      beam(x,rail-45,z+s*51,mid,rail+24,z+s*51,16,alloy)
    }
    box(x,rail+43,z,19,21,114,iron)
    if(i%2===0)box(x,rail+55,z,14,6,16,amber)
  }
}

function header({box},{x,z,d,roof}){
  const h=roof+135
  box(x,roof-h/2-36,z,166,h-72,d,dark)
  for(const s of both){
    box(x+43*s,roof-46,z,68,55,d,s>0?rust:alloy)
    box(x+86*s,roof-96,z,22,27,d,iron)
  }
  for(let i=0;i<=16;i++){
    const a=z+(i-8)*d/16
    box(x,roof-58,a,196,116,43,iron)
    if(i%4===1)box(x,roof-11,a,83,20,17,cold)
  }
}

// The base can first become visible several thousand kilometres away.
// Build towards that threshold in small slices. A direct launch finishes
// this same iterator synchronously, so it never sees a partial pad.
let preparing,ready
function nextPart(){
  preparing??=yardParts()
  const step=preparing.next()
  if(step.done){
    ready=step.value
    preparing=null
  }
}
export function warmLunarYard(){
  if(ready)return true
  const until=performance.now()+1.5
  do{
    if(warmLunarDust())nextPart()
  }while(!ready&&performance.now()<until)
  return !!ready
}

export function createLunarYard(){
  while(!ready)nextPart()
  const yard=ready
  ready=null
  return yard
}

function* yardParts(){
  const root=new T.Group(),kit=construction(root)
  root.name='Qianfan'
  root.add(yield* surface())
  yield
  for(const [index,layout] of slips.entries()){
    buildSlip(kit,layout,index)
    yield
  }
  kit.place()
  for(const [x,z] of tankFarms)plant(kit,x,z)
  freight(kit)
  yield
  apron(kit)
  arrays(kit)
  yield
  yield* apronStation(root)
  for(const pad of saha)antenna(kit,pad)
  for(const pad of krios)tank(kit,pad)
  for(const pad of ferrum)refinery(kit,pad)
  yield
  for(const pad of transfers)viaduct(kit,pad)
  for(const line of headers)header(kit,line)
  // Deterministic blast ejecta beyond the graded apron.
  let seed=8712
  const rand=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296
  for(let j=0;j<680;j++){
    if(j%100===0)yield
    const a=rand()*2*pi,r=511+rand()**2*5200
    const x=r*Math.cos(a),z=r*Math.sin(a)
    const size=(.15+rand()**3)*Math.min(r/180,12)
    kit.stone(x,yardGround(x,z)-.38*size,z,size,a)
  }
  yield
  yield* kit.finish()
  return root
}

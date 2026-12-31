import * as T from 'three'
import {paint} from './canvas.js'

// A shared 16 m sheet of bolted skins. All three maps use the same cuts,
// worn edges and impact sites. Generate it once when a new hull is inspected.
const N=1024,M=N-1
const clamp=x=>Math.min(1,Math.max(0,x))
const mix=(a,b,t)=>a+(b-a)*t
const at=(x,y)=>(x&M)+(y&M)*N
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
function texture(bytes,srgb=false){
  const t=new T.DataTexture(new Uint8Array(bytes.buffer),N,N)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.anisotropy=4
  if(srgb)t.colorSpace=T.SRGBColorSpace
  t.needsUpdate=true
  return t
}

// Tileable value noise. Coarse discolouration, eroded paint and fine
// machining have separate wavelength ranges. No screen-space randomness.
function field(rand,period,falloff){
  const out=new Float32Array(N*N)
  for(let p=period,amp=1;p>=2;p>>=1,amp*=falloff){
    const cells=N/p,mask=cells-1
    const data=Float32Array.from({length:cells*cells},()=>rand()-.5)
    const t=Float32Array.from({length:p},(_,i)=>(i/p)**2*(3-2*i/p))
    for(let y=0;y<N;y++){
      const j=(y/p|0)*cells,k=(j+cells)%data.length
      const v=t[y&(p-1)]
      for(let x=0;x<N;x+=p){
        const ix=x/p,nx=(ix+1)&mask
        const a=mix(data[j+ix],data[k+ix],v),b=mix(data[j+nx],data[k+nx],v)
        for(let u=0;u<p;u++)out[y*N+x+u]+=mix(a,b,t[u])*amp
      }
    }
  }
  return out
}
let atlas
export function hullAtlas(){
  if(atlas)return atlas
  const rand=random(7249),cloud=field(rand,256,.65),wear=field(rand,32,.77)
  const rgb=new Uint8ClampedArray(N*N*4),rm=rgb.slice(),normals=rgb.slice()
  const height=new Float32Array(N*N)
  // Stagger the splice lines. Most plates are roughly two metres wide.
  // A few rows contain wider replacement blankets or narrow service runs.
  const rows=[0,147,303,432,518,735,845,N]
  const cols=[
    [0,98,287,442,562,766,895,N],[0,185,260,442,634,766,931,N],
    [0,185,383,563,749,901,N],[0,256,383,563,687,801,901,N],
    [0,132,256,383,549,687,860,N],[0,132,315,549,693,766,860,N],
    [0,98,219,315,505,657,766,895,N]
  ]
  function plate(x0,y0,w,h){
    const batch=rand(),tint=rand()-.5
    const base=batch<.135?148+rand()*49:199+rand()*49
    const sealed=rand()>.56, step=sealed?20:32
    const age=rand(),rough=.60+.25*age
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=at(x+x0,y+y0),k=i*4
      const dx=Math.min(x,w-1-x),dy=Math.min(y,h-1-y),d=Math.min(dx,dy)
      const a=cloud[i],b=wear[i],grain=rand()-.5
      const pit=clamp(1-d/1.7),edge=clamp(1-d/(7+age*6))
      const lip=d===2
      const hole=(dx<dy?dy:dx)%step
      const fastener=(d-7)**2+Math.min(hole,step-hole)**2
      const gouge=clamp((b+grain*.48+edge*.49-.64)*4.1)
      const dust=clamp((a*.7+b*.51+.28*grain+.38+age*.22)*(.42+edge*.63))
      const rivet=fastener<4
      const abrasion=clamp(gouge+(lip?.69:0)+(rivet?.9:0))
      const seam=pit*(sealed?.67:.44)+(rivet?.49:0)+(sealed&&d===5?.16:0)
      const tone=base+29*a+36*b+grain*27-43*dust-6*edge
      const value=mix(tone,164+rand()*61,abrasion)*(1-seam)
      rgb[k]=value+9*tint+6*dust
      rgb[k+1]=value+3*tint
      rgb[k+2]=value-12*tint-14*dust
      rgb[k+3]=255
      rm[k]=124+102*a+42*b+grain*22
      rm[k+1]=255*mix(rough+.18*dust+.14*b,.42+grain*.29,abrasion)
      rm[k+2]=255*mix(.53+.26*(1-age)+.12*a,1,abrasion)
      rm[k+3]=255
      height[i]=-.56*pit+(lip?.17:0)+(rivet?.39:0)-gouge*.18+.12*b+.047*grain
    }
  }
  for(let i=0;i<cols.length;i++){
    const cuts=cols[i]
    for(let j=1;j<cuts.length;j++)plate(cuts[j-1],rows[i],cuts[j]-cuts[j-1],rows[i+1]-rows[i])
  }
  function patch(x,y,w,h,tone,relief,coverage=1){
    for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){
      const i=at(u,v),k=i*4
      const opacity=coverage*(.83+rand()*.17)
      for(let c=0;c<3;c++)rgb[k+c]=mix(rgb[k+c],tone+wear[i]*35,opacity)
      height[i]+=relief
      rm[k+1]=mix(rm[k+1],tone<116?219:142,opacity)
    }
  }
  // Inset locks, splices and the few unpainted field repairs.
  for(const [x,y,w,h] of [[112,22,65,97],[787,229,121,54],[203,341,48,51],
    [582,574,78,92],[15,573,48,132],[400,773,116,34],[809,879,57,61]]){
    patch(x-4,y-4,w+8,h+8,51,-.1,.33)
    patch(x,y,w,h,46,-.44)
    patch(x+3,y+3,w-6,h-6,239,.67)
    patch(x+5,y+5,w-10,h-10,143+rand()*69,-.07)
    for(const pos of [x+7,x+w-11])for(let k=y+8;k<y+h-6;k+=21)patch(pos,k,3,3,42,.23)
    patch(x+w-19,y+(h>>1)-7,5,13,44,-.2)
  }
  for(const [x,y,w,h] of [[325,194,83,16],[849,471,27,8],[131,901,46,9],[486,23,35,6],[765,703,56,9]]){
    patch(x,y,w,h,46,-.24)
    patch(x+4,y+2,w-8,2,216,.4)
  }
  // Short scoring marks along removal paths, and a few larger impacts
  // with a dark pit, raised lip and chipped coating. No gravity drips.
  for(let i=0;i<1750;i++){
    const x=rand()*N|0,y=rand()*N|0,l=2+rand()**4*51,dy=rand()-.5
    const bright=rand()>.5
    for(let j=0;j<l;j++)if(rand()>.2){
      const t=y+Math.round(j*dy)
      patch(x+j,t,1,1,bright?244:58,-.12,rand()*.69)
    }
  }
  for(let i=0;i<270;i++){
    const x=rand()*N|0,y=rand()*N|0,r=.6+rand()**5*4.4,b=Math.ceil(r*2.6)
    for(let v=-b;v<=b;v++)for(let u=-b;u<=b;u++){
      const d=Math.hypot(u,v)/r+rand()*.36
      if(d<.95)patch(x+u,y+v,1,1,52,-.66)
      else if(d<1.4)patch(x+u,y+v,1,1,231,.26)
      else if(d<2.55)patch(x+u,y+v,1,1,87,-.09,(2.55-d)*rand()*.63)
    }
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=at(x,y)*4
    const u=(height[at(x-1,y)]-height[at(x+1,y)])*.88
    const v=(height[at(x,y-1)]-height[at(x,y+1)])*.88
    const s=127/Math.sqrt(1+u*u+v*v)
    normals[i]=128+s*u;normals[i+1]=128+s*v;normals[i+2]=128+s;normals[i+3]=255
  }
  const surface=texture(rm)
  return atlas={map:texture(rgb,true),normalMap:texture(normals),roughnessMap:surface,metalnessMap:surface}
}

// Stencilled identification applied to existing plating. The bottom half
// of the sheet supplies small EVA, lift, service and load markings.
function lettering({id,name,path}){
  const rand=random(317+Number(path))
  const map=paint(N,c=>{
    const bone='#ddd7c3',ochre='#c08b49',red='#9d513a'
    const rect=(x,y,w,h,color=bone)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    function label(text,x,y,size,color=bone,width=980){
      c.fillStyle=color
      c.font='bold '+size+'px "Consolas","Microsoft YaHei",monospace'
      c.fillText(text,x,y,width)
    }
    function stripes(x,y,w,h,color){
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
      c.transform(1,0,-.55,1,x,y)
      for(let u=0;u<w+h;u+=h*.9)rect(u,0,h*.42,h,color)
      c.restore()
    }
    label(id,99,316,286,bone,807)
    label([...name].join('  '),583,417,82,bone,259)
    label('FARSTAR   /   '+path,131,397,41)
    rect(134,347,318,5)
    stripes(122,65,151,32,ochre)
    label('TS    '+path+'    ·    '+id.slice(3),697,92,29,ochre)
    for(let i=0;i<2;i++)rect(422+i*243,102,7,226,'#332e28')
    // Lane 1. Keep the chevrons coarse enough to read on the gantry.
    stripes(15,526,481,100,ochre)
    stripes(527,526,482,100,bone)
    // Lane 2. Stowage positions and rail-end witness marks.
    for(let i=0;i<4;i++){
      const x=i*256
      label('0'+(i+1),x+11,747,117)
      rect(x+157,669,78,8,ochre)
      for(let j=0;j<12;j++)rect(x+158+j*6,688,1+rand()*3,26)
      label('BAY',x+158,742,24)
    }
    // Lane 3. Functional warning stencils around the actual access points.
    c.beginPath();c.moveTo(8,876);c.lineTo(65,786);c.lineTo(119,876);c.closePath()
    c.lineWidth=10;c.strokeStyle=red;c.stroke()
    label('!',48,864,61)
    label('RCS',138,842,73)
    label('KEEP  CLEAR',140,878,25)
    for(let i=0;i<21;i++)rect(314+8*i,792,1+rand()*6,48)
    rect(315,851,160,6)
    label('HOLD',548,865,94)
    rect(783,823,209,18)
    for(let j=0;j<44;j++)rect(947+j,781+j,2,104-2*j)
    // Lane 4. Lock alignment and rescue hatch locator.
    rect(21,932,41,60,ochre);rect(445,932,41,60,ochre)
    label('ACCESS',100,998,92)
    label('LIFT',606,986,87)
    for(let i=0;i<3;i++)rect(856+i*42,918,20,80)
    const raw=c.getImageData(0,0,N,N),p=raw.data
    const scratches=field(rand,16,.78)
    for(let i=0;i<N*N;i++){
      if(!p[i*4+3])continue
      const wear=scratches[i]+rand()*.62
      p[i*4+3]=wear>1.02?0:255
      for(let j=i*4;j<i*4+3;j++)p[j]*=.96-.34*wear
    }
    c.putImageData(raw,0,0)
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<690;i++)c.fillRect(rand()*N,rand()*N,2+rand()*65,rand()*3)
  })
  return new T.MeshStandardMaterial({map,metalness:.18,roughness:.78,alphaTest:.26,
    alphaToCoverage:true,polygonOffset:true,polygonOffsetFactor:-1})
}

// Different coating families retain different base reflectance, even where
// they share tooling. Metallic and roughness values read B and G respectively.
export function panelFinishes(spec){
  const [skin,armor,primer,deck]={
    '078':[0x9ba4a7,0x637282,0x9b6a38,0x384249],
    '049':[0xb8b4a9,0x6f7775,0x9c603b,0x675e4c],
    '024':[0xb1b3b3,0x818a92,0x915439,0x474a4f]
  }[spec.path]
  const maps=hullAtlas()
  function coat(color,metalness,roughness,relief=.64){
    return new T.MeshStandardMaterial({...maps,color,metalness,roughness,
      normalScale:new T.Vector2(relief,relief)})
  }
  return {
    ceramic:coat(skin,.39,.96),tile:coat(0xaab1b3,.32,1.04),
    shield:coat(armor,.72,.87),oxide:coat(primer,.49,.9),
    titanium:coat(0x919596,.91,.74,.5),composite:coat(deck,.54,1.03),
    graphite:coat(0x373b3c,.68,.88,.47),carbon:coat(0x252828,.61,.97,.48),
    registry:lettering(spec)
  }
}

// Bake heat exposure around real nozzle transforms, including scaled and
// mirrored assemblies. Values are in hull coordinates, independent of camera,
// pose or light. The forward end of each bell is hottest at its mounting ring.
export function exhaustField(ports,scale){
  const n=96, unit=n/(14*scale),values=new Uint8Array(n**3)
  for(const {p,r,n:dir,type} of ports){
    const main=type==='main'
    const center=p.clone().addScaledVector(dir,-r*(main?1.77:.78))
    center.multiplyScalar(unit).addScalar((n-1)*.5)
    const radius=Math.max(1.13,r*unit*(main?2.18:type==='retro'?2.52:3.8))
    const lo=center.clone().addScalar(-radius).floor().max(new T.Vector3())
    const hi=center.clone().addScalar(radius).ceil().min(new T.Vector3().setScalar(n-1))
    for(let z=lo.z;z<=hi.z;z++)for(let y=lo.y;y<=hi.y;y++)for(let x=lo.x;x<=hi.x;x++){
      const sq=(x-center.x)**2+(y-center.y)**2+(z-center.z)**2
      const i=(z*n+y)*n+x
      const t=clamp(1-sq/(radius*radius))
      values[i]=Math.max(values[i],Math.round(t*t*(3-2*t)*(main?197:143)))
    }
  }
  const tex=new T.Data3DTexture(values,n,n,n)
  tex.format=T.RedFormat
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

// The indirect occlusion shader provides the same solid coordinates as
// the thermal field. Only the three service hulls use this shader.
export function patina(root,ports,scale){
  const field=exhaustField(ports,scale)
  for(const {material:m} of root.children){
    if(!m?.isMeshStandardMaterial||m.alphaTest||m.isMeshPhysicalMaterial)continue
    m.exposureField=field
    const contact=m.onBeforeCompile
    m.customProgramCacheKey=()=>'service-hull-v1'
    m.onBeforeCompile=shader=>{
      contact(shader)
      shader.uniforms.exposureField={value:m.exposureField}
      shader.fragmentShader='uniform highp sampler3D exposureField;\n'+shader.fragmentShader
        .replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          float heat=texture(exposureField,shellP/14.+.5).r;
          #ifdef USE_METALNESSMAP
            // Break up the smooth edge of the plume footprints. This part
            // of the atlas varies more slowly than the plate normals.
            float scaleNoise=texture2D(metalnessMap,vMetalnessMapUv*.57+.154).r;
            float film=smoothstep(.17,.76,scaleNoise);
            heat=clamp(heat*(.65+film*.71),0.,1.);
            // Abrasion follows handling and fabrication. Paint chips expose
            // bare alloy with a smaller, brighter specular lobe.
            float scratch=texture2D(metalnessMap,vMetalnessMapUv*vec2(.43,4.7)).r;
            float exposed=smoothstep(.865,.994,texelMetalness.b);
            float scrape=smoothstep(.55,.87,scratch+(.5-film)*.34);
            float age=mix(.44,1.18,film)*(1.-.35*scrape);
            vec3 grime=mix(vec3(.78,.72,.64),vec3(1.),film);
            diffuseColor.rgb*=grime*age;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.33,.305)*age,exposed*.62);
            metalnessFactor=mix(metalnessFactor,.91,exposed);
            roughnessFactor=clamp(roughnessFactor+.15*(.43-film)-.24*exposed,.23,.95);
          #endif
          diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.33,.23),smoothstep(.04,.65,heat));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.45,.69,.94),smoothstep(.6,1.,heat));
          roughnessFactor=mix(roughnessFactor,.86,heat*.72);
        `)
        .replace('reflectedLight.indirectDiffuse*=shade;',`
          reflectedLight.directDiffuse*=mix(.48,1.,shade);
          reflectedLight.directSpecular*=mix(.75,1.,shade);
          reflectedLight.indirectDiffuse*=shade;
        `)
    }
  }
}

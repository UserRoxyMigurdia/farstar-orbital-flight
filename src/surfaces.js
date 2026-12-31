import * as T from 'three'
import {paint} from './canvas.js'
let sequence=112
const random=()=>((sequence=sequence*16807%2147483647)/2147483647)
const TAU=2*Math.PI
const mat=(color,metalness,roughness,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts})

// Seamless, folded height field for aluminized and polyimide thermal blankets.
// Creases at several scales reflect the sky, the planet and direct sunlight independently.
function wrinkles(){
  const n=512
  const field=new Float32Array(n*n)
  for(let m=8;m<=128;m*=2){
    const points=Array.from({length:m*m},()=>[random()*.9+.05,random()*.9+.05])
    const amplitude=(8/m)**1.12
    for(let y=0;y<n;y++){
      for(let x=0;x<n;x++){
        const u=m*x/n,v=m*y/n
        let d1=5,d2=5
        for(let j=(v|0)-1;j<=(v|0)+1;j++)for(let i=(u|0)-1;i<=(u|0)+1;i++){
          const [ox,oy]=points[((j+m)%m)*m+(i+m)%m]
          const d=(u-i-ox)**2+(v-j-oy)**2
          if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d
        }
        field[y*n+x]+=amplitude*(Math.sqrt(d2)-Math.sqrt(d1))
      }
    }
  }
  const normal=new Uint8Array(n*n*4)
  for(let i=0;i<field.length;i++){
    const x=field[(i+1)%field.length]-field[(i-1+field.length)%field.length]
    const y=field[(i+n)%field.length]-field[(i-n+field.length)%field.length]
    const r=Math.hypot(x,y,.136)
    normal[4*i]=127.5*(1+x/r);normal[4*i+1]=127.5*(1+y/r)
    normal[4*i+2]=127.5*(1+.136/r);normal[4*i+3]=255
  }
  const t=new T.DataTexture(normal,n,n,T.RGBAFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true
  t.anisotropy=4;t.needsUpdate=true
  return t
}
function noise(c,n,base,variation){
  const image=c.createImageData(n,n)
  for(let j=0;j<n*n;j++){
    const v=base+(random()-.5)*variation
    image.data[j*4]=image.data[j*4+1]=image.data[j*4+2]=v;image.data[j*4+3]=255
  }
  c.putImageData(image,0,0)
}
const pleats=wrinkles()
const fabric=paint(1024,(c,w)=>{
  noise(c,w,231,32)
  for(let i=0;i<500;i++){
    c.fillStyle='rgba(76,59,45,'+(random()*.055)+')'
    c.fillRect(random()*w,random()*w,random()*17,random()*160)
  }
  for(let i=0;i<=w;i+=256){
    for(const y of [0,1]){
      c.save()
      if(y){c.rotate(Math.PI/2);c.translate(0,-w)}
      c.fillStyle='#9b9c99';c.fillRect(i-2,0,4,w)
      c.fillStyle='#fcfcfa';c.fillRect(i+2,0,3,w)
      for(const k of [-1,1])for(let j=0;j<w;j+=10){
        c.fillStyle='#858584';c.fillRect(i+k*8,j,1.9,5)
      }
      c.restore()
    }
  }
})
const machined=paint(512,(c,n)=>{
  noise(c,n,226,34)
  for(let i=0;i<1600;i++){
    c.fillStyle='rgba(29,27,19,'+random()*.16+')';c.fillRect(random()*n,random()*n,random()*n*.4,1)
  }
})
const stencil=paint(1024,(c,w)=>{
  c.fillStyle='#16222a';c.textAlign='center'
  c.font='bold 208px Arial';c.fillText('YX-07',w/2,520)
  c.fillRect(206,564,613,11)
  c.font='bold 70px Microsoft YaHei';c.fillText('远  星    /    轨 道 运 输',w/2,675)
  c.fillStyle='#8a260e';c.fillRect(207,240,174,33)
  c.fillRect(392,240,48,33)
  c.fillStyle='#18232b';c.font='bold 39px Arial';c.fillText('ORBITAL  TRANSFER',666,272)
})
const cells=paint(1024,(c,w)=>{
  c.fillStyle='#10131d';c.fillRect(0,0,w,w)
  for(let i=0;i<8;i++)for(let j=0;j<16;j++){
    const x=i*128+3,y=j*64+2
    c.beginPath()
    for(const [u,v] of [[0,7],[7,0],[115,0],[122,7],[122,53],[115,60],[7,60],[0,53]])c.lineTo(x+u,y+v)
    c.closePath()
    c.fillStyle=['#182846','#263655','#202f4d','#1c2d4e','#25324d'][Math.floor(random()*5)];c.fill()
    c.lineWidth=1.6;c.strokeStyle='#8c7b68';c.stroke()
    c.fillStyle='#78859e'
    for(let k=1;k<24;k++)c.fillRect(x+5*k,y+5,.61,50)
    c.fillStyle='#a28e76'
    for(let k of [16,44])c.fillRect(x-3,y+k,128,1.2)
    c.fillStyle='#d5c8a7';c.fillRect(x+60,y-2,1.8,64)
  }
  c.strokeStyle='#746f58';c.lineWidth=7;c.strokeRect(3,3,w-6,w-6)
})
const lining=paint(1024,(c,n)=>{
  noise(c,n,205,44)
  for(let i=0;i<128;i++){
    c.fillStyle='rgba(15,12,10,.45)';c.fillRect(i*8,0,2,n)
    c.fillStyle='rgba(255,247,236,.5)';c.fillRect(i*8+3,0,1,n)
  }
  const g=c.createLinearGradient(0,0,0,n)
  g.addColorStop(0,'#190e080a');g.addColorStop(.34,'#120e0a87');g.addColorStop(1,'#000000ed')
  c.fillStyle=g;c.fillRect(0,0,n,n)
})
// Height and roughness contain linear data. Sharing the image preserves
// the machining grain without applying the paint's sRGB transfer twice.
const grain=machined.clone()
grain.colorSpace=T.NoColorSpace
const brushed={map:machined,bumpMap:grain,bumpScale:.014,roughnessMap:grain}
export const finish={
  alloy:mat(0xaab0b5,.88,.35,brushed),
  nickel:mat(0xe7dfd2,.93,.27,brushed),
  graphite:mat(0x252729,.62,.59,brushed),
  burnt:mat(0x66554b,.78,.47,brushed),
  dark:mat(0x121315,.28,.75),
  tile:mat(0xe5e2d8,.21,.63,brushed),
  foil:mat(0xe99c34,.85,.32,{normalMap:pleats,normalScale:new T.Vector2(.89,.89)}),
  silver:mat(0xbec0ba,.83,.34,{normalMap:pleats,normalScale:new T.Vector2(.63,.63)}),
  wrap:mat(0xf5f2e9,.093,.79,{normalMap:pleats,normalScale:new T.Vector2(.154,.154),map:fabric}),
  shroud:mat(0x393a39,.35,.67,{normalMap:pleats,normalScale:new T.Vector2(.42,.42),map:fabric}),
  rails:mat(0xbc8a47,.66,.45),
  ink:mat(0xf7f8f4,.09,.68,{map:stencil,alphaTest:.53,side:T.DoubleSide}),
  glass:new T.MeshPhysicalMaterial({color:0x0c1827,metalness:.12,roughness:.12,ior:1.51,clearcoat:1,clearcoatRoughness:.042}),
  array:new T.MeshPhysicalMaterial({map:cells,metalness:.28,roughness:.36,side:T.DoubleSide,
    clearcoat:.88,clearcoatRoughness:.12,ior:1.47}),
  liner:mat(0x453e39,.54,.63,{map:lining,side:T.BackSide}),
  stripe:mat(0xa9381b,.37,.56),
}

// Voxelize the actual pressure hull, tanks and brackets once. Sample the mip chain
// as widening cones to attenuate the indirect light in tight mechanical recesses.
export function contactShadows(root){
  const n=128,scale=n/14
  const occupancy=new Uint8Array(n*n*n)
  const axis=new T.Vector3()
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),ab=a.clone(),ac=a.clone()
  for(const object of root.children){
    if(!object.isMesh)continue
    const pos=object.geometry.attributes.position
    for(let i=0;i<pos.count;i+=3){
      a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2)
      if(Math.min(Math.abs(a.x),Math.abs(b.x),Math.abs(c.x))>6.9)continue
      ab.subVectors(b,a);ac.subVectors(c,a)
      const steps=Math.ceil(Math.max(ab.length(),ac.length(),b.distanceTo(c))*scale*1.6)
      for(let j=0;j<=steps;j++)for(let k=0;k<=steps-j;k++){
        axis.copy(a).addScaledVector(ab,j/(steps||1)).addScaledVector(ac,k/(steps||1)).multiplyScalar(scale).addScalar(n*.5)
        if(axis.x>0&&axis.x<n)occupancy[(axis.x|0)+n*((axis.y|0)+n*(axis.z|0))]=255
      }
    }
  }
  const tex=new T.Data3DTexture(occupancy,n,n,n)
  tex.format=T.RedFormat;tex.type=T.UnsignedByteType
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  for(const mesh of root.children){
    if(!mesh.isMesh||!mesh.material.isMeshStandardMaterial)continue
    // Keep custom sampler ownership visible to the model resource tracker.
    const material=mesh.material
    material.aoVolume=tex
    material.onBeforeCompile=s=>{
      s.uniforms.aoVolume={value:material.aoVolume}
      const v='varying vec3 shellP; varying vec3 shellN;\n'
      s.vertexShader=v+s.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\n shellP=position; shellN=normal;')
      s.fragmentShader=v+'uniform highp sampler3D aoVolume;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`
        vec3 norm=normalize(shellN);
        vec3 pos=shellP/14.+.5;
        float contact=textureLod(aoVolume,pos+norm*.012,1.05).r*.9
                     +textureLod(aoVolume,pos+norm*.023,2.1).r*1.24
                     +textureLod(aoVolume,pos+norm*.048,3.2).r*1.5;
        float shade=1.-min(.91,contact)*(1.-smoothstep(5.,6.8,abs(shellP.x)));
        reflectedLight.indirectDiffuse*=shade;
        reflectedLight.indirectSpecular*=shade;
      `)
    }
  }
}

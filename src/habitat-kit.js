import * as T from 'three'
import {cabinKit,frame} from './cabin-kit.js'

const pi=Math.PI
function paint(size,draw,repeat=1){
  const c=document.createElement('canvas')
  c.height=c.width=size
  draw(c.getContext('2d'),size)
  const t=new T.CanvasTexture(c)
  t.anisotropy=4
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.setScalar(repeat)
  return t
}

function weave(c){
  c.fillStyle='#d0d0d0';c.fillRect(0,0,128,128)
  for(let j=0;j<32;j++)for(let i=0;i<32;i++){
    const vertical=(j+i)%2
    c.fillStyle=vertical?'#909090':'#a6a6a6'
    c.fillRect(i*4,j*4,vertical?2:4,vertical?4:2)
    c.fillStyle='#ececec'
    c.fillRect(i*4+1,j*4+1,vertical?1:3,vertical?3:1)
  }
}

// One replaceable anti-slip cassette. UVs on the curved ring advance in
// local bay coordinates, so the grain and the joints bend with the deck.
function tread(c,n){
  let seed=6360
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const data=c.createImageData(n,n)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,edge=Math.min(x,y,n-1-x,n-1-y)
    const v=194+33*rnd()-48*Math.exp(-.055*edge)+8*Math.cos(x*.026)*Math.sin(y*.038)
    data.data[i]=data.data[i+1]=data.data[i+2]=v
    data.data[i+3]=255
  }
  c.putImageData(data,0,0)
  for(let j=0;j<30;j++)for(let i=0;i<15;i++){
    const x=23+i*32,y=24+j*16,s=(i+j)%2?1:-1
    c.fillStyle='rgba(250,250,250,.16)'
    c.fillRect(x,y,9,2)
    c.fillRect(x+9,y+2*s,9,2)
    c.fillStyle='rgba(30,30,30,.09)'
    c.fillRect(x,y+2,9,2)
    c.fillRect(x+9,y+2*s+2,9,2)
  }
  for(let i=0;i<880;i++){
    const x=rnd()*n,y=rnd()*n
    c.strokeStyle=rnd()>.5?'rgba(42,42,42,.15)':'rgba(255,255,255,.19)'
    c.beginPath();c.moveTo(x,y);c.lineTo(x+22*(rnd()-.5),y+82*rnd()**4);c.stroke()
  }
  for(const [d,s] of [[1,'#383838'],[3,'#8d8d8d'],[4,'#ececec'],[11,'#989898']]){
    c.strokeStyle=s;c.lineWidth=2;c.strokeRect(d,d,n-2*d,n-2*d)
  }
  for(const x of [17,495])for(const y of [17,256,495]){
    for(const [r,v] of [[6,'#888'],[4,'#505050'],[3,'#ddd']]){
      c.fillStyle=v;c.beginPath();c.arc(x,y,r,0,pi*2);c.fill()
    }
    c.fillStyle='#505050';c.fillRect(x-2,y,4,1)
  }
}

function contact(c,n){
  const img=c.createImageData(n,n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=Math.abs(i+.5-n*.5)*2/n,v=Math.abs(j+.5-n*.5)*2/n
    img.data[(j*n+i)*4+3]=176*(1-u**4)**2*(1-v**4)**2
  }
  c.putImageData(img,0,0)
}

export function habitatKit(scene){
  const k=cabinKit(scene,true)
  function surface(map,metalness,roughness,bumpScale){
    return new T.MeshStandardMaterial({vertexColors:true,map,roughnessMap:map,
      metalness,roughness,bumpMap:map,bumpScale})
  }
  k.fabric=surface(paint(128,weave,5),.018,1,.0006)
  k.tread=surface(paint(512,tread),.26,.86,.00085)
  // Rivet lines and contact darkening share a single batch per section.
  const shade=new T.MeshBasicMaterial({vertexColors:true,map:paint(64,contact),
    transparent:true,depthWrite:false,toneMapped:false})
  const plane=new T.PlaneGeometry()
  const square={x:0,y:0,w:1,h:1}
  k.panel=(m,x,y,z,w,h,material,uv=square,color=0xffffff)=>{
    k.part(frame(m,x,y,z).scale(new T.Vector3(w,h,1)),plane,color,material,uv)
  }
  k.floor=(m,x,y,z,w,d,color,across=1,along=1)=>{
    k.panel(frame(m,x,y,z,-pi/2),0,0,0,w,d,k.tread,{x:0,y:0,w:across,h:along},color)
  }
  k.contact=(m,x,y,z,w,d)=>k.panel(frame(m,x,y,z,-pi/2),0,0,0,w,d,shade)
  return k
}

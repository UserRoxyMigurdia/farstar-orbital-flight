import * as T from 'three'
import {kit,glow} from './hardware.js'
import {finish as m} from './surfaces.js'
import {paint} from './canvas.js'
import {outfitting,braces,gateDiameter} from './system.js'

const pi=Math.PI,rad=pi/180,sides=[-1,1]
const coat=m.foil.clone()
coat.normalScale.setScalar(.44)
const rack=m.silver.clone()
rack.normalScale.setScalar(.39)
const hot=new T.MeshBasicMaterial({color:0xe99654,toneMapped:false})
const lens=new T.MeshBasicMaterial({color:0xe1eaff,toneMapped:false})

function plate(w){
  const map=paint(1024,(c,n)=>{
    c.scale(1,4)
    c.fillStyle='#c6c4b8';c.fillRect(0,0,n,256)
    c.fillStyle='#833623';c.fillRect(0,0,56,256)
    c.fillStyle='#19222b'
    c.font='bold 166px Arial';c.fillText('0'+w.index,87,185)
    c.font='bold 108px Microsoft YaHei';c.fillText(w.name,342,156,236)
    c.font='bold 56px Arial';c.fillText('SOL   /   GATE',632,101)
    c.font='42px Consolas';c.fillText(gateDiameter(w).toFixed(0)+' M   '+w.code,632,174)
    c.fillRect(310,38,7,178);c.fillRect(598,38,7,178)
    let seed=w.index
    for(let j=0;j<14000;j++){
      seed=(seed*16807)%2147483647
      c.fillStyle='#2021242b';c.fillRect(seed%1024,(seed>>10)%256,1.8,(seed%5)+1)
    }
  })
  return new T.MeshStandardMaterial({map,metalness:.29,roughness:.79})
}
function trunk(k,l,b){
  for(const v of sides)for(const s of sides){
    k.line(m.alloy,.61,[-8,b*v,5*s],[l,b*v,5*s])
    k.line(m.nickel,.32,[-6,v*(b-1.39),6*s],[l-2,v*(b-1.39),6*s])
    for(let i=0;i<6;i++){
      const a=i*l/6,h=(i+1)*l/6
      k.line(m.alloy,.295,[a,b*v,5*s],[h,b*v,-5*s])
      k.line(i%3===0?m.rails:m.nickel,.237,[a,b*v,5*s],[h,-b*v,5*s])
    }
  }
  for(let i=0;i<7;i++){
    for(const v of sides)k.line(m.alloy,.47,[i*l/6,b*v,5],[i*l/6,b*v,-5])
  }
  for(let j=-1;j<=1;j++)k.line(j===0?m.rails:m.graphite,1.4,[-8,j*3,0],[l,j*3,0])
  k.box(m.silver,4,0,0,13,b*2+3,14,.85)
  k.box(m.graphite,l-2,0,0,6,b*2+2,12,.53)
  for(const s of sides){
    k.box(m.tile,l-.21,0,4*s,3.3,b*2.2,1.71)
    k.box(m.stripe,l-1,0,s*5.91,2.8,7,1.5)
    k.box(hot,l+1.24,0,s*6.2,.91,1.12,.76)
  }
}
function vanes(k,l,width,mat,count){
  const unit=(l-9)/count
  const h=width/2-2
  for(let i=0;i<count;i++){
    const x=6+(i+.5)*unit
    for(const s of sides){
      const y=s*(h/2+2)
      k.box(m.alloy,x,y,0,unit-.84,h-.35,3.44,.36)
      for(const z of sides){
        k.box(mat,x,y,z*1.94,unit-1.37,h-.86,.59)
        for(let j=-2;j<=2;j++)k.box(m.nickel,x+unit*j*.148,y,z*2.47,.22,h-.83,.46)
      }
      k.line(m.rails,.32,[x-unit*.5,y+h*.44,0],[x+unit*.5,y+h*.44,0])
    }
  }
}
function segment(w,length,width){
  const root=new T.Group(),k=kit(root)
  const b=Math.min(7,width*.22)
  trunk(k,length,b)
  if(w.id==='mercury'||w.id==='venus'){
    vanes(k,length,width,w.id==='mercury'?m.wrap:coat,w.id==='mercury'?4:3)
    for(const s of sides)k.box(m.graphite,length*.57,s*width*.49,0,length*.86,1.75,4)
  }else if(w.id==='mars'){
    vanes(k,length,width,m.array,3)
    for(const s of sides)k.box(m.stripe,8,s*width*.366,0,6,5,6.47)
  }else if(w.id==='jupiter'){
    // Shadowed radiation vaults and insulated storage tanks sit outboard
    // of the inner conducting loops.
    for(const s of sides){
      const y=13.4*s
      k.cyl(rack,34,y,0,7.61,38,7.61,20,0,pi/2)
      for(const v of sides)k.add(coat,new T.SphereGeometry(7.55,20,14),34+19*v,y,0)
      for(let j=-2;j<=2;j++)k.cyl(m.alloy,34+j*8.4,y,0,8.06,1.13,8.06,24,0,pi/2)
      k.box(m.tile,61,y,0,8.49,17.63,13.5,.68)
      k.box(m.graphite,61,y,0,6.63,14.85,14.1)
      for(let j=-3;j<=3;j++)k.box(m.nickel,61,y+j*1.82,0,6.37,.59,14.93)
    }
  }else if(w.id==='saturn'){
    for(const s of sides){
      for(let i=0;i<5;i++){
        const x=8+length*.161*i
        k.box(m.shroud,x+length*.07,s*width*.329,0,length*.15,width*.33,4)
        for(let j=0;j<7;j++)k.box(m.silver,x+length*.07,s*width*.329+(j-3)*width*.042,0,length*.14,.36,5)
      }
    }
  }else if(w.id==='uranus'){
    for(const s of sides)for(const r of [17,length-9]){
      k.box(s===1?m.wrap:coat,r,s*8.25,0,13,8.6,12.04,.55)
      k.cyl(m.alloy,r,s*8,0,2.61,15.61,2.61,18)
    }
  }else{
    for(let i=0;i<2;i++)for(const s of sides){
      const x=10+length*i*.49
      k.box(m.graphite,x,s*b,0,length*.29,width*.36,13,.62)
      for(let j=-4;j<=4;j++)k.box(rack,x+j*length*.029,s*b,0,.79,width*.51,16)
      k.line(m.rails,.86,[4,s*b,8],[length-3,s*b,8])
    }
  }
  k.finish()
  glow(root,length+1,0,6.4,8,0xff734c,.79)
  glow(root,length+1,0,-6.4,8,0xff734c,.79)
  return root
}
function equipment(w){
  const group=new T.Group(),k=kit(group)
  const sectors=new Map()
  for(const [deg,l,width] of outfitting[w.id]){
    const key=l+'-'+width
    if(!sectors.has(key))sectors.set(key,segment(w,l,width))
    const frame=sectors.get(key).clone()
    frame.rotation.z=deg*rad
    frame.position.set(142*Math.cos(deg*rad),142*Math.sin(deg*rad),0)
    group.add(frame)
  }
  if(braces[w.id]){
    for(const s of sides){
      const r=braces[w.id]
      k.ring(m.alloy,0,0,5*s,r,1.16,192)
      k.ring(m.nickel,0,0,5*s,r+3,.46,192)
      k.ring(m.rails,0,0,5*s,r-2,.59,192)
      for(let j=0;j<36;j++){
        const a=(j+.5)*pi/18
        const p=(u,h,z)=>[u*Math.cos(a)-h*Math.sin(a),u*Math.sin(a)+h*Math.cos(a),z]
        k.line(m.alloy,.48,p(140,0,1.7*s),p(r,8,5*s))
        k.line(m.nickel,.65,p(140,0,1.7*s),p(r,-8,5*s))
      }
    }
  }
  const sign=plate(w)
  for(const s of sides){
    k.box(m.graphite,0,-134,17*s,49,14,5,.62)
    k.box(m.nickel,0,-134,19.44*s,46.8,12.8,.53)
    k.add(sign,new T.PlaneGeometry(46,11.5),0,-134,19.77*s,0,s<0?pi:0,0)
    for(const j of sides)k.box(lens,24*j,-134,19.72*s,.78,7,.49)
  }
  k.finish()
  return group
}

export function gateFittings(gate){
  const byID=new Map()
  let previous=null
  return world=>{
    if(world.id===previous)return
    if(byID.has(previous))byID.get(previous).visible=false
    if(world.id!=='hole'){
      if(!byID.has(world.id)){
        const hardware=equipment(world)
        byID.set(world.id,hardware)
        gate.add(hardware)
      }
      byID.get(world.id).visible=true
    }
    previous=world.id
  }
}

import * as T from 'three'
import {cabinKit,frame,origin as o} from './cabin-kit.js'
import {deck,walker} from './deck-walk.js'
import {buildShipPassage} from './ship-passage.js'

// In the shared walking frame −Z points into the station. Both reception
// halls have their ship-side opening in the z=33 bulkhead. All units metres.
export const entranceZ=33
const length=9.6,seal=entranceZ+length,throat=entranceZ+1.28
const steel=0x646f78,carbon=0x172127,bone=0xd7d4c7,navy=0x16374a
const amber=0xe39536,ice=0xd8f5ff
const sides=[-1,1]
function sleeve(){
  const group=new T.Group()
  const {box,label,tube,joint,lamp,build}=cabinKit(group)
  const center=entranceZ+length/2
  box(o,0,-.107,center,2.6,.2,length,carbon)
  box(o,0,2.68,center,2.7,.21,length,steel)
  for(const s of sides){
    box(o,1.327*s,1.3,center,.145,2.72,length,steel)
    box(o,.925*s,.004,center,.067,.009,length,amber)
    box(o,.826*s,.004,center,.023,.011,length,bone)
    box(o,.7*s,2.514,center,.12,.035,length,ice,0,lamp)
    for(const [a,b] of [[entranceZ+.26,throat-.21],[throat+.34,seal-.32]]){
      const x=1.042*s
      tube(o,[[1.21*s,1,a],[x,1,a+.18],[x,1,b-.18],[1.21*s,1,b]],.037,amber)
    }
    for(let i=0;i<12;i++){
      const z=entranceZ+.4+.8*i
      box(o,1.242*s,1.26,z,.094,2.56,.741,i<2?navy:i%3?0xabb2b1:0x8c9499)
      box(o,1.177*s,1.18,z,.054,2.36,.075,steel)
      box(o,1.171*s,.25,z,.099,.39,.78,carbon)
      box(o,1.118*s,.36,z,.04,.05,.49,ice,0,lamp)
      box(o,1.147*s,1.89,z,.047,.24,.76,navy)
      const m=frame(o,s*1.133,2.343,z,0,0,s*Math.PI/4)
      box(m,0,0,0,.09,.6,.76,bone)
      if(i%4===3)label(frame(o,1.121*s,1.89,z,0,-s*Math.PI/2),0,0,0,.49,.112,'ITA   '+('0'+(12-i)).slice(-2))
    }
  }
  for(let i=0;i<16;i++){
    const z=entranceZ+.3+.6*i
    box(o,0,-.012,z,1.58,.028,.578,i%2?0x52626a:0x606971)
    box(o,0,2.57,z,1.05,.083,.552,bone)
    for(const s of sides)for(let k=0;k<4;k++)box(o,s*.674,.003,z+(k-1.5)*.118,.146,.004,.045,carbon)
    if(i%3===2)for(const s of sides)box(frame(o,s*.128,.008,z,0,s*.94),0,0,0,.075,.008,.36,0xffcc78)
  }
  const doors=[]
  for(const s of sides){
    for(const z of [throat,seal-.14]){
      box(o,s*1.134,1.25,z,.234,2.5,.27,carbon)
      box(o,s*1.04,1.25,z,.079,2.34,.32,steel)
      box(o,s*1.039,1.72,z,.053,.72,.34,ice,0,lamp)
      box(o,0,2.423,z,2.35,.278,.29,carbon)
    }
    // The retracted leaves disappear into a double wall outside the tube.
    const leaf=joint(frame(o,0,0,throat),()=>{
      box(o,s*.54,1.18,0,1.079,2.36,.124,bone)
      box(o,s*.066,1.18,0,.088,2.34,.15,amber)
      box(o,s*.54,1.56,0,.47,.56,.16,steel)
      box(o,s*.54,1.56,0,.37,.48,.167,navy)
      for(const a of sides)box(o,s*.54,.37,.072*a,.86,.26,.033,steel)
    })
    doors.push([leaf,s])
  }
  for(const s of sides){
    const forward=s>0
    const m=frame(o,0,2.42,throat+.16*s,0,forward?0:Math.PI)
    label(m,0,0,0,1.53,.169,forward?'STATION   /   进站':'RETURN   /   回舰','#ffdaa3')
    const sign=frame(o,0,2.42,seal-.14+.16*s,0,forward?0:Math.PI)
    label(sign,0,0,0,1.61,.163,forward?'TRANSFER   /   接驳':'FLIGHT DECK   /   驾驶舱')
  }
  build()
  let amount=0,target=0
  return {group,clearance:()=>amount,update(z,dt,audio){
    const next=+(Math.abs(z-throat)<(target?4.7:4.15))
    if(target!==next){target=next;audio.latch()}
    amount=T.MathUtils.clamp(amount+(target?2.65:-1.68)*dt,0,1)
    for(const [leaf,s] of doors)leaf.position.x=s*amount*1.14
  }}
}

export function dockBridge(scene){
  const collar=sleeve()
  scene.add(collar.group)
  let cabin,hull,origin,site,active=false
  function fit(f,id){
    if(!cabin||f.hull!==hull||site!==id){
      if(cabin){scene.remove(cabin.group);cabin.dispose?.()}
      cabin=buildShipPassage(f,id)
      hull=f.hull;site=id
      origin=seal-cabin.endZ
      cabin.group.position.z+=origin
      scene.add(cabin.group)
    }
    return {...cabin.start,z:cabin.start.z+origin}
  }
  function update(p,dt,audio,show){
    collar.group.visible=cabin.group.visible=show
    if(!show)return
    collar.update(p.z,dt,audio)
    cabin.update({...p,z:p.z-origin},dt)
  }
  function allows(x,z,r){
    if(z>seal)return cabin.allows(x,z-origin,r)
    if(Math.abs(x)>1.01-r)return false
    return Math.abs(z-throat)>.12+r||Math.abs(x)+r<=collar.clearance()*1.14
  }
  function seat(p){
    const local=p.z-origin
    if(local<.9||Math.abs(p.x)>1.45)active=true
    return active&&Math.abs(p.x)<.96&&local>1.4&&local<2.7
  }
  function route(p){
    if(p.z<entranceZ)return 'hall'
    if(p.z<=seal)return 'collar'
    return 'cabin'
  }
  // Behind the forward airlock use the same controller as free flight.
  // Only mapped metres enter station space. The far half of the ring has
  // negative local coordinates, which must never trigger a lift or a door.
  function transferStride(to,from){
    to.distance=from.distance;to.facing=from.facing;to.stride=from.stride
    to.gait=from.gait;to.pace=from.pace;to.runBlend=from.runBlend;to.walkSpeed=from.walkSpeed
  }
  function walkDeck(p,dx,dz,dt,run){
    if(!cabin.layout||(!p.deck&&p.z<origin+3.83))return false
    if(!p.deck){
      p.deck=walker(hull)
      Object.assign(p.deck.pose,{x:p.x,z:p.z-origin})
      transferStride(p.deck.pose,p)
    }
    const w=p.deck,q=w.pose
    q.yaw=p.yaw;q.pitch=p.pitch;q.jog=run
    w.stick(dx,dz)
    w.update(dt)
    p.x=q.eye.x;p.z=q.eye.z+origin
    p.yaw=q.yaw;p.pitch=q.pitch
    transferStride(p,q)
    if(!q.level&&q.z<3.83)p.deck=null
    return true
  }
  function setEye(p,camera){
    const q=p.deck.pose
    camera.position.copy(q.eye)
    camera.position.y-=deck.floor
    camera.position.z+=origin
    camera.quaternion.premultiply(q.frame)
  }
  return {fit,seat,allows,route,walkDeck,setEye,update,reset(){active=false}}
}

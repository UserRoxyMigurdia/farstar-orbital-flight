import * as T from 'three'
import {cabinKit,frame,origin as o,meshAt} from './cabin-kit.js'
import {gaitBob} from './suit-gait.js'
import {pressureSuit,animateSuit} from './crew.js'
import {car,terminal,travel,walkable} from './lift-motion.js'
import {tetherSky,cloudVeil} from './tether-view.js'
import {elevatorCar,landingShadow,guideway,hull,steel,slate,black,orange,white,ice} from './elevator-car.js'
import {equatorPort} from './equator-port.js'
import {dockBridge,entranceZ} from './dock-bridge.js'
import {wayside} from './tether-stops.js'
import {tetherStops} from './earthworks.js'
import {tianTerminal} from './tian-terminal.js'

const pi=Math.PI,sides=[-1,1],V=(...a)=>new T.Vector3(...a)
const {smoothstep,lerp}=T.MathUtils

function concourse(id){
  const ground=id==='base',group=new T.Group(),blocks=[]
  const [span,end]=terminal[id],h=ground?17:7.4,length=end-car.back
  const center=(end+car.back)/2
  const room=ground?new T.Group():group
  if(ground)group.add(room)
  const kit=cabinKit(group)
  const {box,disk,tube,label,metal,lamp,build}=kit
  const blue=0x104560,light=0xc7c5b8
  const floorColor=ground?0x737e81:0x404d55
  const glass=new T.MeshBasicMaterial({color:0x90c6d1,transparent:true,opacity:.065,side:T.DoubleSide,depthWrite:false})
  const window=(pose,w)=>meshAt(room,pose,new T.PlaneGeometry(w,h),glass)
  box(o,0,-.68,center,span*2,1.34,length,floorColor)
  box(o,0,h-.08,center,span*2,.16,length,light)
  // Panel seams, centre lane and side aisles. Keep the central path clear
  // all the way to the observation gallery at the far end of the hall.
  for(let x=-span+2;x<span;x+=2)box(o,x,-.004,center,.016,.016,length,slate)
  for(let z=6;z<end;z+=2)box(o,0,-.004,z,span*2,.016,.017,slate)
  for(let z=8;z<end;z+=8){
    for(const s of sides)box(frame(o,s*.29,.013,z,0,(ground?-.53:.53)*s,0),0,0,0,.18,.013,1.18,0xeab968)
  }
  for(const s of sides){
    const side=frame(o,s*span,0,center,0,-s*pi/2)
    window(frame(side,0,h/2,0),length)
    for(const y of [.41,h-1])box(side,0,y,0,length,y<1?.84:2.12,.7,steel)
    box(side,0,1.07,.2,length,.09,.11,orange)
    for(let z=6;z<end;z+=ground?6:3){
      box(o,s*span,h/2,z,.66,h,.33,slate)
      box(o,s*(span-.34),h/2,z,.16,h,.095,hull)
    }
    box(o,s*2.1,.015,center,.23,.02,length,orange)
    box(o,s*2.39,.013,center,.062,.013,length,white)
    box(o,s*3.17,.02,center,.079,.024,length,ice,0,lamp)
    const divider=ground?9.8:5.8
    box(o,s*divider,h*.518,5.33,1.34,h*1.05,.62,steel)
    // Wrap the docked car with a recessed airlock surround. Beyond the
    // opening, a solid double door seals the station while the car travels.
    box(o,s*(span+2.56)/2,h/2,5.31,span-2.56,h,.36,ground?light:slate)
    for(let j=6;j<span;j+=5){
      box(o,s*j,h*.5,5.63,.21,h,.51,steel)
      box(o,s*j,h*.47,5.91,.054,h*.58,.072,ice,0,lamp)
    }
    box(o,s*2.55,2.32,5.41,.39,4.65,.61,steel,.04)
    box(o,s*2.48,1.72,5.74,.083,3.41,.039,ice,0,lamp)
    box(o,s*3.54,2.23,5.73,1.59,4.45,.29,blue)
    label(o,s*3.52,2.22,5.9,.98,.76,'01')
    label(o,s*3.52,1.42,5.9,.96,.183,'ITA  SQ','#ffcd85')
    for(let x=2;x<span;x+=ground?4:2){
      box(o,s*x,h-.39,center,.42,.69,length,steel)
      box(o,s*x,h-.753,center,.25,.05,length,x%4===0?white:ice,0,lamp)
    }
  }
  box(o,0,h/2+2.33,5.32,5.15,h-4.61,.35,steel)
  box(o,0,4.22,5.56,5.04,1.24,.42,black)
  label(o,0,4.22,5.794,4.44,.435,ground?'↑   ORBIT   /   双阙':'↓   EARTH   /   地球','#ffda96')
  if(ground){
    window(frame(o,0,h/2,end,0,pi),span*2)
    for(let x=-span;x<=span;x+=4)box(o,x,h/2,end,.22,h,.44,slate)
    box(o,0,.41,end,span*2,.82,.71,steel)
    box(o,0,1.12,end-.19,span*2,.075,.12,orange)
    // Exterior walls and sealed doors stay visible under the roofline.
    build()
  }else{
    // The transfer lock meets the far end of the central aisle.
    for(const s of sides){
      box(o,s*(span+1.23)/2,h/2,end,span-1.23,h,.28,steel)
      box(o,1.36*s,1.36,end-.2,.3,2.72,.49,slate)
      box(o,1.27*s,1.43,end-.46,.065,1.93,.041,ice,0,lamp)
      for(let i=0;i<4;i++)box(o,s*(3.44+3.86*i),2.9,end-.24,3.69,5.74,.22,hull)
    }
    box(o,0,(h+2.54)/2,end,2.76,h-2.54,.54,slate)
    box(o,0,3.24,end-.31,6.96,.94,.34,blue)
    label(frame(o,0,3.24,end-.49,0,pi),0,0,0,5.63,.414,'01   /   回舰   BOARDING','#ffe2a9')
  }
  for(const s of sides){
    const head=frame(o,0,0,ground?18:22,0,s===1?pi:0)
    box(head,0,ground?6.2:4.65,.29,ground?17:10,ground?1.96:1.01,.39,blue,.09)
    const y=ground?6.2:4.65
    label(head,0,y+.065,.505,ground?11.46:8.94,ground?.93:.5,
      ground?s===1?'ITA    星际通航署    /    EQUATOR':'01    ORBITAL   EXPRESS    ↑':
      s===1?'SHUANGQUE   /   换乘港':'EQUATOR    /    01   ↓')
    box(head,0,y-(ground?.85:.45),.506,ground?16.8:9.7,.053,.026,ice,0,lamp)
    for(const a of sides)box(head,a*(ground?7.46:4.25),(y+h)/2,.29,.082,h-y,.086,steel)
  }
  // A trussed roof, fixed seating, equipment pods and island planters.
  const bays=ground?7:3,r=ground?14:7
  for(let j=0;j<bays;j++){
    const z=ground?16+19*j:10+8*j
    box(o,0,h-1.1,z,span*2,.74,1.16,hull)
    box(o,0,h-1.52,z,span*2,.15,.81,slate)
    for(const s of sides){
      const x=r*s
      blocks.push([x,z,.87,.96])
      box(o,x,h/2,z,1.42,h,1.68,steel)
      box(o,x,.93,z,1.71,1.89,1.87,blue)
      box(o,x,1.9,z,1.72,.18,1.88,orange)
      for(const sign of sides){
        box(o,x+sign*.62,h*.5,z-.884,.095,h-.86,.09,white,0,lamp)
        box(o,x+sign*.62,h*.5,z+.884,.095,h-.86,.09,white,0,lamp)
        tube(o,[[x,h*.58,z],[x+sign*h*.35,h-1.35,z]],.24,steel)
      }
      if(ground)for(let i=0;i<7;i++){
        const b=frame(o,x+s*(3.65+6.8*i),h-2.58,z,0,0,i%2?.314:-.314)
        box(b,0,0,0,7.21,.215,.265,steel)
        box(o,x+s*(3.65+6.8*i),h-3.68,z,6.85,.28,.38,steel)
      }
      const seatX=ground?8.8:9.6,seatZ=z+2.7
      blocks.push([seatX*s,seatZ,.64,2.1])
      for(let i=-2;i<=2;i++){
        const seat=frame(o,seatX*s,0,seatZ+.804*i,0,-s*pi/2)
        box(seat,0,.19,0,.25,.38,.44,slate)
        box(seat,0,.47,0,.77,.16,.72,0x704d39,.043)
        box(seat,0,.82,-.31,.764,.74,.128,0x956143,.04)
        box(seat,.36,.61,0,.062,.36,.53,steel)
      }
      if(!ground){
        const crate=frame(o,13.65*s,0,z)
        blocks.push([13.65*s,z,1.4,1.19])
        box(crate,0,1,0,2.68,1.92,2.27,0x86492a,.11)
        for(let m=-4;m<=4;m++)box(crate,m*.29,1,-1.14,.119,1.76,.1,orange)
      }else{
        const cx=23*s
        blocks.push([cx,z,3.35,3.35])
        const bed=frame(o,cx,0,z,-pi/2)
        disk(bed,0,0,.52,3.2,1.04,light,undefined,32)
        disk(bed,0,0,1.05,3.09,.11,0x254b39,undefined,32)
        for(let i=0;i<4;i++){
          const palm=frame(o,cx+Math.sin(i*2)*1.9,1,z+Math.cos(i*2)*1.77,0,i*1.71)
          const top=4.5+2.5*Math.cos(i*4.6+j)
          tube(palm,[[0,0,0],[0,top*.51,.24],[.64,top,.43]],.119,0x775736,kit.enamel,4)
          for(let n=0;n<11;n++){
            const leaf=frame(palm,.64,top,.43,0,2.4*n)
            const a=n%3*.48
            for(let m=0;m<4;m++){
              const mid=(m+.5)*.63
              const blade=frame(leaf,mid,mid*(a-.28*mid),0,0,.3*m,a-.56*mid)
              box(blade,0,0,0,.887,.067,.52-m*.101,n%2?0x376c4c:0x608656)
            }
          }
        }
        const hub=frame(o,43*s,0,z,0,-s*pi/2)
        blocks.push([43*s,z,5.3,6.43])
        box(hub,0,3.13,0,12.79,6.26,10.4,light)
        box(hub,0,2.52,5.18,12.1,3.78,.17,0x152c37)
        box(hub,0,5.13,5.49,13,.98,.88,blue)
        label(hub,0,5.13,5.948,6.7,.56,s<0?'LOGISTICS   /   B':'TRANSIT   /   A')
        for(let n=-3;n<=3;n++)box(hub,n*1.95,2.2,5.32,.13,4.4,.16,steel)
        box(hub,0,5.71,5.9,12.67,.063,.19,ice,0,lamp)
      }
    }
  }
  if(!ground){
    // The car departs through a service gantry. Leave the centre of the
    // shaft open so the planet is visible through the observation floor.
    for(const side of sides){
      const r=frame(o,side*54,-17,-18)
      for(const a of sides){
        box(r,a*3,0,0,.63,60,.77,hull)
        box(r,a*3,0,-.47,.35,60,.22,orange)
      }
      for(let i=-3;i<=3;i++){
        box(r,0,8*i,0,7,.51,.97,steel)
        box(frame(r,0,8*i+4,0,0,0,i%2?.6435:-.6435),0,0,0,.34,10,.38,steel)
        box(r,0,8*i,.53,1.59,.22,.24,i%2?orange:ice,0,lamp)
      }
      box(r,side*6,9,0,6,36,6,hull)
      for(let i=-3;i<=3;i++){
        box(r,side*6,9+i*5,3.11,5.7,3.5,.49,slate)
        for(let a=0;a<4;a++)box(r,side*6,8+i*5+a*.61,3.44,4.73,.24,.24,steel)
      }
      box(r,side*27,16,-27,31,38,1,blue)
      for(let i=-6;i<=6;i++)box(r,side*27,16+i*3,-26.38,31.4,.16,.25,steel)
      for(let i=-5;i<=5;i++)box(r,side*27+i*3,16,-26.38,.12,38.3,.25,hull)
      tube(r,[[side*6,16,0],[side*22,16,-27]],1.4,slate)
    }
    for(const s of sides){
      box(o,s*54,30,-18,4,48,3.6,steel)
      box(o,s*35,2,8,38,4.3,4.2,hull)
      tube(o,[[s*54,2,8],[s*54,0,-18]],1.62,slate)
    }
    box(o,0,52,-18,111,3,2.27,slate)
    box(o,0,52,-16.84,95,.17,.23,orange)
  }
  if(ground){
    // A baked apron for tactile strips, queuing zones and soft contact
    // shadows. These markings stay in hall coordinates at every viewpoint.
    const deck=document.createElement('canvas')
    deck.width=deck.height=2048
    const ctx=deck.getContext('2d')
    ctx.scale(2048/(2*span),2048/length)
    ctx.translate(span,-car.back)
    ctx.fillStyle='rgba(12,31,37,.42)'
    ctx.fillRect(-3.09,car.back,6.18,length)
    ctx.fillStyle='rgba(222,209,187,.23)'
    for(const s of sides)ctx.fillRect(s*14-3,car.back,6,length)
    for(let j=0;j<7;j++){
      const z=16+j*19
      for(const s of sides){
        ctx.fillStyle='rgba(23,49,57,.53)'
        ctx.fillRect(8.8*s-1.4,z-.5,2.8,6.2)
        ctx.fillStyle='rgba(224,195,127,.84)'
        for(let k=0;k<17;k++)ctx.fillRect(7.4*s-.058,z-.44+.36*k,.12,.25)
        ctx.fillStyle='rgba(31,53,61,.8)'
        ctx.fillRect(4.85*s-1.4,z-.8,2.8,1.6)
        ctx.save()
        ctx.translate(4.85*s,z)
        ctx.rotate(pi)
        ctx.fillStyle='#f5e3b9';ctx.font='bold 1px Consolas';ctx.textAlign='center'
        ctx.fillText((s>0?'A':'B')+' 0'+(j+1),0,.31,2.62)
        ctx.restore()
      }
    }
    for(const [x,z,w,d] of blocks){
      ctx.save();ctx.translate(x,z);ctx.scale(w+.68,d+.68)
      const shade=ctx.createRadialGradient(0,0,.1,0,0,1.55)
      shade.addColorStop(0,'rgba(8,17,26,.89)');shade.addColorStop(.55,'rgba(8,17,26,.65)')
      shade.addColorStop(1,'rgba(8,17,26,0)')
      ctx.fillStyle=shade;ctx.fillRect(-1.55,-1.55,3.1,3.1)
      ctx.restore()
    }
    const markings=new T.CanvasTexture(deck)
    markings.anisotropy=4;markings.colorSpace=T.SRGBColorSpace
    const groundPaint=meshAt(room,frame(o,0,.005,center,-pi/2),new T.PlaneGeometry(2*span,length),
      new T.MeshStandardMaterial({map:markings,transparent:true,roughness:.82,depthWrite:false}))
    groundPaint.receiveShadow=true

    // Suspended bilingual concourse directories. A separate shared screen
    // keeps fine labels legible without reserving the whole decal sheet.
    const sign=document.createElement('canvas')
    sign.width=1536;sign.height=240
    const c=sign.getContext('2d')
    c.fillStyle='#101c23';c.fillRect(0,0,1536,240)
    const directories=[
      [0,'A','换乘服务','TRANSFER'],[520,'↑','观海长廊','OCEAN GALLERY'],[1040,'B','货运大厅','FREIGHT']
    ]
    for(const [x,letter,cn,en] of directories){
      c.fillStyle=x===520?'#acc6ce':'#ebad54'
      c.fillRect(x+25,46,136,140)
      c.fillStyle='#0d1b24';c.font='bold 114px Consolas';c.fillText(letter,x+58,151)
      c.fillStyle='#edf5f6';c.font='bold 64px "Microsoft YaHei",sans-serif';c.fillText(cn,x+190,108)
      c.fillStyle='#a5c3c7';c.font='bold 39px Consolas';c.fillText(en,x+191,174)
    }
    const screen=new T.CanvasTexture(sign)
    screen.colorSpace=T.SRGBColorSpace;screen.anisotropy=4
    const board=new T.MeshBasicMaterial({map:screen,toneMapped:false})
    const face=new T.PlaneGeometry(11.52,1.8)
    for(const z of [39,96]){
      const head=frame(o,0,5.5,z,0,pi)
      box(head,0,0,0,11.84,2.07,.42,slate)
      meshAt(room,frame(head,0,0,.216),face,board)
      box(head,0,-.99,.15,11.64,.04,.13,ice,0,lamp)
      for(const s of sides){
        box(head,s*5.23,5.64,0,.12,9.29,.15,steel)
        box(head,s*5.23,2.44,0,.29,.59,.36,slate)
        box(head,s*5.23,2.58,0,.3,.11,.37,orange)
      }
    }
    for(const s of sides){
      for(const z of [35,73,111]){
        // Cargo scales, handling cases and luggage tugs at the queue bays.
        const cart=frame(o,6.32*s,0,z+2.9,0,s===1?pi:0)
        blocks.push([6.32*s,z+2.9,.93,2.62])
        box(cart,0,.5,0,1.77,.31,5.06,slate)
        box(cart,0,.67,0,1.78,.11,5.04,orange)
        for(const a of sides){
          for(const b of sides){
            const wheel=frame(cart,.81*a,.32,1.73*b,0,a*pi/2)
            disk(wheel,0,0,0,.314,.16,black,kit.rubber)
            disk(wheel,0,0,.092,.19,.05,steel)
          }
          box(cart,.827*a,1.04,-2,.044,.72,.09,hull)
          box(cart,.794*a,1.8,1.92,.078,1.65,.08,slate)
        }
        box(cart,0,.98,1.71,1.62,.57,1.3,hull)
        box(cart,0,1.63,1.85,1.56,.76,.38,blue)
        box(cart,0,1.92,1.63,1.48,.17,.069,ice,0,lamp)
        box(cart,0,2.67,1.89,1.78,.17,1.1,steel)
        box(cart,0,2.792,1.89,.62,.087,.34,orange)
        for(let k=0;k<3;k++){
          const crate=frame(cart,0,1.14,-1.83+k*1.11)
          box(crate,0,0,0,1.42,.81,1.035,k===0?0x96643a:k===1?steel:blue,.053)
          box(crate,0,.38,0,1.46,.085,1.05,hull)
          for(const a of sides)box(crate,a*.39,.01,0,.08,.86,1.071,slate)
        }
      }
      // Amber slatted soffits and suspended baffles delineate each bay.
      for(let j=0;j<7;j++){
        const z=16+19*j
        box(o,s*14,5.88,z,1.84,2.67,2.15,blue)
        box(o,s*14,7.32,z,1.92,.24,2.17,orange)
        const bay=(s===1?'A':'B')+'0'+(j+1)
        const plaque=frame(o,s*14,5.88,z,0,-s*pi/2)
        label(plaque,0,0,.93,1.86,.57,bay)
        for(const a of sides)label(frame(o,s*14,5.88,z,0,a<0?pi:0),0,0,1.086,1.86,.57,bay)
        for(let k=0;k<9;k++){
          box(o,s*7,12.82,z+.74*k,9.26,.54,.19,0x896747)
        }
        for(const a of sides){
          box(o,s*7+a*3.8,14.45,z+2.8,.083,3.45,.117,steel)
          box(o,s*7+a*3.8,13.12,z+2.8,.19,.23,6.84,slate)
        }
        box(o,s*7,12.48,z+2.85,.29,.17,6.44,white,0,lamp)
      }
    }
    build(room)
    // The arriving car sees the roof first. Repeat the hall's structural bays.
    for(const s of sides)for(let j=0;j<7;j++){
      const z=16+19*j
      box(o,s*26,h+1.58,z,25,.55,15.5,steel)
      for(let i=-3;i<=3;i++)box(o,s*26+i*3.46,h+1.9,z,3.32,.15,15,blue)
      box(o,s*26,h+2.04,z,25,.21,.19,hull)
      for(const a of sides){
        box(o,s*49,h+1.9,z+a*3.5,7,1.5,5,light)
        box(o,s*49,h+2.68,z+a*3.5,5.8,.1,3.8,steel)
      }
    }
    label(frame(o,0,h+1.32,center,-pi/2),0,0,0,18,6,'ITA','#eeeae0','#193c53')
    const far=frame(o,0,0,126,0,pi)
    box(far,0,8,0,51,3.72,1.34,blue)
    label(far,0,8,.68,24,2.2,'ITA    /    EQUATOR     海上基地')
    for(const s of sides)box(far,s*22,13,0,.34,8,.42,steel)
  }
  box(o,0,h+.63,center,span*2+2,1.22,length+1,slate)
  build()
  return {group,room,blocks}
}

// Prepare the landing site before it enters the frustum. Separate GPU uploads
// from shader compilation and spread first-use bounds over the approach.
function prepareLanding(renderer,camera,scene,base){
  const maps=new Set(),bounds=new Set()
  base.traverse(mesh=>{
    if(!mesh.isMesh)return
    if(mesh.material.map)maps.add(mesh.material.map)
    const volume=mesh.isInstancedMesh?mesh:mesh.geometry
    if(!volume.boundingSphere)bounds.add(volume)
  })
  const jobs=[()=>renderer.compileAsync(base,camera,scene)]
  for(const map of maps)jobs.push(()=>renderer.initTexture(map))
  for(const volume of bounds)jobs.push(()=>{
    if(!volume.boundingSphere)volume.computeBoundingSphere()
  })
  let frame=0
  return ()=>{
    if(jobs.length&&++frame%2===0)jobs.shift()()
  }
}

export function buildTerminals({renderer,earthMaps},f,audio){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.045,180000)
  const sky=tetherSky(scene,earthMaps)
  // Build only the dock in use. A Tian transfer needs neither the car nor
  // the equatorial landscape. The link shares one camera with both halls.
  const link=dockBridge(scene)
  let tian,port,base,yard,carDoor,rail,terminalId
  const express=new T.Group(),carriage=new T.Group()
  let warmLanding,silhouette
  scene.add(express)
  express.add(carriage)
  const sidings=wayside(express,stop=>renderer.compileAsync(stop,camera,scene))
  function prepare(id){
    terminalId=id
    express.visible=id==='port'
    if(id==='tian'){
      tian??=tianTerminal(scene)
    }else if(!port){
      carDoor=elevatorCar(carriage);rail=guideway(express)
      silhouette=landingShadow()
      express.add(silhouette)
      port=concourse('port');base=concourse('base');yard=equatorPort()
      base.group.add(yard.group)
      express.add(port.group,base.group)
      warmLanding=prepareLanding(renderer,camera,scene,base.group)
    }
    if(tian)tian.group.visible=id==='tian'
    link.reset()
    return link.fit(f,id)
  }
  const ambient=new T.HemisphereLight(0xe5f0ff,0x9b897c,1.95)
  const light=new T.DirectionalLight(0xffe5bf,3.95)
  light.castShadow=true
  light.shadow.autoUpdate=false
  light.shadow.mapSize.set(1536,1536)
  light.shadow.bias=-.00022
  light.shadow.normalBias=.022
  Object.assign(light.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:190})
  light.shadow.camera.updateProjectionMatrix()
  const fill=new T.DirectionalLight(0xe0efff,1.36)
  fill.position.set(-4,8,3)
  const lamp=new T.PointLight(0xffedcd,27,16,2)
  lamp.position.set(0,3.8,.25)
  const {player}=pressureSuit(),pose=animateSuit(player)
  player.traverse(m=>{if(m.isMesh&&!m.material.transparent)m.castShadow=m.receiveShadow=true})
  scene.add(ambient,light,light.target,fill,lamp,player)
  const shade=meshAt(scene,frame(o,0,.034,0,-pi/2),new T.PlaneGeometry(1.47,1.34),
    new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 st;void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.005,.007,.01,.64*exp(-23.*dot(st,st)));}'}))
  const mist=new T.Color()
  const fog=scene.fog=new T.FogExp2(0xa4c6d6,.00021)
  const dockFloor={allows(x,z,r){
    if(z>=entranceZ)return link.allows(x,z,r)
    if(z>entranceZ-.56-r)return Math.abs(x)<1.02-r
    if(terminalId==='port')return walkable(x,z,'port',port.blocks,r)
    return z>tian.end+.16+r&&Math.abs(x)<tian.span-.28-r&&
      !tian.blocks.some(([cx,cz,dx,dz])=>Math.abs(x-cx)<dx+r&&Math.abs(z-cz)<dz+r)
  }}
  const obstacles=id=>id==='base'?base.blocks:id?dockFloor:[]
  const boom=V(),focus=V()
  let exterior=false
  function draw(p,station,door,windowView,first,t,dt){
    const h=p.height,aspect=innerWidth/innerHeight
    const linked=station==='port'||station==='tian'
    link.update(p,dt,audio,linked)
    if(station==='tian')tian.update(p.clock)
    else{
      base.group.visible=h<90000
      base.group.position.y=-h
      port.group.visible=h>travel-13000
      port.group.position.y=travel-h
      warmLanding()
      rail(h)
      sidings(h)
    }
    player.visible=shade.visible=!first&&!windowView
    shade.position.set(p.x,.032,p.z)
    camera.aspect=aspect
    camera.fov=aspect<.78?80:65
    if(windowView&&exterior){
      const azimuth=2.46+p.yaw
      const pitch=T.MathUtils.clamp(.3-p.pitch,.14,1.46)
      const radius=aspect<1?119/aspect:119
      const run=radius*Math.cos(pitch)
      camera.fov=aspect<1?62:49
      camera.position.set(run*Math.sin(azimuth),9+radius*Math.sin(pitch),-28+run*Math.cos(azimuth))
      camera.lookAt(0,9,-28)
    }else if(windowView){
      const globe=smoothstep(h,500000,9000000)
      const island=1-smoothstep(h,3500,12500)
      const harbor=1-smoothstep(h,18,210)
      const pitch=lerp(lerp(Math.min(-.38,-Math.acos(6371000/(6371000+h))-.065),-1.546,island),-.18,harbor)
      camera.fov=lerp(71,aspect<.78?64:42,globe)
      // Slide aft only once the top edge of the lens clears the hull.
      const floorView=Math.max(globe,island*(1-harbor))*smoothstep(-pitch,.62,.92)
      // Travel between the nadir lens and the forward camera underneath the
      // load decks. Keeping the lens below the hull avoids clipping a wing.
      const underside=smoothstep(h,40,110)
      camera.position.set(0,lerp(1.96,-3.7,underside),lerp(-66.8,-2.46,floorView))
      camera.rotation.set(pitch,0,0,'YXZ')
      const passing=tetherStops.find(s=>Math.abs(h-s.height)<790)
      if(passing){
        const dz=h-passing.height
        const focus=1-smoothstep(Math.abs(dz),270,790)
        camera.position.z=lerp(camera.position.z,-68,focus)
        camera.fov=lerp(camera.fov,aspect<.78?94:79,focus)
        camera.rotation.x=lerp(pitch,Math.atan2(4-dz,110),focus)
      }
    }else{
      camera.rotation.set(p.pitch,p.yaw,0,'YXZ')
      const bob=first?.019*gaitBob(p):0
      camera.position.set(p.x,first?1.64+bob:1.38,p.z)
      if(p.deck)link.setEye(p,camera)
      if(first&&linked&&p.clock<1.84){
        // Lift the eye from the actual flight camera, clear the side of
        // the seat before stepping back, then turn towards the marked aisle.
        const u=Math.min(1,p.clock/1.84+p.distance*.62)
        const step=smoothstep(u,.24,.94)
        const slide=smoothstep(u,.02,.36)
        camera.position.x-=.59*(1-slide)
        camera.position.z-=2.22*(1-step)
        camera.position.y-=.41*(1-smoothstep(u,.07,.65))
        camera.rotation.set(lerp(-.16,p.pitch,step),p.yaw+pi*.5*(1-smoothstep(u,.34,1)),0,'YXZ')
      }
      if(!first){
        boom.set(.38,.49,3.1).applyQuaternion(camera.quaternion)
        const blocks=obstacles(station)
        let extent=0
        for(let j=1;j<=20;j++){
          focus.copy(camera.position).addScaledVector(boom,j/20)
          if(focus.y<.16||focus.y>(p.z<car.back?3.77:5.7)||!walkable(focus.x,focus.z,station,blocks,.13))break
          extent=j/20
        }
        camera.position.addScaledVector(boom,extent)
        if(extent<.26){
          player.visible=shade.visible=false;camera.position.set(p.x,1.64,p.z)
        }
      }
    }
    if(player.visible)pose(p)
    camera.updateProjectionMatrix()
    // Both panorama lenses have zero yaw and roll. Only discard the car
    // if the entire vertical field is below the keel or ahead of the bow.
    const half=camera.fov*pi/360
    const panorama=windowView&&!exterior
    const forward=Math.abs(camera.rotation.x)+half<pi/2
    const clear=panorama&&(
      (camera.position.y<=-2.6&&camera.rotation.x+half<=0)||
      (camera.position.z<=-66&&forward))
    carriage.visible=!clear
    if(carDoor&&!clear&&station!=='tian')carDoor(door,p,camera.position,windowView)
    if(silhouette)silhouette.visible=clear&&h<170
    light.shadow.needsUpdate=!clear||h<170||!light.shadow.map
    if(station!=='tian'&&base.group.visible){
      // Both observation lenses see either the sealed roof or the apron.
      // Restore the furnished hall before returning to the passenger view.
      base.room.visible=!panorama
      const footprint=2*Math.max(0,h-90)/(renderer.domElement.height*camera.projectionMatrix.elements[5])
      yard.update(p.clock,footprint)
    }
    const sun=sky(camera,h,t,renderer.domElement.height)
    const day=smoothstep(sun.y,-.13,.26)
    const air=1-smoothstep(h,12000,68000)
    fog.color.setRGB(.016+.5*day,.023+.6*day,.045+.73*day)
    const veil=cloudVeil(h)
    fog.color.lerp(mist.setRGB(.64,.74,.85).multiplyScalar(.05+.95*day),veil)
    fog.density=.000002+air*.00021+veil*veil*.006
    light.target.position.set(p.x,0,p.z)
    light.position.copy(light.target.position).addScaledVector(sun,93)
    light.intensity=5.1*smoothstep(sun.y,-Math.sqrt(1-(6371000/(6371000+h))**2),.05)
    ambient.intensity=1.63+.73*day
    fill.intensity=1.04+.32*day
    renderer.render(scene,camera)
  }
  return {draw,prepare,obstacles,external:value=>{exterior=value},
    route:link.route,walkDeck:link.walkDeck,seated:link.seat,atConsole:p=>Math.abs(p.x)<2&&p.z<tian.end+3.3}
}

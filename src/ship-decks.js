import {Group,PointLight,MathUtils,Mesh,PlaneGeometry,ShaderMaterial} from 'three'
import {commandDeck,bridgeInterior} from './bridge.js'
import {pressureSuit,animateSuit} from './crew.js'
import {layoutOf} from './deck-layout.js'
import {X,Z,theta,step,spokeA,spokeB,haloLayout} from './halo-layout.js'
import {haloDeck} from './halo-deck.js'
import {cargoDeck} from './cargo-deck.js'

// A docked ship opens its starboard hatch on the very same model.
export function interiorOf(scene,hull,transfer=false){
  const build=hull==='halo'?haloDeck:hull==='cargo'?cargoDeck:bridgeInterior
  return build(scene,transfer)
}

// Sample the four closest ceiling fixtures. Fade at the distance of the
// next fixture, so walking under a new bay never switches a light abruptly.
export function ringLights(room){
  const fixtures=[],lights=[]
  function at(x,z,height,level=1,color=0xd7ecff){
    fixtures.push({position:haloLayout.map(x,z,height,level).position,color})
  }
  for(let z=4;z<46;z+=5)at(0,z,z<35?2.57:2.14,0,z%10===4?0xffe7c8:0xd6ebff)
  at(0,6,2.76,1,0xffd5aa)
  for(const p of [spokeA,spokeB]){
    for(let t=4;t<p.span;t+=5)at(p.x+p.dx*t,p.z+p.dz*t,2.11)
  }
  for(let i=0;i<80;i++){
    const a=theta+i*step
    const warm=i>=30&&i<40||i>=60&&i<70
    const bio=i>=10&&i<20||i>=40&&i<50
    at(X*Math.sin(a),Z*Math.cos(a),2.64,1,warm?0xffc18c:bio?0xe7ffda:0xe1eeff)
  }
  for(let i=0;i<4;i++){
    const light=new PointLight(0xffffff,0,12,1.35)
    room.add(light)
    lights.push(light)
  }
  return (eye,power=1)=>{
    for(const item of fixtures)item.d=item.position.distanceToSquared(eye)
    fixtures.sort((a,b)=>a.d-b.d)
    const end=Math.min(144,fixtures[4].d)
    for(const [i,light] of lights.entries()){
      const {color,position,d}=fixtures[i]
      light.position.copy(position)
      light.color.setHex(color)
      light.intensity=power*10*(1-MathUtils.smoothstep(d,end*.51,end))
    }
  }
}

function bootShadow(){
  const shadow=new Mesh(new PlaneGeometry(1.19,.91),new ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.003,.009,.014,.59*(1.-smoothstep(.03,.49,length(v))));}'
  }))
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.014
  return shadow
}
export function flightRoom(scene,hull,compact){
  const layout=layoutOf(hull)
  if(!layout)return commandDeck(scene,compact)
  const room=interiorOf(scene,hull)
  const frame=new Group(),{player,operator}=pressureSuit()
  const stride=animateSuit(player),work=animateSuit(operator)
  const feet=bootShadow(),other=bootShadow()
  const watch=hull==='halo'?{x:-2.3,z:10.82}:{x:-2.17,z:4.05}
  Object.assign(watch,{floor:layout.map(watch.x,watch.z,0).position.y,facing:-Math.PI/2,
    clock:0,stride:0,distance:0})
  other.position.set(watch.x,watch.floor+.014,watch.z)
  const overhead=hull==='halo'?ringLights(room):null
  const lamp=new PointLight(hull==='cargo'?0xffdfc3:0xcce5ff,8,7)
  frame.add(player,lamp,feet)
  room.add(frame,operator,other)
  function update(p,f,time,lit){
    const {x=0,z=3,level=0}=p||{}
    const anchor=layout.map(x,z,0,level)
    frame.position.copy(anchor.position)
    frame.quaternion.copy(anchor.quaternion)
    if(p?.climb)frame.position.y=p.floor
    lamp.position.set(0,Math.min(2.98,layout.ceiling(x,z,level)),0)
    lamp.intensity=p||lit?(overhead?2:8):1.5
    room.updateInterior?.(p?.eye??frame.position)
    overhead?.(p?.eye??frame.position,p||lit?1:.25)
    player.visible=!!p?.visible
    feet.visible=player.visible&&!p.climb
    if(player.visible)stride({...p,x:0,z:0,floor:0})
    operator.visible=other.visible=p?!p.level&&p.z<36:!f.helm.preparing&&!f.cruise&&!f.helm.recovery&&!f.air
    watch.clock=p?.clock??time
    if(operator.visible)work(watch,true)
  }
  return {room,update}
}

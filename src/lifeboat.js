import * as T from 'three'

// White Heron two-seat pressure vessel. Origin is the centre of mass used
// by the tidal and cable solver. All mesh offsets are in metres.
export function makeLifeboat(scene,retain,cargo=false){
  const root=new T.Group(),pod=new T.Group()
  root.add(pod);scene.add(root)
  const metal=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness,flatShading:true})
  const hull=metal(0xcac7bd,.36,.48),rail=metal(0x798087,.85,.41)
  const heat=metal(0x26292b,.56,.69),foil=metal(0xb75b1e,.68,.5),bronze=metal(0xaa8c63,.72,.42)
  const glass=metal(0x182737,.72,.18)
  const lamp=new T.MeshBasicMaterial({color:0xffb65b,toneMapped:false})
  function add(g,m,x=0,y=0,z=0){
    const part=new T.Mesh(g,m)
    part.position.set(x,y,z)
    pod.add(part)
    return part
  }
  function drum(r1,r2,h,y,m){
    return add(new T.CylinderGeometry(r1,r2,h,28),m,0,y,0)
  }
  function band(y,r,m,thickness=.055){
    const rim=add(new T.TorusGeometry(r,thickness,6,32),m,0,y,0)
    rim.rotation.x=Math.PI/2
  }
  if(cargo){
    add(new T.BoxGeometry(3.55,4.2,3.55),heat)
    for(const side of [-1,1]){
      for(let i=-1;i<=1;i++){
        add(new T.BoxGeometry(3.42,1.09,.1),i===0?foil:hull,0,i*1.26,side*1.8)
        add(new T.BoxGeometry(.1,1.09,3.42),i===0?foil:hull,side*1.8,i*1.26)
      }
      for(const other of [-1,1])add(new T.BoxGeometry(.24,4.46,.24),rail,side*1.79,0,other*1.79)
      for(const y of [-2.07,2.07]){
        add(new T.BoxGeometry(3.84,.24,.2),bronze,0,y,side*1.8)
        add(new T.BoxGeometry(.2,.24,3.84),bronze,side*1.8,y)
      }
    }
    drum(1.04,1.04,.19,2.25,rail)
  }else{
  drum(1.26,2.42,2.93,.28,hull)
  drum(2.43,2.43,.77,-1.56,foil)
  drum(2.56,2.16,.38,-2.15,heat)
  drum(1.29,1.29,.23,1.87,rail)
  drum(.9,1.23,.43,2.19,foil)
  drum(.88,.88,.16,2.48,heat)
  for(const [y,r] of [[-2.02,2.51],[-1.58,2.47],[-1.16,2.43],[1.73,1.3],[2.44,.93]])band(y,r,rail)
  band(.72,1.89,foil,.115)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,s=Math.sin(a),c=Math.cos(a)
    const rib=add(new T.BoxGeometry(.08,2.96,.08),i%3===0?bronze:rail,1.87*s,.26,1.87*c)
    rib.rotation.set(-.376,a,0,'YXZ')
    const box=add(new T.BoxGeometry(.48,.39,.21),heat,s*2.45,-1.55,c*2.45)
    box.rotation.y=a
    if(i%3===0){
      const a2=a+.27,frame=new T.Group()
      frame.rotation.set(-.386,a2,0,'YXZ')
      frame.position.set(2.12*Math.sin(a2),-.32,2.12*Math.cos(a2))
      for(const [w,h,z,m] of [[.94,.98,.01,heat],[.79,.83,.08,rail],[.66,.67,.12,glass]]){
        const hatch=add(new T.BoxGeometry(w,h,.09),m,0,0,z)
        frame.add(hatch)
      }
      pod.add(frame)
    }
  }
  }
  const stalk=add(new T.CylinderGeometry(.06,.09,.71,8),bronze,0,2.89)
  add(new T.SphereGeometry(.21,12,8),lamp,0,stalk.position.y+.33)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const c=canvas.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32)
  for(const [a,b] of [[0,1],[.13,.89],[.3,.33],[.6,.09],[1,0]])g.addColorStop(a,'rgba(255,255,255,'+b+')')
  c.fillStyle=g;c.fillRect(0,0,64,64)
  const blink=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
  blink.position.set(0,3.22,0)
  pod.add(blink)
  const cable=new T.MeshBasicMaterial({color:0xb9b5a2})
  const arm=metal(0xa7acae,.68,.43)
  const unit=new T.CylinderGeometry(1,1,1,7)
  const rig=[-1,1].map(sign=>{
    const line=new T.Mesh(unit,cable),boom=new T.Mesh(unit,arm),tip=new T.Mesh(new T.SphereGeometry(.23,8,6),lamp)
    root.add(line,boom,tip)
    return {line,boom,tip,sign}
  })
  const up=new T.Vector3(0,1,0),delta=new T.Vector3()
  function rod(part,start,end,radius){
    delta.subVectors(end,start)
    part.position.lerpVectors(start,end,.5)
    part.scale.set(radius,delta.length(),radius)
    part.quaternion.setFromUnitVectors(up,delta.normalize())
  }
  const dispose=retain(root)
  const socket=new T.Vector3(),anchor=new T.Vector3(),joint=new T.Vector3(),end=new T.Vector3()
  function draw(f){
    const j=f.job,t=f.orbitTime
    pod.position.subVectors(j.pod,f.p)
    if(f.impact?.kind==='podImpact'&&f.impact.recoil)pod.position.addScaledVector(f.impact.recoil,f.wreckTime*f.impact.rate)
    pod.rotation.set(.09*t,.32-.24*t,.26+.04*t)
    const caught=j.phase===2
    const flash=Math.pow(Math.max(0,Math.cos(5.5*t)),14)
    lamp.color.setHex(caught?0x83ffce:0xffae46)
    blink.material.color.copy(lamp.color)
    blink.material.opacity=caught?.68:.12+.87*flash
    blink.scale.setScalar(Math.max(2.4,pod.position.length()*.045))
    for(const {line,boom,tip,sign} of rig){
      line.visible=boom.visible=tip.visible=!!j.progress&&!f.impact
      if(!line.visible)continue
      const size=f.contactRadius
      socket.set(sign*.17,.09,-.63).multiplyScalar(size).applyQuaternion(f.q)
      joint.set(sign*(4+size*.28),3+size*.13,-size*.92).applyQuaternion(f.q)
      joint.lerp(socket,Math.max(0,1-j.progress*4)*Number(!caught))
      anchor.set(2.3*sign,-1.48,0).applyQuaternion(pod.quaternion).add(pod.position)
      end.lerpVectors(joint,anchor,caught?1:j.progress)
      rod(boom,socket,joint,.24)
      rod(line,joint,end,.074)
      tip.position.copy(end)
    }
  }
  return {draw,dispose,cargo}
}

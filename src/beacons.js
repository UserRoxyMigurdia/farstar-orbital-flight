import * as T from 'three'

// The dashed circles are a projected sensor overlay in the local frame.
// The physical target is the radio signal, not a solid ring.
export function makeBeacons(scene,retain){
  const root=new T.Group()
  const hoop=new T.TorusGeometry(33,.37,5,90)
  const dot=new T.SphereGeometry(.94,8,5)
  const lamp=new T.MeshBasicMaterial({color:0xabf2ff,toneMapped:false})
  const arc=new T.MeshBasicMaterial({color:0x61c8e9,transparent:true,opacity:.42,depthWrite:false})
  const trail=new T.MeshBasicMaterial({color:0x7cbabf,transparent:true,opacity:.23,depthWrite:false})
  const rows=[0,1,2].map(i=>{
    const group=new T.Group()
    const ring=new T.Mesh(hoop,i?trail:arc)
    group.add(ring)
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6
      const point=new T.Mesh(dot,i?trail:lamp)
      point.position.set(33*Math.cos(a),33*Math.sin(a),0)
      group.add(point)
    }
    root.add(group)
    return group
  })
  scene.add(root)
  const dispose=retain(root)
  return {dispose,draw(f){
    const j=f.job
    root.position.subVectors(j.pod,f.p)
    root.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),j.axis)
    lamp.color.setHex(j.progress>0?0xffc587:0xabf2ff)
    arc.color.copy(lamp.color)
    rows.forEach((group,i)=>{
      group.visible=i+j.count<3
      group.position.z=-i*185
      group.rotation.z=f.time*.105
    })
  }}
}

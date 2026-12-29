import * as T from 'three'
import {kit,glow} from './hardware.js'
import {finish} from './surfaces.js'
import {paint} from './canvas.js'

const PI=Math.PI, TAU=2*PI
const V=(...args)=>new T.Vector3(...args)
const sides=[-1,1]

function nameplate(){
  const map=paint(1024,c=>{
    let seed=74
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    c.scale(1,4)
    c.fillStyle='#d4cbb2';c.fillRect(0,0,1024,256)
    c.fillStyle='#8d4930';c.fillRect(33,25,9,206)
    c.fillStyle='#344b57';c.strokeStyle=c.fillStyle;c.lineWidth=7
    c.beginPath();c.arc(156,129,79,0,TAU);c.stroke()
    c.beginPath();c.ellipse(156,129,36,80,.26,0,TAU);c.stroke()
    c.beginPath();c.ellipse(156,129,104,29,-.46,0,TAU);c.stroke()
    c.font='bold 144px Arial';c.fillText('R-17',276,180)
    c.fillStyle='#2e363a';c.font='bold 49px Arial';c.fillText('E A R T H',660,113)
    c.font='bold 40px Microsoft YaHei, sans-serif';c.fillText('深 空 中 继',662,177)
    c.fillRect(273,207,682,3)
    c.font='20px monospace';c.fillText('DEEP SPACE NETWORK    /    HIGH GAIN TRANSCEIVER',278,231)
    for(let j=0;j<7500;j++){
      c.fillStyle=random()<.42?'#66554136':'#e5dab659'
      c.fillRect(random()*1024,random()*256,.5+4*random(),.45+1.7*random())
    }
    for(let j=0;j<112;j++){
      const x=random()*1024,y=random()*256
      c.strokeStyle=j%2?'#40382a3b':'#fff3d474';c.lineWidth=.4+random()*1.6
      c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*65,y+random()*16);c.stroke()
    }
    const edge=c.createLinearGradient(0,0,0,256)
    edge.addColorStop(0,'#382311ad');edge.addColorStop(.18,'#a7723a12')
    edge.addColorStop(.86,'#67460f17');edge.addColorStop(1,'#38231176')
    c.fillStyle=edge;c.fillRect(0,0,1024,256)
  })
  return new T.MeshStandardMaterial({map,roughness:.72,metalness:.21})
}

function reflectorCoating(){
  return paint(512,(c,n)=>{
    let seed=1968
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    c.translate(n/2,n/2)
    for(let j=0;j<24;j++){
      c.rotate(TAU/24)
      c.beginPath();c.moveTo(0,0);c.arc(0,0,260,0,TAU/24);c.closePath()
      c.fillStyle=['#e0ddd3','#e2dfd9','#c9c5b8','#dedbcf','#f1ede3'][Math.floor(random()*5)]
      c.fill()
      c.strokeStyle='#5e5e5c';c.lineWidth=.75;c.stroke()
      c.fillStyle='#56534d'
      for(let r=66;r<250;r+=18)c.fillRect(r,2,1.6,1.4)
    }
    for(const r of [56,132,200,251]){
      c.strokeStyle='#726e62';c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()
    }
    for(let j=0;j<19500;j++){
      c.fillStyle=random()<.95?'#2928231f':'#564d3c6e'
      c.fillRect((random()-.5)*n,(random()-.5)*n,random()*1.9,random()*2)
    }
    for(const [x,y,w] of [[165,111,2],[-124,161,4],[-168,126,1.8],[92,-145,2],[-48,71,1.4]]){
      const g=c.createRadialGradient(x,y,0,x,y,3*w)
      g.addColorStop(0,'#101211');g.addColorStop(.22,'#342f27')
      g.addColorStop(.41,'#a59f90');g.addColorStop(1,'#cead7b00')
      c.fillStyle=g;c.fillRect(x-3*w,y-3*w,6*w,6*w)
      for(let i=0;i<22;i++){
        c.fillStyle=i%2?'#ece6d785':'#443a2d8c'
        c.fillRect(x+(random()-.5)*w*6,y+(random()-.5)*w*6,random()*2.5,random()*2)
      }
    }
  })
}

// Polygon UVs stay in the original material coordinates along torn edges.
function sheet(k,material,outline,point){
  const xy=outline.map(([u,v])=>new T.Vector2(u,v))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(outline.flatMap(p=>point(...p)),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(outline.flat(),2))
  g.setIndex(T.ShapeUtils.triangulateShape(xy,[]).flat())
  g.computeVertexNormals()
  k.add(material,g)
}

function conduit(k,mat,r,points){
  const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)))
  k.add(mat,new T.TubeGeometry(curve,points.length*3,r,6,false))
}

function wings(k,{alloy,black,foil,brass,cells}){
  for(const s of sides){
    k.line(black,.245,[s*1.15,-1.14,0],[s*2.83,-1.14,0],16)
    for(const x of [1.58,1.89,2.45]){
      k.line(x===1.89?foil:alloy,.3,[s*x,-1.14,0],[s*(x+.18),-1.14,0],16)
    }
    const tilt=s<0?-.32:-.14
    const at=(x,y,z=0)=>[s*x,-1.14+y*Math.cos(tilt)-z*Math.sin(tilt),y*Math.sin(tilt)+z*Math.cos(tilt)]
    for(const h of sides){
      k.line(alloy,.051,at(1.85,0),at(2.69,h*1.26))
      k.line(black,.036,at(2.15,0),at(2.74,h*.6))
    }
    conduit(k,brass,.023,[at(1.7,.22,.2),at(2.3,.27,.26),at(2.53,.62,.19),at(2.68,.86)])
    for(let i=0;i<5;i++){
      const x=2.7+i*1.57
      const broken=s===1&&i===4
      const grid=(u,v,z=0)=>at(x+u*1.505,(v-.5)*3.08,z)
      const outline=broken?
        [[0,0],[1,0],[1,.29],[.87,.33],[.89,.39],[.66,.45],[.69,.54],[.45,.51],[.49,.68],[.31,.72],[.24,.92],[0,.89]]:
        [[0,0],[1,0],[1,1],[0,1]]
      sheet(k,cells,s>0?outline:outline.reverse(),grid)
      for(const y of [0,.25,.5,.75]){
        const end=!broken||y<.29?1:y===.5?.46:.26
        k.line(y===0?alloy:brass,y===0?.029:.012,grid(0,y),grid(end,y))
      }
      k.line(brass,.027,grid(0,0),grid(0,1))
      k.line(alloy,.029,grid(1,0),grid(1,broken?.28:1))
      k.line(alloy,.028,grid(0,1),grid(broken?.17:1,1))
      if(broken){
        for(let n=2;n<outline.length-1;n++)
          k.line(n%3===0?brass:black,.024,grid(...outline[n]),grid(...outline[n+1]))
        k.line(alloy,.026,grid(.17,1),grid(.56,1.05,.32))
        k.line(black,.024,grid(1,.27),grid(.93,.61,-.24))
        conduit(k,brass,.011,[grid(.49,.68),grid(.54,.59,.07),grid(.74,.62,.12),grid(.81,.56,.14)])
      }else{
        k.line(black,.022,grid(0,0,-.02),grid(1,.5,-.1))
        k.line(black,.022,grid(1,.5,-.1),grid(0,1,-.02))
      }
      for(const y of [-1.33,0,1.33])k.box(alloy,...at(x-.033,y),.13,.12,.105,0,tilt)
    }
  }
}

function electronics(k,{alloy,black,foil,brass,silver}){
  // Unpressurised instrument rack with exposed plumbing behind damaged MLI.
  k.box(black,0,-.77,0,2.76,3.62,2.08,.075)
  for(const h of [-2.57,-.51,1.04]){
    k.box(alloy,0,h,0,2.96,.12,2.31,.026)
  }
  for(const s of sides){
    for(const d of sides)k.line(alloy,.063,[1.405*s,-2.64,1.09*d],[1.405*s,1.12,1.09*d])
    k.box(foil,1.391*s,-.73,0,.074,3.45,2.03)
    k.box(black,1.446*s,.27,-.07,.13,1.29,1.64)
    for(let i=0;i<8;i++)k.box(alloy,1.54*s,-.17+i*.127,-.09,.19,.048,1.51,0,0,0,.29*s)
    k.box(silver,s*.68,.24,0,1.31,1.4,2.24)
    k.box(foil,s*.68,-1.55,-1.06,1.31,1.91,.085)
    for(let j=0;j<7;j++)k.box(alloy,.65*s,-2.37+j*.249,1.048,1.19,.066,.08)
  }
  for(let j=0;j<5;j++){
    const x=.1+j*.205
    conduit(k,j%2?brass:silver,.027,[[x,-.6,1.07],[x-.08,-1.42,1.12],[x-.29,-1.69,1.12],[x-.29,-2.49,1.06]])
  }
  const blanket=(u,v)=>[(u-.5)*2.65,-2.5+v*1.91,1.146+.019*Math.sin(u*8+v*12)]
  sheet(k,foil,[[0,0],[1,0],[1,.19],[.72,.29],[.7,.37],[.57,.34],[.48,.51],[.57,.6],
    [.54,.77],[.66,.69],[.69,.78],[.82,.72],[1,.82],[1,1],[0,1]],blanket)
  sheet(k,silver,[[.48,.51],[.57,.34],[.63,.36],[.56,.49],[.6,.59],[.54,.77],[.57,.6]],
    (u,v)=>[...blanket(u,v).slice(0,2),1.22+.112*Math.cos(28*v)])
  sheet(k,foil,[[.72,.29],[1,.19],[.95,.4],[.87,.35],[.78,.44]],(u,v)=>
    [2.65*(u-.5),-2.5+v*1.91,1.17+1.6*Math.max(0,v-.26)])
  for(let j=0;j<3;j++)k.line(brass,.017,[-1.3+j*.484,-2.52,1.19],[-1.3+j*.484,-.55,1.19])
  // Displaced corner, loose fasteners and a group of individually bent
  // radiator lines along the service side of the enclosure.
  sheet(k,silver,[[0,0],[.09,.2],[.22,.05],[.12,.61],[.05,.58],[0,.88]],
    (u,v)=>[-1.34+2.48*u,-2.5+v*.93,1.19+.18*Math.cos(26*u+3*v)])
  for(const s of sides)for(let j=0;j<8;j++)k.cyl(alloy,1.41*s,.89-.48*j,1.148,.042,.065,.042,6)
  for(let j=0;j<3;j++){
    const x=1.36+j*.11
    conduit(k,j===1?brass:alloy,.032,[[x,-2.54,.92],[x+.16,-2.34,1.06],[x+.22,-.64,.96],
      [x+.27,-.38,.75],[x+.26,-.33,-.16],[x,-.49,-.4]])
  }
  k.box(black,1.62,-1.55,1.03,.37,.079,.11)
  k.box(black,1.62,-1.94,1.03,.37,.079,.11)
  k.box(silver,-1.18,.94,.03,.41,.52,1.59,.043)
  k.cyl(black,-1.18,1.27,.48,.19,.25,.17,16,0)
  k.cyl(alloy,-1.18,1.51,.48,.105,.35,.11,16,0)
  k.line(alloy,.018,[-1.18,1.69,.48],[-1.47,2.91,.57])
  k.box(black,0,.099,1.158,2.51,.754,.11,.032)
  k.add(nameplate(),new T.PlaneGeometry(2.4,.6),0,.099,1.218)
  for(const s of sides)for(const h of sides)
    k.cyl(alloy,s*1.156,.099+h*.257,1.23,.027,.025,.027,8)
  for(const s of sides){
    // Lower bus tanks, mounting bands and the two remaining monopoles.
    k.cyl(silver,s*.83,-3.07,0,.425,.95,.425,20,0)
    for(const y of [-2.81,-3.36])k.cyl(black,s*.83,y,0,.44,.059,.44,20,0)
    k.add(silver,new T.SphereGeometry(.425,16,8),s*.83,-3.5,0)
    k.line(alloy,.059,[s*1.4,-2.65,.83],[s*.35,-3.71,.22])
    k.line(alloy,.059,[s*1.4,-2.65,-.83],[s*.35,-3.71,-.22])
    k.line(black,.035,[s*1.31,-2.62,.95],[s*1.66,-3.34,1.12])
    k.line(alloy,.014,[s*1.66,-3.34,1.12],[s*2.07,-4.94,1.28])
  }
  k.cyl(black,0,-3.5,0,.36,1.89,.22,16,0)
  k.cyl(foil,0,-3.17,0,.36,.77,.33,16,0)
  for(const y of [-3.76,-3.99,-4.19])k.cyl(alloy,0,y,0,.29,.065,.29,16,0)
  k.line(alloy,.027,[0,-4.41,0],[0,-5.18,0])
  // Azimuth drive, elevation bearing and power/data umbilicals.
  k.cyl(black,0,1.26,0,.61,.36,.79,24,0)
  k.cyl(foil,0,1.68,0,.54,.68,.54,20,0)
  k.cyl(alloy,0,2.04,0,.61,.13,.61,24,0)
  k.cyl(black,0,3,0,.19,1.98,.23,16,0)
  for(const s of sides){
    k.line(alloy,.065,[s*.42,2.1,.23],[s*.32,3.97,.21])
    k.line(alloy,.065,[s*.42,2.1,-.23],[s*.32,3.97,.21])
    conduit(k,brass,.045,[[s*.69,1.15,.1],[s*.55,2.08,.22],[s*.35,2.57,.39],[s*.45,3.7,.48],[s*.31,4,.36]])
  }
}

// The reflector opens down local -Z. Its vertex, focal horn and ribs share
// the same paraboloid. The exterior truss is visible from the service side.
function highGain(pivot,{alloy,black,foil,brass,ceramic,silver}){
  const k=kit(pivot),r=3.16,f=3.45
  const depth=d=>-.75-d*d/(4*f)
  const p=(d,a,offset=0)=>[Math.cos(a)*d,Math.sin(a)*d,depth(d)+offset]
  const shell=new T.RingGeometry(.31,r,96,14)
  const pos=shell.attributes.position
  for(let i=0;i<pos.count;i++)pos.setZ(i,depth(Math.hypot(pos.getX(i),pos.getY(i))))
  shell.computeVertexNormals()
  k.add(ceramic,shell)
  for(const d of [.69,1.62,2.47,r])k.ring(d===r?alloy:black,0,0,depth(d)+.041,d,d===r?.056:.035,80)
  for(let j=0;j<24;j++){
    const a=j*TAU/24
    for(const [from,to] of [[.59,1.62],[1.62,2.47],[2.47,r]]){
      k.line(black,.039,p(from,a,.077),p(to,a,.077),6)
      k.line(alloy,.019,p(from,a,.116),p(to,a,.116),6)
    }
    if(j%2===0){
      const joint=p(1.76,a,.48)
      k.line(alloy,.046,p(.58,a,.64),joint)
      k.line(alloy,.038,joint,p(r,a,.05))
      k.line(black,.025,joint,p(1.62,a,.07))
      for(const s of sides)k.line(brass,.016,joint,p(2.47,a+s*TAU/24,.06),6)
      k.line(alloy,.031,joint,p(1.76,a+TAU/12,.48))
    }
    if(j%6===0){
      k.line(alloy,.039,p(r*.93,a,-.03),[.22*Math.cos(a),.22*Math.sin(a),depth(0)-f])
      k.line(black,.024,p(r*.93,a+.21,-.03),[.22*Math.cos(a),.22*Math.sin(a),depth(0)-f])
    }
  }
  k.cyl(foil,0,0,depth(0)-f,.242,.58,.266,16)
  k.cyl(black,0,0,depth(0)-f+.37,.24,.21,.14,16)
  k.cyl(black,0,0,-.38,.58,1.06,.54,24)
  k.cyl(foil,0,0,-.49,.61,.53,.61,24)
  k.cyl(alloy,0,0,.09,.65,.16,.65,24)
  k.cyl(black,0,0,.208,.51,.12,.51,24)
  k.cyl(silver,0,0,.335,.371,.17,.371,16)
  for(const side of sides){
    const a=side*.57
    conduit(k,silver,.028,[p(.42,a,.88),p(.82,a,.67),p(1.76,a,.53),p(2.49,a,.39),p(2.67,a,.1)])
    k.box(foil,...p(2.48,a,.22),.36,.29,.27,.022,0,0,a)
  }
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    k.cyl(alloy,.573*Math.cos(a),.573*Math.sin(a),.175,.031,.041,.031,6)
  }
  k.finish()
}

export function makeRelay(){
  const body=new T.Group(),pivot=new T.Group(),k=kit(body)
  body.name='Human relay R-17'
  pivot.name='High gain antenna'
  pivot.position.set(0,4,0)
  // Separate material instances from the transport's local shadow volume.
  const mats={}
  for(const [name,id] of Object.entries({alloy:'alloy',black:'graphite',foil:'foil',silver:'silver',
      brass:'rails',ceramic:'tile',cells:'array'}))mats[name]=finish[id].clone()
  mats.foil.color.setHex(0xbd8843)
  mats.foil.side=mats.silver.side=mats.ceramic.side=T.DoubleSide
  mats.ceramic.color.setHex(0xd7d3c7)
  mats.ceramic.map=reflectorCoating()
  mats.foil.normalScale.setScalar(.57)
  mats.silver.normalScale.setScalar(.4)
  electronics(k,mats)
  wings(k,mats)
  highGain(pivot,mats)
  body.add(pivot)
  function lamp(x,color){
    const bulb=new T.MeshBasicMaterial({color,toneMapped:false})
    const base=bulb.color.clone()
    k.box(mats.black,x,.721,1.167,.67,.268,.16,.027)
    k.box(bulb,x,.721,1.26,.416,.11,.039,.019)
    const halo=glow(body,x,.721,1.31,.049,color)
    halo.material.sizeAttenuation=false
    return level=>{
      bulb.color.copy(base).multiplyScalar(.008+level*1.8)
      halo.material.opacity=level*1.66
    }
  }
  const transmit=lamp(-.71,0xffa553),ack=lamp(.71,0xbde5ff)
  const beacon=glow(body,0,-5.2,0,.019,0xff642a)
  beacon.material.sizeAttenuation=false
  k.finish()
  const inverse=new T.Quaternion(),aim=V(),angles=new T.Euler(0,0,0,'YXZ')
  body.animate=(seconds,direction,tx=0,rx=0)=>{
    body.getWorldQuaternion(inverse).invert()
    aim.copy(direction).applyQuaternion(inverse)
    angles.y=Math.atan2(-aim.x,-aim.z)
    angles.x=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))
    pivot.quaternion.setFromEuler(angles)
    transmit(tx)
    ack(rx)
    beacon.material.opacity=.18+.91*(.5+.5*Math.cos(seconds*TAU/5.7))**4
  }
  body.animate(0,V(.14,.35,-1).normalize())
  return body
}

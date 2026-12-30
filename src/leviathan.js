import * as T from 'three'
import {kit,glow} from './hardware.js'
import {paint} from './canvas.js'
import {finish as metal,contactShadows} from './surfaces.js'

const tau=Math.PI*2
const V=(...xyz)=>new T.Vector3(...xyz)
const P=(a,r,z,d=0)=>[r*Math.cos(a)-d*Math.sin(a),r*Math.sin(a)+d*Math.cos(a),z]
const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false})
const smooth=T.MathUtils.smoothstep

// Full-size ceramic panels. The seams, labels and wear are attached to the
// panel's UVs so that service hardware remains fixed even when the doors move.
export function cladding(){
  const tex=paint(768,(ctx,n)=>{
    let seed=1741
    const rand=()=>((seed=seed*16807%2147483647)/2147483647)
    const pixels=ctx.createImageData(n,n)
    for(let j=0;j<pixels.data.length;j+=4){
      const tone=202+46*rand()
      pixels.data.set([tone,tone,tone,255],j)
    }
    ctx.putImageData(pixels,0,0)
    for(let i=0;i<2900;i++){
      ctx.fillStyle='rgba(34,34,31,'+.12*rand()+')'
      ctx.fillRect(n*rand(),n*rand(),1+4*rand(),45*rand())
    }
    function cover(x,y,w,h){
      ctx.fillStyle='rgba(60,61,62,'+.125*rand()+')'
      ctx.fillRect(x,y,w,h)
      ctx.strokeStyle='#3b3b38'
      ctx.lineWidth=3
      ctx.strokeRect(x,y,w,h)
      ctx.strokeStyle='#fff'
      ctx.lineWidth=2
      ctx.strokeRect(x+3,y+3,w-6,h-6)
      ctx.fillStyle='#2b2b2a'
      for(let j=18;j<w;j+=66)for(const k of [10,h-14])ctx.fillRect(x+j,y+k,4,4)
    }
    for(const x of [0,384]){
      cover(x,0,384,320)
      cover(x,320,384,448)
    }
    cover(430,356,230,274)
    ctx.fillStyle='#474947'
    for(let i=0;i<6;i++)ctx.fillRect(453,398+i*21,154,12)
    ctx.fillRect(71,203,177,19)
    ctx.fillStyle='#893823'
    ctx.fillRect(71,226,140,8)
    for(let j=0;j<19;j++)ctx.fillRect(181+j*6,556,2+rand()*3,35)
  })
  const depth=tex.clone()
  depth.colorSpace=T.NoColorSpace
  return new T.MeshStandardMaterial({color:0xe7e2d4,map:tex,metalness:.28,roughness:.67,
    bumpMap:depth,bumpScale:.019,roughnessMap:depth})
}
export function registration(id='YX-12',name='玄鲸'){
  const map=paint(1024,(c,n)=>{
    c.fillStyle='#2b343a'
    c.fillRect(0,0,n,n)
    c.fillStyle='#c78c50'
    c.fillRect(36,72,177,52)
    c.fillRect(232,72,53,52)
    c.font='bold 74px Arial'
    c.fillText('FARSTAR',625,124)
    c.fillStyle='#efefe6'
    c.font='bold 283px Arial'
    c.fillText(id,93,592)
    c.font='bold 104px Microsoft YaHei, sans-serif'
    c.fillText([...name].join('  '),109,864)
    c.fillRect(93,661,832,14)
    for(let i=0;i<47;i++)c.fillRect(561+i*7,768,1+i%5,91)
  })
  return new T.MeshStandardMaterial({map,metalness:.18,roughness:.51})
}

// Closed shell, specified by a cross-section in (radius,z) clockwise from
// the inner leading edge. The outside flanks retain sharp machined edges.
function section(profile,angle=0,arc=tau,n=48){
  const vertices=[],indices=[],uv=[]
  for(let j=0;j<profile.length;j++){
    const p=profile[j],q=profile[(j+1)%profile.length]
    for(let i=0;i<=n;i++){
      const a=angle+arc*(i/n-.5),k=vertices.length/3
      vertices.push(...P(a,...p),...P(a,...q))
      uv.push(i/n,0,i/n,1)
      if(i)indices.push(k-2,k,k+1,k-2,k+1,k-1)
    }
  }
  if(arc<tau){
    for(const sign of [-1,1]){
      const a=angle+.5*arc*sign,k=vertices.length/3
      for(const point of profile){
        vertices.push(...P(a,...point))
        uv.push(...point)
      }
      for(let j=2;j<profile.length;j++){
        if(sign>0)indices.push(k,k+j,k+j-1)
        else indices.push(k,k+j-1,k+j)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function leviathan(){
  const root=new T.Group()
  root.name='YX-12'
  const {box,cyl,ring,add,line,finish}=kit(root)
  const {nickel,graphite,dark,alloy,silver,foil,glass,shroud,burnt,liner}=metal
  const hull=cladding(),stamp=registration()
  const clay=metal.stripe.clone(), steel=alloy.clone(),copper=burnt.clone()
  clay.color.setHex(0xb54d25)
  steel.color.setHex(0x939c9f)
  steel.metalness=.58
  copper.color.setHex(0xb7784b)
  const ports=[],beacons=[],panels=[]
  const lit=basic(0xf1f7fa),vent=basic(0x141419),reverse=basic(0x0c0e14)
  const coolant=basic(0x1b2429),front=basic(0x151923),rear=front.clone()
  const indicators=Array.from({length:4},()=>basic(0x0d1216))
  const plate=(m,a,r,z,depth,width,length,side=0,b=0)=>
    box(m,...P(a,r,z,side),depth,width,length,b,0,0,a)
  const drum=(m,r,z,l,r0=r,n=36)=>cyl(m,0,0,z,r,l,r0,n)
  const hoop=(m,r,z,d,n=56)=>ring(m,0,0,z,r,d,n)
  const band=(m,r,z,dr,len,n=52)=>add(m,section([[r,z-len/2],[r+dr,z-len/2],[r+dr,z+len/2],[r,z+len/2]],0,tau,n))
  const jacket=(m,a,arc,r,z,dr,len,ch=.1)=>{
    const lo=z-len*.5,hi=z+len*.5
    add(m,section([[r,lo],[r+dr-ch,lo],[r+dr,lo+ch],[r+dr,hi-ch],[r+dr-ch,hi],[r,hi]],a,arc,6))
  }
  // Stepped Whipple bumper on the bow, central docking flange, recessed
  // optical sensors and a redundant high-gain aerial looking past the bow.
  drum(graphite,2.24,-25.91,1.28,1.41)
  drum(steel,1.36,-26.55,.69,1.15)
  hoop(nickel,1.11,-26.914,.077,40)
  drum(dark,1.017,-26.91,.071)
  hoop(alloy,.738,-26.954,.036,36)
  drum(glass,.36,-26.967,.061)
  drum(steel,3.62,-24.69,1.33,2.14)
  drum(graphite,4.68,-23.39,1.46,3.61)
  drum(alloy,4.48,-21.83,1.84,4.72)
  for(let i=0;i<16;i++){
    const a=i*tau/16
    plate(i%4?burnt:lit,a,1.38,-26.52,.149,.265,.39)
    add(i%4===3?steel:hull,section([[1.99,-25.17],[2.14,-25.39],[3.68,-24.08],[3.58,-23.9]],a,.378,4))
    add(i%4===3?graphite:glass,section([[3.63,-23.94],[3.78,-24.03],[4.56,-22.991],[4.42,-22.888]],a,.304,4))
    jacket(i%4?steel:clay,a,.364,4.591,-22.53,.22,.58,.06)
    plate(i%4?nickel:lit,a,4.712,-22.02,.151,.665,.142)
  }
  hoop(graphite,4.732,-21.843,.147)
  hoop(nickel,4.707,-21.564,.063)
  for(const h of [-1,1]){
    const start=[h*1.49,4.24,-21.21],end=[h*1.61,6.01,-20.08]
    line(steel,.139,start,end)
    line(nickel,.051,end,[h*1.794,7.03,-19.35])
    const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),V(.26*h,.81,-.55).normalize())
    add(hull,new T.LatheGeometry([[.04,-.078],[.81,.091],[1.059,.33],[1.033,.384],[.782,.188],[.04,.019]]
      .map(v=>new T.Vector2(...v)),24).applyQuaternion(q),...end)
    const tip=(x,y,z)=>V(x,y,z).applyQuaternion(q).add(V(...end))
    for(let j=0;j<3;j++)line(alloy,.027,tip(.96*Math.cos(tau*j/3),.315,.96*Math.sin(tau*j/3)),tip(0,1.12,0),5)
    line(graphite,.112,tip(0,.94,0),tip(0,1.23,0))
  }

  // Eight independent pressure berths straddle a common service trunk.
  // Flexible isolators on each cradle keep pressure lines clear of the
  // surrounding segmented armour. Paired shutters cover the sight tubes.
  drum(shroud,2.94,-15.88,11.287)
  for(const z of [-21.09,-10.49]){
    drum(steel,4.748,z,.715)
    hoop(nickel,4.76,z,.105)
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8,b=a+tau/16
    const p=(r,z,d=0)=>P(a,r,z,d)
    cyl(silver,...p(4.122,-15.73),1.09,7.312,1.09,20)
    for(const s of [-1,1]){
      const z=-15.73+s*3.655
      add(i%2===0?foil:silver,new T.SphereGeometry(1.086,18,8),...p(4.122,z))
      cyl(steel,...p(4.122,z),1.126,.212,1.126,20)
      line(nickel,.087,p(4.122,z+.96*s),p(3.722,z+1.41*s))
      line(copper,.072,p(4.17,z+.66*s),p(4.6,z+1.35*s))
    }
    for(const z of [-18.91,-15.732,-12.62])cyl(graphite,...p(4.122,z),1.14,.217,1.14,20)
    line(steel,.158,P(b,4.39,-21.39),P(b,4.39,-10.27))
    for(const s of [-1,1]){
      line(s>0?nickel:copper,.089,P(b,4.76,-21.149,s*.159),P(b,4.76,-10.275,s*.159))
      line(alloy,.109,P(b,4.37,-21.05),P(b,5.63,-18.84,s*.373))
      line(alloy,.109,P(b,4.37,-10.49),P(b,5.63,-12.74,s*.373))
    }
    jacket(i%4===2?steel:hull,a,.707,5.196,-15.964,.472,7.471,.157)
    jacket(i%4===1?clay:hull,a,.677,5.132,-11.587,.462,.916,.09)
    plate(graphite,b,5.433,-15.865,.391,.38,6.286)
    for(let j=0;j<8;j++)plate(alloy,b,5.652,-18.57+j*.761,.079,.406,.171)
    plate(i%2===0?steel:graphite,a,5.632,-15.734,.37,2.609,5.851,0,.093)
    if(i%2===0){
      const g=new T.PlaneGeometry(5.52,2.345).rotateY(Math.PI/2).rotateZ(a)
      add(stamp,g,...p(5.828,-15.732))
      plate(clay,a,5.818,-12.749,.064,2.384,.25)
    }else{
      plate(dark,a,5.844,-15.673,.08,2.418,5.519)
      for(let j=-1;j<=1;j++){
        plate(glass,a,5.906,-15.672,.067,.43,4.783,.664*j)
        plate(coolant,a,5.954,-15.672,.034,.124,4.672,.664*j)
      }
      for(const s of [-1,1]){
        plate(nickel,a,5.978,-15.672,.126,.118,6.012,1.236*s)
        const m=new T.Mesh(new T.BoxGeometry(.164,1.144,5.247),hull)
        m.castShadow=m.receiveShadow=true
        m.rotation.z=a
        panels.push({m,a,s})
      }
      for(let j=0;j<4;j++)plate(indicators[j],a,5.977,-18.543,.093,.435,.198,(j-1.5)*.514)
    }
  }

  // Propellant racks in an open load path. The central backbone carries
  // thrust through the tanks. The external spars are outside their blankets.
  drum(graphite,1.897,-1.17,18.145,1.897,12)
  for(const z of [-9.3,-2.17,5.161])drum(steel,2.394,z,.812,2.394,12)
  for(let i=0;i<6;i++){
    const a=tau*i/6,b=a+tau/12
    const p=(r,z,d=0)=>P(a,r,z,d)
    cyl(i%2?metal.wrap:shroud,...p(3.608,-2.19),1.611,10.659,1.611,24)
    for(const s of [-1,1]){
      const z=-2.19+s*5.329
      add(i%2?silver:foil,new T.SphereGeometry(1.612,20,10),...p(3.608,z))
      cyl(steel,...p(3.608,z),1.677,.192,1.677,24)
      line(nickel,.162,p(3.604,z+s*1.39),p(3.601,z+s*2.617))
      line(copper,.075,p(4.713,z+s*1.087),p(4.76,z+s*2.619))
      line(alloy,.156,P(b,5.345,z+s*2.203),P(b,5.344,z-s*1.15,s*1.784))
    }
    for(const z of [-6.72,-1.956,2.34])cyl(i%2?steel:burnt,...p(3.608,z),1.679,.309,1.679,22)
    line(steel,.266,P(b,5.114,-10.689),P(b,5.114,6.194))
    for(const s of [-1,1]){
      line(s>0?copper:nickel,.092,P(b,5.429,-10.628,s*.143),P(b,5.429,6.084,s*.143))
      line(burnt,.115,P(b,5.145,-7.428),P(b,5.145,-2.695,1.975*s))
      line(alloy,.111,P(b,5.101,3.346),P(b,5.145,-2.695,1.975*s))
    }
    plate(steel,b,5.396,-2.277,.678,1.124,3.486)
    for(const s of [-1,1])plate(hull,b,5.755,-2.277+s*.879,.151,1.341,1.64)
    for(let j=0;j<6;j++)plate(nickel,b,5.713,-6.712+1.689*j,.211,.941,.19)
  }

  // V-paired graphite radiators. Their heat pipes run to the aft pump deck,
  // keeping the radiating faces exposed to deep space on both sides.
  for(const s of [-1,1])for(const h of [-1,1]){
    const a=tau*.25*s+h*.555
    const p=(r,z,d=0)=>P(a,r,z,d)
    line(graphite,.174,p(5.266,-9.929),p(9.94,-6.659))
    line(steel,.159,p(5.48,6.88),p(9.943,4.313))
    line(nickel,.136,p(5.32,-2.65),p(9.78,-2.88))
    for(const r of [5.727,9.916])line(steel,.167,p(r,-6.78),p(r,4.47))
    for(const side of [-1,1]){
      line(copper,.098,p(5.629,-8.191,.281*side),p(5.629,5.815,.281*side))
      line(nickel,.074,p(5.629,-8.191,.281*side),p(5.008,-9.998,.281*side))
    }
    for(let j=0;j<7;j++){
      const z=-5.923+1.579*j
      plate(dark,a,7.819,z,4.018,.169,1.51)
      for(const side of [-1,1]){
        plate(graphite,a,7.792,z,3.946,.081,1.322,side*.093)
        plate(burnt,a,7.813,z+.657,4.16,.065,.051,side*.15)
        for(let k=-2;k<=2;k++)plate(steel,a,7.828+k*.774,z,.034,.032,1.357,.147*side)
      }
      plate(j===0||j===6?clay:alloy,a,10.008,z,.167,.368,1.391)
    }
  }

  // Directional field couplers: two separate windings inside a segmented
  // armature, joined by massive axial pressure ties around the power core.
  drum(shroud,4.145,11.84,13.691)
  drum(silver,4.45,9.161,4.222)
  for(const s of [-1,1]){
    const z=10.183+3.603*s
    drum(steel,5.557,z,1.88)
    band(graphite,5.456,z,2.166,1.842)
    for(const h of [-1,1]){
      hoop(nickel,5.83,z+.938*h,.117)
      hoop(burnt,6.553,z+.979*h,.181)
      hoop(s<0?front:rear,6.958,z+1.012*h,.169,80)
      hoop(steel,7.454,z+.992*h,.16)
    }
    for(const h of [-1,1])hoop(copper,7.742,z+h*.274,.173,76)
    for(let j=0;j<18;j++){
      const a=j*tau/18,b=a+tau/36
      const m=(j+1)%3===0?steel:(j%6===0?clay:hull)
      jacket(m,a,.292,7.783,z,.856,2.936,.184)
      jacket(graphite,a,.225,8.545,z,.191,1.643,.083)
      for(let k=-1;k<=1;k++)plate(k?alloy:s<0?front:rear,a,8.767,z+k*.444,.053,1.666,.116)
      plate(j%3?alloy:burnt,b,7.905,z,.721,.196,2.841)
      for(const h of [-1,1]){
        plate(steel,b,6.721,z+1.116*h,2.589,.221,.339)
        plate(j%3?nickel:lit,b,7.747,z+1.308*h,.352,.217,.071)
      }
    }
  }
  for(let j=0;j<9;j++){
    const a=(j+.25)*tau/9
    plate(graphite,a,6.926,10.183,1.892,1.424,4.936)
    plate(steel,a,7.938,10.183,.268,1.562,3.972)
    plate(hull,a,8.112,10.183,.196,1.116,2.66)
    for(const s of [-1,1]){
      line(copper,.134,P(a,7.32,7.328,s*1.017),P(a,7.32,13.048,s*1.017))
      line(alloy,.227,P(a,6.385,7.913,s*.491),P(a,4.293,11.571,s*.54))
    }
  }
  // Engine thrust deck and triangular gimbal cluster. All three bells are
  // hollow to the injector face. The field couplers have no rocket exhaust.
  drum(steel,5.926,16.218,2.917,5.921)
  for(const z of [14.991,16.343,17.433])hoop(graphite,5.953,z,.143)
  for(let i=0;i<15;i++){
    const a=i*tau/15
    jacket(i%5===0?clay:hull,a,.386,5.919,16.423,.391,1.736)
    plate(graphite,a,6.316,16.483,.112,1.723,.98)
    for(let j=-2;j<=2;j++)plate(steel,a,6.421,16.524+j*.172,.129,1.721,.074)
  }
  drum(graphite,1.476,18.802,2.799)
  drum(steel,1.438,20.334,.272)
  hoop(nickel,1.132,20.553,.079,28)
  for(let i=0;i<3;i++){
    const a=tau*(i/3-.25),cc=P(a,3.595,0)
    const [x,y]=cc
    const pt=(b,r,z)=>[x+Math.cos(b)*r,y+Math.sin(b)*r,z]
    cyl(steel,x,y,18.812,2.261,2.927,2.537)
    cyl(graphite,x,y,20.655,1.457,2.27,2.258)
    cyl(burnt,x,y,21.744,1.053,1.814,1.428)
    cyl(vent,x,y,22.713,1.036,.172)
    for(const z of [18.23,18.74,19.386])ring(nickel,x,y,z,2.391,.112,36)
    const bell=[[1.002,22.753],[1.154,22.773],[1.915,23.97],[2.472,25.387],[2.851,26.912],
      [2.718,26.918],[2.334,25.427],[1.771,24.02]]
    add(graphite,section(bell),x,y)
    add(liner,new T.LatheGeometry([[.989,22.773],[1.742,24.019],[2.297,25.416],[2.683,26.917]]
      .map(v=>new T.Vector2(...v)),52).rotateX(Math.PI/2),x,y)
    for(let k=0;k<16;k++){
      const b=tau*k/16
      const p=(r,z)=>pt(b,r,z)
      if(k%2===0){
        cyl(k%4===0?silver:burnt,...p(2.073,20.811),.383,1.496,.463,10)
        line(k%4===0?copper:alloy,.15,p(2.078,21.533),p(1.049,22.428))
      }
      for(let l=1;l<4;l++)line(k%4===0?alloy:burnt,.06,p(...bell[l]),p(...bell[l+1]),5)
    }
    for(const [r,z] of [[1.262,22.982],[1.997,24.122],[2.496,25.386],[2.84,26.719],[2.823,26.876]])
      ring(z>26.8?nickel:steel,x,y,z,r,.096,44)
    ports.push({p:V(x,y,26.985),n:V(0,0,1),type:'main',r:2.596,length:28})
    for(const side of [-1,1]){
      const b=a+.58*side
      line(alloy,.247,P(b,5.293,17.273),pt(b,2.255,19.29))
      const c=a+tau/6+side*.247
      line(steel,.238,P(c,5.383,17.513),P(a+tau/6,4.711,21.271))
    }
    cyl(foil,...P(a+tau/6,4.699,19.5),.672,2.427,.67,16)
    cyl(graphite,...P(a+tau/6,4.699,21.183),.573,1.064,.78,16)
  }

  // Four braking nozzles sit outside the bow silhouette. The attitude
  // blocks form couples on the fore and aft bulkheads and on the outer rim.
  for(let i=0;i<4;i++){
    const a=i*tau/4+tau/8
    const p=(r,z,d=0)=>P(a,r,z,d)
    // Keep the expansion cone clear of both the shutters and forward RCS.
    const brakeRadius=8.471
    plate(steel,a,6.323,-11.091,4.644,1.557,1.913)
    plate(shroud,a,brakeRadius,-12.534,1.716,1.821,3.378,0,.133)
    plate(hull,a,9.294,-12.173,.336,1.886,3.948)
    cyl(nickel,...p(brakeRadius,-14.369),.758,1.085,.67,24)
    const profile=[[.417,-14.888],[.971,-16.724],[1.079,-16.724],[.603,-14.87]]
    add(graphite,section(profile,0,tau,24),...p(brakeRadius,0))
    ring(alloy,...p(brakeRadius,-16.744),1.047,.079,28)
    cyl(reverse,...p(brakeRadius,-14.963),.458,.15,.458,16)
    ports.push({p:V(...p(brakeRadius,-16.789)),n:V(0,0,-1),r:.984,length:13,type:'retro'})
    for(const h of [-1,1]){
      line(burnt,.172,p(4.813,-20.843,.173*h),p(7.853,-13.563,.732*h))
      line(steel,.154,p(8.29,-11.467,.744*h),p(5.153,-8.764,1.442*h))
      line(nickel,.09,p(9.38,-12.883,.769*h),p(6.632,-10.444,1.28*h))
    }
    for(const side of [-1,1]){
      const z=side<0?-20.825:16.494
      const base=side<0?5.018:6.779
      plate(steel,a,base,z,1.728,1.967,1.856)
      plate(hull,a,base+.42,z,1.063,1.734,1.639,0,.09)
      for(const k of [-1,0,1]){
        const axis=k===0?V(...P(a,1,0)):V(...P(a,0,0,k))
        const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),axis)
        const tip=V(...p(base+.557,z,0)).addScaledVector(axis,k===0?.71:1.229)
        line(graphite,.291,tip.clone().addScaledVector(axis,-.562),tip,12)
        add(nickel,new T.TorusGeometry(.271,.038,5,12).applyQuaternion(q),...tip)
        tip.addScaledVector(axis,.012)
        add(dark,new T.CircleGeometry(.244,12).applyQuaternion(q),...tip)
        ports.push({p:tip,n:axis,r:.235,length:6.14,type:'rcs'})
      }
    }
    const light=glow(root,...p(8.815,13.848),2.146,i===0?0x97f0e6:i===1?0xff5734:0xffeacf,.8)
    beacons.push(light)
  }
  finish()
  // Occupancy is baked once at 1:4. Restore the exact metre dimensions in
  // object space before rendering. Leave the moving pressure covers separate.
  for(const child of root.children)if(child.isMesh){
    child.geometry.scale(.25,.25,.25)
    child.scale.setScalar(4)
    if(child.material.isMeshStandardMaterial)child.material=child.material.clone()
  }
  contactShadows(root)
  for(const {m} of panels)root.add(m)
  const fire=exhaust(root,ports)
  const ringGlow=fieldLight(root)
  const spill=new T.PointLight(0xf4d1a8,0,20)
  root.add(spill)
  const charcoal=new T.Color(0x0b0e12),hot=new T.Color(0xfff4ce)
  const amber=new T.Color(0xff9138),blue=new T.Color(0xbfe9ff)
  const axis=V()
  root.animate=(t,burn=axis,torque=axis,cruise=false,preparing=false,progress=0)=>{
    const ready=cruise?1:preparing?T.MathUtils.clamp(progress,0,1):0
    // Match the pressure sequence: closed at 20 s, filling to 70 s, then
    // circulation and field equalisation at 100–120 s.
    const pump=smooth(ready,20/120,70/120)
    for(let i=0;i<panels.length;i++){
      const {m,a,s}=panels[i]
      const start=Math.floor(i/2)*.022
      const seal=smooth(ready,start,start+.1)
      m.position.set(...P(a,6.093+(1-seal)*.137,-15.676,s*(1.721-seal*1.136)))
    }
    for(let i=0;i<4;i++){
      const level=smooth(ready,(20+i*12.5)/120,(32.5+i*12.5)/120)
      indicators[i].color.copy(charcoal).lerp(blue,.056+.877*level)
    }
    const power=cruise?Math.min(1,burn.length()/2.6):0
    const charge=smooth(ready,100/120,1)
    const alpha=cruise?.19:preparing?(.086+.502*charge)*(.77+.23*Math.cos(t*4)):0
    const bow=alpha+power*(burn.z>=0?.78:.22)
    const stern=alpha+power*(burn.z<=0?.78:.22)
    const colour=cruise?blue:amber
    front.color.copy(charcoal).lerp(colour,bow)
    rear.color.copy(charcoal).lerp(colour,stern)
    ringGlow(bow,stern,cruise)
    coolant.color.copy(charcoal).lerp(blue,.06+.87*pump)
    const firing=cruise?0:Math.sqrt(T.MathUtils.clamp(-burn.z,0,1))
    const braking=cruise?0:Math.sqrt(T.MathUtils.clamp(burn.z/.715,0,1))
    vent.color.copy(charcoal).lerp(hot,firing)
    reverse.color.copy(charcoal).lerp(hot,braking)
    const energized=cruise||preparing
    spill.color.copy(energized?colour:hot)
    spill.position.z=energized?10.183+(stern-bow)*4.93:firing>braking?26.96:-16.81
    spill.intensity=energized?61*(bow+stern):211*firing+98*braking
    for(const lamp of beacons)lamp.material.opacity=.142+.858*Math.pow(Math.max(0,Math.cos(t*3.87)),34)
    fire(t,burn,torque,cruise)
  }
  root.animate(0)
  return root
}

// Local optical scatter attached to the winding edges. The additive footprint
// is attenuated towards tangency where many samples overlap on the sensor.
function fieldLight(root){
  const quad=new T.PlaneGeometry(2,2),geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',quad.attributes.position)
  geo.setIndex(quad.index)
  const points=[]
  for(const side of [-1,1])for(const face of [-1,1])for(let i=0;i<144;i++){
    const a=tau*i/144
    points.push(6.963*Math.cos(a),6.963*Math.sin(a),10.183+3.603*side+1.163*face,side)
  }
  geo.setAttribute('sampleArc',new T.InstancedBufferAttribute(new Float32Array(points),4))
  geo.instanceCount=points.length/4
  const tint=V(),gain=new T.Vector2()
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{lightTint:{value:tint},gain:{value:gain}},toneMapped:false,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform vec2 gain;
      attribute vec4 sampleArc;
      varying vec2 uvHalo;
      varying float strength;
      void main(){
        vec4 eye=modelViewMatrix*vec4(sampleArc.xyz,1.);
        vec3 axis=normalize(mat3(modelViewMatrix)*vec3(-sampleArc.y,sampleArc.x,0.));
        strength=(sampleArc.w>0.?gain.y:gain.x)*(.12+.88*length(cross(axis,normalize(eye.xyz))));
        uvHalo=position.xy;
        eye.xy+=uvHalo*2.194;
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 uvHalo;
      varying float strength;
      uniform vec3 lightTint;
      void main(){
        #include <logdepthbuf_fragment>
        float r2=dot(uvHalo,uvHalo);
        gl_FragColor=vec4(lightTint*strength*(.52*exp(-39.*r2)+.067*exp(-5.*r2)),1.);
      }`
  }))
  mesh.frustumCulled=false
  root.add(mesh)
  return (fore,aft,active)=>{
    gain.set(fore,aft)
    if(active)tint.set(.29,.619,1)
    else tint.set(1,.383,.12)
    mesh.visible=fore+aft>.007
  }
}

// Transverse slices of the expanding, optically thin gas. The field drive is
// force-coupled instead, and only the reaction control system expels gas.
export function exhaust(root,ports){
  const geo=new T.InstancedBufferGeometry(),points=[],indices=[]
  for(let j=0;j<26;j++){
    const z=(j/25)**1.31,k=4*j
    points.push(-1,-1,z,1,-1,z,1,1,z,-1,1,z)
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  const buffer=()=>new T.InstancedBufferAttribute(new Float32Array(ports.length*4),4).setUsage(T.DynamicDrawUsage)
  const source=buffer(),flow=buffer()
  geo.setAttribute('source',source)
  geo.setAttribute('flow',flow)
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 source,flow;
      varying vec2 xy;
      varying vec3 intensity;
      void main(){
        vec4 eye=modelViewMatrix*vec4(source.xyz+position.z*flow.xyz,1.);
        vec3 ray=normalize(mat3(modelViewMatrix)*flow.xyz);
        float f=flow.w*(.135+.865*length(cross(normalize(eye.xyz),ray)));
        intensity=mix(vec3(1.,.886,.68),vec3(.337,.642,1.),smoothstep(.03,.317,position.z))
          *f*pow(1.-position.z,2.33)/(1.+position.z*3.)*smoothstep(.7,6.,-eye.z);
        xy=position.xy;
        eye.xy+=xy*(1.641*source.w+.242*position.z*length(flow.xyz));
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 xy;
      varying vec3 intensity;
      void main(){
        #include <logdepthbuf_fragment>
        float d=dot(xy,xy);
        gl_FragColor=vec4(intensity*(exp(-6.7*d)+.12*exp(-3.59*d)),1.);
      }`
  }))
  mesh.visible=false
  mesh.frustumCulled=false
  root.add(mesh)
  const impulse=V()
  return (t,burn,torque,cruise)=>{
    let used=0
    for(const {p,n,r,length,type} of ports){
      let power=cruise?0:-n.dot(burn)
      if(type==='rcs'){
        impulse.crossVectors(n,p)
        power=power/.274+(impulse.x*torque.x+impulse.y*torque.y)/Math.max(1,Math.abs(p.z))+impulse.z*torque.z/Math.max(7,Math.hypot(p.x,p.y))
      }else if(type==='retro')power/=.711
      if(power<=.004)continue
      const hot=Math.min(1.235,Math.sqrt(power))
      const range=length*(.27+.73*hot)
      source.setXYZW(used,p.x,p.y,p.z,r)
      const flux=type==='main'?.323:.632
      flow.setXYZW(used,n.x*range,n.y*range,n.z*range,hot*(flux+.02*Math.cos(58*t+p.x*4+p.y)))
      used++
    }
    geo.instanceCount=used
    mesh.visible=used>0
    if(used)source.needsUpdate=flow.needsUpdate=true
  }
}

import {Vector3,Matrix3} from 'three'

// Equatorial and polar radii (km), mass parameter (km³/s²) and sidereal days.
// JPL physical parameters and DE440 system GM. The orbital altitudes, satellite
// missions, lighting epochs and longitudes are authored observation scenarios.
const V=(...p)=>new Vector3(...p)
// Gates are built once in the original 114 m-radius mesh coordinates.
// Only the hardware scale changes. Keep survey positions and exits fixed.
export const portalRadius=114,gateFactor=3.8
export const gateDiameter=w=>2*portalRadius*w.scale
const definitions=[
  ['mercury','水星',2440.53,2438.3,22031.868551,58.6462,.387,2280, .82,0xb6aaa0,
    [ .67,.39,.63], [ .08,.99,.04], [ .69,.53,.18], [.657,.464],[-.55,-.31,-1],
    '烛照','ME-01','太阳风与地表光谱','多层陶瓷隔热屏，短翼太阳能阵列','陨坑群在低角度日照下形成清晰的明暗边界。',17,26],
  ['venus','金星',6051.8,6051.8,324858.592,-243.018,.723,2890, .93,0xffdd9c,
    [-.21,.64,.744],[-.22,1,.08],[-.85,.52,.28], [.534,.557],[.005,-.31,-1],
    'Vento','VE-02','云层测风与雷达测绘','偏置抛物面天线，侧视合成孔径雷达','连续的高空云带覆盖了岩石表面。雷达回波仍能穿透云层。',25,30,'云帆'],
  ['earth','地球',6371,6371,398600.4418,.99726968,1,420, 1,0x83b7ea,
    [.245,.962,.039],[0,1,0],[-1.161,.046,-1],[.5,.5],[0,-.5,-1],
    '望舒','EO-03','海洋观测与交会测距','双翼电源阵列，折叠式平面雷达','海面回波和空间站测距信号均已锁定。',24,30],
  ['mars','火星',3396.19,3376.2,42828.375816,1.02595676,1.524,1840, .89,0xdb926c,
    [.46,.61,.655],[.29,.95,-.03],[-.72,.32,.52],[.306,.44],[-.53,-.22,-1],
    'Cima','MA-04','峡谷立体成像','双扇形电池翼，长焦测绘相机','沿峡谷走向的细长阴影可用于反演坡度。',21,28,'丹霞'],
  ['jupiter','木星',71492,66854,126712764.1,.41354,5.203,28600, 1.36,0xf0bd94,
    [.34,.62,.709],[.16,.98,.05],[.76,.26,.22],[.364,.388],[-.61,-.12,-1],
    '听雷','JO-05','磁层与微波探测','三臂长翼阵列，屏蔽舱和磁强计长杆','微波通道沿纬向依次扫过多条云带。磁强计读数已同步。',45,51],
  ['saturn','土星',60268,54364,37940584.8418,.44401,9.537,86400, 1.27,0xe8cda0,
    [.50,.15,.853],[-.22,.94,.22],[-.5073,-.0124,.8617],[.57,.446],[-.56,-.18,-1],
    '牧环','SO-06','星掩与环系探测','深空高增益天线，放射性同位素电源','掩星曲线记录了主环之间的低密度区域。',25,32],
  ['uranus','天王星',25559,24973,5794556.4,-.71833,19.19,8520, 1.09,0x9acecd,
    [.79,.04,.612],[.97,.15,.25],[.174,.84,.54],[.5,.629],[-.49,-.12,-1],
    'Meru','UO-07','倾斜磁场梯度测量','双端桁架磁强计，分离式同位素电源','长基线两端的磁场矢量存在稳定偏差。',38,42,'衡极'],
  ['neptune','海王星',24764,24341,6836527.10058,.67125,30.07,7790, 1.16,0x7babcb,
    [-.10,.64,.761],[.25,.94,.15],[-.83,.57,.25],[.552,.403],[.067,-.18,-1],
    'Nami','NO-08','低温红外与风场成像','分片反射镜，多层遮光帆和同位素电源','高空亮云在暗色涡旋边缘形成断续的条带。',22,28,'沧溟']
]
export const worlds={}
for(const [index,row] of definitions.entries()){
  const [id,name,eq,polar,gm,day,au,height,scale,tint,above,north,source,uv,aim,
    satellite,code,task,hardware,record,span,standoff,satelliteAlias]=row
  const up=V(...above).normalize(),sun=V(...source).normalize()
  const distance=(eq+height)*1000,mu=gm*1e9
  const rate=Math.sqrt(mu/distance**3)
  const radial=up.clone().multiplyScalar(distance)
  const axis=V().crossVectors(up,V(0,0,-1)).normalize()
  const omega=axis.clone().multiplyScalar(rate)
  // Set the camera's sub-observer meridian by placing a landmark at a
  // chosen direction on the visible hemisphere. Thereafter the frame rotates.
  const look=V(...aim).normalize(),eye=up.clone().multiplyScalar(distance/(eq*1000))
  const b=look.dot(eye)
  const anchor=eye.clone().addScaledVector(look,-b-Math.sqrt(Math.max(0,b*b-eye.lengthSq()+1))).normalize()
  const lat=(uv[1]-.5)*Math.PI
  let pole=V(...north).projectOnPlane(anchor).normalize().multiplyScalar(Math.cos(lat)).addScaledVector(anchor,Math.sin(lat))
  if(id==='saturn')pole=V(...north).normalize()
  const maxLatitude=[.03,2.6,23.4,25.2,3.1,26.7,82.2,28.3][index]*Math.PI/180
  // Near the northern solstice, Io's umbra can cross the southern belts.
  const incidence=id==='jupiter'?.052:Math.max(-maxLatitude,Math.min(maxLatitude,Math.asin(sun.dot(pole))))
  if(id!=='earth')sun.projectOnPlane(pole).setLength(Math.cos(incidence)).addScaledVector(pole,Math.sin(incidence))
  const x=anchor.clone().projectOnPlane(pole).normalize()
  const z=V().crossVectors(x,pole)
  const frame=new Matrix3().set(...x,...pole,...z)
  const start=height>10000?660:495
  const gate=V(0,0,start+335*scale)
  const exit=V(0,0,start)
  const site=id==='earth'?V(311,56,1046):V()
  worlds[id]={id,index:index+1,name,eq,polar,day,au,height,scale:scale*gateFactor,tint,sun,up,rate,radial,axis,omega,frame,mu,
    longitude:uv[0]-.5,satellite,satelliteAlias,code,task,hardware,record,span,standoff,gate,exit,site,distance}
}
worlds.hole={id:'hole',index:9,name:'黑洞',task:'引力透镜与深空回执',code:'R-17',scale:gateFactor,tint:0xffbc80}
export const routes=Object.values(worlds)
export const planetList=routes.filter(w=>w.id!=='hole')
// A natural satellite gives a distant size reference in each of these fields.
// JPL mean radii, semimajor axes, inclinations. The node and starting phase
// refer to the local scene meridian, not the terrestrial J2000 reference.
const moons={
  mars:   ['Phobos',  11.08,  9375,  1.1,169.2,274],
  jupiter:['Io',    1821.49,421800,  0,    0,   50.6],
  saturn: ['Titan', 2574.76,1221900, .3,  78.6, 70],
  uranus: ['Titania',788.9, 436298,   .1,  29.5, 99],
  neptune:['Triton',1352.6, 354800,157.3, 72,  176]
}
for(const [id,[name,radius,a,i,node,phase]] of Object.entries(moons)){
  const degree=Math.PI/180,w=worlds[id]
  const x=V(1,0,0),y=V(0,1,0)
  const from=x.clone().applyAxisAngle(y,node*degree)
  const along=V(0,0,-1).applyAxisAngle(x,i*degree).applyAxisAngle(y,node*degree)
  const speed=Math.sqrt(w.mu/(a*1000)**3)
  w.moon={name,radius:radius/w.eq,a:a/w.eq,from,along,phase:phase*degree,speed}
}
export function moonPosition(w,time,out=V()){
  const {a,from,along,phase,speed}=w.moon
  const t=phase+time*speed
  return out.copy(from).multiplyScalar(a*Math.cos(t)).addScaledVector(along,a*Math.sin(t))
}
export const isOuterPort=id=>id!=='sun'&&id!=='earth'&&id!=='hole'
export const orbitSpeed=world=>Math.sqrt(world.mu/world.distance)/1000
export const solarFlux=world=>1361/(world.au**2)
export const sunDirection=(world,time)=>world.sun.clone().applyAxisAngle(world.axis,-world.rate*time)
export const gateScale=id=>worlds[id].scale
export const linkLabel=f=>worlds[f.body].name+'　›　'+worlds[f.destination].name

// Azimuth of the service trunks, radial extension and transverse width
// in a standard 228 m clear-bore frame. Both the mesh and hit test use this.
export const outfitting={
  mercury:[[25,48,71],[65,48,71],[105,48,71],[145,48,71],[270,26,25]],
  venus:[[0,61,48],[24,49,32],[156,49,32],[180,61,48]],
  earth:[],
  mars:[[0,68,27],[90,27,28],[180,68,27],[240,42,24],[300,42,24]],
  jupiter:[[0,71,46],[60,71,46],[120,71,46],[180,71,46],[240,71,46],[300,71,46]],
  saturn:[[15,82,31],[90,41,19],[195,82,31],[270,41,19]],
  uranus:[[48,69,25],[132,69,25],[228,69,25],[312,69,25]],
  neptune:[[10,52,46],[53,27,23],[90,75,22],[127,27,23],[170,52,46],[270,75,22]],
  hole:[]
}
export const braces={jupiter:175,saturn:163}
export function hitsOutrigger(id,p){
  const scale=worlds[id].scale
  if(braces[id]){
    const r=Math.hypot(p.x,p.y)/scale
    if(r>139&&r<braces[id]+4+7/scale&&Math.abs(p.z)<6.2*scale+7)return true
  }
  for(const [deg,length,width] of outfitting[id]){
    const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
    const x=c*p.x+s*p.y,y=c*p.y-s*p.x
    if(x>130*scale&&x<(146+length)*scale+7&&Math.abs(y)<width*.5*scale+8&&Math.abs(p.z)<13*scale+7)return true
  }
  return false
}

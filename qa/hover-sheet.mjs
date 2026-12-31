// Render matching orthographic elevations from the actual flight meshes.
// The amber labels are a proposed use of space, not a playable cutaway.
import {build} from 'esbuild'
import {chromium} from 'playwright'

function draw(){
  const canvas=document.createElement('canvas')
  document.body.append(canvas)
  const g=canvas.getContext('2d')
  const W=canvas.width=2200,H=canvas.height=1240,scale=4.5,ground=1090
  const ink='#e4edf1',faint='#91a7b0',warm='#ffc878',blue='#7dddfa'
  function line(points,tone,width=1,dashes=[]){
    g.beginPath();g.setLineDash(dashes)
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
    g.strokeStyle=tone;g.lineWidth=width;g.stroke()
  }
  function text(x,y,s,size,color=ink,align='left'){
    g.font='500 '+size+'px Consolas, "Microsoft YaHei UI", sans-serif'
    g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y)
  }
  function label(x,y,lx,ly,name,detail,color=warm){
    const k=lx>x?1:-1,side=k>0?'left':'right'
    line([[x,y],[lx-36*k,ly],[lx-12*k,ly]],color+'b0',1.5)
    g.fillStyle=color;g.fillRect(x-4,y-4,8,8)
    text(lx,ly+7,name,23,color,side)
    text(lx,ly+37,detail,19,faint,side)
  }
  g.fillStyle='#0b131b';g.fillRect(0,0,W,H)
  for(let i=65;i<W-40;i+=10*scale)line([[i,194],[i,ground]],'#13212a')
  for(let y=ground;y>=194;y-=10*scale)line([[62,y],[W-62,y]],'#182733')
  line([[1100,120],[1100,ground]],'#334552')
  text(66,68,'FARSTAR   /   月面悬浮停泊',36)
  text(638,66,'同尺度正投影     ·     千帆停机坪',22,faint)
  text(1670,65,'■  反重力通道',22,blue)
  text(1880,65,'■  舱内布局设想',22,warm)
  line([[66,102],[W-66,102]],'#546472')
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(960,960)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.14
  const scene=new T.Scene()
  const key=new T.DirectionalLight(0xffefd9,5.1)
  scene.add(key,new T.HemisphereLight(0xe8f3ff,0x859ebd,1.39))
  const cam=new T.OrthographicCamera(-480/scale,480/scale,480/scale,-480/scale,.1,600)
  for(const [id,cx] of [['tower',530],['halo',1640]]){
    const tower=id==='tower',h=prototypes[id],lock=fieldSites[id]
    const cy=ground-scale*h.hover
    const ship=prototypeShip(id)
    ship.updateMatrixWorld(true)
    // Probe from the sill upwards. The mounting block must penetrate the
    // pressure hull and leave headroom for an astronaut on the centreline.
    const ray=new T.Raycaster()
    const skin=ship.children.filter(n=>n.isMesh&&!n.material.transparent&&!n.material.isShaderMaterial)
    for(const x of [-2.6,0,2.6])for(const dz of [-1.8,0,1.8]){
      ray.set(new T.Vector3(x,lock.top,lock.z+dz),new T.Vector3(0,1,0))
      const hit=ray.intersectObjects(skin,false)[0]
      if(!hit||hit.distance>5.26&&x===0||hit.distance<2.1)throw Error(id+' hatch fit at '+[x,dz])
    }
    const craft=new T.Group()
    craft.position.y=tower?33:0
    craft.add(ship)
    gravityDoor(craft).update({hull:id},null,null)
    scene.add(craft)
    cam.position.set(tower?300:0,0,tower?0:300)
    cam.lookAt(0,0,0)
    key.position.set(.85,1.2,1)
    renderer.render(scene,cam)
    scene.remove(craft)
    text(cx-455,163,h.id+'   '+h.name,32)
    text(cx+458,162,(tower?'右舷侧视    /    总高约 ':'舰尾视图    /    总宽约 ')+Math.round(h.length)+' m',24,ink,'right')
    g.drawImage(renderer.domElement,cx-480,cy-480+craft.position.y*scale)
    const x=cx+(tower?-lock.z:lock.x)*scale,y=cy-lock.top*scale
    const beam=g.createLinearGradient(x-11,0,x+11,0)
    beam.addColorStop(0,'#57caff12');beam.addColorStop(.5,'#53c9ff70');beam.addColorStop(1,'#57caff12')
    g.fillStyle=beam;g.fillRect(x-11,y,22,ground-y)
    line([[x,y],[x,ground]],blue,1.5,[6,5])
    line([[x-12,ground],[x+12,ground]],blue,4)
    line([[x-10,y],[x+10,y]],blue,5)
    const gap=(h.hover-h.keel).toFixed(1)
    const travel='转运约 '+Math.round(h.hover+lock.top)+' m'
    if(tower){
      label(665,477,841,326,'前部指挥舱','接入下层气闸')
      label(529,482,275,361,'纵向交通井','连接上下甲板')
      label(442,653,235,612,'翼根检修层','外翼留作散热')
      label(x,y,814,663,'腹部双开门',travel,blue)
    }else{
      label(1430,580,1334,347,'分段环形舱','沿外环布置生活区')
      label(1640,cy,1920,350,'中轴核心舱','指挥与换乘')
      label(1812,757,1970,548,'加压辐条','通往外环',warm)
      label(x,y,1260,843,'腹部双开门',travel,blue)
    }
    text(cx+455,ground-19,'净空  '+gap+' m',21,blue,'right')
  }
  line([[65,ground],[2134,ground]],'#73909f',2)
  for(let j=0;j<5;j++){
    g.fillStyle=j%2?faint:ink;g.fillRect(66+45*j,1151,45,7)
  }
  text(66,1192,'0',20,faint);text(292,1192,'50 m',20,faint,'right')
  text(365,1178,'天碑上下分层，回环沿中轴与外环分区。',22)
  text(2134,1178,'布局为规划示意，现有漫游范围仍为两层。',21,faint,'right')
}

const output=await build({stdin:{contents:[
  "import * as T from 'three'",
  "import {prototypeShip} from './src/prototype-mesh.js'",
  "import {prototypes} from './src/prototypes.js'",
  "import {fieldSites,gravityDoor} from './src/eva-gravity.js'",
  '('+draw.toString()+')()'
].join(';\n'),resolveDir:process.cwd()},bundle:true,write:false,loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:2240,height:1280},offline:true})
  await page.evaluate(output.outputFiles[0].text)
  await page.locator('canvas').screenshot({path:'qa/hover-sheet.png'})
}finally{await browser.close()}

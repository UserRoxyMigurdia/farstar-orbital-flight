import * as T from 'three'
import {theta,step,sectors,spokeA,spokeB,X,Z} from './halo-layout.js'

// Fixed-function terminals and "you are here" diagrams share a single
// emissive atlas. The two exits and the sector boundaries follow the map.
export const zoneCodes=['OBSERVATION','BIOSPHERE','OPERATIONS','CREW QUARTERS','HYDROPONICS','MEDICAL','COMMONS','ENGINEERING']
export function instruments(k){
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=1024
  const c=canvas.getContext('2d')
  const amber='#ffc575',paper='#d6eee9',ink='#081824',mint='#72dac1',line='#375468'
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function text(v,x,y,h,color=paper){
    c.font='bold '+h+'px Consolas,"Microsoft Yahei",sans-serif'
    c.fillStyle=color;c.fillText(v,x,y)
  }
  function path(points,color,width=2){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.stroke()
  }
  function dot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
  }
  const xy=a=>[166+X*1.81*Math.sin(a),143-Z*1.81*Math.cos(a)]
  function drawZone(n){
    for(let i=0;i<8;i++){
      const a=theta+step*(10*i-.5)
      path(Array.from({length:21},(_,j)=>xy(a+step*(.15+j*.484))),i===n?amber:line,12)
    }
    for(const [p,name] of [[spokeA,'A'],[spokeB,'B']]){
      const end=xy(p.az)
      path([[166,143],end],mint,4)
      dot(...end,10,paper);dot(...end,5,ink)
      text(name,end[0]+(name==='A'?14:-27),end[1]+17,21)
    }
    dot(166,143,7,paper)
    text('HELM',132,170,18)
    text('0'+(n+1),324,115,72,amber)
    text(sectors[n],326,155,27)
    text(zoneCodes[n],326,183,18)
    rect(326,198,154,2,line)
    text('A / B    返舰首',326,224,18,mint)
  }
  const types=['sys','med','bio','pwr']
  for(let tile=0;tile<12;tile++){
    c.save()
    c.translate(tile%4*512,Math.floor(tile/4)*256)
    rect(0,0,512,256,ink)
    for(let i=0;i<20;i++)rect(i*26,40,1,198,'#102737')
    for(let i=0;i<8;i++)rect(18,40+i*26,476,1,'#102737')
    rect(18,14,5,18,amber)
    text(tile<8?'YX-15   /   HABITAT    环舱导览':['SYS   /   PRESSURE','MED   /   SELF TEST','BIO   /   CULTURE','PWR   /   DISTRIBUTION'][tile-8],34,31,19)
    text(tile<8?'ITA   /  15':'ITA   /  TEST',373,30,15,mint)
    rect(18,41,476,2,line)
    if(tile<8)drawZone(tile)
    else if(tile===9){
      for(let i=0;i<3;i++){
        const y=i*56+84
        const trace=Array.from({length:456},(_,x)=>{
          const d=x%113-45
          const pulse=4*Math.exp(-((d+14)**2)/18)-6*Math.exp(-((d+3)**2)/7)+
            23*Math.exp(-(d*d)/5)-11*Math.exp(-((d-5)**2)/9)+6*Math.exp(-((d-23)**2)/49)
          return [27+x,y-(i===0?pulse:i===1?12*Math.sin(x*.024):14*Math.sin(x*.028)**8)]
        })
        path(trace,[mint,paper,amber][i],2.6)
      }
      text('DIAGNOSTIC    /    DEMO',26,238,14)
    }else{
      const labels=tile===8?['LOCK  01','HAB  /  A','HAB  /  B']:tile===10?['ROOTS','FLOW','LIGHT']:['MAIN','BUS  A','BUS  B']
      for(let i=0;i<3;i++){
        const x=100+i*156,a=tile===11?amber:mint
        for(let j=0;j<34;j++){
          const t=j*.144+2.33
          path([[x+47*Math.cos(t),133+47*Math.sin(t)],[x+57*Math.cos(t),133+57*Math.sin(t)]],j<28-i*3?a:line,4)
        }
        text('0'+(i+1),79+i*156,143,34)
        text(labels[i],x-41,218,18,paper)
        if(i)path([[x-94,134],[x-62,134]],line,3)
      }
    }
    c.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({vertexColors:true,map,toneMapped:false})
  k.display=(m,x,y,z,w,h,type='sys')=>{
    const tile=typeof type==='number'?type:types.indexOf(type)+8
    k.panel(m,x,y,z,w,h,mat,{x:tile%4*.25+.001,y:.75-Math.floor(tile/4)*.25+.002,w:.248,h:.246})
  }
}

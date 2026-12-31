import {planetList} from './system.js'
import {AU,planetState,shipState,sunWorld} from './solar.js'

// Distances and closing rates use the full three-dimensional inertial states.
// Only the plot projects onto the ecliptic and compresses radius.
export function courseFacts(f,w){
  const ship=shipState(f),planet=planetState(w.id,f.orbitTime)
  const sight=planet.p.sub(ship.p),range=sight.length()
  const closing=ship.v.sub(planet.v).dot(sight.normalize())/1000
  const distance=range<.01*AU?Math.round(range/1000).toLocaleString('en-US')+' km':(range/AU).toFixed(3)+' AU'
  const speed=Math.abs(closing)<.005?0:closing
  return [[w===sunWorld?'距日心':'距行星中心',distance],['接近速度',(speed>0?'+':'')+speed.toFixed(Math.abs(speed)<1000?2:0)+' km/s'],
    w===sunWorld?['太阳半径',w.eq.toLocaleString('en-US')+' km']:['行星距日',w.au.toFixed(3)+' AU']]
}

const tau=2*Math.PI
export function solarChart(canvas,f,select,portrait){
  const g=canvas.getContext('2d')
  let selected,center,points=[]
  function draw(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!selected||!width||!height)return
    const dpi=Math.min(devicePixelRatio,2)
    canvas.width=width*dpi
    canvas.height=height*dpi
    g.scale(dpi,dpi)
    const ox=width*.55,oy=height*.5,radius=Math.min(height*.46,width*.41)
    const ship=shipState(f).p
    const max=Math.max(31,Math.hypot(ship.x,ship.z)/AU)
    const scale=radius/Math.log1p(max/.18)
    function project(p){
      const r=Math.hypot(p.x,p.z),k=r?scale*Math.log1p(r/(.18*AU))/r:0
      return {x:ox+p.x*k,y:oy+p.z*k}
    }
    function line(x,y,X,Y,color){
      g.strokeStyle=color
      g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
    }
    function dot(x,y,r,color){
      g.fillStyle=color
      g.beginPath();g.arc(x,y,r,0,tau);g.fill()
    }
    const own=project(ship)
    points=planetList.map(w=>({w,...project(planetState(w.id,f.orbitTime).p)}))
    center={x:ox,y:oy}
    const target=selected===sunWorld?center:points.find(p=>p.w===selected)
    const accent='#f2cc91',ink='#e7eef1'
    const fill=g.createRadialGradient(ox,oy,0,ox,oy,width*.57)
    fill.addColorStop(0,'#12212c')
    fill.addColorStop(1,'#04080c')
    g.fillStyle=fill;g.fillRect(0,0,width,height)
    line(width*.04,oy,width*.96,oy,'#99bada25')
    line(ox,0,ox,height,'#99bada25')
    // Sample each inclined circular orbit using the same model as the simulation.
    for(const w of planetList){
      const period=tau*Math.sqrt((w.au*AU)**3/sunWorld.mu)
      g.strokeStyle=w===selected?'#efca9678':'#a4bfd937'
      g.beginPath()
      for(let i=0;i<128;i++){
        const p=project(planetState(w.id,i*period/128).p)
        g.lineTo(p.x,p.y)
      }
      g.closePath();g.stroke()
    }
    g.setLineDash([4,4])
    line(own.x,own.y,target.x,target.y,'#efd19db8')
    g.setLineDash([])
    dot(ox,oy,8,'#f9be6a20');dot(ox,oy,3.6,'#ffe0a6')
    for(const {x,y,w} of points){
      const image=portrait?.(w)
      if(image){
        const size=(w.index===6?44:w.index>=5?33:25)*(height<220?.75:1)
        g.drawImage(image,x-size/2,y-size*.285,size,size*.57)
      }else{
        dot(x,y,5,'#050a0e')
        dot(x,y,3.3,'#'+w.tint.toString(16).padStart(6,'0'))
      }
    }
    g.strokeStyle=accent
    g.beginPath();g.arc(target.x,target.y,11,0,tau);g.stroke()
    function diamond(x,y,r){
      g.strokeStyle=ink
      g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y)
      g.closePath();g.stroke()
    }
    diamond(own.x,own.y,13)
    const compact=width<430||height<180
    const font=compact?11:13
    g.font=font+'px "Microsoft YaHei UI",sans-serif'
    g.textBaseline='middle';g.textAlign='center'
    // Place planet names away from other bodies, including close conjunctions.
    const occupied=[...points,own,center]
    for(const point of points){
      const {x,y,w}=point
      for(let i=0;i<40;i++){
        const a=(i%8)*tau/8,r=Math.floor(i/8)
        point.lx=x+(32+10*r)*Math.sin(a)
        point.ly=y+(19+9*r)*Math.cos(a)
        if(point.lx>23&&point.lx<width-23&&point.ly>10&&point.ly<height-10&&
          !occupied.some(p=>Math.abs(point.lx-p.x)<(p.w?31:42)&&Math.abs(point.ly-p.y)<16))break
      }
      if(Math.hypot(x-point.lx,y-point.ly)>34)line(x,y,point.lx,point.ly,'#a4bfd973')
      occupied.push({x:point.lx,y:point.ly})
      g.lineWidth=3;g.strokeStyle='#091119'
      g.strokeText(w.name,point.lx,point.ly)
      g.fillStyle=w===selected?accent:'#c0cdd8'
      g.fillText(w.name,point.lx,point.ly)
      g.lineWidth=1
    }
    const left=width*.055,bottom=height-17
    diamond(left+6,bottom,5)
    g.textAlign='left';g.fillStyle=ink
    g.fillText('本船',left+18,bottom)
    g.textAlign='right';g.fillStyle='#9aaab9'
    g.fillText('示意距离',width-left,bottom)
  }
  canvas.addEventListener('click',e=>{
    const {left,top}=canvas.getBoundingClientRect()
    const x=e.clientX-left,y=e.clientY-top
    let r=Math.hypot(x-center.x,y-center.y),closest=r<=9?sunWorld:null
    if(!closest)r=18
    for(const p of points){
      const d=Math.min(Math.hypot(x-p.x,y-p.y),Math.hypot(x-p.lx,y-p.ly))
      if(d<r){closest=p.w;r=d}
    }
    if(closest)select(closest)
  })
  new ResizeObserver(draw).observe(canvas)
  return w=>{selected=w;canvas.hidden=!w;if(w)draw()}
}

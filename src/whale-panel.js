import {nearMoon,lunarState} from './lunar.js'
import {sight} from './instruments.js'

// The three YX-12 displays share one clock and one texture upload. In the
// terminal descent envelope all the velocity cues reference the same surface.
const black='#04090b',frame='#345055',sub='#95b7b9',white='#f2fff5',cyan='#88e4de'
const amber='#ffc16b',red='#ff8057',green='#a6ebbc',deg=180/Math.PI
const fixed=n=>Math.abs(n)<.05?'0.0':(n>0?'+':'')+n.toFixed(1)
const scale=v=>Math.abs(v)>=1000?1000:1
const unit=d=>d===1000?'km/s':'m/s'
const bearing=n=>String((Math.round(n)%360+360)%360).padStart(3,'0')

export function whalePanel(g,{rect,text,line,circle,range,signed,destination}){
  const coat=g.createLinearGradient(0,0,30,300)
  coat.addColorStop(0,'#0e1a1c');coat.addColorStop(.46,black);coat.addColorStop(1,'#061013')
  function plate(code,title,accent){
    rect(0,0,512,302,coat)
    rect(14,12,90,39,accent)
    text(code,59,33,32,black,'center',82)
    text(title,492,34,33,white,'right',365)
    rect(14,61,482,2,frame)
  }
  function numeric(n,u,tint=white){
    text(n,13,120,93,tint,'left',u.length>3?358:407)
    text(u,494,132,36,sub,'right',120)
    rect(14,171,482,2,frame)
  }
  function data(y,label,value,color=white){
    text(label,16,y,31,sub,'left',169)
    text(value,494,y,39,color,'right',303)
  }
  function nav(f,moon){
    const air=f.air
    plate(moon?'ALT':air?'ATM':'RNG',moon?(f.landed?'月面停泊':'月面净空'):destination(f),air?amber:cyan)
    if(moon)numeric(...range(Math.max(0,moon.height)))
    else if(air)numeric(air.height.toFixed(1),'km',amber)
    else numeric(...range(f.distance))
    const rate=moon?-moon.vertical:air?air.descent:f.closing,d=scale(rate)
    data(208,moon||air?'下降率':'接近率',signed(rate/d)+' '+unit(d),moon&&moon.height<100&&rate>4?red:white)
    if(moon){
      const div=scale(moon.slide)
      data(267,'水平速度',(moon.slide/div).toFixed(2)+' '+unit(div),moon.height<100&&moon.slide>3?red:cyan)
    }else if(air)data(267,'动压',(air.pressure/1000).toFixed(2)+' kPa',amber)
    else{
      const a=sight(f)
      const az=Math.atan2(a.x,-a.z),el=Math.atan2(a.y,Math.hypot(a.x,a.z))
      for(const [i,v] of [az,el].entries()){
        const x=i?272:16
        text(i?'EL':'AZ',x,266,29,sub)
        text(fixed(v*deg)+'°',x+223,266,36,cyan,'right',166)
      }
      rect(254,244,2,41,frame)
    }
  }
  function drive(f,moon,v){
    const speed=v.length(),d=scale(speed)
    const fuel=f.cruise?f.charge/f.capacity:f.fuelPercent/100
    const hot=f.air||f.cruise
    plate(f.air?'TAS':moon?'VEL':'REL',f.air?'空速':moon?'月面相对速度':f.besideIce?'相对环冰':'相对速度',hot?amber:cyan)
    numeric((speed/d).toFixed(2),unit(d))
    const value=f.air?f.heat:fuel
    const color=f.air?value>.75?red:amber:value<.15?red:hot?amber:green
    text(f.air?'热负荷':f.cruise?'场驱余量':'推进剂',16,211,31,sub)
    text((100*value).toFixed(1)+'%',494,211,38,color,'right')
    for(let i=0;i<40;i++){
      const x=16+12*i
      rect(x,237,10,14,'#233337')
      rect(x,237,10*Math.min(1,Math.max(0,40*value-i)),14,color)
      if(i%10===0)rect(x,229,2,6,sub)
    }
    text(f.air?'脱落质量':'ΔV',16,277,30,sub)
    const dv=f.cruise?1000:1
    text(f.air?(f.shedMass/1000).toFixed(2)+' t':(f.deltaV/dv).toFixed(dv===1?0:1)+' '+unit(dv),494,278,33,white,'right',324)
  }

  // Orthographic graticule on the forward hemisphere, in the same rotating
  // reference frame as the ship's heading. Only project the visible arcs.
  const meridians=[],parallels=[]
  for(let k=-12;k<12;k++){
    const meridian=[],parallel=[]
    for(let i=-36;i<=36;i++){
      const a=k*Math.PI/12,b=i*Math.PI/36
      if(Math.abs(i)<=18)meridian.push([Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)])
      if(Math.abs(k)<6)parallel.push([Math.sin(b)*Math.cos(a),Math.sin(a),-Math.cos(b)*Math.cos(a)])
    }
    meridians.push(meridian)
    if(parallel.length)parallels.push(parallel)
  }
  function sphere(f,v,command){
    const r=111
    g.save()
    g.translate(256,153)
    circle(0,0,r+4,'#67898d',3)
    for(let i=-18;i<18;i++){
      g.save();g.rotate(i*Math.PI/18)
      rect(-1.5,-121,3,i%3?5:13,i%3?sub:white)
      g.restore()
    }
    g.save()
    g.rotate(f.roll)
    g.beginPath();g.moveTo(0,-116);g.lineTo(-9,-133);g.lineTo(9,-133);g.closePath()
    g.fillStyle=amber;g.fill()
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.clip()
    rect(-r,-r,r*2,r*2,'#0f2d34')
    const pitch=Math.sin(f.pitch),level=Math.cos(f.pitch),s=Math.sin(f.yaw),c=Math.cos(f.yaw)
    // The frame equator projects to a half ellipse, including at the poles.
    g.beginPath();g.moveTo(-r,r)
    for(let i=0;i<=60;i++){
      const t=Math.PI*i/60
      g.lineTo(-r*Math.cos(t),pitch*r*Math.sin(t))
    }
    g.lineTo(r,r);g.fillStyle='#11191d';g.fill()
    function path(ring){
      let on=false
      for(const [x,y,z] of ring){
        const forward=-(s*x+c*z)
        if(level*forward+pitch*y<-.001){on=false;continue}
        const px=r*(c*x-s*z),py=r*(pitch*forward-level*y)
        if(on)g.lineTo(px,py)
        else g.moveTo(px,py)
        on=true
      }
    }
    g.beginPath()
    for(const ring of meridians)path(ring)
    for(const ring of parallels)path(ring)
    g.strokeStyle='#44696c';g.lineWidth=2;g.stroke()
    g.beginPath();path(parallels[5]);g.strokeStyle=cyan;g.lineWidth=4;g.stroke()
    // Pitch ladder: broken bars on the negative side of the frame.
    for(let i=-8;i<=8;i++)if(i){
      const a=f.pitch-i*10/deg
      if(Math.abs(a)>1.08)continue
      const y=r*Math.sin(a)
      for(const sign of [-1,1]){
        const x=sign*(i%3?35:51)
        line(sign*14,y,x,y,i<0?sub:white,3)
        if(i<0)line(x,y,x,y+6,sub,3)
      }
    }
    g.restore()
    // The open circle shows the velocity vector. An X through it means
    // the velocity points aft and the opposite vector is being displayed.
    if(v.length()>.05){
      const back=v.z>0,d=(back?-1:1)*(r-9)/v.length()
      const x=d*v.x,y=-d*v.y
      circle(x,y,10,green,4)
      if(back){
        line(x-8,y-8,x+8,y+8,green,3);line(x+8,y-8,x-8,y+8,green,3)
      }else line(x,y-10,x,y-19,green,4)
    }
    for(const sign of [-1,1]){
      g.beginPath();g.moveTo(84*sign,0);g.lineTo(34*sign,0);g.lineTo(34*sign,13)
      g.strokeStyle=black;g.lineWidth=11;g.stroke()
      g.strokeStyle=amber;g.lineWidth=6;g.stroke()
    }
    rect(-4,-4,8,8,amber)
    // The diamond is the steering order. For an aft command park it on
    // the rim with an outward chevron in the direction of the shortest turn.
    if(command&&command.z>-.99995){
      const behind=command.z>0
      const distance=behind?r-12:(r-12)*Math.hypot(command.x,command.y)
      const angle=command.x||command.y?Math.atan2(-command.y,command.x):Math.PI
      g.translate(distance*Math.cos(angle),distance*Math.sin(angle))
      g.beginPath();g.moveTo(0,-10);g.lineTo(10,0);g.lineTo(0,10);g.lineTo(-10,0);g.closePath()
      if(behind){
        g.rotate(angle);g.moveTo(10,-7);g.lineTo(17,0);g.lineTo(10,7)
      }
      g.strokeStyle=black;g.lineWidth=8;g.stroke()
      g.strokeStyle=amber;g.lineWidth=4;g.stroke()
    }
    g.restore()
  }
  function attitude(f,v){
    rect(0,0,512,302,coat)
    const command=f.autopilot?.commandAxis?.clone().applyQuaternion(f.q.clone().invert()).normalize()
    sphere(f,v,command)
    rect(202,2,108,35,black)
    text(bearing(-deg*f.yaw)+'°',256,22,35,white,'center')
    const active=f.autopilot?'AUTO':f.matching?'MATCH':f.aligning?'TRACK':'MAN'
    const color=active==='MAN'?sub:green
    rect(194,263,124,35,color)
    text(active,256,282,31,black,'center')
    for(const [i,angle] of [f.pitch,f.roll].entries()){
      const y=35+90*i
      text(i?'ROL':'PIT',11,y,26,sub)
      text(fixed(angle*deg)+'°',11,y+35,32,white,'left',116)
    }
    if(command){
      const error=Math.atan2(Math.hypot(command.x,command.y),-command.z)*deg
      text('ERR',11,226,26,sub)
      text(error.toFixed(1)+'°',11,266,32,error>2?amber:green,'left',115)
    }else{
      text(f.helm.damped?'DAMP':'FREE',11,226,26,f.helm.damped?sub:amber)
      text(f.cruise?'FLD':'RCS',11,266,32,f.cruise?amber:cyan)
    }
    const d=scale(v.length())
    for(const [i,n] of [-v.z,v.x,v.y].entries()){
      const y=32+i*80
      text(['FWD','RGT','UP'][i],501,y,25,sub,'right')
      text(signed(n/d),501,y+32,31,white,'right',116)
    }
    text(unit(d),501,272,27,cyan,'right')
  }
  return f=>{
    const moon=nearMoon(f,65000)?lunarState(f):null
    const v=moon?moon.v:f.air?f.air.direction.clone().multiplyScalar(f.air.speed):null
    const local=v?v.applyQuaternion(f.q.clone().invert()):f.localSpeed
    nav(f,moon)
    g.translate(512,0);attitude(f,local)
    g.translate(512,0);drive(f,moon,local)
  }
}

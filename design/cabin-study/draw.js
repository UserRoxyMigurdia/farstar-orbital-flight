const $=id=>document.getElementById(id)
const canvas=$('art'),c=canvas.getContext('2d')
const records=plates.records,crew=plates.crew
const white='#ecf1ef',ink='#0a141a',line='#304451',muted='#a6b8c3',gold='#ffd18b',ice='#84d8df',red='#ff9079'
const W=1600,HEIGHT=1100
let current=0,mode='both',ready=false
const meter=n=>n.toFixed(2)+' m'
const mono='Consolas, monospace',zh='"Microsoft YaHei UI","PingFang SC",sans-serif'
function text(v,x,y,size=18,col=white,font=zh,align='left',weight=400){
  c.save()
  c.fillStyle=col;c.textAlign=align;c.textBaseline='middle'
  c.font=weight+' '+size+'px '+font;c.fillText(v,x,y)
  c.restore()
}
function rect(x,y,w,h,col){
  c.fillStyle=col;c.fillRect(x,y,w,h)
}
function stroke(x1,y1,x2,y2,col=line,width=1.15,dash=[]){
  c.beginPath();c.strokeStyle=col;c.lineWidth=width;c.setLineDash(dash)
  c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.setLineDash([])
}
function zone(x,y,w,h){
  const background=c.createRadialGradient(x+w*.5,y+h*.43,0,x+w*.5,y+h*.43,Math.max(w,h)*.6)
  background.addColorStop(0,'#182b37');background.addColorStop(1,'#0c171f')
  rect(x,y,w,h,background)
  c.strokeStyle=line;c.lineWidth=1;c.strokeRect(x,y,w,h)
}
function zoneTitle(x,y,n,v){
  text(n,x,y,18,gold,mono)
  text(v,x+45,y,19,white)
}
function dimension(x1,x2,y,label,col){
  const mid=(x1+x2)/2
  for(const a of [x1,x2])stroke(a,y-8,a,y+8,col,1.5)
  if(x2-x1>150){
    stroke(x1,y,mid-60,y,col)
    stroke(mid+60,y,x2,y,col)
    text(label,mid,y,19,col,mono,'center')
  }else{
    stroke(x1,y,x2,y,col)
    text(label,x2+15,y,18,col,mono)
  }
}
function decode(q){
  if(q.bitmap)return q.bitmap.decode()
  q.bitmap=new Image()
  q.bitmap.src=q.data
  return q.bitmap.decode()
}
function grid(x,y,w,h,ox,oy,s){
  c.save()
  c.beginPath();c.rect(x+1,y+1,w-2,h-2);c.clip()
  const spacing=[.5,1,2,5,10,20,50].find(a=>a*s>=36)*s
  for(let t=ox+Math.ceil((x-ox)/spacing)*spacing;t<x+w;t+=spacing)stroke(t,y,t,y+h,'#a0cbd20d',1)
  for(let t=oy+Math.ceil((y-oy)/spacing)*spacing;t<y+h;t+=spacing)stroke(x,t,x+w,t,'#a0cbd20d',1)
  stroke(x,oy,x+w,oy,'#91b2bc55',1,[9,5,2,5])
  c.restore()
}
function ringGuide(r,px,py){
  // In a bow-on view starboard is at screen left. Trace only the two
  // pressurised spokes, using the same endpoints as the walkable paths.
  for(const p of [r.spokeA,r.spokeB]){
    stroke(px(-p.x),py(p.z),px(-p.tx),py(p.tz),gold,2.2,[7,4])
    const a=px(-.66*p.x-.34*p.tx),b=py(.66*p.z+.34*p.tz)
    rect(a-13,b-12,26,24,'#132126')
    text(p===r.spokeA?'A':'B',a,b,18,gold,mono,'center')
  }
  for(const [i,name] of r.sectors.entries()){
    const a=r.theta+(i+.5)*2*Math.PI/r.sectors.length-r.step/2
    const sx=-Math.sin(a)*r.X,sy=Math.cos(a)*r.Z
    const x=px(sx*.69),y=py(sy*.69)-(i===1?43:0)
    stroke(px(sx),py(sy),x,y,'#91ccd1',1.25)
    rect(x-51,y-14,102,28,'#09141df5')
    text(String(i+1).padStart(2,'0'),x-41,y,16,ice,mono)
    text(name,x-13,y,16,white)
  }
}
function compare(x,y,w,h,d,i,large){
  const face=i===2,H=d.hull,R=d.cabin,n=i===1?0:1,k=face?0:2
  const shift=face?0:-d.nose
  const front=face?-R.hi[0]:R.lo[2]+shift,rear=face?-R.lo[0]:R.hi[2]+shift
  const bow=face?-H.hi[0]:H.lo[2],stern=face?-H.lo[0]:H.hi[2]
  const left=Math.min(bow,front),right=Math.max(stern,rear)
  const bottom=Math.min(H.lo[n],R.lo[n]),top=Math.max(H.hi[n],R.hi[n])
  const scale=Math.min((w-(large&&!face?210:77))/(right-left),(h-(large?138:128))/(top-bottom))
  const cx=x+(w-(left+right)*scale)/2,cy=y+(h+(top+bottom)*scale)/2+(large?-1:5)
  const px=z=>cx+z*scale,py=v=>cy-v*scale
  const shell=d.shell[i],cut=d.cut[i]
  const shape=(ctx,q,shift=0)=>ctx.drawImage(q.bitmap,px(q.x+shift),py(q.y),q.w*scale,q.h*scale)
  zone(x,y,w,h)
  grid(x,y,w,h,cx,cy,scale)
  if(mode!=='room'){
    c.save()
    c.globalAlpha=mode==='both'?Number($('opacity').value)/100:1
    shape(c,shell)
    c.restore()
  }
  if(mode!=='bare'){
    const fx=px(front),fy=py(R.hi[n]),fw=R.size[k]*scale,fh=R.size[n]*scale
    c.save()
    c.shadowBlur=14;c.shadowColor='#000'
    shape(c,cut,shift)
    c.restore()
    if(mode==='both'){
      const mask=document.createElement('canvas')
      mask.width=canvas.width;mask.height=canvas.height
      const m=mask.getContext('2d')
      m.scale(1.5,1.5)
      shape(m,cut,shift)
      m.globalCompositeOperation='destination-out'
      shape(m,shell)
      m.globalCompositeOperation='source-in';m.fillStyle='#ff462e99'
      m.fillRect(0,0,W,HEIGHT)
      c.drawImage(mask,0,0,W,HEIGHT)
    }
    c.strokeStyle=ice;c.lineWidth=1.5
    c.setLineDash([6,4]);c.strokeRect(fx,fy,fw,fh);c.setLineDash([])
    const len=large?8:5
    for(const p of [0,1])for(const q of [0,1]){
      const a=fx+p*fw,b=fy+q*fh
      stroke(a,b,a+(p?-1:1)*len,b,ice,2.6)
      stroke(a,b,a,b+(q?-1:1)*len,ice,2.6)
    }
    if(large){
      if(face)ringGuide(d.ring,px,py)
      const eye=px(shift)
      stroke(eye,cy-8,eye,cy+8,gold,1.6)
      stroke(eye-8,cy,eye+8,cy,gold,1.6)
      c.beginPath();c.arc(eye,cy,4.5,0,Math.PI*2);c.strokeStyle=gold;c.lineWidth=1.5;c.stroke()
      const a=fx+.51*fw,b=Math.max(y+63,fy-36)
      stroke(a,fy,a,b,ice)
      stroke(a,b,a+22,b,ice)
      rect(a+23,b-15,161,30,'#0a151eef')
      text((face?'舱宽　':'舱长　')+meter(R.size[k]),a+32,b,18,ice)
    }
  }
  if(large){
    if(mode!=='room'){
      const edge=px(bow)
      stroke(edge,y+62,edge,y+h-39,'#fcc38491',1.1,[4,5])
      const yMark=y+h-37
      dimension(edge,px(stern),yMark,meter(H.size[k]),'#bdcdd3')
    }
    if(!face){
      text('◀　艏',x+25,cy,15,muted)
      text('艉　▶',x+w-24,cy,15,muted,zh,'right')
    }
  }
  const span=[.25,.5,1,2,5,10,20,50,100].find(a=>a*scale>=(large?80:46))
  const rightX=x+w-30,bar=span*scale,bY=y+34
  stroke(rightX-bar,bY,rightX,bY,muted,1.4)
  for(let j=0;j<=4;j++)stroke(rightX-j*bar/4,bY,rightX-j*bar/4,bY+(j%2?-5:-10),muted)
  text(span+' m',rightX-bar-11,bY-3,17,muted,mono,'right')
  zoneTitle(x+25,y+30,large?'01':'02',['左舷投影','俯视投影','舰艏正视　/　环舱横剖'][i])
  if(!large)text(['上方为舰背','上方为右舷','左侧为右舷'][i],x+24,y+h-27,16,muted)
}
function section(x,y,w,h,d){
  zone(x,y,w,h)
  const r=d.cabin,im=d.axis||d.cut[0],ratio=Math.min((h-128)/im.h,(w-(d.ring?100:186))/im.w)
  const left=x+(w-im.w*ratio)/2,top=y+(h-im.h*ratio)/2-4
  const px=t=>left+(t-im.x)*ratio
  const py=t=>top+(im.y-t)*ratio
  grid(x,y,w,h,px(0),py(0),ratio)
  c.drawImage(im.bitmap,left,top,im.w*ratio,im.h*ratio)
  const human=crew.img
  const yy=py(d.heavy?-1.23:-1.08)
  const xx=left+im.w*ratio+18
  c.drawImage(human.bitmap,xx,yy-human.y*ratio,human.w*ratio,human.h*ratio)
  stroke(xx-8,yy,xx+human.w*ratio+7,yy,muted,1)
  const hX=xx+human.w*ratio+17,hY=yy-crew.height*ratio
  if(!d.heavy){
    stroke(hX,hY,hX,yy,ice)
    stroke(hX-6,hY,hX+6,hY,ice);stroke(hX-6,yy,hX+6,yy,ice)
    text(meter(crew.height),hX+12,(hY+yy)/2,17,ice,mono)
  }
  if(d.ring){
    const {floor,turn,radius}=d.ring
    const u=py(floor+.8)
    stroke(px(2),u,px(turn),u,gold,1.8,[6,4])
    c.beginPath();c.arc(px(turn),py(floor+radius),(radius-.8)*ratio,0,Math.PI/2)
    c.setLineDash([6,4]);c.stroke();c.setLineDash([])
    for(const [z,v] of [[.5,'驾驶位'],[turn*.52,'中轴廊'],[turn-4,'磁靴转向段']]){
      const a=px(z),b=py(2.8)
      stroke(a,b,a,b-24,ice)
      text(v,a,b-40,16,ice,zh,'center')
    }
    const v=py(floor)-1
    text('舰艏出发，沿中轴廊转向，走 A 或 B 辐廊进入环舱。',x+w/2,v+46,17,white,zh,'center')
  }else if(d.heavy){
    const levels=d.hold?[[d.hold.floor,'主甲板'],[d.hold.upper,'栈道']]:[[-1.23,'主甲板'],[1.44,'上层']]
    for(const [t,label] of levels){
      const y0=py(t),x0=px(1)
      stroke(x0,y0,left-14,y0,ice,1,[6,3])
      text(label,left-20,y0,15,ice,zh,'right')
    }
  }
  zoneTitle(x+25,y+30,'03',d.ring?'中轴廊纵剖':d.hold?'货柜井纵剖　/　右舷':d.heavy?'双层舱室纵剖':'驾驶室纵剖')
  text('人形参照　'+meter(crew.height),x+w-23,y+30,16,muted,zh,'right')
  text('前后 × 左右 × 上下　'+[2,0,1].map(k=>r.size[k].toFixed(2)).join(' × ')+' m',x+w/2,y+h-28,18,white,zh,'center')
}
function draw(){
  if(!ready)return
  c.setTransform(1.5,0,0,1.5,0,0)
  const d=records[current],index=Number($('orientation').value)
  rect(0,0,W,HEIGHT,ink)
  rect(0,0,W,5,'#aa8253')
  text('FARSTAR     /     ITA    +    '+d.code,34,38,19,gold,mono)
  text(d.name+'　/　舱室与船体',34,85,30,white,zh,'left',520)
  const H=d.hull,L=d.cabin
  const reach=d.nose-L.lo[2]+H.lo[2]
  const metrics=[
    [654,'船体全长',meter(H.size[2])],[887,'最宽处',meter(H.size[0])],
    [1110,'最大高度',meter(H.size[1])],[1330,reach>0?'舱室超出舰艏':'舱首距舰艏',meter(Math.abs(reach)),reach>0?red:ice]
  ]
  for(const [x,k,v,col] of metrics){
    stroke(x-24,31,x-24,98)
    text(k,x,42,17,muted)
    text(v,x,82,30,col||white,mono)
  }
  if(index===2){
    compare(24,124,892,897,d,2,true)
    compare(932,124,644,426,d,0,false)
    section(932,566,644,455,d)
  }else{
    compare(24,124,1552,514,d,index,true)
    compare(24,654,696,367,d,d.ring?2:1-index,false)
    section(736,654,840,367,d)
  }
  rect(34,1052,12,12,ice);text('舱室外廓',57,1059,17,muted)
  rect(173,1052,12,12,gold);text('驾驶眼点',197,1059,17,muted)
  rect(316,1052,12,12,red);text('剖面超出船体投影',340,1059,17,muted)
  text(d.ring?'金色虚线表示通行方向　·　舰艏正视图左侧为右舷':'按第一人称驾驶眼点对齐　·　各视图独立缩放，图内比例一致',1561,1059,17,muted,zh,'right')
  canvas.dataset.code=d.code
}
async function show(i){
  current=i;ready=false;canvas.dataset.code=''
  $('export').disabled=true
  const d=records[i]
  const select=$('orientation')
  if(d.ring&&!select.options[2])select.add(new Option('舰艏正视','2'))
  if(!d.ring&&select.options[2])select.remove(2)
  if(d.ring)select.value='2'
  Array.from($('ships').querySelectorAll('button')).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  await Promise.all([...d.shell,...d.cut,d.axis,crew.img].filter(Boolean).map(decode))
  if(i!==current)return
  ready=true
  draw()
  $('export').disabled=false
}
for(const [i,d] of records.entries()){
  const b=document.createElement('button')
  b.innerHTML='<img alt=""><span>'+d.name+'<small>'+d.code+'</small></span>'
  b.querySelector('img').src=d.shell[d.ring?2:0].data
  b.onclick=()=>show(i)
  $('ships').append(b)
}
$('opacity').oninput=draw
$('orientation').onchange=draw
function setMode(key){
  mode=key
  for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.mode===key)
  $('opacity').disabled=key!=='both'
  draw()
}
for(const b of $('modes').children)b.onclick=()=>setMode(b.dataset.mode)
$('export').onclick=()=>{
  const name=records[current].code+'-'+records[current].name+'-舱室对照.png'
  canvas.toBlob(blob=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob);a.download=name;a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
}
setMode('both');show(0)

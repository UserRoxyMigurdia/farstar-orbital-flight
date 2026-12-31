import * as T from 'three'

// One sheet of baked instrument faces for both wings. Leave the high-contrast
// aisle signs on the main label sheet, with small legends on the devices.
export function servicePanels(kit){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d'),regions={}
  const ink='#17232b',dim='#45545b',metal='#929e9e',bone='#e1dfcd',amber='#ffb051',cool='#a6e2df'
  function rect(x,y,w,h,col){
    c.fillStyle=col
    c.fillRect(x,y,w,h)
  }
  function type(s,x,y,size,col=bone){
    c.fillStyle=col
    c.font='bold '+size+'px Consolas, monospace'
    c.fillText(s,x,y)
  }
  function panel(n,key,col,count=1){
    const x=256*(n%4)+3,y=128*Math.floor(n/4)+3,w=count*256-6
    regions[key]={x:x/1024,y:1-(y+122)/1024,w:w/1024,h:122/1024}
    c.setTransform(w/250,0,0,122/120,x,y)
    rect(0,0,250,120,col)
    for(const i of [4,241])for(const j of [5,111]){
      rect(i,j,5,4,'#0b1016')
      rect(i,j,5,1,metal)
    }
  }
  for(let i=0;i<15;i++){
    panel(i,'bin'+i,dim)
    rect(10,7,230,106,'#0d161d')
    // Subdued reflections on a recessed inspection window.
    const tint=c.createLinearGradient(0,12,0,110)
    tint.addColorStop(0,'#22313c');tint.addColorStop(.84,'#101c25');tint.addColorStop(1,'#36444a')
    rect(17,14,216,92,tint)
    const color=[amber,cool,bone][Math.floor(i/5)]
    // The middle opening on the lower row is the tray carrier.
    type(String(i<12?i+1:i).padStart(2,'0'),28,82,60)
    type(['HOT','COLD','DRY'][Math.floor(i/5)],117,54,20,color)
    rect(117,64,85,3,color)
    for(let j=0;j<10;j++)rect(117+j*9,75,5,7,j<=i%7?metal:dim)
  }
  panel(15,'vent','#667479')
  for(let i=0;i<9;i++){
    rect(15,9+i*12,220,8,ink)
    rect(15,17+i*12,220,2,metal)
  }
  panel(16,'tap',ink)
  for(const [x,temp,color] of [[18,'08',cool],[141,'85',amber]]){
    type(temp,x,73,56,color)
    type('°C',x+66,56,22)
    rect(x,89,88,4,color)
  }
  panel(17,'tray',ink)
  type('PICK UP',33,72,37)
  for(let i=0;i<3;i++)rect(202,35+14*i,14,10,amber)
  panel(18,'latch',ink)
  type('VAC',28,77,60)
  rect(152,26,4,68,dim)
  for(let i=0;i<4;i++)rect(179,36+14*i,39-7*i,8,cool)
  panel(19,'rescue','#8a3926')
  type('O2',24,83,65)
  type('MASK',121,55,24)
  type('PULL',121,84,24)
  for(let i=0;i<4;i++){
    panel(20+i,'sleep'+i,ink)
    type('0'+(i+1),22,83,62)
    rect(112,32,3,52,dim)
    type('BERTH',133,66,25,cool)
    rect(133,79,74,4,amber)
  }
  const stations=['H2O','MEAL','MESS','REST','WC']
  for(const right of [false,true]){
    panel(right?30:24,right?'hangar':'cargo','#22333e',2)
    rect(23,55,202,4,amber)
    for(let i=0;i<5;i++){
      const x=23+i*50
      rect(x-2,50,6,14,bone)
      type(stations[right?4-i:i],x-7,86,10)
    }
    type(right?'H 01   /   HANGAR':'C 02   /   CARGO',17,33,13)
    type(right?'EXIT  >':'<  EXIT',187,33,11,cool)
  }
  panel(26,'pad',ink)
  type('FLIGHT LOG',14,23,14,cool)
  for(let i=0;i<5;i++){
    rect(15,35+i*15,70+9*(i%3),4,metal)
    rect(128,35+i*15,58-i*6,4,dim)
    rect(210,35+i*15,17,4,i===3?amber:cool)
  }
  panel(27,'tag',bone)
  type('ITA',24,56,45,ink)
  type('SQ-03',130,49,25,dim)
  for(let i=0;i<43;i++)rect(25+i*4.7,73,1+i%4,25,ink)
  panel(28,'back',metal)
  rect(5,7,240,106,'#bfc2b9')
  rect(66,10,1,99,dim)
  type('ITA',11,36,23,dim)
  type('LS  /  04',12,53,9,dim)
  rect(12,81,44,17,ink)
  type('LOCK',18,93,9,bone)
  for(let i=0;i<10;i++){
    rect(79,14+i*9.5,154,6,dim)
    rect(79,20+i*9.5,154,2,bone)
  }
  panel(29,'seal',ink)
  type('PRESSURE SEAL',14,51,22,bone)
  type('KEEP CLEAR',14,86,20,amber)
  for(let i=0;i<4;i++)rect(204,23+i*21,27,12,amber)
  c.resetTransform()
  // A single low-contrast grain pass also softens the painted serials.
  let seed=81
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<11000;i++)rect(random()*1024,random()*1024,1+random()*8,1,
    i%3?'rgba(10,12,18,.12)':'rgba(255,250,215,.12)')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const material=new T.MeshStandardMaterial({map,metalness:.18,roughness:.7,
    emissiveMap:map,emissive:0x656565})
  return (m,x,y,z,w,h,key)=>kit.panel(m,x,y,z,w,h,material,regions[key])
}

import * as T from 'three'
import {origin,frame,cabinKit,meshAt} from './cabin-kit.js'
import {pressureSuit,animateSuit} from './crew.js'
import {deck} from './deck-walk.js'

const {front,floor,side,roof,bay,count,aft,ladderZ,cross,upper}=deck
const pi=Math.PI,both=[-1,1]
const voidBlack=0x0f161d,carbon=0x232b33,steel=0x535d64,silver=0x9a9fa0,
  stone=0xa7a99f,bone=0xd0ccbb,rust=0xb84724,amber=0xe89737,glow=0xffbc61,blue=0xdaf5ff
const span=aft-front,mid=(front+aft)/2

function surface(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
// A tiled tread plate. Recessed slats, fasteners, scuffed paint and soft
// occlusion around the service trenches, all in deck coordinates.
function tread(c,w,h){
  let seed=0x4518
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const rect=(x,y,a,b,col)=>{c.fillStyle=col;c.fillRect(x,y,a,b)}
  rect(0,0,w,h,'#10141b')
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    const x=i*w/4,y=j*h/2
    rect(x+3,y+3,378,250,'#929796')
    rect(x+4,y+5,377,248,i===0||i===3?'#404953':'#5b6267')
    rect(x+12,y+13,361,231,'#252d34')
    rect(x+14,y+15,357,227,i===0||i===3?'#454e59':'#535c65')
    for(let l=0;l<55;l++)rect(x+17,y+19+4*l,350,1,'#12171738')
    for(const dx of [25,357])for(const dy of [24,232]){
      c.fillStyle='#171f25';c.beginPath();c.arc(x+dx,y+dy,5,0,2*pi);c.fill()
      rect(x+dx-2,y+dy-2,4,4,'#abb2b7')
    }
    for(const dx of [48,316]){
      rect(x+dx,y+104,19,48,'#757876')
      rect(x+dx+1,y+105,17,46,'#10171f')
      rect(x+dx+7,y+110,4,36,'#777a77')
    }
  }
  for(const s of both){
    const x=w/2+s*305
    rect(x,0,10*s,h,'#d59b4b')
    rect(x+16*s,0,2*s,h,'#bfc3c3')
    for(let j=0;j<15;j++)rect(x+21*s,6+j*34,6*s,15,'#e4e1d39e')
    rect(x+85*s,0,54*s,h,'#11191f')
    for(let j=0;j<64;j++)rect(x+89*s,2+j*8,46*s,3,'#475158')
    rect(x+153*s,0,4*s,h,'#838682')
  }
  for(let i=0;i<20000;i++){
    const x=rand()*w,y=rand()*h
    c.strokeStyle=rand()<.42?'#d4d8da45':'#1a212b78'
    c.lineWidth=rand()**3*2+.3
    const a=rand()*pi,l=.5+rand()**9*91
    c.beginPath();c.moveTo(x,y);c.lineTo(x+l*Math.cos(a),y+l*Math.sin(a));c.stroke()
  }
  const edge=c.createLinearGradient(0,0,w,0)
  for(const [pos,col] of [[0,'#060a0ee0'],[.24,'#10161e55'],[.33,'#10152120'],[.5,'#12151b00'],[.67,'#10152120'],[.76,'#10161e55'],[1,'#060a0ee0']])edge.addColorStop(pos,col)
  rect(0,0,w,h,edge)
  const shade=c.createLinearGradient(0,0,0,h)
  for(const [pos,col] of [[0,'#090d1699'],[.43,'#00000000'],[.57,'#00000000'],[1,'#090d1699']])shade.addColorStop(pos,col)
  rect(0,0,w,h,shade)
}

function scopes(c,w,h,system=false){
  c.fillStyle='#08131b';c.fillRect(0,0,w,h)
  const line=(x,y,x2,y2,color='#4c6b77')=>{
    c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()
  }
  for(let i=0;i<w;i+=32)line(i,0,i,h,'#112633')
  for(let j=0;j<h;j+=32)line(0,j,w,j,'#112633')
  c.fillStyle='#b1d1dd';c.font='bold 14px Consolas'
  c.fillText(system?'PWR  /  DISTRIBUTION':'TCO  /  ORBITAL REFERENCE',13,25)
  line(14,34,w-16,34)
  if(system){
    for(let i=0;i<4;i++){
      const y=56+i*52
      c.fillStyle=i===2?'#dd995d':'#85becf'
      c.fillText(['BUS  01','BUS  02','RESERVE','AUX'][i],16,y+8)
      for(let j=0;j<18;j++){
        c.fillRect(103+10*j,y-1,7,j<[12,10,6,14][i]?12:2)
        line(101+j*10,y+15,101+j*10,y+20)
      }
      line(18,y+29,289,y+29)
    }
  }else for(let i=0;i<5;i++){
    c.strokeStyle=i===3?'#eba96c':'#72acbd'
    c.beginPath();c.ellipse(169,168,42+i*25,16+i*15,-.47,0,2*pi);c.stroke()
  }
  c.fillStyle='#b7d7e2'
  if(!system){c.beginPath();c.arc(169,168,10,0,2*pi);c.fill()}
  for(let i=0;i<100;i++)line(i*4.8+14,268,i*4.8+14,268-(i%10?3:10))
  for(let j=0;j<8;j++){
    const y=54+26*j
    line(338,y,489,y);line(338,y+5,411+(j*41%73),y+5,j%3?'#bedce9':'#eea865')
    c.fillRect(322,y,6,6)
  }
}

function flooring(group,k){
  const map=surface(1536,512,tread)
  map.wrapT=T.RepeatWrapping;map.repeat.y=count
  meshAt(group,frame(origin,0,floor,mid,-pi/2),new T.PlaneGeometry(side*2,span),
    new T.MeshStandardMaterial({map,metalness:.31,roughness:.62,bumpMap:map,bumpScale:.0018})).receiveShadow=true
  const {box,label,metal,lamp}=k
  for(let i=0;i<count;i++){
    const z=front+bay*(i+.5)
    const foot=frame(origin,0,floor+.001,z,-pi/2,0,pi)
    for(const s of both){
      box(origin,s*2.34,floor+.012,z,.095,.023,bay-.025,steel,0,metal)
      box(origin,s*2.34,floor+.025,z,.03,.003,bay-.33,i%2?glow:blue,0,lamp)
      label(foot,s*1.438,-.93,.001,.33,.118,'0'+(i+1),'#c0bdb3')
      for(let j=0;j<4;j++)box(foot,s*1.44,.69+j*.082,.001,.25,.032,.002,stone)
    }
  }
}

// Continuous service runs inside the pressure shell. The ribs project down
// into the room at each bay, with a maintenance gallery over the consoles.
function ribs(k){
  const {box,tube,metal,rubber,lamp,label,disk}=k
  box(origin,0,roof+.085,mid,2*side+.1,.17,span+.32,carbon)
  for(const s of both){
    for(let j=0;j<4;j++){
      const x=s*(.68+j*.205),y=roof-.153-(j%2)*.066
      tube(origin,[[x,y,front],[x,y,mid],[x,y,aft]],j===0?.125:.083,[steel,silver,rust,steel][j],j===2?k.enamel:metal)
    }
    for(let j=0;j<3;j++){
      const x=s*(2.35+j*.28),y=roof-.16
      tube(origin,[[x,y,front],[x,y,mid],[x,y,aft]],.122,j?steel:stone,metal)
    }
    // Upper maintenance walkway, fascia and handrails.
    box(origin,s*3.59,1.345,mid,1.68,.19,span,carbon,.022)
    box(origin,s*2.77,1.341,mid,.087,.25,span,steel,.015,metal)
    box(origin,s*2.718,1.407,mid,.023,.033,span,amber)
    const access=ladderZ
    const runs=[[front,access-.5],[access+.5,cross-.836],[cross+.836,aft]]
    for(const [lo,hi] of runs)for(const h of [1.95,2.4]){
      const rail=z=>[s*2.885,h,z]
      tube(origin,[rail(lo),rail((lo+hi)/2),rail(hi)],h>2?.032:.018,h>2?amber:silver,h>2?k.enamel:metal)
    }
    {
      const ladder=frame(origin,s*2.556,floor,access,0,-s*pi/2)
      for(const sign of both){
        const x=.327*sign
        box(ladder,x,1.376,0,.07,2.752,.088,steel,.009,metal)
        box(ladder,x,.038,0,.159,.076,.289,carbon,.021)
        tube(ladder,[[x,.012,.05],[x,2.384,.05],[x,2.756,.032],[x,3.569,.032],[x,3.641,-.09],[x,3.641,-.35]],.027,amber,k.enamel,5)
        box(ladder,sign*.50,3.167,-.329,.034,1.032,.054,steel)
        box(ladder,sign*.329,1.49,.084,.04,1.51,.018,glow,0,lamp)
        for(const y of [.252,1.277,2.541])box(ladder,x,y,-.143,.123,.109,.377,steel,.007)
      }
      for(let j=1;j<=9;j++){
        const y=j*.297
        box(ladder,0,y,0,.607,.058,.101,silver,.007,metal)
        for(let i=-4;i<=4;i++)box(ladder,i*.056,y+.029,0,.019,.006,.095,carbon)
      }
      box(ladder,0,2.57,-.085,.578,.162,.042,carbon)
      label(ladder,0,2.568,-.061,.501,.081,'检 修   02','#eab67c')
    }
    for(let i=0;i<count;i++){
      const z=front+bay*(i+.5),wall=frame(origin,s*4.37,2.545,z,0,-s*pi/2)
      const window=i%2===0
      if(window){
        // Observation apertures open onto the same external scene as the bow.
        box(wall,0,-.638,-.091,bay,.941,.186,carbon)
        box(wall,0,1.333,-.091,bay,.462,.186,steel)
        box(wall,0,-.623,.067,2.331,.687,.131,steel,.032)
        for(const sign of both){
          box(wall,1.247*sign,.467,-.05,.388,1.28,.224,steel,.014)
          box(wall,1.044*sign,.472,.055,.104,1.28,.097,voidBlack,.013)
          box(wall,0,.469+sign*.616,.04,2.179,.091,.142,voidBlack,.019)
          box(wall,0,.467+sign*.672,.11,2.251,.078,.155,steel,.012)
          for(let j=-5;j<=5;j++)disk(wall,j*.205,.467+sign*.673,.195,.015,.012,silver)
          for(let j=-3;j<=3;j++)box(wall,sign*.61,-.592+j*.045,.14,.915,.022,.027,carbon)
          box(wall,sign*1.237,.56,.146,.039,.758,.022,blue,0,lamp)
        }
        label(wall,0,-.866,.145,1.129,.095,(s>0?'R':'L')+'   /   VIEW   0'+(i+1),'#ddd6b9')
        box(wall,0,-.151,.164,2.303,.035,.129,amber)
      }else box(wall,0,.22,-.061,bay,2.69,.13,voidBlack)
      for(let j=-1;j<=1;j++){
        const jx=j*.85
        if(!window){
          box(wall,jx,.071,.018,.825,2.13,.2,j===0?steel:carbon,.044)
          box(wall,jx,-.06,.128,.727,1.7,.067,voidBlack,.036,rubber)
          for(let r=-1;r<=1;r++){
            const cy=-.08+r*.545
            box(wall,jx,cy,.151,.671,.519,.09,(i+j+r)%4?steel:stone,.018)
            box(wall,jx,cy+.167,.202,.529,.067,.015,carbon)
            for(let l=0;l<4;l++)box(wall,jx-.21+l*.044,cy+.167,.211,.023,.021,.004,l%3?steel:glow,0,l%3?metal:lamp)
          }
        }
        const post=z+j*bay/3
        if(Math.abs(post-access)<.5||Math.abs(post-cross)<.836)continue
        box(origin,s*2.885,1.938,z+j*bay/3,.035,.994,.036,silver,0,metal)
        box(origin,s*2.885,1.545,z+j*bay/3,.083,.258,.088,steel,.007)
      }
      const section=frame(origin,s*3.486,3.896,z,pi/2,-s*pi/2,0)
      box(section,0,0,0,2.79,1.87,.145,steel,.025)
      box(section,0,0,.09,2.48,1.56,.045,carbon,.018)
      for(const h of [-.455,.455]){
        box(section,0,h,.132,2.23,.126,.036,steel)
        box(section,0,h,.155,2.1,.054,.012,0xb9cfd5,0,lamp)
      }
      box(origin,s*1.78,roof-.215,z,.697,.356,2.84,steel,.027)
      box(origin,s*1.78,roof-.401,z,.528,.049,2.686,voidBlack)
      for(const offset of both){
        const x=s*1.78+offset*.106
        box(origin,x,roof-.425,z,.164,.018,2.336,blue,0,lamp)
      }
      for(let j=-3;j<=3;j++)box(origin,s*1.78,roof-.44,z+.39*j,.573,.017,.028,carbon)
      box(origin,s*2.716,1.331,z,.02,.06,1.983,voidBlack)
      const strip=frame(origin,s*2.697,1.323,z,0,-s*pi/2)
      label(strip,0,0,0,.93,.075,'DECK   0 2    /    SEC  0'+(i+1))
      box(origin,s*2.981,1.225,z,.27,.057,2.282,steel)
      box(origin,s*2.981,1.194,z,.17,.011,2.158,blue,0,lamp)
    }
  }
  for(let i=0;i<=count;i++){
    const z=front+i*bay
    box(origin,0,roof-.213,z,5.54,.434,.214,carbon,.018)
    box(origin,0,roof-.435,z,4.49,.077,.321,steel,.016,metal)
    for(const s of both){
      const brace=frame(origin,s*2.244,2.568,z,0,0,s*.399)
      box(brace,0,0,0,.256,2.513,.222,carbon,.02)
      box(brace,-s*.141,0,0,.065,2.53,.316,stone,.012)
      for(const f of both){
        box(brace,0,0,.128*f,.165,2.486,.055,steel)
        for(let j=-3;j<=3;j++)disk(brace,0,j*.38,.16*f,.047,.024,voidBlack,rubber,8)
      }
      box(origin,s*3.63,.034,z,.283,2.73,.38,steel,.024)
      box(origin,s*3.456,.013,z,.108,2.58,.292,stone,.02)
      box(origin,s*3.411,.12,z,.062,.4,.31,rust)
      box(origin,s*3.39,.128,z,.069,.276,.058,glow,0,lamp)
    }
  }
  for(let i=0;i<count;i++){
    const z=front+bay*(i+.5)
    box(origin,0,roof-.142,z,1.006,.25,2.8,steel,.024)
    for(let j=-5;j<=5;j++){
      box(origin,0,roof-.27,z+j*.212,.861,.039,.127,carbon)
      box(origin,0,roof-.29,z+j*.212,.827,.009,.031,voidBlack)
    }
  }
}

function seat(k,m,pilot=false){
  const {box,tube,metal,rubber,label}=k
  box(m,0,.089,0,.61,.163,.72,carbon,.031)
  box(m,0,.245,0,.336,.317,.355,silver,.03,metal)
  box(m,0,.455,0,.586,.143,.597,voidBlack,.057,rubber)
  for(const s of both){
    const rail=frame(m,s*.267,.55,0)
    box(rail,0,0,.064,.122,.268,.41,steel,.044,metal)
    box(rail,0,.16,-.011,.102,.06,.465,carbon,.017,rubber)
    if(!pilot)tube(rail,[[0,.097,.191],[0,.29,.33],[0,.59,.397],[0,.729,.361]],.028,silver)
  }
  const shell=frame(m,0,pilot?.487:.839,.257,.128)
  box(shell,0,0,0,.58,.81,.14,carbon,.065,rubber)
  for(let j=-1;j<2;j++)box(shell,0,j*.167,-.077,.394,.154,.078,0x413f3a,.035,rubber)
  if(!pilot)box(shell,0,.472,.012,.392,.218,.172,voidBlack,.041,rubber)
  box(shell,0,.056,.079,.454,.596,.062,steel,.027)
  box(shell,0,.052,.116,.347,.462,.023,carbon,.015)
  label(shell,0,.111,.129,.171,.059,'LOCK','#d4bd85')
  for(const s of both){
    box(shell,s*.16,.152,-.126,.054,.502,.026,blackWebbing,.008,rubber)
    box(shell,s*.124,.002,.13,.041,.348,.009,rust)
  }
}
const blackWebbing=0x211f19

function workspaces(group,k){
  const {box,tube,label,disk,rubber,metal,lamp}=k
  const screens=[false,true].map(system=>new T.MeshBasicMaterial({
    map:surface(512,288,(...args)=>scopes(...args,system)),toneMapped:false}))
  const plane=new T.PlaneGeometry(.831,.467)
  for(const s of both)for(let i=0;i<count;i++){
    const z=front+bay*(i+.5),m=frame(origin,s*side,0,z,0,-s*pi/2)
    const window=i===0||i===2,stores=i===4||i===3&&s<0
    box(m,0,-.928,-.037,bay,.76,.139,steel)
    box(m,0,1.104,-.037,bay,.443,.139,steel)
    for(const t of both)box(m,t*1.269,.118,.014,.351,1.65,.198,carbon,.016)
    if(window){
      for(const t of both){
        box(m,t*1.109,.148,.156,.126,1.53,.285,voidBlack,.025,rubber)
        box(m,t*1.094,.148,.31,.172,1.578,.102,steel,.012)
        box(m,0,.157+t*.7,.163,2.244,.149,.315,carbon,.015,rubber)
        box(m,0,.157+t*.701,.345,2.154,.087,.118,steel,.017,metal)
        box(m,t*.831,-.636,.425,.425,.104,.084,amber,.009)
      }
      box(m,0,.144,.229,.085,1.41,.189,steel,.013)
      for(let j=-4;j<=4;j++)disk(m,.218*j,.865,.407,.013,.008,silver)
      box(m,0,-.935,.32,2.54,.649,.54,carbon,.018)
      for(let j=-1;j<=1;j++){
        box(m,.791*j,-.931,.617,.751,.497,.105,steel,.026)
        for(let n=-3;n<=3;n++)box(m,.791*j,-.929+.045*n,.672,.549,.021,.005,carbon)
        box(m,.894*j,-.844,.956,.042,.747,.052,silver,0,metal)
      }
      tube(m,[[-1.15,-1,.642],[-1.15,-.431,.906],[-1,-.365,.965],[1,-.365,.965],[1.15,-.431,.906],[1.15,-1,.642]],.031,amber,k.enamel,5)
      continue
    }
    box(m,0,.131,-.012,bay,1.889,.117,voidBlack)
    if(stores){
      for(let j=-1;j<=1;j++){
        const p=frame(m,.841*j,0,0)
        const rescue=j===0&&i===4
        box(p,0,-.064,.534,.82,2.375,1.042,carbon,.046)
        for(const t of both){
          const b=frame(p,0,t*.546-.055,1.061)
          box(b,0,0,0,.76,1.042,.152,rescue?rust:steel,.033)
          box(b,0,.002,.079,.649,.943,.046,rescue?rust:stone,.023)
          box(b,0,-.241,.105,.408,.126,.033,carbon,.009)
          box(b,0,-.239,.131,.316,.035,.034,silver,.009,metal)
          if(rescue){
            label(b,0,.145,.104,.461,.257,'+')
            label(b,0,-.067,.104,.46,.089,'急  救')
          }else{
            label(b,0,.122,.105,.49,.302,(s>0?'R':'L')+(6*i+2*j+(t>0?1:2)),'#2c3334')
            label(b,0,-.094,.105,.52,.057,'EQUIPMENT','#2d2e30')
          }
          for(const r of both)box(b,r*.345,0,.088,.022,.987,.035,carbon)
        }
      }
      continue
    }
    // Recessed workstations. Each monitor is a physical item on a pivot.
    box(m,0,-.692,.53,2.619,1.084,.936,carbon,.042)
    box(m,0,-.364,.901,2.51,.157,.982,steel,.034)
    for(const t of both){
      box(m,t*.759,-.36,1.404,.72,.057,.036,carbon)
      label(m,t*.759,-.36,1.424,.549,.041,t<0?'MANUAL   /   02':'EMERGENCY STOP')
      for(const edge of both)disk(m,t*.759+edge*.331,-.36,1.426,.014,.009,silver)
      box(m,t*1.181,-.364,1.397,.083,.084,.023,rust)
    }
    box(m,0,-.27,1.038,2.446,.041,.624,voidBlack,.013,rubber)
    box(m,0,.469,.32,2.52,1.489,.446,steel,.033)
    for(const t of both){
      const p=frame(m,t*.538,.289,.788,-.096,-t*.153)
      box(p,0,0,-.097,.968,.625,.183,voidBlack,.032)
      box(p,0,0,-.007,.906,.539,.026,steel,.01)
      meshAt(group,frame(p,0,0,.008),plane,screens[Number(t===s)])
      box(p,0,.417,-.014,.953,.123,.193,carbon,.011)
      box(p,0,-.256,.006,.203,.014,.009,carbon)
      for(const side of both){
        for(const y of [-.251,.251])disk(p,side*.429,y,.008,.011,.011,silver)
        tube(p,[[side*.356,-.289,-.07],[side*.349,-.381,-.065],[side*.273,-.419,-.182],[side*.281,-.421,-.249]],.018,voidBlack,rubber,3)
      }
      const q=frame(m,t*.55,-.215,1.156,-1.32)
      box(q,0,0,0,.865,.322,.032,carbon,.014)
      for(let j=-5;j<=5;j++){
        box(p,j*.073,.417,.088,.049,.036,.008,j%3?steel:glow,0,j%3?metal:lamp)
        for(let n=-1;n<=1;n++)box(q,j*.063,n*.061,.027,.044,.039,.034,n||j%2?steel:blue,0,n||j%2?rubber:lamp)
      }
      for(const edge of both){
        const knob=frame(q,edge*.381,0,.033)
        disk(knob,0,0,0,.038,.041,t*edge>0?rust:silver,k.enamel)
        box(knob,0,.014,.022,.006,.029,.003,bone)
      }
      box(m,t*.925,-.856,1,.549,.741,.396,steel,.014)
      for(let j=-2;j<=2;j++)box(m,t*.925,-.875+.123*j,1.2,.486,.109,.081,carbon,.009)
    }
    label(m,0,.972,.557,1.42,.112,s<0?'动力监控    /    PROPULSION':'轨道测绘    /    NAVIGATION')
    if(s<0)seat(k,frame(m,.245,floor,1.593))
  }
}

// Axial pressure door, 2.14 m clear height. The upper bulkhead is independent
// of the door so there is always a familiar vertical reference in the hall.
function bulkheads(k,transfer){
  const {box,disk,tube,label,rubber,lamp,metal}=k
  const back=frame(origin,0,floor,aft,0,pi)
  box(back,0,2.64,-.131,9.1,5.55,.26,carbon)
  box(back,0,2.242,.017,4.744,4.484,.095,steel,.046)
  box(back,0,3.422,.11,3.76,1.905,.14,carbon,.035)
  const sign=frame(origin,0,upper+.51,cross-.942,0,pi)
  box(sign,0,0,0,1.47,.977,.104,steel,.029)
  box(sign,0,0,.055,1.407,.927,.02,carbon)
  label(sign,0,.066,.067,1.075,.806,'01','#dcd8c8')
  label(sign,0,-.321,.067,1.133,.103,'舰  桥   /   BRIDGE','#ffc277')
  label(back,0,4.062,.184,2.683,.324,'02    /    检 修 廊','#d3d6d1')
  for(let i=-4;i<=4;i++)box(back,i*.315,3.241,.186,.229,.865,.076,steel,.01)
  for(const s of both){
    const b=frame(back,s*2.962,2.364,.131)
    for(let j=-1;j<=1;j++){
      box(b,0,1.497*j,0,1.431,1.445,.162,steel,.016)
      for(let l=-5;l<=5;l++)box(b,0,l*.099+1.497*j,.091,1.177,.071,.017,carbon)
    }
    for(let j=0;j<3;j++){
      const x=s*(1.55+j*.196)
      tube(back,[[x,0,.232],[x,1.74,.232],[x,2.65,.232],[x,3.67,.232],[x-s*.344,4.07,.232],[x-s*.55,4.407,.232],[x-s*.55,5.2,.232]],.08,j?steel:rust,j?metal:k.enamel,3)
    }
    for(const y of [.14,1.71,2.56,3.49])box(back,s*1.768,y,.237,.711,.11,.238,steel,.013)
    box(back,s*1.305,1.21,.186,.199,2.422,.279,voidBlack,.024)
    box(back,s*1.305,1.29,.333,.071,2.036,.024,blue,0,lamp)
    box(back,s*.533,1.121,.128,1.046,2.225,.085,stone,.016)
    box(back,s*.474,1.159,.18,.796,1.81,.035,bone,.009)
    box(back,s*.051,1.107,.194,.069,2.208,.039,steel)
    for(const y of [.274,.972]){
      box(back,s*.454,y,.213,.742,.126,.043,steel,.01)
      box(back,s*.454,y,.237,.564,.041,.02,carbon)
    }
    const bevel=frame(back,s*.962,2.088,.193,0,0,-s*pi/4)
    box(bevel,0,0,.012,.674,.153,.137,carbon,.013)
    box(bevel,0,0,.079,.604,.076,.033,amber)
    box(back,s*1.079,1.001,.253,.149,1.909,.17,steel,.016)
    for(let j=0;j<6;j++){
      disk(back,s*1.076,.157+.304*j,.344,.037,.016,carbon,rubber)
      disk(back,s*1.076,.157+.304*j,.357,.019,.017,silver)
    }
    box(back,s*.404,1.577,.216,.471,.308,.055,steel,.053)
    box(back,s*.404,1.577,.246,.366,.216,.016,voidBlack,.043,rubber)
    box(back,s*.405,1.615,.259,.295,.013,.009,0x94acaf,0,lamp)
    label(back,s*.433,.684,.202,.476,.183,s>0?'02':'A','#252b31')
    box(back,s*.432,1.212,.202,.714,.092,.008,rust)
  }
  box(back,0,2.342,.231,2.443,.278,.207,voidBlack,.024)
  label(back,0,2.342,.34,1.267,.139,'气密门　/　AFT')
  box(back,0,2.508,.302,2.062,.063,.12,glow,0,lamp)
  const panel=frame(back,1.793,1.281,.386)
  box(panel,0,0,0,.465,.672,.149,carbon,.031)
  box(panel,0,.085,.081,.334,.311,.025,voidBlack,.009)
  label(panel,0,.092,.097,.282,.085,'锁 闭','#fec891')
  disk(panel,0,-.159,.102,.083,.055,rust,k.enamel)
  const forward=frame(origin,0,floor,front)
  box(forward,0,3.67,-.133,9.1,3.4,.247,carbon)
  box(forward,0,2.147,.051,3.921,.385,.253,steel,.017)
  box(forward,0,2.158,.194,3.123,.291,.033,voidBlack)
  label(forward,0,2.159,.215,2.153,.169,'驾驶位    /    FLIGHT')
  box(forward,0,3.341,.095,4,1.714,.169,steel,.02)
  for(let i=-4;i<=4;i++)box(forward,0,3.4+i*.143,.207,3.54,.077,.079,carbon)
  box(forward,0,.14,-.071,2.381,.348,.41,steel)
  box(forward,0,.119,.354,2.373,.237,.332,carbon,.014)
  for(const y of [.238,.31])box(forward,0,y,y<.3?.489:.124,2.37,.017,.062,amber)
  for(const s of both){
    box(forward,s*1.259,1.081,.042,.208,2.199,.268,steel,.016)
    box(forward,s*1.259,1.291,.181,.052,1.236,.017,blue,0,lamp)
    // At a sealed berth the forward starboard cabinet retracts into the
    // upper housing to leave a clear portal beside the pressure cockpit.
    if(transfer&&s===1){
      box(forward,1.445,1.08,-.108,.48,2.16,.179,carbon)
      box(forward,4.024,1.08,-.108,1.334,2.16,.179,carbon)
      box(forward,2.585,3.33,.047,1.656,2.488,.18,steel,.011)
      continue
    }
    box(forward,s*2.953,1.124,-.108,3.537,2.31,.179,carbon)
    box(forward,s*2.585,2.354,.047,1.656,4.426,.18,steel,.011)
    const locker=frame(forward,s*2.607,1.232,.146)
    for(const t of both){
      box(locker,t*.375,0,0,.698,2.273,.108,carbon,.02)
      for(let l=-3;l<=3;l++){
        box(locker,t*.375,l*.296,.074,.606,.268,.109,steel,.009)
        box(locker,t*.375,l*.296,.137,.456,.109,.039,voidBlack)
        box(locker,t*.485,l*.296,.158,.024,.042,.009,l%3?glow:blue,0,lamp)
      }
      tube(locker,[[t*.266,1.1,.118],[t*.266,1.249,.246],[t*.266,1.955,.246],[t*.266,2.752,.232],[t*.266,3.75,.212]],.087,silver)
    }
  }
  pilotSeat(k)
}

export function pilotSeat(k){
  seat(k,frame(origin,0,-.949,-.086),true)
}

export function bridgeInterior(scene,transfer=false){
  const room=new T.Group()
  scene.add(room)
  const k=cabinKit(room)
  flooring(room,k)
  ribs(k)
  galleries(k)
  workspaces(room,k)
  bulkheads(k,transfer)
  k.build()
  return room
}

export function commandDeck(scene,compact){
  const room=bridgeInterior(scene)
  const {player,operator}=pressureSuit()
  room.add(player,operator)
  const stride=animateSuit(player),work=animateSuit(operator)
  const stationed={x:2.652,z:front+1.5*bay-.352,floor,facing:pi/2,stride:0,distance:0,clock:0}
  // Fixed soft ambient occlusion under the boots and furniture.
  const soft=surface(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48)
    g.addColorStop(0,'#00030ae1');g.addColorStop(.43,'#01040b96');g.addColorStop(1,'#00000000')
    c.fillStyle=g;c.fillRect(0,0,96,96)
  })
  const shade=new T.MeshBasicMaterial({map:soft,depthWrite:false,transparent:true})
  const shadow=(x,z,w,d)=>meshAt(room,frame(origin,x,floor+.003,z,-pi/2),new T.PlaneGeometry(w,d),shade)
  const feet=shadow(0,0,1.13,.87),other=shadow(stationed.x,stationed.z,.96,1.09)
  shadow(-2.8,front+1.5*bay-.245,1.94,1.88)
  // Two light samples interpolate between the nearest overhead strips.
  const galleryLights=both.map(()=>{
    const lamp=new T.PointLight(0xc4dcf6,0,4.72,2)
    room.add(lamp)
    return lamp
  })
  const lamps=[]
  for(const s of both){
    const fill=new T.PointLight(s>0?0x9bcdff:0xffd1a6,4,3.3,2)
    fill.position.set(s*2.64,1.082,front+bay*1.5)
    room.add(fill);lamps.push(fill)
  }
  for(const z of [front+bay*1.17,front+bay*3.85]){
    const ceiling=new T.PointLight(0xc6ddff,24,7.9,2)
    ceiling.position.set(.37,roof-.86,z)
    room.add(ceiling);lamps.push(ceiling)
  }
  const hatch=new T.PointLight(0xffb577,5.5,4.05,2)
  hatch.position.set(-.54,1.011,aft-1.578)
  const flood=new T.SpotLight(0xfff1d9,44,9,1,.59,2)
  flood.castShadow=!compact
  flood.shadow.mapSize.setScalar(1024)
  flood.shadow.normalBias=.008
  flood.shadow.bias=-.00029
  flood.shadow.camera.near=.42
  room.add(hatch,flood,flood.target)
  function update(walk,f,time,lit){
    const z=walk?.z??4.75
    const active=lit||walk
    const power=active?1:.18
    flood.position.set(-1.62,roof-.61,Math.max(1.51,z-1.87))
    flood.target.position.set(0,-.12,z)
    flood.intensity=49*power
    for(const light of lamps)light.intensity=(light.distance<4?4.3:26)*power
    hatch.intensity=6.3*power
    const location=(z-front)/bay-.5,before=Math.floor(location)
    for(const [i,lamp] of galleryLights.entries()){
      const index=before+i
      const y=walk?.floor??floor
      lamp.intensity=8.2*Math.max(0,1-Math.abs(location-index))*T.MathUtils.smoothstep(y,0,upper)
      lamp.position.set(walk?.x??0,3.503,front+(.5+index)*bay)
    }
    player.visible=!!walk?.visible
    feet.visible=!!walk&&!walk.climb
    if(walk){
      stride(walk)
      feet.position.set(walk.x,walk.floor+.004,z)
    }
    operator.visible=other.visible=!!walk||!f.helm.preparing&&!f.cruise&&!f.helm.recovery&&!f.air
    stationed.clock=walk?.clock??time
    if(operator.visible)work(stationed,true)
  }
  return {room,update}
}

// Grated upper deck with a continuous walkway around the aft bulkhead.
// The openings in the rails coincide with the ladder and crossover bounds.
function galleries(k){
  const {box,tube,metal,label,lamp}=k
  const spanX=5.56
  box(origin,0,upper-.095,cross,spanX,.19,1.705,carbon,.017)
  box(origin,0,upper-.216,cross,spanX,.058,1.363,steel,.009)
  for(const s of both){
    const z=cross+s*.834
    box(origin,0,upper-.105,z,spanX,.22,.095,steel,.013)
    box(origin,0,upper-.02,z,spanX,.034,.111,amber)
    for(const h of [.51,.96]){
      const y=upper+h
      tube(origin,[[-2.901,y,z],[0,y,z],[2.901,y,z]],h>.6?.032:.02,h>.6?amber:silver,h>.6?k.enamel:metal)
    }
    for(let j=-3;j<=3;j++){
      box(origin,j*.957,upper+.481,z,.039,.961,.04,silver,0,metal)
      box(origin,j*.957,upper+.06,z,.066,.143,.064,steel,.006)
    }
    box(origin,0,upper-.155,cross+s*.451,5.149,.128,.185,carbon)
    box(origin,0,upper-.221,cross+s*.451,4.943,.015,.137,blue,0,lamp)
    for(let i=0;i<15;i++){
      const z=front+(i+.5)*(aft-front)/15
      const tile=frame(origin,s*3.536,upper,z,-pi/2,0,-s*pi/2)
      box(tile,0,0,0,.949,1.51,.019,steel)
      box(tile,0,0,.012,.876,1.222,.012,carbon)
      for(let j=-4;j<=4;j++)box(tile,j*.092,0,.022,.056,1.154,.007,steel,0,metal)
      for(const sign of both)box(tile,0,sign*.671,.012,.882,.037,.013,amber)
      if(i===10)label(tile,0,0,.03,.706,.223,'02   ▼','#fae4bd','#473c2c')
    }
    for(let j=0;j<count;j++){
      const z=front+bay*(j+.5)
      box(origin,s*3.69,3.693,z,.119,.049,2.142,blue,0,lamp)
      box(origin,s*4.023,upper+.188,z,.026,.085,2.412,voidBlack)
      box(origin,s*4.005,upper+.196,z,.016,.027,2.16,j%2?glow:blue,0,lamp)
    }
    const end=frame(origin,s*3.462,2.809,front+.253)
    box(end,0,0,0,1.43,2.387,.161,steel,.025)
    box(end,0,.101,.095,1.21,1.914,.162,carbon,.016)
    label(end,0,.342,.18,.826,.524,s<0?'L 02':'R 02')
    label(end,0,-.138,.18,.99,.116,'检 修 廊   /   FWD','#d7af71')
    box(end,0,.808,.185,.879,.045,.106,blue,0,lamp)
  }
  for(let j=-3;j<=3;j++){
    const x=j*.778
    box(origin,x,upper+.006,cross,.764,.015,1.585,steel)
    for(let l=-4;l<=4;l++)box(origin,x,upper+.014,cross+l*.157,.708,.011,.062,carbon)
  }
  // The light source is above the crossing, clear of the upper walkway.
  box(origin,0,3.48,cross,3.684,.182,.382,carbon,.017)
  box(origin,0,3.378,cross,3.46,.027,.217,blue,0,lamp)
}

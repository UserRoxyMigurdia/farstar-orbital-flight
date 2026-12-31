import * as T from 'three'
import {frame,origin as o,meshAt} from './cabin-kit.js'
import {travel,passageSeconds} from './lift-motion.js'

const pi=Math.PI,black=0x142027,steel=0x4a595e,shell=0xa6aca7,gold=0xc1853b
const ice=0xd2e8f1,amber=0xffc782

// Reflect only the fixed luminaires and the return door in the clear panes.
// All intersections use metres in car coordinates: no reflection capture or
// second view of the Earth. Keep the centre transparent even in darkness.
function glazing(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 pt;
      varying vec3 face;
      varying vec2 st;
      void main(){
        pt=(modelMatrix*vec4(position,1.)).xyz;
        face=mat3(modelMatrix)*normal;
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec3 pt;
      varying vec3 face;
      varying vec2 st;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 view=normalize(pt-cameraPosition);
        vec3 n=normalize(face);
        vec3 r=reflect(view,n);
        float grazing=pow(1.-abs(dot(view,n)),4.);
        vec3 lamp=pt+r*(3.94-pt.y)/max(.001,r.y);
        float strip=abs(abs(lamp.x)-2.3);
        float lit=(1.-smoothstep(.04,.18,strip))+.19*exp(-strip*2.7);
        lit*=step(.001,r.y)*smoothstep(-6.,-5.,lamp.z)*(1.-smoothstep(4.,5.,lamp.z));
        vec3 exitPoint=pt+r*(4.7-pt.z)/max(.001,r.z);
        float sill=abs(abs(exitPoint.x)-2.39);
        float jamb=exp(-sill*8.)*smoothstep(0.,.4,exitPoint.y)*(1.-smoothstep(3.,3.6,exitPoint.y))*step(.001,r.z);
        vec2 d=min(st,1.-st);
        float seal=1.-smoothstep(.006,.026,min(d.x,d.y));
        vec3 color=mix(vec3(.055,.16,.225),vec3(.84,.92,1.),.68*lit);
        color+=vec3(.54,.25,.05)*jamb;
        gl_FragColor=vec4(color,.081+.25*grazing+.17*lit+.136*jamb+.21*seal);
        #include <colorspace_fragment>
      }`
  })
}

// The cabin route board is driven by the same lock and orbit clock as the
// real trip. The two inset displays share this one canvas and upload.
function routeBoard(k){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=384
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const panel=new T.MeshBasicMaterial({map,toneMapped:false})
  const {box}=k
  for(const s of [-1,1]){
    const header=s>0?frame(o,0,3.662,-5.608):frame(o,0,3.793,4.623,0,pi)
    const w=s>0?5.94:4.71,h=s>0?.86:.693
    box(header,0,0,0,w+.19,h+.133,.249,steel,.04)
    box(header,0,0,.129,w+.082,h+.052,.044,black)
    k.panel(header,0,0,.154,w,h,panel,{x:.001,y:226/384,w:.998,h:156/384})
    const base=frame(o,s*3.567,1.38,-5.79)
    box(base,0,-.81,-.043,.162,1.466,.201,steel)
    box(base,0,0,0,1.154,.561,.164,black,.032)
    box(base,0,-.287,.017,1.06,.039,.175,gold)
    k.panel(base,0,0,.086,1.029,.458,panel,{x:s<0?.001:.501,y:.004,w:.498,h:220/384})
  }
  const paper='#e1edef',warm='#ffc474',green='#8bdbcb',quiet='#87a4b0'
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function text(v,x,y,h,color=paper,right=false){
    ctx.fillStyle=color
    ctx.textAlign=right?'right':'left'
    ctx.font='bold '+h+'px Consolas,"Microsoft YaHei",sans-serif'
    ctx.fillText(v,x,y)
  }
  let last=-1,previous=''
  return (p,door)=>{
    const ride=p.ride,h=Math.max(0,p.height)
    const down=ride?ride.down:h>travel/2
    const locked=door<.01,open=door>.99
    const calling=p.dwell>0,arrived=!p.armed&&!ride
    const key=[!!ride,down,locked,open,calling,arrived,p.freight.ship.at,p.freight.cargo.at].join()
    if(key===previous&&(!ride&&!calling||p.clock-last<(calling?.1:.2)&&p.clock>=last))return
    previous=key;last=p.clock
    const height=h>=10000?(h/1000).toFixed(h>100000?0:1)+' km':Math.round(h)+' m'
    const status=locked?'已锁紧':open?'已开启':'联锁中'
    const left=ride?Math.max(0,passageSeconds-(ride.seconds??0)):0
    const progress=calling?p.dwell/2.5:down?1-h/travel:h/travel
    rect(0,0,1024,384,'#07151d')
    rect(26,18,7,91,ride?green:warm)
    text('ITA     SQ  /  01',54,45,26,quiet)
    const destination=down?'↓   赤道基地    EQUATOR':'↑   双阙    SHUANGQUE'
    const cue=calling?'即将发车    /    '+(2.5-p.dwell).toFixed(1)+' s':
      arrived?'请离开感应区    /    EXIT ZONE':'站定发车    /    STAND  2.5 s'
    text(ride?destination:cue,52,103,45)
    text(ride?'ALT   /   高度':'NEXT   /   目的地',984,47,23,quiet,true)
    text(ride?height:down?'↓  赤道基地':'↑  双阙',984,102,47,warm,true)
    rect(27,130,960,5,'#34464c')
    rect(27,130,960*progress,5,green)
    rect(27+954*progress,125,8,15,paper)
    for(const x of [24,536]){
      rect(x,180,5,25,green)
      rect(x,222,462,2,'#365363')
    }
    text('01    TRANSIT   /   运行',44,202,24)
    text('02    AIRLOCK   /   车门',556,202,24)
    text('垂直速度',26,278,22,quiet)
    text((ride?.velocity||0).toFixed(1)+' m/s',480,282,40,paper,true)
    text(ride?'预计剩余':'停靠',26,344,22,quiet)
    const two=n=>String(Math.floor(n)).padStart(2,'0')
    text(ride?two(left/3600)+' h  '+two(left/60%60)+' min':down?'双阙换乘港':'赤道基地',480,346,35,warm,true)
    text(status,536,278,39,locked?green:warm)
    text(locked?'LOCKED':open?'OPEN':'INTERLOCK',995,277,28,paper,true)
    text('H  /  '+(p.freight.ship.at==='onboard'?'YX-08':'空舱'),536,344,26,quiet)
    text('C  /  '+(p.freight.cargo.at==='onboard'?'40 柜':'空舱'),995,344,26,quiet,true)
    map.needsUpdate=true
  }
}

export function observatory(root,k){
  const {box,lamp,metal}=k
  const glass=glazing()
  meshAt(root,frame(o,0,0,-2.74,-pi/2),new T.PlaneGeometry(8.8,5.78),glass)
  meshAt(root,frame(o,0,2.12,-5.99),new T.PlaneGeometry(10,4.25),glass)
  k.floor(o,0,.002,2.628,9.98,4.88,0x707977,9,4)
  // A structural grid beneath the laminated walking surface. The central
  // sight line remains open to the Earth, without a projecting handrail.
  for(const z of [-5.61,-3.78,-1.901,.016]){
    box(o,0,-.171,z,8.81,.262,.107,steel)
    box(o,0,-.043,z,8.81,.061,.144,black)
    box(o,0,-.018,z,8.81,.022,.052,shell)
  }
  for(const s of [-1,1]){
    for(const x of [1.871,3.367]){
      box(o,s*x,-.119,-2.814,.137,.209,5.59,black)
      box(o,s*x,-.024,-2.814,.094,.037,5.59,steel)
      for(const z of [-5.61,-3.78,-1.901,.016]){
        box(o,s*x,-.029,z,.272,.051,.224,steel)
        box(o,s*x,-.009,z,.141,.017,.131,black)
      }
    }
    for(const z of [-4.7,-2.83,-.946]){
      box(o,s*4.157,-.115,z,.44,.178,1.782,black)
      for(let i=-5;i<=5;i++)box(o,s*4.16,-.024,z+i*.148,.329,.023,.067,steel)
    }
    // Structural corner gussets, dogged jambs and the inner glazing seal.
    box(o,s*4.499,1.818,-5.746,.831,3.77,.307,steel)
    box(o,s*4.456,1.992,-5.551,.39,3.152,.127,black)
    box(o,s*4.451,2.537,-5.481,.081,1.198,.044,ice,0,lamp)
    box(o,s*2.99,1.737,-5.831,.129,3.52,.304,steel)
    box(o,s*2.99,1.731,-5.661,.051,3.39,.041,black)
    for(const y of [.662,2.8]){
      box(o,s*2.99,y,-5.625,.202,.32,.117,black)
      box(o,s*2.99,y,-5.547,.12,.197,.05,gold)
    }
    for(const [y,a] of [[.39,-s],[3.16,s]]){
      const joint=frame(o,s*2.645,y,-5.792,0,0,a*pi*.25)
      box(joint,0,0,0,.247,1.063,.382,steel)
      box(joint,0,0,.206,.101,.806,.044,black)
    }
    box(o,s*1.49,.178,-5.795,2.976,.226,.278,black)
    box(o,s*1.49,.297,-5.795,2.91,.019,.208,shell)
    box(o,s*3.738,3.746,-5.732,1.277,.416,.359,black)
    for(let j=-4;j<=4;j++)box(o,s*3.738+j*.112,3.746,-5.517,.053,.316,.105,steel)
    for(const z of [-3.32,-.024,2.62,3.65]){
      const arch=frame(o,s*3.693,3.766,z,0,0,s*1.12)
      box(arch,0,0,0,.236,2.579,.304,steel)
      box(arch,0,0,0,.137,2.176,.34,black)
      box(o,s*2.452,4.003,z,.438,.431,.427,steel)
      box(o,s*2.454,3.767,z,.346,.043,.332,amber,0,lamp)
    }
    for(const y of [1.13,2.66]){
      box(o,s*2.448,y,4.62,.261,.35,.281,black)
      box(o,s*2.448,y,4.469,.16,.219,.044,gold)
    }
    box(o,s*2.756,1.704,4.519,.149,2.531,.132,black)
    box(o,s*2.749,1.704,4.446,.068,2.321,.027,ice,0,lamp)
    for(const z of [1.45,2.71,3.97]){
      box(o,s*3.664,.009,z,1.836,.013,.098,steel,0,metal)
      for(let i=0;i<7;i++)box(o,s*(2.989+i*.219),.019,z,.13,.012,.066,gold)
    }
  }
  return routeBoard(k)
}

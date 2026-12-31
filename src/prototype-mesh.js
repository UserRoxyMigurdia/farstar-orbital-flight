import * as T from 'three'
import {decode} from '../design/lineage.js'
import {tower,cargo,torus} from '../design/ships.js'
import {group,box,tube,hoop,slab,rod,sector,nozzle,polar,pi,tau,sym,circle,span} from '../design/form.js'
import {hold} from './cargo-layout.js'
import {prototypes} from './prototypes.js'
import {spokeA,spokeB,ringPlane,pilotDepth} from './halo-layout.js'
import {finish,contactShadows} from './surfaces.js'
import {exhaust} from './leviathan.js'
import {fieldLights,winding} from './field-light.js'
import {panelFinishes,patina} from './hull-finish.js'
import {glow} from './hardware.js'
import {batch} from './science-ships.js'

const V=(...v)=>new T.Vector3(...v)
const metal=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false})
const skin=(part,name)=>{part.userData.surface=name;return part}
function sign(g,p,w,h,angle=[0,0,0],region=[0,0,1024,512]){
  const geo=new T.PlaneGeometry(w,h),uv=geo.attributes.uv
  const [x,y,s,t]=region
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(x+s*uv.getX(i))/1024,1-(y+t*(1-uv.getY(i)))/1024)
  }
  const plate=new T.Mesh(geo,finish.dark)
  plate.position.set(...p);plate.rotation.set(...angle)
  g.add(skin(plate,'registry'))
  return plate
}
const decal={
  caution:[0,512,512,128],white:[512,512,512,128],rcs:[0,768,512,128],
  hold:[512,768,512,128],access:[0,896,512,128],lift:[512,896,512,128]
}
const facing=k=>[0,k<0?pi:0,0]
// Built in a local XY plane. The plate, gasket, rim and latch stand clear
// of each other, so the sunlight moves across the steps as the ship turns.
function hatch(parent,point,turn,size=1){
  const h=group(parent,point,turn)
  h.scale.setScalar(size)
  const axis=group(h,undefined,[0,-pi/2,0])
  skin(tube(axis,[0,0,0],.21,1.03,1,.99,12),'carbon')
  skin(tube(axis,[.115,0,0],.12,.92,1,.9,12),'titanium')
  skin(tube(axis,[.18,0,0],.081,.79,1,.76,20),'dark')
  skin(tube(axis,[.235,0,0],.092,.67,1,.67,20),'shield')
  skin(hoop(axis,[.206,0,0],.745,.039,1,24),'nickel')
  circle(12,a=>skin(box(h,[.86*Math.cos(a),.86*Math.sin(a),.19],[.096,.096,.09]),'alloy'))
  for(const k of sym){
    skin(box(h,[.67,k*.28,.31],[.4,.154,.12]),'rails')
    skin(box(h,[-.69,k*.28,.28],[.27,.13,.18]),'alloy')
  }
  skin(box(h,[-.19,-.19,.32],[.45,.17,.095]),'carbon')
  skin(box(h,[-.19,-.19,.391],[.37,.062,.06]),'resin')
  sign(h,[0,.17,.289],1.03,.26,undefined,decal.access)
}
// Clearance above the skin for a gloved hand. Grab loops are segmented
// so the portable restraints can be clipped around a single panel.
function grabs(parent,at,n,along=1.08,angle=0){
  const h=group(parent,at,[0,0,angle])
  for(let i=0;i<n;i++){
    const x=i*along,a=along*.345
    skin(box(h,[x,0,.135],[2*a+.058,.058,.056]),i%4===0?'rails':'nickel')
    for(const k of sym)skin(box(h,[x+k*a,0,.053],[.061,.079,.187]),'burnt')
  }
}
// Paired utility lines, insulated clamps and bolted covers form a single
// replaceable assembly on its carrier. X is the length and +Z faces out.
function trunk(parent,point,angle,width,segments){
  const h=group(parent,point,angle)
  skin(box(h,[0,0,0],[width,.72,.15]),'graphite')
  for(const k of sym){
    skin(tube(h,[0,k*.156,.14],width-.09,k>0?.082:.098,1,.083,7),k>0?'alloy':'copper')
  }
  span(segments+1,(i,u)=>{
    const x=(width-.22)*(u-.5)
    skin(box(h,[x,0,.187],[.137,.59,.23]),i%3?'burnt':'nickel')
    if(i===segments||i%3!==1)return
    const w=(width-.22)/segments
    skin(box(h,[x+.5*w,0,.217],[w-.21,.655,.161]),i%2?'shield':'titanium')
  })
}
function bellBands(jet){
  for(const x of [-.55,-.66,-1.18]){
    const radius=.63+(-x-.335)*.37/1.15+.015
    skin(hoop(jet,[x,0,0],radius,.033,1,28),x< -1?'burnt':'alloy')
  }
  circle(10,(a,i)=>{
    skin(box(jet,polar(-.367,.788,a),[.16,.214,.174],1,0,[a,0,0]),'graphite')
    skin(box(jet,polar(-.386,.89,a),[.163,.091,.115],1,0,[a,0,0]),i%2?'copper':'alloy')
  },pi/10)
}
// The 049 cargo stacks are stretched vertically and squeezed laterally.
// Keep their six engine hardpoints and the axial length of the original
// mounts, but turn the bells in a circular frame, not the cargo grid.
function freightBell(jet,scale){
  const radius=2.47
  jet.scale.y=radius/scale.y
  jet.scale.z=radius/scale.z
  for(const mesh of jet.children)mesh.geometry.dispose()
  jet.clear()
  // The liner darkens into the throat. Map the hot end of the same
  // texture to the injector instead when the engines are firing.
  const profile=[[-1.5,1],[-1.31,.964],[-1.09,.898],[-.84,.8],
    [-.62,.678],[-.45,.553],[-.36,.463],[-.29,.414],[-.21,.41]]
  for(const inside of [false,true]){
    const line=profile.map(([x,r])=>new T.Vector2(inside?r-.061:r,x))
    const geo=new T.LatheGeometry(line,48).rotateZ(-pi/2)
    if(inside){
      const uv=geo.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setY(i,.99-.98*uv.getY(i))
    }
    const bell=new T.Mesh(geo,finish.burnt)
    jet.add(skin(bell,inside?'freightLiner':'burnt'))
  }
  // Stepped heat shields and a recessed injector face. The exit centre
  // remains at local X=-1.51, the anchor used by collectPorts.
  skin(tube(jet,[-.164,0,0],.146,.85,1,.89,32),'graphite')
  skin(tube(jet,[-.239,0,0],.033,.35,1,.35,32),'chamber')
  skin(hoop(jet,[-.261,0,0],.348,.018,1,32),'copper')
  skin(hoop(jet,[-.258,0,0],.254,.012,1,32),'burnt')
  skin(hoop(jet,[-1.492,0,0],.972,.04,1,48),'nickel')
  for(const [x,r] of [[-.305,.69],[-.46,.55],[-.845,.797],[-1.31,.957]]){
    skin(hoop(jet,[x,0,0],r,.032,1,32),x>-.35?'titanium':'alloy')
  }
  circle(12,(a,i)=>{
    const p=group(jet,undefined,[a,0,0])
    skin(box(p,[-.29,.716,0],[.14,.22,.156]),i%3?'burnt':'titanium')
    skin(tube(p,[-.363,.757,0],.046,.042,1,.042,6),'nickel')
    skin(rod(p,[-.34,.697,0],[-.847,.809,0],.033,.026,1,6),i%3?'graphite':'copper')
    skin(rod(p,[-.84,.814,0],[-1.31,.972,0],.024,.019,1,6),'burnt')
  })
}
function palette(spec){
  const paints={...finish,...panelFinishes(spec),
    copper:metal(0x896747,.81,.49),resin:metal(0x944a31,.38,.68),gold:finish.foil.clone(),
    drive:lit(0x17212a),chamber:lit(0x1a1312),brake:lit(0x13151b),cabin:lit(0xfbe4bf),
    pump:lit(0x1a2223),nav:lit(0xd5411c),wrap:finish.wrap.clone(),
    rails:metal(0x8b7654,.79,.54),nickel:finish.nickel.clone(),liner:finish.liner.clone()}
  paints.gold.color.setHex(0x9e7445)
  paints.gold.roughness=.48
  paints.gold.normalScale.setScalar(.36)
  paints.nickel.color.setHex(0xada99e)
  paints.nickel.roughness=.43
  paints.wrap.color.setHex(0xaaa493)
  return paints
}

// Bake the design's transforms only once. The lower radiator has a reflected
// local frame. Reverse its triangles, keeping UVs and normals on their vertices.
function prepare(geo,material,node,paint,dna,race){
  if(node.matrixWorld.determinant()<0){
    for(const {array:a,itemSize:n} of Object.values(geo.attributes)){
      for(let i=n;i<a.length;i+=3*n)for(let j=0;j<n;j++){
        const v=a[i+j];a[i+j]=a[i+j+n];a[i+j+n]=v
      }
    }
  }
  if(!paint.metalnessMap&&geo.attributes.uv)return
  const {position:p,normal}=geo.attributes,uv=new Float32Array(2*p.count)
  const e=node.matrixWorld.elements
  const rim=node.parent===race&&node.geometry.type==='ExtrudeGeometry'
  const rx=1+.38*dna[1],ry=1-.22*dna[1]
  const sheet=material==='ceramic'||material==='tile'||material==='shield'
  const uSize=sheet?(rim?15.3:14):10.7,vSize=sheet?10.12:8.31
  const offset=rim?0:Math.sin(e[12]*6.35+e[13]*2.6+e[14]*3.23)
  for(let k=0;k<p.count;k+=3){
    const x=Math.abs(normal.getX(k)),y=Math.abs(normal.getY(k)),z=Math.abs(normal.getZ(k))
    const axis=z>Math.max(x,y)?2:y>x?1:0
    let start
    for(let i=k;i<k+3;i++){
      const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
      let u=axis===2?X:Z,v=axis===1?X:Y
      // Unroll the segmented belt so its seams follow the elliptical race.
      if(rim){
        const theta=Math.atan2(X/rx,Y/ry)
        if(i===k)start=theta
        u=(theta+tau*Math.round((start-theta)/tau))*33
        v=axis===2?Math.hypot(X/rx,Y/ry):Z
      }
      uv[2*i]=u/uSize+offset
      uv[2*i+1]=v/vSize-.37*offset
    }
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
}

function coating(id){
  return node=>{
    const {tone:t,surface,container}=node.userData
    if(surface)return surface
    if(node.parent.userData.jet){
      if(t===.18)return node.parent.userData.jet==='main'?'chamber':'brake'
      if(t===.83)return 'burnt'
      if(t===.45)return 'liner'
      return t>.91?'nickel':'graphite'
    }
    const {type,parameters}=node.geometry
    if(container){
      const {i,r,k}=container
      return ['ceramic','shield','ceramic','oxide','composite','wrap','shield'][(i+2*r+3*k)%7]
    }
    if(type==='TorusGeometry')return t<.8?'burnt':t===.93?'copper':'nickel'
    if(type==='SphereGeometry')return 'silver'
    if(type==='CylinderGeometry'){
      if(id==='cargo'&&t===.94)return 'wrap'
      if(t===.36||t===.4)return 'dark'
      if(parameters.radiusTop<.65)return t>.88?'nickel':'burnt'
      return t>.83?'ceramic':'shield'
    }
    if(id==='tower'){
      if(t===.37)return 'glass'
      if(t===.53||t===.54)return 'graphite'
      if(t===.74||t===.69)return 'rails'
      if(t===.79||t===.84)return 'shield'
      return t===.92?'shield':t===.98?'tile':'ceramic'
    }
    if(id==='cargo'){
      if(t===.29)return 'glass'
      if(t<=.45)return 'dark'
      if(t===.82||t===.85)return 'composite'
      if(t===.88||t===.91||t===.95||t===1)return 'ceramic'
      if(t===.72||t===.97)return 'alloy'
      return t<.8?'graphite':t===.9?'shield':'titanium'
    }
    if(t===.69||t===.52)return 'graphite'
    if(t===.86||t===.83)return 'burnt'
    if(t===.95)return 'shield'
    return t>=1||t===.92?'ceramic':'titanium'
  }
}

function brake(g,point,r){
  const pod=group(g,point)
  skin(tube(pod,[-.78*r,0,0],2.37*r,1.33*r,1,1.21*r,16),'shield')
  skin(hoop(pod,[-.24*r,0,0],1.31*r,.09*r),'rails')
  nozzle(pod,[0,0,0],r,[0,pi,0]).userData.jet='retro'
}
function attitude(g,point,direction,size=.44){
  const axis=V(...direction).normalize()
  const b=group(g,point,new T.Quaternion().setFromUnitVectors(V(1,0,0),axis))
  b.scale.setScalar(size)
  skin(box(b,[-.62,0,0],[2.3,3.53,3.53],1,.22),'shield')
  skin(tube(b,[.62,0,0],1.18,1.1,1,.91,12),'graphite')
  skin(hoop(b,[1.19,0,0],.92,.11,1,16),'nickel')
  skin(tube(b,[1.22,0,0],.04,.84,1,.84,12),'dark')
  b.userData.jet='rcs'
}

// The two wing groups, including their negative scale and unequal sweep, come
// directly from 078. Manifolds and radiator blades fit inside their bevels.
function radiatorHull(root,[,,,g,s]){
  const body=root.children[0]
  for(const wing of body.children.filter(o=>o.userData.towerWing)){
    const upper=wing.userData.towerWing>0,top=upper?49:39
    const lean=9*s,edge=(upper?4:-2)+lean,face=4.41+1.66*g
    const f=t=>[(-8+(lean+1)*t)+1.43,5+t*(top-5)]
    const b=t=>[12+(edge-12)*t-1.48,9+t*(top-9)]
    for(const k of sym){
      const h=group(wing,[0,0,k*(face+.05)])
      skin(slab(h,[f(.45),f(.92),b(.92),b(.45)],.125),'carbon')
      span(upper?19:13,(i,u)=>{
        const a=.459+u*.45
        skin(slab(h,[f(a),f(a+.011),b(a+.011),b(a)],.142,[0,0,.052*k]),i%5?'composite':'titanium')
      })
      for(const path of [f,b]){
        skin(rod(h,[...path(.407),0],[...path(.949),0],.19,.17),'copper')
        skin(rod(h,[...path(.44),k*.13],[...path(.91),k*.13],.083,.07),'nickel')
      }
      // Each bank is divided into separate paths. The three headers
      // follow the taper and carry clips at the heat-exchanger rows.
      const pin=(u,t)=>[...f(t).map((x,i)=>x*(1-u)+b(t)[i]*u),.185*k]
      for(const u of [.057,.54,.945]){
        skin(rod(h,pin(u,.431),pin(u,.934),.114,.063,1,7),'burnt')
        for(const t of [.458,.602,.743,.899]){
          skin(box(h,pin(u,t),[.43,.175,.32]),'alloy')
        }
      }
      for(const t of [.53,.73,.82]){
        skin(rod(h,pin(.54,t),pin(.945,t),.067,.067,1,7),'nickel')
      }
      skin(slab(h,[f(.941),f(.977),b(.977),b(.941)],.16),'oxide')
      skin(slab(h,[f(.38),f(.405),b(.405),b(.38)],.13),'shield')
      if(!upper)skin(slab(h,[f(.82),f(.865),b(.865),b(.82)],.19,[0,0,k*.09]),'oxide')
      // Conductive pipes run up the trailing-edge equipment bay.
      skin(rod(wing,[-15.7,10,2.65*k],[-14.78,27,2.65*k],.25,.15),'rails')
      skin(rod(wing,[-16.1,10,1.91*k],[-15.6,27,1.91*k],.14,.12),'pump')
      skin(box(wing,[1.86,11.85,k*(face+1.08)],[10.1,5.84,.55],1,.11),'graphite')
      const cover=group(wing,[1.86,11.85,k*(face+1.39)],facing(k))
      if(upper){
        hatch(cover,[2.94,0,0],undefined,1.14)
        trunk(cover,[-1.13,1.58,0],undefined,6.84,5)
        for(let i=0;i<5;i++){
          skin(box(cover,[i*.94-3.71,-.54,0],[.77,2.82,.29]),i===3?'oxide':'alloy')
          for(let j=0;j<6;j++)skin(box(cover,[i*.94-3.71,.48-j*.39,.17],[.61,.235,.1]),'carbon')
        }
      }else{
        const mark=sign(wing,[1.86,11.85,k*(face+1.38)],9.72,5.45,[0,k<0?pi:0,0])
        mark.scale.y=-1
      }
      grabs(cover,[-3.75,-2.48,0],8)
      trunk(cover,[.03,3.22,-.25],undefined,9.39,6)
      for(const x of [-4.83,4.86])for(const y of [-1.85,1.85]){
        skin(box(cover,[x,y,0],[.42,.81,.175]),'burnt')
        skin(box(cover,[x,y,.1],[.32,.28,.11]),'nickel')
      }
      const manifold=group(wing,[-14.24,18.71,k*2.87],facing(k))
      trunk(manifold,[1.32*k,0,-.14],[0,0,pi/2],16.8,7)
      for(let j=0;j<5;j++){
        const y=12+3.14*j
        skin(rod(wing,[-17.2,y,2.8*k],[-14.1,y+1.3,2.8*k],.094,.105),'nickel')
      }
      for(const y of [7.36,16.42]){
        skin(box(wing,[1.37,y,k*(face+1.03)],[9.72,.89,.34]),'carbon')
        skin(box(wing,[1.37,y,k*(face+1.24)],[9.14,.42,.14]),'rails')
      }
      skin(box(wing,[-4.65,11.36,k*(face+1.02)],[1.26,7.7,.38]),'oxide')
      skin(slab(wing,[[8,6],[12.7,6],[12.7,10],[7.32,18.5]],.27,[0,0,k*(face+1.08)]),'titanium')
      for(const x of [8.62,9.64,10.66,11.68]){
        skin(box(wing,[x,8.97,k*(face+1.33)],[.51,4.21,.24]),'carbon')
      }
      skin(rod(wing,[-10,7,k*4.1],[-10+lean*.68,top-6,k*4.1],.21,.12),'drive')
    }
    skin(box(wing,[edge-2.7,top-.4,0],[1.7,1.78,2.1],1,.16),'alloy')
    skin(box(wing,[edge-2.7,top+.47,0],[1.1,.27,1.58]),'nav').userData.beacon=true
  }
  for(const k of sym){
    for(const f of sym){
      brake(body,[16.4,2.45*f,5.37*k],1.1)
      attitude(body,[11.83,1.89*f,8.55*k],[0,0,k],.46)
      attitude(body,[-12.8,8.29*f,3.12*k],[0,f,0],.54)
      attitude(body,[-11.1,1.6*f,9.19*k],[0,0,k],.48)
      attitude(body,[16.35,5.52*f,2.7*k],[0,f,0],.44)
    }
    // Recessed trench and long armour cheek along each side.
    skin(slab(body,[[-10,-1.95],[-10,1.86],[9,1.34],[15,.2],[5,-1.48]],.32,[0,.4,9.09*k]),'carbon')
    skin(slab(body,[[-7,-1.4],[-7,1.52],[6,1.5],[8,.1],[5,-1.34]],.19,[0,.4,10.09*k]),'carbon')
    skin(box(body,[-3.26,.5,10.27*k],[7.07,1.59,.24]),'shield')
    for(let j=0;j<9;j++)skin(box(body,[-6.27+j*.74,.44,10.5*k],[.35,1.54,.31]),j===0?'resin':'alloy')
    for(const s of sym)skin(box(body,[-3,2.76*s+.46,9.24*k],[10.37,.37,.57]),'rails')
    for(let i=0;i<8;i++)skin(box(body,[-8+1.62*i,.3,k*9.5],[.66,2.26,.96],1,.08),'titanium')
    skin(rod(body,[-10,-1.43,9*k],[15,-.52,8.17*k],.22,.15),'drive')
    skin(rod(body,[-10,1.69,9*k],[15,1.06,8.17*k],.17,.14),'rails')
    const c=group(body,[8.72,.4,9.19*k],[0,(k<0?pi:0)+k*.136,0])
    skin(box(c,[0,0,-.09],[4.32,2.64,.33],1,.116),'shield')
    hatch(c,[.44*k,0,.094],undefined,.93)
    sign(c,[-1.16*k,.154,.09],1.43,.49,undefined,decal.rcs)
    grabs(c,[-1.72,-1,.084],4)
    const run=group(body,[-5.32,.4,9.69*k],[0,(k<0?pi:0)-k*.048,0])
    trunk(run,[0,2.47,-.21],undefined,13.19,7)
    trunk(run,[0,-2.21,-.17],undefined,12.25,5)
    for(const i of [-1,1]){
      for(const x of [-8.1,4.45]){
        skin(box(run,[k*x,i*1.19,.09],[1.28,.32,.23]),'burnt')
        skin(box(run,[k*x,i*1.19,.235],[.89,.11,.09]),'rails')
      }
    }
    const cabin=group(body,[22.49,.49,k*6.16],[0,(k<0?pi:0)+k*.258,0])
    skin(box(cabin,[.09,0,.015],[7.28,1.56,.24],1,.081),'graphite')
    for(let j=0;j<6;j++){
      const x=(j-2.5)*1.05
      skin(box(cabin,[x,.19,.146],[.89,.68,.12]),'glass')
      if(j===1||j===2||j===4)skin(box(cabin,[x,.12,.218],[.55,.236,.048]),'cabin')
    }
    skin(box(cabin,[0,.68,.29],[7.58,.136,.54]),'titanium')
    sign(cabin,[.69,-.41,.16],3.18,.32,undefined,decal.caution)
    for(const x of [-1.47,-.74,0,.74,1.47]){
      skin(box(cabin,[x+1.6*k,-.83,.117],[.39,.37,.39]),'alloy')
    }
    for(const f of sym){
      skin(hoop(body,[-17.56,3.84*f,k*3.01],2.95,.16),'copper')
      skin(hoop(body,[-17.79,3.84*f,k*3.01],2.97,.083),'drive')
    }
  }
  for(let i=0;i<6;i++)skin(box(body,[29.72,.93,i-2.5],[.19,.49,.67]),i===1||i===3?'cabin':'glass')
}

// All cargo dimensions and loading offsets follow the selected compact
// arrangement. No cargo bay is filled across the deliberate roof gaps.
function freightHull(root,[l,w,h,g,s,,j]){
  const run=(5+Math.round(l*2))*9.2,fore=run/2,wide=(3+Math.round(w))*6.9
  const side=wide/2+2.1,top=(3+Math.round(h))*3.9,bridge=top+8+s*6
  const nose=fore+7+3*g,offset=(.64+j*.67)*side
  root.position.y=-3.19*root.scale.y
  const containers=root.children.filter(o=>o.userData.container)
  for(const o of containers){
    const {x,y,z,k,layers,i:bay}=o.userData.container
    const dir=Math.sign(z)
    const p=group(root,[x,y,z+3.32*dir],facing(dir))
    for(let i=0;i<3;i++)skin(box(p,[i*.54-1.69,0,0],[.17,1.82,.18]),'burnt')
    for(const u of sym){
      skin(box(p,[u*2.83,0,0],[.15,3.29,.19]),'nickel')
      for(const v of sym){
        skin(box(p,[u*2.83,1.56*v,.077],[.62,.48,.33]),'graphite')
        skin(box(p,[u*2.83,1.56*v,.27],[.36,.17,.11]),k===1?'rails':'alloy')
      }
    }
    sign(p,[.78,.12,.033],1.93,1.14,undefined,[bay*256,640,256,128])
    if((bay+k)%3===1)sign(p,[0,1.55,-.111],3.7,.43,undefined,decal.caution)
    if(layers-1!==k)continue
    skin(box(root,[x,y+2.06,z],[5.16,.23,4.64],1,.09),'carbon')
    for(let i=0;i<7;i++)skin(box(root,[x-1.98+i*.66,y+2.23,z],[.43,.22,4.44]),'titanium')
    for(const d of sym){
      skin(box(root,[x+3.13*d,y+2.3,z],[.64,.35,3.83]),'burnt')
      for(const e of sym){
        skin(box(root,[x+3.13*d,y+2.51,z+1.39*e],[.46,.19,.87]),'oxide')
        skin(box(root,[x+3.13*d,y+2.62,z+1.39*e],[.29,.074,.32]),'graphite')
      }
    }
  }
  const axisY=.49*top-1.3
  for(const k of sym){
    const hull=group(root,[0,0,side*k])
    for(let i=0;i<4;i++){
      const x=-fore+i*9.2
      skin(box(hull,[x,6,k*.89],[1.28,3.06,.34],1,.12),'alloy')
      skin(box(hull,[x,6.16,k*1.11],[.66,1.91,.11]),'resin')
      skin(box(hull,[x+.36,top+.52,1.49*k],[2.14,1.32,.33]),'carbon')
      skin(box(hull,[x+.36,top+.52,1.67*k],[1.24,.39,.13]),'pump')
    }
    for(const y of [-1.81,12.31]){
      skin(rod(hull,[-fore-3,y,1.37*k],[fore+2,y,1.37*k],.18,.18),'rails')
      skin(rod(hull,[-fore-3,y+.52,1.37*k],[fore+2,y+.52,1.37*k],.19,.19),'drive')
    }
    const rail=group(root,[fore+2,top*.4,k*(side+1.54)],facing(k))
    // The port feed header occupies the aft half of this frame. Leave
    // a full open door and room for the crew tether on the forward side.
    hatch(rail,[k<0?-1.01:.45,0,0],undefined,k<0?.91:1.08)
    grabs(rail,[k<0?-2.09:-1.31,-2.65,0],6,1.03,pi/2)
    for(const u of sym){
      skin(box(rail,[1.49,u*4.47,-.016],[.87,5.51,.19]),'shield')
      trunk(rail,[1.49,u*4.47,.064],[0,0,pi/2],4.94,3)
      sign(rail,[-.26,u*2.29,0],2.1,.52,undefined,decal.rcs)
    }
    const spar=group(root,[0,top+.72,k*(side+1.55)],facing(k))
    for(let b=0;b<4;b++){
      const x=(b-1.5)*9.2
      skin(box(spar,[x,0,.012],[5.6,1.18,.169]),b===2?'oxide':'graphite')
      if(b===0||b===3)sign(spar,[x,0,.11],3.56,.53,undefined,decal.caution)
      else if(b===2)sign(spar,[x,0,.11],3.13,.71,undefined,decal.lift)
      else trunk(spar,[x,0,.12],undefined,5.19,4)
      for(const u of sym){
        skin(box(spar,[x+3.52*u,0,.03],[.53,1.6,.294]),'alloy')
        skin(box(spar,[x+3.52*u,.25,.218],[.38,.29,.16]),'rails')
      }
      trunk(spar,[x+2*k,-top-2.93,.12],undefined,8.97,5)
    }
    const panel=group(root,[-fore-6,axisY,k*(wide*.624)])
    // The side bus returns down the outer edge of the thrust frame.
    const back=-fore-12.37,z=wide*.572*k
    for(let i=-1;i<=1;i++){
      const y=axisY+i*top*.46
      skin(box(root,[back+.18,y,z],[.72,top*.45,.83],1,.09),'graphite')
      skin(rod(root,[back-.21,y-top*.18,z],[back-.21,y+top*.18,z],.2,.2),'drive')
    }
    skin(box(panel,[-.23,0,k*.42],[8.6,11.1,.64],1,.17),'graphite')
    skin(box(panel,[-.16,0,k*.87],[7.63,6.11,.33],1,.09),'carbon')
    sign(panel,[-.16,0,k*1.065],7.88,4.54,facing(k))
    sign(panel,[-.16,4.215,k*1.02],6.96,.71,facing(k),decal.caution)
    trunk(panel,[-.26,-4.21,k*1.025],facing(k),7.1,4)
    grabs(group(panel,[-.16,0,k*1.026],facing(k)),[-3.21,-2.61,0],7)
    for(const i of [-3.85,3.35])for(const j of [-2.2,0,2.2]){
      skin(box(panel,[i,j,k*1.05],[.36,.56,.24]),'titanium')
    }
    for(const s of sym){
      skin(box(panel,[-.27,s*4.21,k*.76],[7.23,1.03,.47]),s<0?'oxide':'composite')
      brake(root,[fore+3.86,3.22+4.76*s,k*side],1.28)
      attitude(root,[fore+2,3.7+s*5,k*(side+1.62)],[0,0,k],.62)
      attitude(root,[-fore-5,axisY+s*5,k*(wide*.63)],[0,0,k],.62)
      for(const x of [-fore-4,fore+1])attitude(root,[x,4.6+s*8.82,5.22*k],[0,s,0],.63)
    }
    // Tank saddles and insulated plumbing under the port and starboard rails.
    for(const z of [side-1.5,side+1.5]){
      for(let i=0;i<3;i++)skin(hoop(root,[fore-7+3*i,-top*.3-2,z*k],1.42,.13),'burnt')
    }
    skin(box(root,[nose-4,bridge+.35,offset-1.7+k*6.17],[6.95,1.31,.28],1,.09),'glass')
    const cab=group(root,[nose-4,bridge,offset-1.7+k*6.39],facing(k))
    const wall=group(root,[nose-4.91,bridge*.58,offset+k*3.28],facing(k))
    hatch(wall,[.88,1.16,0],undefined,.94)
    grabs(wall,[-.53,-2.26,0],6,.89,pi/2)
    trunk(wall,[-1.48,.44,.01],[0,0,pi/2],7.73,4)
    for(const v of sym){
      skin(rod(wall,[-.04,-3,.15],[2.72,-.19+v*.23,.15],.092,.135),'alloy')
    }
    span(8,(i,t)=>{
      const x=-3.02+t*6.04
      skin(box(cab,[x,.37,.01],[.114,1.17,.19],1,0,[0,0,.19]),'titanium')
      if(i>0&&i!==4&&i!==7)skin(box(cab,[x-.41,.32,0],[.46,.22,.083]),'cabin')
    })
    skin(box(cab,[0,1.08,.15],[7.41,.16,.78]),'titanium')
    skin(box(cab,[0,-.98,.06],[7.89,.95,.22]),'shield')
    trunk(cab,[.02,-1.07,.221],undefined,7.87,6)
    sign(cab,[0,-.377,-.133],3.21,.28,undefined,decal.white)
    // Maintenance cradle over the pressure vessels.
    for(const dx of [-7,-4,-1]){
      const x=fore+dx
      skin(rod(root,[x,-1.85,k*(side-.55)],[x,-4.71,k*(side+2.39)],.12,.17),'alloy')
      skin(box(root,[x,-4.64,k*(side+2.37)],[.46,.65,.49]),'burnt')
    }
  }
  for(let i=0;i<9;i++)skin(box(root,[nose+.92,bridge+.5,offset-6.49+i*1.22],[.13,.31,.57]),i%3?'cabin':'graphite')
  // Terminate the two fluid headers at the rail, above each feed saddle.
  for(const x of [1-fore,1+fore]){
    skin(box(root,[x,5.09,-side-1.53],[.81,1.98,3.73],1,.11),'shield')
    for(const y of [4.55,5.61]){
      skin(tube(root,[x,y,-side-2.86],1.15,.476,1,.476,10),'burnt')
      skin(tube(root,[x,y,-side-2.86],1.24,.37,1,.37,10),'titanium')
    }
  }
  for(let j=0;j<6;j++){
    const x=1+(j-2.5)*run/6
    skin(box(root,[x,4.13,-side-2.86],[.47,4.06,1.01]),'graphite')
    skin(box(root,[x,5.28,-side-3.39],[.33,1.45,.12]),'titanium')
  }
  const array=group(root,[nose-5.61,bridge+2.01,offset-4.99])
  skin(tube(array,[0,.41,0],1.31,.57,1,.57,12),'graphite')
  skin(rod(array,[0,.25,0],[0,3.31,0],.18,.09),'nickel')
  for(let i=0;i<4;i++)skin(rod(array,[0,1.53+i*.41,-.74],[0,1.53+i*.41,.69],.053,.051),'alloy')
  skin(rod(array,[-.94,.12,0],[0,1.82,0],.091,.06),'burnt')
  skin(rod(array,[.94,.12,0],[0,1.82,0],.091,.06),'burnt')
  skin(tube(root,[nose+5.76,3.19,0],.25,2.69,1,2.69,16),'dark')
  skin(tube(root,[nose+5.97,3.19,0],.22,1.8,1,1.8,12),'composite')
  skin(hoop(root,[nose+6.08,3.19,0],1.85,.148),'rails')
  circle(8,a=>skin(box(root,polar(nose+5.96,2.38,a).map((v,i)=>i===1?v+3.19:v),[.19,.51,.63],1,.06,[a,0,0]),'nickel'))
  for(const x of [-11.19,1,13.19]){
    skin(tube(root,[x,1.7,-side-2.86],5.94,2.094,1,2.094,16),'gold')
    for(const v of [-1.94,0,1.94]){
      skin(hoop(root,[x+v,1.7,-side-2.86],2.13,.101,1,24),'graphite')
      skin(box(root,[x+v,1.7,-side-5.03],[.52,.55,.36]),v?'alloy':'titanium')
    }
  }
  for(const f of sym)skin(rod(root,[-fore,1,f*side],[fore,1,f*side],.41,.41),'copper')
}

// 024 is an ellipse. Its fixed structural race stays aligned to the hull.
// Separate winding bands and service covers follow the original nine arcs.
function haloHull(root,[l,w,h,g,,n]){
  const R=32+w*7,W=7.3+g*2.9,D=7.8+h*3.6
  const count=10+Math.round(n*4),da=tau/count
  const hub=root.children[0]
  for(const s of sym){
    skin(hoop(root,[s*D*.482,0,0],R-W+.72,.31,1,128),'copper')
    skin(hoop(root,[s*D*.456,0,0],R-W+.38,.15,1,128),'drive')
    skin(hoop(root,[s*D*.322,0,0],R+.04,.087,1,128),'nickel')
  }
  circle(count,(a,i)=>{
    skin(sector(root,-D*.484,R-.94*W,R-.12*W,a+.04,a+da-.04,.45,1,.05),'shield')
    skin(sector(root,-D*.521,R-.77*W,R-.45*W,a+.056,a+da-.05,.32,1,.06),'carbon')
    const coil=skin(sector(root,-D*.547,R-.71*W,R-.63*W,a+.09,a+da*.73,.19),'drive')
    coil.userData.arc=[]
    span(11,(_,t)=>coil.userData.arc.push(V(...polar(-D*.547,R-.67*W,a+.09+t*(da*.73-.09)))))
    skin(sector(root,-D*.54,R-.34*W,R-.13*W,a+.052,a+da*.61,.36,1,.045),'tile')
    const y=R-.48*W
    span(6,(_,u)=>{
      const b=a+da*(.75+u*.16)
      skin(box(root,polar(-D*.56,y,b),[.35,2.89,.26],1,0,[b,0,0]),'alloy')
    })
    const h=group(root,undefined,[a,0,0])
    skin(box(h,[-.26,y,0],[D*1.05,W*.97,1.68],1,.2),'carbon')
    skin(box(h,[-.07,R,0],[D*.59,.79,1.89],1,.13),'rails')
    skin(box(h,[0,R+.4,0],[D*.43,.29,1.11]),'pump')
    const b=a+da*.49
    const module=group(root,undefined,[b,0,0])
    // Countersink the cooler into an annular socket. A single tangential
    // box would leave both ends of the bank hovering above the curve.
    skin(sector(root,0,R-.21,R+.19,b-.131,b+.131,D*.725,1,.04),'carbon')
    for(const k of sym){
      skin(sector(root,k*D*.33,R+.121,R+.39,b-.125,b+.125,.23),'burnt')
      skin(sector(root,k*D*.298,R+.122,R+.36,b-.125,b+.125,.139),'nickel')
      skin(box(h,[k*D*.386,R+.041,0],[1.31,.56,1.39]),'graphite')
      skin(box(h,[k*D*.386,R+.32,0],[.66,.16,.71]),'titanium')
    }
    for(let j=0;j<10;j++){
      const t=b+(j-4.5)*.0221
      const color=i%3===1?'copper':i%3===2?'alloy':'titanium'
      skin(box(root,polar(0,R+.329,t),[D*.54,.425,.276],1,0,[t-.24,0,0]),color)
    }
    const panel=group(root,polar(0,R+.025,b+.202),[b+.202-pi/2,0,0])
    if(i===1||i===6||i===4){
      hatch(panel,[.68,0,.007],undefined,.97)
      grabs(panel,[-1.34,-.91,.033],3,.94,pi/2)
      sign(panel,[-2.51,0,.039],2.27,.56,[0,0,pi*.5],decal.access)
    }else{
      skin(sector(root,0,R-.076,R+.118,b+.168,b+.245,D*.9,1,.04),i%2?'shield':'composite')
      trunk(panel,[0,.13,.15],undefined,D*.81,6)
      for(const k of sym)skin(box(panel,[k*2.63,-.72,.131],[1.46,.49,.143]),'titanium')
    }
    // A few mismatched replacement skins and an axial service lane.
    if(i===2||i===5||i===7){
      skin(sector(root,1.72,R-.13,R+.106,b-.26,b-.153,3.58,1,.03),i===5?'oxide':'shield')
      skin(sector(root,-.39,R-.13,R+.15,b-.26,b-.153,.43),'burnt')
      skin(sector(root,-2.02,R-.13,R+.066,b-.26,b-.153,2.47),'titanium')
    }
    const nose=group(root,polar(D*.515+.204,R-W*.49,a+da*.34),[a+da*.34,pi/2,0])
    if(i%3===1)hatch(nose,[0,0,0],undefined,.96)
    else{
      trunk(nose,[0,.13,.018],undefined,5.82,4)
      sign(nose,[-.6,-.72,.016],3.47,.41,undefined,i===0?decal.hold:decal.white)
    }
    // Exposed inner utility gallery. Bands are concentric with the
    // pressure shell. Put bridge clamps on the joints of the service loop.
    const inner=R-W
    for(const k of sym){
      skin(sector(root,k*2.64,inner-.36,inner+.22,a+.029,a+da-.029,.83),'composite')
      skin(sector(root,k*2.64,inner-.51,inner-.27,a+.061,a+da-.061,.23),'nickel')
      skin(box(h,[k*2.39,inner+.16,0],[1.46,1.72,1.19]),'alloy')
    }
    for(let j=0;j<5;j++){
      const t=a+.098+j*.125
      skin(sector(root,.05,inner-.28,inner+.19,t,t+.106,3.42,1,.07),
        (i+j)%4===1?'graphite':(i+j)%6===3?'shield':'titanium')
      skin(box(root,polar(.06,inner-.34,t+.009),[4.36,.38,.14],1,0,[t+.009,0,0]),'burnt')
    }
    if(i%2===0){
      skin(box(h,[.22,R+1.09,0],[D*.32,.2,1.86]),'carbon')
      for(let p=0;p<4;p++)skin(box(h,[.22,R+1.24,(p-1.5)*.414],[D*.29,.16,.153]),'titanium')
      for(const k of sym)skin(box(h,[.18,R+1.12,k*1.17],[D*.32,.16,.26]),'rails')
    }
    if(i%3===0){
      skin(sector(root,0,R-.25,R+.18,a+.09,a+.133,D*.94,1,.053),'oxide')
      skin(box(h,[-D*.54,y,0],[.48,2.69,1.01]),'oxide')
    }
    if(i===1||i===6){
      skin(box(module,[-D*.49,y+.13,0],[2.1,4.87,7.72],1,.25),'graphite')
      sign(module,[-D*.49-1.09,y+.13,0],7.71,4.11,[0,-pi/2,0])
      const plates=group(module,[-D*.49-1.064,y,0],[0,-pi/2,0])
      grabs(plates,[-3.15,-1.95,0],7)
      for(const k of sym)skin(box(plates,[3.58*k,.6,0],[.29,2.37,.18]),'alloy')
    }
  },.1)
  circle(5,a=>{
    const q=group(root,undefined,[a,0,0])
    skin(rod(q,[-1.5,3,0],[-1.16,R-W+.53,5.14],.21,.14),'rails')
    skin(rod(q,[1.5,3,0],[1.35,R-W+.53,5.14],.22,.17),'alloy')
    for(let i=0;i<3;i++)skin(box(q,[0,R-W-1,3.4+i*.84],[6.76,1.07,.44]),'shield')
    // Cross ties terminate on the two swept longerons.
    const end=R-W+.53
    const side=(u,k)=>[k*(2*(1-u)+D*.3*u),2.7+(end-2.71)*u,3.99*u]
    for(let j=1;j<7;j++){
      const k=j%2?1:-1
      skin(rod(q,side(j/7,k),side((j+1)/7,-k),.137,.095,1,7),'burnt')
      skin(rod(q,side(j/7,1),side(j/7,-1),.091,.091,1,6),'alloy')
      for(const v of sym)skin(box(q,side(j/7,v),[.93,.51,.93],1,0,[.167,0,0]),j===2?'rails':'shield')
    }
  },.1)
  circle(4,a=>{
    const p=group(hub,undefined,[a,0,0])
    skin(box(p,[8,3.58,0],[6.36,1,2.03],1,.23),'titanium')
    skin(box(p,[7.46,4.08,0],[3.53,.26,1.82],1,.08),'glass')
    for(let i=0;i<4;i++)skin(box(p,[6.38+.729*i,4.21,0],[.43,.131,.27]),i===1?'carbon':'cabin')
    const side=group(p,[-8.09,4.08,0],[-pi/2,0,0])
    trunk(side,[0,0,.044],undefined,6.17,4)
    skin(box(side,[.22,-.56,.46],[.63,.88,1.01]),'graphite')
    skin(box(side,[.22,-.56,1.02],[.33,.57,.24]),'titanium')
    brake(p,[11.31,3.46,0],.79)
    for(const x of [-12,12]){
      const y=x<0?4.21:3.32
      attitude(p,[x,y,0],[0,1,0],.41)
      attitude(p,[x,y-.36,.64],[0,0,1],.31)
      attitude(p,[x,y-.36,-.64],[0,0,-1],.31)
    }
  })
  for(const x of [-16,-13.26,-9.62,-6.32]){
    skin(hoop(hub,[x,0,0],4,.2),'burnt')
    skin(hoop(hub,[x+.37,0,0],4,.138),'drive')
  }
  skin(tube(hub,[-14.5,0,0],7.71,3.74,1,4.15,24),'gold')
  skin(hoop(hub,[16.62,0,0],2.36,.21),'burnt')
  const length=17+l*8,foreRadius=x=>2.45-1.31*(x/length-.69)/.4
  for(const x of [18.46,20.24]){
    skin(hoop(hub,[x,0,0],foreRadius(x)+.04,.117,1,32),'titanium')
  }
  circle(8,a=>{
    const e=group(hub,undefined,[a,0,0])
    skin(rod(e,[17.19,foreRadius(17.19)+.027,0],[20.9,foreRadius(20.9)+.022,0],.067,.079),'rails')
    skin(box(e,[15.34,2.55,0],[1.76,.43,.81],1,0,[0,0,-.14]),'graphite')
  })
}

// Use the actual placement transforms, including non-uniform scales, to
// register the exhaust against the nozzle lips. Design forward is +X.
function collectPorts(root){
  const ports=[]
  root.updateMatrixWorld(true)
  root.traverse(node=>{
    const type=node.userData.jet
    if(!type)return
    const side=type==='rcs'
    const pos=node.localToWorld(V(side?1.28:-1.51,0,0))
    const axis=V(side?1:-1,0,0).transformDirection(node.matrixWorld)
    const {y,z}=node.getWorldScale(V())
    const r=Math.sqrt(Math.abs(y*z))*(side?.8:.94)
    ports.push({p:pos,n:axis,type,r,length:r*(side?17:type==='main'?11:12)})
  })
  return ports
}

// Read the unbatched centre lines so the light follows each swept rail and
// the non-uniformly scaled ring, including the gaps between armour plates.
function collectCoils(model){
  const paths=[]
  model.traverse(node=>{
    if(node.userData.surface!=='drive')return
    const {radius,height}=node.geometry.parameters
    const arc=node.userData.arc
    const points=arc||(radius?winding(radius,0,0).points:[V(0,-height/2,0),V(0,height/2,0)])
    for(const p of points)p.applyMatrix4(arc?node.parent.matrixWorld:node.matrixWorld)
    paths.push({points,bank:radius||arc?Math.sign(points[0].z):0})
  })
  return paths
}

// Two pressurised galleries ride beside the original diagonal load trusses.
// The architectural plan is in finished metres. Undo the gallery's
// X-forward convention and scale once, then reuse the actual cabin frames.
function haloGalleries(model,scale){
  const hull=group(model,undefined,[0,-pi/2,0])
  hull.scale.setScalar(1/scale)
  const deck=group(hull,[0,0,ringPlane-pilotDepth],[-pi/2,0,0])
  const panel=(g,p,d,finish)=>skin(box(g,p,d),finish)
  // End of the magnetic turn and the two radial airlocks.
  panel(deck,[.75,1.5,6],[8.21,3.95,5.48],'shield')
  panel(deck,[.75,3.47,6],[7.64,.194,4.92],'graphite')
  for(const p of [spokeA,spokeB]){
    const arm=group(deck,[p.x,0,p.z],[0,p.yaw,0])
    const l=p.span,step=l/p.bays
    for(const side of sym){
      // Warm sill lights and narrow frames leave the sight line clear.
      const x=side*1.668
      panel(arm,[x,1.58,l/2],[.114,2.193,l+.56],'glass')
      panel(arm,[x,.164,l/2],[.251,.87,l+.58],'graphite')
      panel(arm,[x,2.967,l/2],[.261,.846,l+.58],'alloy')
      panel(arm,[0,side>0?3.247:-.279,l/2],[3.456,.286,l+.81],'carbon')
      panel(arm,[x,.551,l/2],[.283,.095,l+.61],'rails')
      for(let i=0;i<p.bays;i++){
        const z=(i+.5)*step
        panel(arm,[x,1.55,i*step],[.241,3.566,.247],i%4?'nickel':'titanium')
        panel(arm,[side*1.748,.688,z],[.054,.056,step*.66],'cabin')
        panel(arm,[0,side>0?3.446:-.476,z],[3.289,.137,step-.092],
          i%5===0?'titanium':i%3===0?'shield':'composite')
        if(i%3===0)panel(arm,[0,side>0?3.551:-.578,i*step],[3.718,.236,.363],'rails')
      }
    }
  }
}
// Armoured well pans under the freight racks. The open exterior grid
// otherwise leaves the bottom pair of container decks exposed.
function freightPans(model){
  for(const [a,b] of hold.pits)for(const s of sym){
    const z=hold.pilotDepth-(a+b)/2,w=b-a+.46
    const pan=group(model,[z,hold.wellBottom,s*(hold.aisle+hold.side)*.5])
    skin(box(pan,[0,-.21,0],[w,.24,3.48]),'graphite')
    for(const side of sym){
      skin(box(pan,[0,.9,1.677*side],[w,2.04,.15]),'titanium')
      skin(box(pan,[side*(w-.16)/2,.9,0],[.16,2.04,3.29]),'alloy')
    }
    for(let i=-2;i<=2;i++){
      skin(box(pan,[i*w/5,-.392,0],[w/5-.052,.142,3.34]),i?'shield':'oxide')
      skin(box(pan,[i*w/5,-.477,0],[w/5-.39,.048,2.51]),'carbon')
    }
  }
}
const types={tower:[tower,radiatorHull],cargo:[cargo,freightHull],halo:[torus,haloHull]}
export function prototypeShip(id){
  const spec=prototypes[id],{dna}=decode(spec.path)
  const ship=new T.Group(),model=new T.Group(),frame=group(model)
  const [base,details]=types[id]
  base(frame,dna)
  details(frame,dna)
  if(id==='halo')haloGalleries(model,spec.scale)
  if(id==='cargo')freightPans(model)
  model.traverse(o=>{
    if(o.userData.jet!=='main')return
    if(id==='cargo')freightBell(o,frame.scale)
    else bellBands(o)
  })
  model.rotation.y=pi/2
  const ports=collectPorts(model)
  const coils=collectCoils(model)
  const paints=palette(spec)
  if(id==='cargo')paints.freightLiner=finish.liner
  ship.name=spec.id
  ship.userData.shape=spec.path
  const race=id==='halo'?frame:null
  batch(ship,model,paints,coating(id),(geo,mat,node)=>prepare(geo,mat,node,paints[mat],dna,race))
  // Keep the gallery's texture coordinates. Only the completed flight model
  // grows, so the doors and people mounted to its parent stay metre-sized.
  const size=spec.scale??1
  const scale=Math.ceil(spec.extent/size/6.65)
  for(const node of ship.children){
    node.geometry.scale(1/scale,1/scale,1/scale)
    node.scale.setScalar(scale)
    if(node.material.isMeshStandardMaterial){
      node.material=node.material.clone()
      if(node.name==='freightLiner'){
        const liner=paints.freightLiner=node.material
        liner.color.setHex(0x998b82)
        liner.emissiveMap=liner.map.clone()
        liner.emissiveMap.repeat.y=-1
        liner.emissiveMap.offset.y=1
      }
    }
  }
  contactShadows(ship)
  patina(ship,ports,scale)
  const fire=exhaust(ship,ports)
  const marks=id==='halo'?[[40.5,0,0],[-40.5,0,0],[0,31.76,0]]:
    id==='tower'?[[0,1.63,-33.28]]:[[7.7,10.8,-16],[-7.7,10.8,-16],[1.1,23.4,-16]]
  model.traverse(o=>{if(o.userData.beacon)marks.push(o.getWorldPosition(V()).toArray())})
  const beacons=marks.map((pos,i)=>glow(ship,...pos,2.86,[0xabf9ef,0xff6943,0xf4f7ff][i],.6))
  ship.scale.setScalar(size)
  const spill=new T.PointLight(0xffe8c5,0,(id==='halo'?15:24)*size)
  const source=id==='halo'?[35,0,6]:id==='tower'?[11.5,0,4]:[9,10,1]
  const light=fieldLights(ship,spill,coils,id==='halo'?4.5:id==='tower'?5:3.2,source,size)
  const mouth=ports.find(p=>p.type==='main').p
  const reverse=ports.find(p=>p.type==='retro').p
  ship.add(spill)
  const hot=new T.Color(0xffeed7),blue=new T.Color(0xbce9ff)
  const smooth=T.MathUtils.smoothstep
  ship.animate=(time,burn,torque,cruise,preparing,progress,hold=0)=>{
    const fraction=cruise?1:preparing?progress:0
    const main=cruise?0:Math.sqrt(Math.max(0,-burn.z))
    const retro=cruise?0:Math.sqrt(Math.max(0,burn.z))
    const field=light(time,burn,cruise,fraction,hold)
    paints.pump.color.setHex(0x182127).lerp(blue,.86*smooth(fraction,.16,.73))
    paints.drive.color.setHex(0x253236).lerp(field.tint,field.peak)
    paints.chamber.color.setHex(0x1b1512).lerp(hot,main)
    if(paints.freightLiner)paints.freightLiner.emissive.setRGB(4*main,1.45*main,.34*main)
    paints.brake.color.setHex(0x17181d).lerp(hot,retro)
    if(!field.peak){
      spill.position.set(0,0,retro>main?reverse.z-.46:mouth.z+.48)
      spill.intensity=(main*151+retro*78)*size*size
    }
    for(const blink of beacons)blink.material.opacity=.15+.75*Math.max(0,Math.cos(time*3.84))**31
    fire(time,burn,torque,cruise)
  }
  return ship
}

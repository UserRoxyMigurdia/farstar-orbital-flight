import * as T from 'three'
import {origin,frame,cabinKit} from './cabin-kit.js'
import {stepLength} from './deck-walk.js'
import {deckFoot} from './suit-gait.js'

const bone=0xc6c2b6,slate=0x444b50,black=0x222a2e,seal=0x11171c,
  orange=0xad451c,grey=0x949695,brass=0x9c7750,canvas=0xa8a292,webbing=0x605c50
const pi=Math.PI,both=[-1,1]
const scale=(x,y,z)=>new T.Matrix4().makeScale(x,y,z)

// Tailored cross sections with shallow folds around the sewn joints.
// The suit faces +Z. The hip origin follows the planted boot, in metres.
function cloth(sections){
  const g=new T.BufferGeometry(),p=[],index=[],sides=24,rows=[sections[0]]
  for(let i=1;i<sections.length;i++){
    const lower=sections[i-1],upper=sections[i],count=Math.ceil((upper[0]-lower[0])/.014)
    for(let k=1;k<=count;k++)rows.push(Array.from({length:6},(_,j)=>
      T.MathUtils.lerp(lower[j]||0,upper[j]||0,k/count)))
  }
  for(const [i,[y,rx,rz,cx=0,cz=0,fold=0]] of rows.entries()){
    for(let j=0;j<sides;j++){
      const a=j*2*pi/sides
      // Fold lines run obliquely around the limb, interrupted at the
      // vertical gusset seams instead of forming regular bellows.
      const pleat=y*124+1.7*Math.sin(3*a+y*18)+1.3*Math.cos(2*a-y*12)
      const gather=.45+.55*Math.abs(Math.sin(2*a+y*6))
      const k=1+.019*Math.sin(7*a+y*8)+.024*Math.cos(5*a-y*10)
        +gather*(.044*Math.sin(pleat)-.019*Math.cos(2*pleat))
      p.push(cx+rx*k*Math.cos(a),y+fold*Math.cos(a*2+y*16),cz+rz*k*Math.sin(a))
      const b=i*sides+j,c=i*sides+(j+1)%sides
      if(i)index.push(b-sides,b,c,c,c-sides,b-sides)
    }
  }
  for(let j=1,n=p.length/3-sides;j<sides-1;j++)index.push(0,j,j+1,n,n+j+1,n+j)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

// One fitted suit, with two independent skeletons. Cloned crew and EVA
// instances share the cloth, visor, label atlas and all geometry buffers.
let template
export function pressureSuit(){
  template??=buildSuit()
  return {player:template.player.clone(),operator:template.operator.clone()}
}

function buildSuit(){
  const root=new T.Group(),k=cabinKit(root)
  const {part,box,tube,disk,label,joint,metal,rubber,lamp}=k
  // Shared weathered fabric. Bake the paint grain in suit metres so it
  // stays fixed to each moving panel as the light and camera change.
  const fabric=rubber.clone()
  fabric.metalness=0
  fabric.bumpScale=.00053
  fabric.onBeforeCompile=shader=>{
    const vars='varying vec3 panel;\n'
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n panel=position;')
    shader.fragmentShader=vars+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 seam=panel.xy+panel.z*vec2(.63,-.72);
      vec3 dirt=texture2D(map,seam*1.31+.17).rgb;
      float wear=1.-smoothstep(.46,.84,dirt.r);
      vec2 threads=seam*920.;
      float aa=1.-smoothstep(.12,.7,length(fwidth(threads)));
      float weave=.056*aa*cos(6.28318*threads.x)*cos(6.28318*threads.y);
      // Lunar dust sticks most strongly to the turned-up edges of cuffs.
      float dust=1.-smoothstep(-.42,-.16,panel.y+.15*(dirt.r-.5));
      float wrinkles=texture2D(map,seam*3.27+.19).r;
      diffuseColor.rgb*=vec3(1.02,.995,.971)*(1.+weave)-vec3(.19,.225,.24)*wear;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.077,.071),dust*(.27+.32*wrinkles));
    `)
  }
  const suit=(rows,c=bone)=>part(origin,cloth(rows),c,fabric)
  const large=new T.SphereGeometry(1,28,20),round=new T.SphereGeometry(1,16,10),small=new T.SphereGeometry(1,10,7)
  const ball=(m,x,y,z,w,h,d,c,mat=rubber)=>
    part(frame(m,x,y,z).multiply(scale(w,h,d)),w>.12?large:w>.038?round:small,c,mat)
  const band=(y,rx,rz,h,c,mat=rubber)=>part(frame(origin,0,y,0).multiply(scale(rx,h,rz)),new T.CylinderGeometry(1,1,1,28),c,mat)
  function hose(m,points,r,c){
    const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const count=Math.floor(line.getLength()/(r*.84))
    const shape=new T.TubeGeometry(line,count*2,r,8)
    const pos=shape.attributes.position,normal=shape.attributes.normal
    for(let i=9;i<pos.count;i+=18)for(let j=i;j<i+9;j++){
      const f=.155*r
      pos.setXYZ(j,pos.getX(j)-f*normal.getX(j),pos.getY(j)-f*normal.getY(j),pos.getZ(j)-f*normal.getZ(j))
    }
    shape.computeVertexNormals()
    part(m,shape,c,rubber)
  }
  function boneAt(parent,name,x,y,z,build){
    const node=joint(frame(origin,x,y,z),build)
    node.name=name;parent.add(node)
    return node
  }
  // Two sets of decals share the same kit and geometry across the crew.
  const marks=[]
  const badge=(m,x,y,z,w,h,prefix,col)=>{
    for(const n of ['07','12']){
      const decal=joint(m,()=>label(origin,x,y,z,w,h,prefix+n,col))
      decal.name='badge'+n
      marks.push(decal)
    }
  }
  const body=boneAt(root,'chest',0,0,0,()=>{
    suit([[-.087,.135,.108],[-.024,.187,.133],[.014,.191,.14],[.13,.176,.122],[.19,.17,.121],[.38,.205,.135],[.49,.16,.122]],slate)
    for(let i=0;i<4;i++)band(.119+i*.02,.182+i*.002,.143,.012,black)
    band(.062,.205,.156,.067,webbing)
    for(const y of [.031,.092])band(y,.206,.157,.005,black)
    box(origin,0,.067,.158,.097,.062,.021,grey,.006,metal)
    box(origin,0,.067,.17,.065,.044,.008,black,.002)
    box(origin,0,.067,.176,.023,.036,.009,orange,.003)
    suit([[.162,.183,.14],[.207,.195,.142,0,0,.008],[.321,.211,.148],[.386,.217,.153],[.431,.225,.136],[.467,.211,.135],[.507,.137,.118]])
    band(.158,.188,.151,.022,slate)
    for(const s of both){
      // Restraint harness and oxygen hoses.
      const strap=frame(origin,s*.132,.345,.114,-.02,0,-s*.12)
      box(strap,0,0,0,.047,.258,.038,black,.009,rubber)
      box(strap,0,.061,.021,.054,.047,.014,grey,.004,metal)
      box(strap,0,.061,.03,.039,.016,.006,black,.001)
      box(strap,0,-.053,.021,.043,.064,.009,webbing,.002)
      box(strap,0,.022,.021,.028,.026,.009,orange,.002)
      for(let j=-1;j<=1;j++)box(strap,0,-.053+j*.018,.029,.035,.004,.007,brass)
      tube(origin,[[s*.143,.433,.109],[s*.154,.48,.065],[s*.163,.485,-.058],[s*.155,.41,-.16]],.017,slate,rubber,4)
      const dock=frame(origin,s*.093,.187,.144,0,s*.18)
      disk(dock,0,0,0,.038,.046,seal,rubber)
      disk(dock,0,0,.019,.036,.027,grey,metal,10)
      disk(dock,0,0,.038,.031,.017,s>0?orange:0x3e6278,rubber)
      disk(dock,0,0,.049,.024,.012,brass)
      hose(origin,[[s*.102,.187,.194],[s*.117,.17,.226],[s*.165,.104,.198],
        [s*.219,.128,.062],[s*.224,.169,-.118],[s*.178,.211,-.22]],.021,s>0?webbing:slate)
      box(origin,s*.187,.049,.033,.063,.115,.095,canvas,.013,rubber)
      box(origin,s*.192,.07,.044,.062,.028,.104,webbing,.004)
      box(origin,s*.194,.064,.096,.024,.03,.008,grey,.002,metal)
    }
    box(origin,0,.319,.159,.202,.173,.064,slate,.018)
    box(origin,0,.329,.193,.181,.121,.016,black,.008)
    badge(origin,0,.356,.203,.151,.023,'FARSTAR  /  ')
    box(origin,-.031,.323,.204,.089,.024,.004,0x2c3c41)
    for(let j=-3;j<=2;j++)box(origin,j*.013-.023,.323,.207,.009,.013,.004,j<1?0x8bbdc4:slate,0,lamp)
    for(const s of both){
      disk(origin,.048+s*.018,.322,.205,.012,.015,grey)
      box(origin,.048+s*.018,.322,.213,.003,.019,.002,seal)
    }
    for(let j=-5;j<=5;j++)box(origin,j*.014,.287,.199,.009,.016,.009,slate)
    for(const a of both)for(const b of both)disk(origin,a*.088,.314+b*.059,.193,.004,.004,grey)
    for(const y of [.438,.446])box(origin,0,y,.144,.203,.004,.012,slate)
    band(.477,.181,.154,.05,slate)
    band(.501,.178,.155,.016,grey,metal)
    band(.516,.169,.153,.026,seal)
    band(.533,.166,.153,.008,brass,metal)
    for(const s of both){
      box(origin,s*.058,.501,.147,.037,.046,.023,black,.004)
      box(origin,s*.058,.507,.16,.021,.033,.01,orange,.004)
    }
    // Service pack, insulated oxygen bottles, regulator and grab rails.
    const pack=frame(origin,0,.267,-.119,0,pi)
    box(pack,0,.003,.054,.38,.516,.13,seal,.036,rubber)
    box(pack,0,.037,.129,.306,.423,.154,slate,.033)
    box(pack,0,.062,.172,.246,.312,.117,canvas,.018)
    box(pack,0,.056,.222,.237,.266,.033,bone,.008)
    box(pack,0,.109,.242,.222,.037,.006,slate)
    label(pack,0,.108,.247,.176,.025,'F A R S T A R','#ede6d1')
    label(pack,0,.16,.24,.174,.022,'EVA   •   LUNAR','#262725')
    badge(pack,.021,.019,.24,.118,.087,'','#373937')
    for(let i=0;i<13;i++)box(pack,.022+i*.005,-.048,.241,.001+i%3*.0007,.019,.002,slate)
    box(pack,-.084,.002,.246,.042,.153,.014,slate,.003)
    for(let j=0;j<8;j++)box(pack,-.084,.058-j*.015,.255,.033,.006,.005,grey)
    box(pack,0,-.125,.159,.254,.083,.127,webbing,.017)
    for(let i=-4;i<=4;i++)box(pack,i*.022,-.123,.224,.011,.057,.018,black)
    box(pack,0,-.199,.119,.277,.068,.099,slate,.014)
    label(pack,0,-.194,.169,.117,.019,'O₂   RETURN','#efdca8')
    // Removable thermal blanket, emergency extraction loop and retention
    // bands around the pack. Keep the large individual call sign exposed.
    for(const s of both){
      tube(pack,[[s*.113,-.093,.217],[s*.123,.028,.222],[s*.116,.182,.222]],
        .006,webbing,rubber,3)
      box(pack,s*.094,.079,.241,.028,.018,.009,grey,.002,metal)
      box(pack,s*.072,-.191,.171,.012,.041,.009,webbing,.002)
    }
    tube(pack,[[-.074,-.162,.189],[-.067,-.217,.213],[0,-.229,.223],
      [.067,-.217,.213],[.074,-.162,.189]],.009,orange,rubber,4)
    const roof=frame(pack,0,.226,.157)
    box(roof,0,0,0,.244,.064,.125,canvas,.013)
    box(roof,0,.003,.061,.202,.031,.008,black)
    for(let j=-3;j<=3;j++)box(roof,j*.025,.003,.069,.011,.024,.009,slate)
    tube(roof,[[-.104,.021,.027],[-.093,.062,.034],[0,.065,.034],[.093,.062,.034],[.104,.021,.027]],.01,grey,metal,4)
    for(const s of both){
      const x=s*.156
      const oxygen=frame(pack,x,.006,.152)
      ball(oxygen,0,.143,0,.051,.061,.052,canvas,k.enamel)
      ball(oxygen,0,-.136,0,.051,.061,.052,canvas,k.enamel)
      part(frame(oxygen).multiply(scale(.051,.288,.052)),new T.CylinderGeometry(1,1,1,16),canvas)
      for(const y of [-.107,.118]){
        box(oxygen,0,y,0,.111,.026,.119,slate,.011,metal)
        box(oxygen,0,y,.059,.038,.025,.015,grey,.003)
      }
      box(oxygen,s*.054,.003,0,.012,.174,.03,webbing,.003)
      for(const y of [-.076,.084])
        box(oxygen,0,y,.049,.061,.009,.014,orange,.003)
      tube(pack,[[s*.144,.194,.154],[s*.186,.232,.119],[s*.212,.137,.116],
        [s*.214,-.109,.124],[s*.179,-.178,.151],[s*.103,-.184,.166]],.011,s<0?brass:slate,rubber,5)
      for(const y of [-.056,.146])disk(pack,s*.102,y,.241,.006,.006,grey)
      for(const y of [-.078,.187])box(pack,s*.092,y,.239,.049,.011,.01,orange)
      box(pack,s*.112,-.186,.168,.03,.042,.021,orange,.005)
      disk(pack,x,.203,.212,.009,.008,s>0?0xbaffff:0xff6025,lamp)
    }
    const radio=frame(pack,.141,.187,.098,0,0,-.125)
    box(radio,0,.068,0,.029,.11,.043,black,.007)
    box(radio,0,.176,0,.009,.13,.014,slate,.003,rubber)
    box(radio,0,.24,0,.012,.022,.016,canvas,.002)
  })
  for(const mark of marks)body.add(mark)
  // Removable lunar propulsion frame. The two throttled bells have
  // independent trunnions outboard of the life-support bottles.
  const jets=boneAt(body,'jets',0,.245,-.255,()=>{
    box(origin,0,-.213,-.036,.505,.062,.067,slate,.011,metal)
    box(origin,0,-.217,-.074,.204,.041,.014,bone,.004)
    label(frame(origin,0,-.217,-.082,0,pi),0,0,0,.173,.029,'RCS   /   L-2','#161c20')
    for(const s of both){
      const x=.237*s,f=frame(origin,x,0,0)
      part(f,new T.CylinderGeometry(.042,.043,.276,16),slate,metal)
      for(const u of [-1,1]){
        ball(f,0,.138*u,0,.042,.041,.042,grey,metal)
        part(frame(f,0,.104*u),new T.CylinderGeometry(.046,.046,.022,16),orange)
        box(f,-.024*s,.081*u,0,.055,.019,.096,canvas,.003)
      }
      tube(f,[[0,.169,0],[0,.195,0],[-.046*s,.205,.034],[-.071*s,.168,.063]],.006,brass)
      tube(f,[[0,-.173,0],[0,-.205,0],[.019*s,-.227,-.046]],.009,brass)
      box(f,.018*s,-.22,-.047,.094,.055,.076,grey,.007)
      disk(f,.016*s,-.224,-.089,.019,.012,brass)
      disk(f,.016*s,-.224,-.096,.012,.008,black)
    }
  })
  for(const s of both)boneAt(jets,'bell'+s,.255*s,-.232,-.047,()=>{
    for(const [y,r,edge,h,color] of [
      [-.032,.031,.031,.054,slate],[-.049,.034,.034,.011,brass],
      [-.075,.021,.049,.051,black],[-.099,.049,.049,.009,grey]
    ])part(frame(origin,0,y,0),new T.CylinderGeometry(r,edge,h,16),color,metal)
    part(frame(origin,0,-.104,0),new T.CylinderGeometry(.044,.044,.002,16),seal,rubber)
  })
  jets.visible=false
  // The sun shield gets its reflections from the same filtered environment
  // as the hull. The lower gold coating is thinner than the brow.
  const visor=new T.MeshPhysicalMaterial({
    metalness:.89,roughness:.132,vertexColors:true,envMapIntensity:1.8,
    clearcoat:.82,clearcoatRoughness:.12,ior:1.48
  })
  visor.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor.rgb*=mix(vec3(.23,.31,.38),vec3(1.,.91,.76),smoothstep(-.105,.018,position.y));
    `)
  }
  boneAt(body,'helmet',0,.652,.023,()=>{
    ball(origin,0,.01,-.004,.169,.181,.175,bone,k.enamel)
    const lens=(w,h,d,a,b,c,mat)=>part(scale(w,h,d),new T.SphereGeometry(1,36,20,pi/2-a,2*a,1.55-b,2*b),c,mat)
    lens(.174,.191,.199,1.37,.863,seal,rubber)
    lens(.177,.193,.201,1.332,.804,canvas,k.enamel)
    lens(.179,.194,.204,1.276,.759,slate,rubber)
    lens(.181,.195,.209,1.228,.709,0x886335,metal)
    lens(.183,.196,.212,1.196,.679,0x805829,visor)
    // Sunshade, retaining band and rear helmet plate.
    part(scale(.182,.2,.226),new T.SphereGeometry(1,32,4,.296,2.55,.72,.158),slate,rubber)
    part(scale(.185,.203,.227),new T.SphereGeometry(1,32,3,.296,2.55,.754,.06),grey,metal)
    band(-.138,.146,.151,.021,black)
    const back=frame(origin,0,0,0,0,pi)
    box(back,0,-.033,.163,.134,.055,.032,slate,.01)
    label(back,0,-.038,.181,.09,.019,'EVA  /  O₂')
    box(back,0,.013,.17,.072,.027,.019,black,.006)
    for(let i=-1;i<=1;i++)box(back,i*.017,.013,.181,.011,.012,.007,0xff974c,0,lamp)
    for(const s of both){
      tube(back,[[s*.128,-.081,.082],[s*.104,-.076,.119],[s*.072,-.079,.135],[s*.051,-.098,.127]],.008,webbing,rubber,4)
      const side=frame(origin,s*.149,0,-.032,0,s*pi/2)
      disk(side,0,0,0,.09,.051,slate,rubber)
      disk(side,0,0,.017,.073,.035,bone,k.enamel)
      disk(side,0,0,.037,.048,.012,grey)
      disk(side,0,0,.044,.038,.012,black,rubber)
      disk(side,0,0,.051,.023,.007,grey,metal,8)
      for(let j=0;j<6;j++)disk(side,.058*Math.sin(j*pi/3),.058*Math.cos(j*pi/3),.036,.005,.005,slate,metal,8)
      box(side,-s*.018,.075,.026,.152,.039,.054,slate,.009)
      box(side,-s*.055,.076,.027,.077,.043,.058,black,.009)
      const lampFrame=frame(side,-s*.096,.075,.024,0,-s*pi/2)
      disk(lampFrame,0,0,0,.018,.015,grey)
      disk(lampFrame,0,0,.011,.013,.009,0xfff0d6,lamp)
      box(side,s*.038,.076,.056,.04,.014,.005,canvas)
      for(let i=-1;i<=1;i++)box(side,s*.061,-.017+i*.013,.039,.019,.005,.006,seal,.001)
    }
    const cam=frame(origin,.028,.178,.047,-.12)
    box(cam,0,0,0,.101,.014,.08,slate,.005)
    box(cam,0,.016,.004,.064,.029,.074,black,.006)
    disk(cam,.012,.017,.041,.015,.013,grey)
    disk(cam,.012,.017,.049,.011,.009,0x0a151c)
    disk(cam,-.018,.017,.043,.004,.006,0xff6633,lamp)
  })
  for(const s of both){
    const shoulder=boneAt(body,'arm'+s,s*.242,.388,0,()=>{
      ball(origin,0,-.016,0,.104,.106,.119,canvas,fabric)
      band(-.035,.107,.117,.019,slate)
      suit([[-.304,.07,.074],[-.261,.081,.077,0,0,.004],[-.249,.074,.072],[-.219,.087,.084,0,0,.007],[-.184,.083,.081],[-.157,.091,.091],[-.072,.096,.095],[-.039,.104,.108]])
      band(-.11,.107,.107,.036,orange)
      band(-.073,.109,.11,.013,webbing)
      band(-.145,.105,.105,.009,slate)
      const patch=frame(origin,s*.105,-.111,0,0,s*pi/2)
      box(patch,0,0,0,.108,.082,.015,webbing,.006,rubber)
      box(patch,0,0,.006,.098,.072,.009,0x1e2d36,.005,rubber)
      label(patch,0,.007,.012,.077,.039,s<0?'ITA':'EVA')
      box(patch,-.017,-.021,.012,.046,.007,.003,bone)
      box(patch,.026,-.021,.012,.024,.007,.003,orange)
      for(const side of both){
        // Pressure-retaining sleeve seams continue past the mission patch.
        tube(origin,[[side*.065,-.15,.063],[side*.066,-.194,.056],
          [side*.063,-.22,.056],[side*.057,-.268,.05]],.004,canvas,rubber,3)
      }
      band(-.276,.084,.085,.032,slate)
    })
    boneAt(shoulder,'elbow'+s,0,-.308,0,()=>{
      ball(origin,0,0,0,.073,.074,.076,black)
      for(let j=-2;j<=2;j++)band(j*.015,.074,.079,.008,slate)
      suit([[-.258,.05,.056],[-.188,.065,.062,0,0,.01],[-.174,.057,.062],[-.153,.068,.067,0,0,.012],[-.112,.074,.073],[-.035,.069,.068]])
      band(-.226,.062,.062,.032,black)
      band(-.205,.064,.065,.013,grey,metal)
      ball(origin,0,-.292,0,.053,.085,.063,slate)
      box(origin,s*.038,-.289,-.004,.032,.088,.09,canvas,.014,rubber)
      for(let j=-2;j<=2;j++)box(origin,s*.052,-.289+j*.013,-.004,.011,.007,.074,webbing)
      band(-.196,.069,.069,.023,webbing)
      band(-.258,.059,.061,.021,seal)
      if(s<0){
        const screen=frame(origin,0,-.129,.071,-.09)
        box(screen,0,0,0,.106,.111,.052,slate,.011)
        box(screen,0,0,.026,.091,.094,.008,black,.004)
        for(let i=0;i<3;i++)box(screen,-.014+i*.007,.021-i*.018,.032,.041+i*.014,.005,.003,i===2?0xb57d31:0x629c9d,0,lamp)
      }
      for(let i=-1.5;i<2;i++){
        ball(origin,-s*.009,-.354,i*.023,.022,.043,.013,black)
        ball(origin,-s*.024,-.379,i*.023,.022,.026,.013,slate)
      }
      ball(origin,-s*.029,-.307,.046,.022,.047,.023,black)
    })
    const hip=boneAt(root,'hip'+s,s*.11,0,0,()=>{
      ball(origin,0,0,0,.101,.094,.104,slate)
      suit([[-.405,.093,.081],[-.353,.094,.095,0,0,.008],[-.319,.085,.089],[-.296,.101,.096,0,0,.007],[-.199,.105,.102],[-.111,.105,.11],[-.064,.102,.106],[-.048,.085,.08]])
      for(const y of [-.092,-.241]){
        band(y,.119,.125,.026,webbing)
        box(origin,0,y,.128,.049,.035,.013,slate,.003)
        box(origin,0,y,.136,.036,.019,.007,webbing)
      }
      const panel=frame(origin,s*.099,-.163,0,0,s*pi/2)
      box(panel,0,0,.008,.136,.159,.05,0xb6b3a3,.018,rubber)
      box(panel,0,.043,.038,.139,.048,.017,bone,.005)
      box(panel,0,0,.036,.028,.147,.012,black,.004)
      band(-.374,.103,.108,.046,slate)
      band(-.347,.104,.108,.013,grey)
      box(origin,0,-.186,-.108,.116,.108,.038,webbing,.012,rubber)
      box(origin,0,-.166,-.127,.119,.058,.01,canvas,.005,rubber)
      box(origin,s*.019,-.185,-.135,.025,.068,.007,slate,.002,rubber)
      // Bellows pockets on the outer thigh, each with a laced cuff.
      const pocket=frame(origin,s*.050,-.17,.094,0,s*.28)
      box(pocket,0,.003,0,.103,.116,.032,canvas,.011,rubber)
      box(pocket,0,.036,.017,.106,.044,.009,bone,.004,rubber)
      box(pocket,0,.018,.025,.027,.033,.006,slate,.003,rubber)
      box(pocket,0,.023,.029,.016,.008,.002,brass,0,metal)
    })
    const knee=boneAt(hip,'knee'+s,0,-.409,0,()=>{
      ball(origin,0,0,0,.098,.104,.105,black)
      for(let j=-2;j<=2;j++)band(.023*j,.095,.108,.011,slate)
      box(origin,0,.005,.078,.175,.181,.082,slate,.037,rubber)
      box(origin,0,.005,.119,.142,.135,.034,webbing,.017,rubber)
      for(let i=-1;i<=1;i++)box(origin,0,i*.027+.005,.136,.102,.013,.009,slate,.004,rubber)
      suit([[-.388,.075,.081],[-.318,.086,.093,0,0,.009],[-.29,.078,.085],[-.245,.085,.091],[-.157,.098,.105,0,-.009],[-.044,.091,.094]])
      band(-.116,.107,.121,.029,orange)
      band(-.146,.106,.121,.009,webbing)
      band(-.309,.092,.101,.037,webbing)
      band(-.334,.094,.101,.008,grey,metal)
      for(const rim of [-.255,-.265])band(rim,.091,.099,.007,canvas)
      const shin=frame(origin,s*.085,-.211,.002,0,s*pi/2)
      box(shin,0,0,0,.067,.202,.018,slate,.008)
      box(shin,0,0,.009,.036,.16,.006,grey,.003)
      for(let j=-2;j<=2;j++)box(shin,0,j*.028,.012,.053,.014,.008,webbing,.002)
    })
    boneAt(knee,'boot'+s,0,-.417,0,()=>{
      ball(origin,0,-.015,0,.084,.108,.101,webbing)
      box(origin,0,-.043,.046,.168,.094,.284,black,.04,rubber)
      box(origin,0,-.02,.114,.17,.095,.161,0x504e46,.039,rubber)
      for(let i=0;i<3;i++)box(origin,0,.044-i*.008,.045+i*.033,.146,.018,.029,canvas,.008,rubber)
      box(origin,0,-.042,.156,.176,.059,.089,slate,.02,rubber)
      box(origin,0,-.05,-.081,.17,.066,.046,black,.016,rubber)
      box(origin,0,-.081,.046,.179,.043,.308,seal,.019,rubber)
      box(origin,0,-.073,.046,.18,.009,.31,webbing,.004,rubber)
      box(origin,0,-.041,-.102,.044,.049,.012,webbing,.005,rubber)
      for(let j=-1;j<=1;j++)box(origin,j*.043,-.043,.199,.008,.033,.004,webbing,.002,rubber)
      for(let i=-3;i<=4;i++)box(origin,0,-.106,.032+i*.037,.174,.016,.023,slate,.003,rubber)
    })
  }
  const other=root.clone(true)
  root.traverse(node=>{if(node.name==='badge12')node.visible=false})
  other.traverse(node=>{if(node.name==='badge07')node.visible=false})
  return {player:root,operator:other}
}

// Distance, rather than frame time, sets cadence. Solve the two segments
// back from the boot contact patch, including the heel and toe pivots.
export function animateSuit(root){
  const get=name=>root.getObjectByName(name)
  const chest=get('chest'),head=get('helmet')
  const limbs=both.map(s=>({s,hip:get('hip'+s),knee:get('knee'+s),boot:get('boot'+s),arm:get('arm'+s),elbow:get('elbow'+s)}))
  const {lerp,clamp,damp}=T.MathUtils
  let last=0,flight=0,forward=0,turn=0,course=0,speed=0
  return (p,working=false)=>{
    const t=p.clock,moon=!!p.outside,air=moon&&p.airborne
    const dt=t-last
    last=t
    // The simulation supplies the actual ballistic height and velocity.
    // Blend out of the last planted step, tuck at the apex, brace on descent.
    flight=moon&&dt>=0?damp(flight,air?1:0,air?12:22,dt):0
    // The field carries the suit and pack together. Release both boots
    // and let the arms drift slowly without borrowing a jet impulse.
    const floating=p.suspension||0
    if(floating)flight=floating
    const landing=moon?clamp(p.land||0,0,1):0
    const vy=clamp((p.vy||0)*.6,-1,1),apex=flight*(1-vy*vy)
    const lunar=moon&&p.stage==='walk'&&p.pace>0
    const a=p.stride*(1-flight)
    const deck=!moon&&!working&&!p.climb&&!p.grip&&p.pace>0
    const run=deck?p.runBlend:0
    const phase=deck?p.gait/2%1:lunar?(p.gait/2+.25)%1:p.distance/(stepLength*2)%1
    const angle=phase*2*pi
    const grip=p.grip||0
    const sin=Math.sin(p.facing),cos=Math.cos(p.facing)
    const sx=moon?(p.slopeX||0)*(1-flight):0,sz=moon?(p.slopeZ||0)*(1-flight):0
    const rise=clamp(sx*sin+sz*cos,-.54,.54),across=clamp(sx*cos-sz*sin,-.54,.54)
    // The heavy oxygen pack trails a change in direction. Resolve velocity
    // in body axes and damp the response, never the ground trajectory.
    const pace=deck?p.walkSpeed:Math.hypot(p.vx||0,p.vz||0),elapsed=Math.min(Math.max(dt,0),.25)
    if(dt<0||dt>.4||!lunar&&!deck){
      forward=turn=0
    }else if(dt>0){
      const yaw=Math.atan2(Math.sin(p.facing-course),Math.cos(p.facing-course))
      const accel=clamp((pace-speed)/dt,-3,4)
      const lean=deck?.012*accel+.116*run:.021*accel+rise*.19+.032*pace
      forward=damp(forward,lean,deck?10:6,elapsed)
      turn=damp(turn,clamp(yaw/dt,-2,2)*(.059+.02*run)*a,8,elapsed)
    }
    course=p.facing;speed=pace
    const rest=(1-a)*(1-grip)*(1-flight)
    const load=deck?-Math.sin(angle+.8*run)*a:lunar?-Math.sin(angle)*a:0
    let height=.925-a*(.019+.056*Math.cos(angle)**2)-.117*grip-.129*landing-.038*apex
    if(deck){
      // Walking is highest over the planted foot. A run compresses there
      // instead, then both feet leave the floor as the hips reach the apex.
      const walk=.892-.023*Math.cos(2*angle-.42)
      const sprint=.853-.032*Math.cos(2*angle-1.42)
      height=lerp(.925,lerp(walk,sprint,run),a)
    }
    for(const leg of limbs){
      const {s}=leg,cycle=(phase+(s===1?.5:0))%1,u=2*cycle-1
      leg.reach=s*Math.cos((p.rung||0)*pi)
      let walking=u<0?stepLength*(.5-2*cycle):-stepLength*.5*Math.cos(pi*u)
      let lifted=u<0?0:.106*a*Math.sin(pi*u)**2
      leg.tilt=0
      if(deck){
        deckFoot(leg,2*cycle,p.pace,run,a)
        walking=leg.step
        lifted=leg.lift
      }else if(lunar){
        // The stamped boot passes below the hip at each whole step. The
        // stride grows into a bound without stretching either leg.
        const offset=(cycle+.25)%1*2-1
        const contact=.365/p.pace
        const swing=clamp((Math.abs(offset)-contact)/(1-contact),0,1)*pi*.5
        walking=swing?-Math.sign(offset)*.365*Math.cos(swing):-offset*p.pace
        lifted=a*(.157+.083*(p.pace-.73))*Math.sin(swing)**2
      }
      const resting=.044*s*(1-a)
      const planted=lerp(resting+a*walking,.328-.082*(1-leg.reach**2),grip)
      leg.step=lerp(planted,.09+.185*s+.085*vy,flight)
      leg.lift=lerp(lifted,.115+leg.reach*.149,grip)+.071*flight+.076*apex*(1+.43*s)
        +rise*leg.step+across*.11*s
      // Lower the pelvis only as far as needed for the down-slope foot.
      height=Math.min(height,.114+leg.lift+Math.sqrt(.8258**2-leg.step**2))
    }
    root.position.set(p.x,p.floor+height,p.z)
    root.rotation.y=p.facing
    const lean=(working?.112:.047)+a*(moon?.058:.073)+.172*landing+.04*apex+forward
    const breathe=.005*Math.sin(t*1.57)+.003*Math.sin(t*.6)
    const twist=deck?-(.067+.088*run)*Math.cos(angle-.16):.099*Math.cos(angle)
    chest.rotation.set(lean+.112*grip+breathe*rest,twist*a+turn*.62,
      .009*Math.sin(t*1.6)+a*.026*Math.sin(angle)-turn-.038*load+.097*across)
    chest.position.y=.002*Math.sin(t*2.4)
    chest.position.x=(deck?.022-.011*run:.014)*load+.008*rest*Math.sin(t*.78)
    const bearing=(p.yaw??p.facing-pi)+pi-p.facing
    const glance=clamp(Math.atan2(Math.sin(bearing),Math.cos(bearing)),-.56,.56)
    head.rotation.set((working?.26:clamp(-(p.pitch??0)*.5-lean*.78,-.29,.34))+.017*Math.sin(t*1.8)+.028*landing,
      working?.106*Math.sin(.86*t):glance+.036*rest*Math.sin(t*.78)-(deck?.76*chest.rotation.y:0),
      -.63*chest.rotation.z)
    for(const {s,hip,knee,boot,arm,elbow,step,lift,reach,tilt} of limbs){
      const drop=height-.114-lift,d=clamp(Math.hypot(step,drop),.009,.8259)
      const bend=Math.acos((d*d-.409**2-.417**2)/(2*.409*.417))
      hip.rotation.x=-Math.atan2(step,drop)-Math.atan2(.417*Math.sin(bend),.409+.417*Math.cos(bend))
      knee.rotation.x=bend
      boot.rotation.x=tilt-hip.rotation.x-bend-Math.atan(rise)+.174*flight*vy+.18*floating
      boot.rotation.z=Math.atan(across)
      const touch=working&&s>0?.5+.5*Math.sin(t*.7):0
      const sway=rest*(.013*Math.sin(t*1.12+s)+.011*Math.sin(t*1.77+s))+.083*floating*Math.sin(t*1.41+s)
      // Counter-swing against the legs. The forearm trails the shoulder
      // on recovery and folds closer to the chest on the drive forward.
      const pump=s*Math.cos(angle-.12)
      const swing=deck?.074+.038*a*run-(.36+.441*run)*a*pump+.024*s+sway:
        .074-(moon?.345:.28)*s*a*Math.cos(angle)+.046*s+sway
      const balance=flight*(.33+.081*s)+.16*apex+.128*landing+.09*Math.abs(across)+Math.abs(turn)
      arm.rotation.set(working?-.53-touch*.69:swing-.36*flight-.24*landing-.29*forward,
        s*a*(.027-.117*run*pump),s*((working?.055:.139)+balance+sway+.037*run*a))
      elbow.rotation.x=working?-.922+.042*Math.sin(2*t+s)-touch*.07:-.432-.25*a-.284*flight+.066*s+sway
      if(deck)elbow.rotation.x-=run*a*(.693+.274*s*Math.cos(angle-.43))
      if(grip){
        arm.rotation.x=lerp(arm.rotation.x,-1.368+.52*reach,grip)
        elbow.rotation.x=lerp(elbow.rotation.x,-1.57-.42*reach,grip)
      }
    }
  }
}

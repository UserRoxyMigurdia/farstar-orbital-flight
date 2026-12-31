import {Matrix4,Quaternion,Vector3} from 'three'
import {root,flatten} from './kit.js'
import {crown,pylons,petals} from './lifts.js'
import {avenue,terraces,haven} from './cities.js'
import {crescent,viaduct,junction} from './arcs.js'
import {cradle,tunnel,comb} from './yards.js'

export const families=[
  ['太空电梯','同步轨道港','只展示同步轨道附近的换乘港和一段缆带。上端通往配重，下端通往赤道锚点。'],
  ['太空城市','居住与交通','三款都按微重力环境设计。比较城市如何布置居住舱、辐射掩体和对外交通。'],
  ['环地长城','在建轨道环','从全环缺口到局部施工面。为看清轨道和桁架，示意模型放大了截面与曲率。'],
  ['超级船厂','轨道工业区','观察船坞开口、吊装臂与半成品舰体的关系。小艇和在建舰保留在模型里作参照。']
]
const list=[
  ['天冠','放射式环港',crown,[.57,.46,1],'外缘泊位包围中央升降通道。上层接收船队，下层小环把货物转入缆带。'],
  ['双阙','双塔换乘桥',pylons,[.45,.51,1],'上行与下行分居两塔，三层横桥承担换乘。检修艇可以穿过两塔间的空隙。'],
  ['鸢尾','三翼张弦港',petals,[.12,1.23,1],'三片楔形散热翼从主塔向外张开，翼尖由上下两组拉索约束。泊位藏在翼根之间。'],
  ['长街','线性港城',avenue,[.68,.48,1],'两排街区沿贯通全城的客运廊展开。货运列车走下层桁架，两端的对接桥可以接续新街区。'],
  ['叠崖','悬挑塔城',terraces,[.63,.37,1],'两座升降塔撑起交错的悬挑街区。长翼沿塔背排热，塔腰的空隙留给短驳艇进出。'],
  ['岩港','岩体掩蔽城',haven,[.54,.29,1],'居住舱藏在小行星的开挖面之间，上下岩层遮挡部分辐射。泊位伸到岩壁外，检修井通往表面的散热阵列。'],
  ['缺月','开环施工带',crescent,[.36,.6,1],'保留整圈尚未合龙的缺口。端部铺轨臂向前伸出，维护节点沿已完工的弧段排列。'],
  ['飞渡','双层斜拉桥',viaduct,[.58,.42,1],'上层是快线，下层是维修廊。两座斜拉塔把荷载传向并行的主桁架。'],
  ['岔湾','分线编组港',junction,[.71,.92,1],'两条运输线从编组港分开。中间的短轨存放预制环架，给施工艇留下调头空间。'],
  ['龙骨','开放式船台',cradle,[.72,.74,1],'半成品舰体搁在中央承架上。两排焊接臂向内合拢，新船可从上方整舰移出。'],
  ['鲸腹','贯通式筒坞',tunnel,[-1,.51,.79],'连续门架包围整艘舰船。设备沿外侧长轨移动，作业臂从四周伸向舰体。'],
  ['千帆','多泊位船厂',comb,[.72,.81,1],'三条长度不同的生产线共用一条补给脊。近处的空泊位只停着一艘短驳艇。']
]
export const catalog=list.map(([name,shape,build,eye,story],i)=>{
  const family=Math.floor(i/3),tag='A0'+(family+1)
  // Retire A02-1 through A02-3 so an earlier pick can never select a new city.
  const number=i%3+(family===1?4:1)
  return {id:i,code:tag+'-'+number,tag,family,name,shape,build,eye,story}
})
export const confirmed=['A01-2','A02-5','A02-6','A03-3','A04-3']
export function modelOf(spec){
  const g=root()
  spec.build(g)
  const mesh=flatten(g)
  mesh.name=spec.code+' '+spec.name
  return mesh
}
const axes={front:[0,0,1],side:[1,0,0],top:[0,1,0],iso:[1,.82,1]}
export function pose(spec,view='hero'){
  const eye=new Vector3(...(axes[view]||spec.eye))
  return new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye,new Vector3(),view==='top'?new Vector3(0,0,-1):new Vector3(0,1,0)))
}
// Miniatures are normalized by the longest side of their axis-aligned box.
// Scene units exported by GLTFExporter are metres.
export function miniature(spec){
  const mesh=modelOf(spec)
  const size=mesh.geometry.boundingBox.getSize(new Vector3())
  mesh.geometry.scale(...Array(3).fill(.3/Math.max(...size.toArray())))
  mesh.geometry.computeBoundingBox()
  mesh.geometry.computeBoundingSphere()
  mesh.userData={code:spec.code,series:families[spec.family][0],variant:spec.shape,description:spec.story,
    sizeRule:'Longest bounding-box edge 0.30 m. Independent display scale.',scope:families[spec.family][2]}
  return mesh
}

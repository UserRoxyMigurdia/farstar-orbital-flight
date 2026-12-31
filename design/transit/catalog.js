import {Matrix4,Quaternion,Vector3} from 'three'
import {flatten,root} from '../earthworks/kit.js'
import {ferry,tower,delta,sail,clover,haven} from './hardware.js'
import {wharf,reserves,rack,surgeon,lyre,sling,stone,catapult,fountain} from './stations.js'

export const confirmed=['B01-3','B02-2','B03-3','B04-3','B05-2']
export const groups=[
  ['客货轿厢','全线 / CLIMBER','比较飞船横装、竖装和腹部吊运。三款都给旅客留出餐厅、卧铺和盥洗区。'],
  ['近地换乘站','400 km','换乘大厅悬挂在主缆上。短驳艇需先匹配站点速度，再靠近气闸。'],
  ['货运站','2,000 km','隔离乘客、集装箱与流体管路，比较三种装卸动线。'],
  ['维护站','10,000 km','供维修艇停靠，承担缆带巡检、设备散热和更换夹具。'],
  ['深空弹射港','93,629 km','双阙上方的配重端。利用随地球自转获得的切向速度，选择释放窗口。']
]
const rows=[
 [ferry,'横渡','FERRY','双舱并联',[.56,.47,1.1],'客舱架在横桥上，左右独立装载集装箱和整船。两侧质量不等时需用滑动配重调平。'],
 [tower,'云柱','STRATA','双筒竖装',[.52,.43,1],'星舰机首朝上固定在右侧筒架，左筒堆放货柜。上层连桥安置卧铺，出入港需要竖向吊装。'],
 [delta,'飞梁','MANTA','斜撑吊舱',[.64,.33,1.14],'加压客舱位于桁架顶部。底部开放式托盘给宽翼船留出空间，进入稠密大气前需合拢护罩。'],
 [sail,'晨翼','DAWN','长廊双翼',[.47,.84,1.2],'沿长廊排列的压力筒各有独立气闸。候船厅位于缆索前方，背面展开成排散热翼。'],
 [clover,'三岬','TRIDENT','三向分流',[.7,.89,.95],'三条栈桥均分到港客流。每条栈桥末端的双向短驳接口与中央候船厅隔离。'],
 [haven,'层云','CIRRUS','阶梯站厅',[.6,.36,1],'五层候船厅向上退台，船只从两侧靠近。两根斜梁贯穿层间，分担悬挑载荷。'],
 [wharf,'高架','QUAY','双门吊装',[.63,.54,1.1],'两个外伸吊架覆盖主货场，整箱不经客舱直接转运。分区堆码让两侧载荷保持平衡。'],
 [reserves,'雨库','CISTERN','分列储罐',[.72,.5,1],'密封储罐关于缆带对称布置，底部管汇可分段切断，外侧两片散热板服务于温控设备。'],
 [rack,'折枝','HELIX','错层编组',[.78,.47,1],'五层货架逐层转向，装卸艇各有进场扇区。环绕主缆的货箱按下一站分层存放。'],
 [surgeon,'隼爪','TALON','对置机械臂',[-.28,.43,1.25],'两组机械臂从背梁伸出，分别负责夹持和拆装。开口一侧给检修艇留下退出通道。'],
 [lyre,'潮琴','LYRA','折扇散热阵',[.48,.49,1.2],'散热面以错角展开，便于热负荷较大的切割与焊接。两端维护臂折回到下层。'],
 [sling,'栖桥','PERCH','开口船台',[.86,.66,1],'检修艇进入双梁之间，由四对夹具锁紧。上方无遮挡，适合更换大组件。'],
 [stone,'砾心','CAIRN','岩芯配重',[.67,.32,1.04],'用束带收紧岩质配重，载荷经外侧桁架传回主缆。释放通道布置在岩体两侧。'],
 [catapult,'远弦','LONGBOW','直线释放轨',[.77,.57,1],'端部配重悬在双轨下方。飞船从侧方补给，经直线托架引导，在预定窗口沿切向释放。'],
 [fountain,'火穗','PLUME','外倾压载舱',[.56,.37,1.1],'六组长臂把压载舱向外分开。飞船从中间移出，脱离夹具时保留缆端切向速度。']
]
export const catalog=rows.map(([build,name,call,type,eye,story],i)=>{
  const family=Math.floor(i/3)
  return {build,name,call,type,eye,story,family,i,code:'B0'+(family+1)+'-'+(1+i%3)}
})
export function model(item){
  const g=root()
  item.build(g)
  const m=flatten(g)
  m.name=item.code+' '+item.call
  m.userData={name:item.name,category:groups[item.family][0],role:item.type,units:'m',series:'ITA-B'}
  m.geometry.computeBoundingBox()
  return m
}
export function pose(item,view){
  const axis={front:[0,0,1],side:[1,0,0],top:[0,1,0]}
  const eye=new Vector3(...(axis[view]||item.eye))
  return new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye,new Vector3(),
    view==='top'?new Vector3(0,0,-1):new Vector3(0,1,0)))
}

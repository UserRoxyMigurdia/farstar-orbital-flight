import {studies} from './halo.js'

// Eight independent controls per family. Reach, breadth, thickness, aperture,
// sweep, repetition, imbalance and the smaller appendages all have family-specific
// constructions. The initial family plus a string of digits reproduces any branch.
export const families=[
  ['双阙','分体长艏','两条独立承力梁向前收尖，中央留出贯通式泊位。左右推力舱通过舰尾横梁分担载荷。'],
  ['回环','旋转居住环','居住舱沿整圈布置。中轴保留对接口与推进器，辐条跨过空腔，把中心载荷传到轮缘。'],
  ['白鲼','连续曲面翼','前舱和翼根融合成一张连续的曲面，双推进器埋在后缘。曲面板之间的窄缝留给热胀冷缩。'],
  ['垒城','偏置重载舱','两侧桁架夹住多层可换货舱。驾驶塔移到右舷，装卸通道沿主梁贯通。'],
  ['日晷','张弦光帆','张索从前后两端拉住独立帆瓣。中心压杆承受索力，舱段与帆面之间留出部署空间。'],
  ['蜕壳','叠片卵舱','椭球压力壳包在一系列弧形甲片里。围绕舰首对接孔的壳片向两侧退开，尾部收成多股短鳍。'],
  ['天碑','纵向高塔','主舱横穿直立舰体，长短不等的两片散热翼沿背腹方向展开。升降通道贯穿中脊。'],
  ['长炬','反应堆长桁架','前部乘员舱带多层防护盾。长桁架拉开乘员与堆芯的距离，球形贮箱靠近后段推进器。'],
  ['弦月','单侧弧形坞','弯曲的外壳围出开放式停靠区。较重的驱动舱沿内弦偏置，用来平衡长弧端部的质量。'],
  ['潮汐','盘形母舰','中央留有贯穿舰体的竖井，外围扇形模块夹在两层环板之间。两台主机收进后缘缺口。'],
  ...studies
]
const shifts=[
  ['长轴',[1,-.54,-.46,-.46,.32,0,.15,.24]],
  ['横展',[-.72,1,-.26,.56,-.28,.24,-.38,-.19]],
  ['厚壳',[-.24,.41,1,-.51,.27,.51,.24,.85]],
  ['镂空',[.4,-.29,-.1,1,.38,-.81,0,-.67]],
  ['后掠',[.27,.49,.2,-.27,1,-.32,.54,.36]],
  ['密列',[.36,.66,-.28,-.23,-.5,1,-.15,.92]],
  ['偏轴',[-.34,-.05,.34,.31,.56,.13,1,-.4]],
  ['轻构',[-.06,-.16,-1,-.41,.07,-1,-.19,-1]],
  ['逆折',[.24,.12,.49,.2,-1,.11,-.92,.44]],
  ['紧凑',[-1,-.75,.45,-.7,-.31,-.4,-.35,-.08]]
]
export function roundLabel(n){
  let label=''
  do{label=String.fromCharCode(65+n%26)+label;n=Math.floor(n/26)-1}while(n>=0)
  return label
}
export function decode(path){
  const halo=path.startsWith('02R')
  const family=halo?10+Number(path[3]):Number(path.slice(0,2))-1
  let dna=Array(8).fill(0),seed=family+49,variant=''
  for(const digit of path.slice(halo?4:2)){
    const [name,shift]=shifts[Number(digit)]
    variant=name
    seed=(seed*31+Number(digit)+1)>>>0
    dna=dna.map((prior,k)=>{
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const offset=.15*(seed/2147483648-1)
      return Math.tanh(prior*.93+shift[k]*1.03+offset)
    })
  }
  return {family,dna,variant}
}
export function branch(previous=[],round=0,curated=false){
  const study=curated&&previous.length===1&&previous[0].path==='02'
  return Array.from({length:10},(_,i)=>{
    const number=String(i+1).padStart(2,'0'),parent=previous[i%previous.length]
    const direction=(i+round-1)%10
    const path=study?'02R'+i:parent?parent.path+direction:number
    const code=roundLabel(round)+number
    return {...decode(path),path,code,from:parent?.code||''}
  })
}

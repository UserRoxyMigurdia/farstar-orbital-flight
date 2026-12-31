import {Vector3,Quaternion} from 'three'
import {prototypes} from './prototypes.js'
import {ringOrbit} from './ring-space.js'
import {division} from './cruise.js'
import {worlds,gateFactor} from './system.js'

const w=worlds.saturn
const tilt=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-.32)
const rate=Math.sqrt(w.mu/division.radius**3)
// The low port follows a circular reference orbit. Small station-keeping
// keeps the lower rim and trusses clear of ice as the gate grows. Only
// the support offset changes, preserving the exit altitude and velocity.
// p and v remain in the original, inclined Saturn survey frame.
export function harbor(t){
  const state=ringOrbit(t,division.radius,105,0)
  const q=state.q.multiply(tilt)
  const normal=new Vector3(0,0,1).applyQuaternion(q)
  const arm=normal.clone().multiplyScalar(825*gateFactor)
  const p=state.p.clone().add(arm)
  const omega=state.normal.clone().multiplyScalar(rate).sub(w.omega)
  const v=new Vector3().crossVectors(omega,arm).add(state.v)
  return {p,v,q,normal,exit:state.p,velocity:state.v,omega}
}
export const fleet={
  keel:{id:'YX-08',name:'Kestrel',alias:'鹰隼',role:'环形场驱 · 可调推力 · 六轴姿控'},
  falcon:{id:'YX-07S',name:'游隼',role:'双发快艇 · 场推进 · 传统操纵'},
  transport:{id:'YX-07',name:'远星七号',role:'轨道运输艇 · 常规推进 · 传统操纵'},
  heavy:{id:'YX-12',name:'玄鲸',role:'重型远航舰 · 全员抗压 · 超高速推进'},
  sail:{id:'YX-05',name:'Ombra',alias:'日晷',role:'张弦光帆 · 常规推进 · 手动收展'},
  torch:{id:'YX-06',name:'Lumen',alias:'长炬',role:'反应堆长桁架 · 大储量 · 低推重比'},
  ...prototypes
}

import {Quaternion,Vector3} from 'three'

// YX-14 (design 049). Origin is the forward camera, 21.4 m ahead of
// the mass centre. Four 7.66 m bays fit between the nose and drive frame.
// The service catwalk runs over two recessed banks of locked pallets.
export const hold={
  pilotDepth:21.4,wellBottom:-7.61,floor:-1.23,upper:1.44,roof:5.67,side:4.56,front:.8,aft:35.92,
  ladder:10.88,rail:2.7,bridge:33.4,aisle:1.56,
  pits:[[13.08,20.52],[23.32,30.76]]
}
const {floor,upper,ladder,rail,bridge,aisle,pits}=hold
export const cargoLayout={
  hatch:[0,34.4],
  allows(x,z,r=.34,level=0){
    const a=Math.abs(x)
    if(level){
      if(a>4.09-r||z<7.15+r||z>34.51-r)return false
      return a>rail+r||Math.abs(z-bridge)<1.05-r
    }
    if(z<1.33+r||z>35.29-r||a>4.07-r)return false
    if(z<6.77+r){
      if(a>3.63-r)return false
      if(z>5.75-r&&a>2.43-r)return false
      if(Math.hypot(x+2.17,z-4.05)<.4+r)return false
      if(z>3.04-r&&z<5.12+r&&a>2.6-r)return false
    }
    if(Math.abs(z-ladder)<.58+r&&a>2.48-r&&a<2.86+r)return false
    if(z>33.94-r&&a>2.62-r)return false
    if(a>aisle-r&&pits.some(([lo,hi])=>z>lo-r&&z<hi+r))return false
    return true
  },
  map(x,z,h,level){
    return {position:new Vector3(x,(level?upper:floor)+h,z),quaternion:new Quaternion()}
  },
  cross(){return null},
  ceiling(x,z,level){
    if(level)return 2.22
    if(z<6.9)return 1.99
    // Keep the chase camera clear of the hoisted load and underside runners.
    if(Math.abs(x)<1.38&&Math.abs(z-21.88)<3.57)return 2.12
    if((Math.abs(x)>2.55&&z<34.66)||Math.abs(z-bridge)<1.18)return 2.16
    return 2.95
  },
  zone(x,z,level){
    if(level)return Math.abs(z-bridge)<1.1?'艉部横桥':(x>0?'右':'左')+'舷高架栈道'
    if(z<6.3)return '前部转运厅'
    if(z<12.85)return '一号装卸区'
    if(z<20.6)return '前货柜井'
    if(z<23.29)return '货运横廊'
    if(z<30.9)return '后货柜井'
    return '艉部气闸'
  }
}

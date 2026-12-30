import * as T from 'three'
import {frame,meshAt,origin} from './cabin-kit.js'
import {preparation} from './titan.js'

// Small abrasive tracks in a replaceable outer lite. Both the scratches
// and the silk-screened inspection marks stay on the glass on a head turn.
function scuffs(){
  const canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=768
  const c=canvas.getContext('2d')
  let seed=98439
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<10500;i++){
    const x=random()*1536,y=random()*768
    const edge=Math.abs(x/768-1)+Math.abs(y/384-1)
    c.fillStyle='rgba(255,255,255,'+((.14+.62*random())*(edge<.8?.32:1))+')'
    c.fillRect(x,y,.5+random()**5*1.94,.6+random()**4*1.78)
  }
  for(let i=0;i<675;i++){
    const x=random()*1536,y=random()*768,t=random()*Math.PI*2
    const length=random()**4*.16+.005
    c.lineWidth=random()**2+.22
    c.strokeStyle='rgba(255,255,255,'+(.18+.34*random())+')'
    c.beginPath();c.arc(x+Math.cos(t)*460,y+Math.sin(t)*460,460,t+Math.PI,t+Math.PI+length);c.stroke()
  }
  for(let i=0;i<52;i++){
    const x=random()*1536,y=random()*768,r=30+random()*147
    const grad=c.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,'#ffffff10');grad.addColorStop(1,'#ffffff00')
    c.fillStyle=grad;c.fillRect(x-r,y-r,2*r,r*2)
  }
  c.font='bold 12px Consolas'
  c.fillStyle='#fbffffbf'
  c.fillText('△  FS   09   /   LAM 03',348,83)
  c.fillText('H-2     +     7A',347,100)
  const tex=new T.CanvasTexture(canvas)
  tex.anisotropy=4
  return tex
}

const vertex=/*glsl*/`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 coords;
  varying vec3 positionLocal;
  void main(){
    coords=uv;
    positionLocal=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(positionLocal,1.);
    #include <logdepthbuf_vertex>
  }
`
const glass=/*glsl*/`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform sampler2D coating;
  uniform vec3 solar;
  uniform float intensity,heat,light;
  varying vec2 coords;
  varying vec3 positionLocal;
  void main(){
    #include <logdepthbuf_fragment>
    vec3 dir=normalize(positionLocal-cameraPosition);
    float fleck=texture2D(coating,coords).a;
    float facing=max(dot(solar,dir),0.);
    float shine=intensity*(.09+.9*pow(facing,9.)+.56*pow(facing,55.));
    vec2 xy=abs(coords*2.-1.);
    float rim=smoothstep(.59,1.,max(xy.x,xy.y));
    float glare=(rim+.3)*(.008+.025*light+.04*heat);
    vec3 tint=mix(vec3(.54,.7,.81),vec3(1.,.78,.48),min(1.,shine+heat));
    float streak=exp(-abs(dir.y+.162-.026*cos(dir.x*5.))*103.);
    streak*=smoothstep(.27,.56,abs(dir.x));
    float halo=.045*intensity*pow(facing,47.);
    float opacity=glare+halo+fleck*(.19+.14*rim+shine+.55*heat)+.045*streak*light;
    gl_FragColor=vec4(tint,min(.67,opacity));
  }
`
// A pump pushes a membrane past the helmet liner. The two lateral flow
// fronts feed the upper scavenger. This is confined to the pressure pod,
// so it needs neither a cabin-wide pool nor a gravity vector in free fall.
const visor=/*glsl*/`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float filled,elapsed,closed;
  varying vec3 positionLocal;
  float hash(vec2 p){return fract(sin(dot(p,vec2(47.17,93.46)))*4512.1);}
  float bubbles(vec2 p,float drift){
    vec2 index=floor(p);
    vec2 cell=fract(p)-.5;
    float seed=hash(index);
    cell+=vec2(.12*sin(seed*40.+drift),.24*cos(seed*8.));
    float r=.015+.108*pow(seed,5.);
    float d=length(cell);
    float thickness=max(.006,fwidth(d));
    return step(.61,seed)*exp(-abs(d-r)/thickness)*(.15+.37*smoothstep(-.05,.094,cell.y));
  }
  void main(){
    #include <logdepthbuf_fragment>
    vec3 ray=normalize(positionLocal-cameraPosition);
    vec2 p=ray.xy;
    float ring=smoothstep(.61,.94,length(p*vec2(.91,1.28)));
    float edge=p.y-(filled*1.65-.81)-.11*abs(p.x)
      +.019*sin(16.*p.x+elapsed*1.63)+.008*cos(31.*p.x-1.74*elapsed);
    edge=mix(edge,-1.,smoothstep(.932,1.,filled));
    edge=mix(1.,edge,smoothstep(.0,.06,filled));
    float band=exp(-abs(edge)*123.);
    float wet=smoothstep(-.009,.012,-edge);
    vec2 stream=p+vec2(.013*sin(p.y*11.+elapsed),-elapsed*.091);
    float foam=bubbles(10.*stream,elapsed)+.59*bubbles(21.*stream,elapsed);
    foam*=wet*smoothstep(0.,.12,filled)*(1.-smoothstep(.70,.98,filled))*(.66+.24*ring);
    float streak=pow(max(0.,sin(p.y*146.+2.*cos(p.x*31.)+elapsed*4.)),7.)*exp(-abs(edge)*18.);
    float alpha=.084*ring*closed+(.042+.07*ring)*wet+.25*band+.12*streak+foam;
    vec3 color=mix(vec3(.16,.53,.61),vec3(.84,.98,1.),min(1.,band+foam*2.+streak));
    gl_FragColor=vec4(color,min(.59,alpha));
  }
`

export function glazing(scene){
  const u={solar:{value:new T.Vector3()},intensity:{value:0},heat:{value:0},light:{value:1},
    coating:{value:scuffs()},filled:{value:0},elapsed:{value:0},closed:{value:0}}
  const layer=(fragmentShader,side=T.FrontSide)=>new T.ShaderMaterial({
    transparent:true,toneMapped:false,depthWrite:false,side,
    vertexShader:vertex,fragmentShader,uniforms:u})
  const glassMat=layer(glass)
  meshAt(scene,frame(origin,0,.056,-1.145),new T.PlaneGeometry(2.36,.926),glassMat)
  for(const s of [-1,1])
    meshAt(scene,frame(origin,s*1.124,.094,-.332,0,-s*Math.PI/2),new T.PlaneGeometry(1.645,.73),glassMat)
  const helmet=meshAt(scene,origin,new T.SphereGeometry(.142,32,22),layer(visor,T.BackSide))
  helmet.renderOrder=6
  return (f,eye,key,light,walk)=>{
    u.solar.value.copy(key.position).sub(key.target.position).normalize()
    u.intensity.value=key.intensity/8
    u.heat.value=f.air?.glow||0
    u.light.value=Number(light)
    const secs=f.heavy&&(f.helm.preparing||f.cruise)?Math.min(preparation,f.helm.elapsed):0
    const recovering=f.heavy&&f.helm.recovery>0
    helmet.visible=(secs>0||recovering)&&!walk
    helmet.position.copy(eye.position)
    u.elapsed.value=recovering?-f.helm.recovery:secs
    u.closed.value=f.heavy?f.helm.seal:0
    u.filled.value=f.heavy?f.helm.fluid:0
    return u.closed.value
  }
}

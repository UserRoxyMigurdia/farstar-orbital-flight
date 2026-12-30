import {studies} from './halo.js'
import * as T from 'three'
import {V} from './form.js'

// An orthographic product studio, so the body plans also work as silhouette studies.
// Key, rim and fill stay on the camera rig as the user orbits the object.
export const hero=[
  [.69,.67,-.91],[1,.46,-.68],[.93,1.04,-.53],[.8,.57,-1.2],
  [1,.25,-.45],[.46,.56,-1],[.74,.4,-1],[-.57,.46,-1],[.27,1,-.63],[.61,.8,-1],
  ...studies.map(s=>s[3])
]
export const standard={front:[1,0,0],side:[0,0,-1],top:[0,1,0],rear:[-1,0,0],iso:[.79,.69,-1]}
export function orientation(spec,angle){
  const view=angle==='hero'?hero[spec.family]:standard[angle]
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(...view),V(),angle==='top'?V(0,0,1):V(0,1,0)))
}
export function footprint(model,q){
  const p=model.geometry.attributes.position.array
  const X=V(1,0,0).applyQuaternion(q),Y=V(0,1,0).applyQuaternion(q)
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  for(let i=0;i<p.length;i+=3){
    const x=p[i]*X.x+p[i+1]*X.y+p[i+2]*X.z
    const y=p[i]*Y.x+p[i+1]*Y.y+p[i+2]*Y.z
    l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y)
  }
  return {w:r-l,h:t-b,cx:(r+l)/2,cy:(t+b)/2}
}
export function dimensions(model){
  const {x,y,z}=model.geometry.boundingBox.getSize(V())
  return [x,z,y].map(m=>Math.round(m*10)/10)
}
export function studio(quality=1){
  const renderer=new T.WebGLRenderer({alpha:true,powerPreference:'high-performance',premultipliedAlpha:false})
  renderer.toneMapping=T.NoToneMapping
  renderer.setClearColor(0,0)
  const scene=new T.Scene()
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,1000)
  const sun=new T.DirectionalLight(0xfff9ef,2.73)
  const rim=new T.DirectionalLight(0xe1edff,2.72)
  const edge=new T.DirectionalLight(0xf1f6ff,.31)
  const fill=new T.HemisphereLight(0xe2eeff,0xabb7c3,.73)
  scene.add(sun,rim,edge,fill)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(quality>1?2048:1536)
  sun.shadow.bias=-.00021
  sun.shadow.radius=2.75
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const depthTexture=new T.DepthTexture(1,1)
  const buffer=new T.WebGLRenderTarget(1,1,{depthTexture,samples:4})
  const screen=new T.Scene()
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const size=V(),texel=new T.Vector2()
  // Reconstruct view-space normals from the nearer neighbours to avoid
  // dark outlines at open edges. Integrate occlusion at two radii.
  const material=new T.ShaderMaterial({
    uniforms:{image:{value:buffer.texture},zMap:{value:depthTexture},pitch:{value:texel},
      volume:{value:size},radius:{value:1}},
    vertexShader:`varying vec2 uv0;
      void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 uv0;
      uniform sampler2D image,zMap;
      uniform vec2 pitch;
      uniform vec3 volume;
      uniform float radius;
      vec3 point(vec2 uv){
        return vec3(uv,1.-texture2D(zMap,uv).x)*volume;
      }
      vec3 step3(vec2 offset,vec3 p){
        vec3 a=point(uv0+offset)-p,b=p-point(uv0-offset);
        return abs(a.z)<abs(b.z)?a:b;
      }
      void main(){
        vec4 col=texture2D(image,uv0);
        if(col.a<.005){gl_FragColor=vec4(0.);return;}
        vec3 p=point(uv0);
        vec3 x=step3(vec2(pitch.x,0.),p),y=step3(vec2(0.,pitch.y),p);
        vec3 normal=normalize(cross(x,y));
        float ao=0.;
        float rnd=fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec2 dir=vec2(cos(rnd*6.28318),sin(rnd*6.28318));
        float scale=pitch.x*volume.x;
        const int N=${quality>1?42:20};
        for(int i=0;i<N;i++){
          float f=(float(i)+rnd)/float(N);
          float d=scale*1.42+radius*f*f;
          vec2 delta=dir*d/volume.xy;
          vec3 v=point(uv0+delta)-p;
          float dist=length(v);
          float a=max(0.,dot(normal,v)/max(.00001,dist)-.055);
          ao+=a*(1.-smoothstep(radius*.23,radius*1.61,dist));
          dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
        }
        vec3 c=col.rgb/max(.001,col.a);
        c*=exp(-4.8*ao/float(N));
        c=c/(1.+.29*c);
        gl_FragColor=vec4(c,col.a);
        #include <colorspace_fragment>
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  screen.add(quad)
  let previous
  return function render(model,q,width,height,options={}){
    const {zoom=1,fit=footprint(model,q),padding=.93,scale=0}=options
    const r=model.geometry.boundingSphere.radius
    if(previous!==model){
      if(previous)scene.remove(previous)
      scene.add(model);previous=model
    }
    if(buffer.width!==width||buffer.height!==height){
      renderer.setSize(width,height,false)
      buffer.setSize(width,height)
    }
    const unit=(scale||Math.max(fit.w/width,fit.h/height))/padding/zoom
    const sx=unit*width/2,sy=unit*height/2
    Object.assign(cam,{left:-sx,right:sx,top:sy,bottom:-sy,near:r,far:5*r})
    cam.quaternion.copy(q)
    cam.position.set(fit.cx,fit.cy,3*r).applyQuaternion(q)
    cam.updateProjectionMatrix()
    sun.position.set(-.75,1.22,.52).normalize().multiplyScalar(r*3).applyQuaternion(q)
    rim.position.set(1,.59,-1.05).applyQuaternion(q)
    edge.position.set(-.18,-.55,1).applyQuaternion(q)
    fill.position.set(0,1,0).applyQuaternion(q)
    Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:r,far:5*r})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=r*.00137
    size.set(sx*2,sy*2,r*4)
    texel.set(1/width,1/height)
    material.uniforms.radius.value=.172*r
    renderer.setRenderTarget(buffer)
    renderer.render(scene,cam)
    renderer.setRenderTarget(null)
    renderer.render(screen,flat)
    return renderer.domElement
  }
}

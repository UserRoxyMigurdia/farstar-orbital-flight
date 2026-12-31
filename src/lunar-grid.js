import * as T from 'three'
import {lunarRelief,moonRadius as radius} from './lunar-relief.js'

// Both the static basin and the scrolling terrain need area-weighted
// normals for a contiguous range of triangles. Ranges are in components.
export function accumulateNormals(p,idx,sums,start,end){
  for(let i=start;i<end;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    for(let j=i;j<i+3;j++){
      const k=idx[j]*3
      sums[k]+=nx;sums[k+1]+=ny;sums[k+2]+=nz
    }
  }
}

export function normalizeNormals(norm,sums,start,end){
  for(let j=start;j<end;j+=3){
    const x=sums[j],y=sums[j+1],z=sums[j+2]
    const length=Math.sqrt(x*x+y*y+z*z)||1
    norm[j]=x/length;norm[j+1]=y/length;norm[j+2]=z/length
  }
}

// Nested regular grids, metres in the rotating Moon frame. Reuse the samples
// in each toroidal vertex buffer while the player flies across the grid.
// The boundary of every finer mesh shares indices with the coarser one.
// There are no skirts, duplicate edge normals or cracks between levels.
export function lunarGrid(compact=false,stream=false){
  const extent=compact?20:32,n=extent*2+1,size=n*n
  // Reserve two finer levels for footprints and boot contact. Flight still
  // starts at a metre or coarser and does not sample or upload these levels.
  const extra=2,count=(compact?16:15)+extra,capacity=size*count
  const geo=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(3*capacity),3)
  const Index=capacity>65535?Uint32Array:Uint16Array
  const indices=new T.BufferAttribute(new Index(6*capacity),1)
  const normals=new T.BufferAttribute(new Float32Array(3*capacity),3)
  for(const attribute of [positions,normals,indices]){
    attribute.setUsage(T.DynamicDrawUsage)
    // The first bufferData already contains all ranges queued offscreen.
    attribute.onUpload(()=>attribute.clearUpdateRanges())
  }
  geo.setAttribute('normal',normals)
  geo.setAttribute('position',positions)
  geo.setIndex(indices)
  const anchor=new T.Vector3(),normal=new T.Vector3(),east=new T.Vector3(),south=new T.Vector3()
  const point=new T.Vector3(),delta=new T.Vector3()
  const levels=Array.from({length:count},(_,i)=>({i,pitch:2**(i-extra),x:Infinity,z:Infinity}))
  const mod=x=>(x%n+n)%n
  const vertex=(i,x,z)=>i*size+mod(z)*n+mod(x)
  // Pack outer rings first. New detail can replace the solid centre of the
  // last ring without moving the indices of any larger, unchanged rings.
  const corners=new Index(size),sums=new Float32Array(3*capacity)
  const p=positions.array,idx=indices.array,norm=normals.array
  let cursor=0
  function tri(a,b,c){
    if(a===b||a===c||b===c)return
    idx[cursor++]=a
    idx[cursor++]=b
    idx[cursor++]=c
  }
  function stitch(i,first){
    const layer=levels[i],{x,z}=layer
    const child=i>first?levels[i-1]:null
    const left=x-extent,top=z-extent,side=n-1
    layer.start=cursor
    for(let b=0;b<n;b++){
      const base=i*size+mod(top+b)*n
      let col=mod(left)
      for(let a=0;a<n;a++){
        corners[b*n+a]=i<count-1&&(a===0||b===0||a===side||b===side)
          ?vertex(i+1,Math.floor((left+a)/2),Math.floor((top+b)/2)):base+col
        if(++col===n)col=0
      }
    }
    for(let b=0;b<side;b++){
      const inner=child&&Math.abs(2*(top+b)+1-child.z)<extent
      for(let a=0;a<side;a++){
        if(inner&&Math.abs(2*(left+a)+1-child.x)<extent)continue
        const k=b*n+a
        tri(corners[k],corners[k+n],corners[k+n+1])
        tri(corners[k],corners[k+n+1],corners[k+1])
      }
    }
    layer.end=cursor
  }
  function upload(attribute,start,end){
    // Keep any range still pending if several updates precede one draw.
    const prior=attribute.updateRanges[0]
    if(prior){
      start=Math.min(start,prior.start)
      end=Math.max(end,prior.start+prior.count)
      attribute.clearUpdateRanges()
    }
    attribute.addUpdateRange(start,end-start)
    attribute.needsUpdate=true
  }
  let active=count
  let previousU=0,previousV=0,travel=0
  function update(arm,altitude,onFoot=false){
    let depth=normal.dot(arm)
    // Rebase before the projected grid gets oblique. Elevation and shading
    // always sample the Moon itself, not the position inside this patch.
    if(depth<.996*arm.length()){
      normal.copy(arm).normalize()
      anchor.copy(normal).multiplyScalar(radius)
      south.set(0,0,1)
      if(Math.abs(normal.z)>.96)south.set(1,0,0)
      east.crossVectors(normal,south).normalize()
      south.crossVectors(east,normal)
      for(const level of levels)level.x=Infinity
      active=count
      travel=0
      depth=arm.length()
    }
    delta.copy(arm).multiplyScalar(radius/depth).sub(anchor)
    const u=east.dot(delta),v=south.dot(delta)
    const graded=arm.y>0?Math.max(0,23500-Math.hypot(arm.x,arm.z)):0
    // During a fast pass avoid generating metre-scale tiles the eye would
    // traverse in a couple of frames. Resume full precision as it slows.
    if(stream&&active<count){
      travel=Math.max(travel*.8,Math.hypot(u-previousU,v-previousV))
    }
    previousU=u;previousV=v
    const moving=onFoot?0:Math.min(travel/6,altitude/4)
    const spacing=Math.max(onFoot?.25:1,altitude/82,graded/extent,moving)
    let first=Math.min(count-3,extra+Math.floor(Math.log2(spacing)))
    // Never show a coarse substitute for the ground on a cold start at
    // contact altitude. Ordinary descents already have the parent rings.
    const contact=active===count&&(onFoot||altitude<128)
    let inner=count,outer=-1,sampled=0
    for(let i=count-1;i>=first;i--){
      // Reveal only complete, stitched rings. The solid central patch stays
      // in place while descending to finer detail, even on a cold start.
      if(stream&&!contact&&i<active&&sampled>=size*.5){
        first=i+1
        break
      }
      const layer=levels[i],{pitch,x:oldX,z:oldZ}=layer
      // Align to a multiple of the next larger pitch.
      const x=4*Math.round(u/(4*pitch)),z=4*Math.round(v/(4*pitch))
      if(x===oldX&&z===oldZ)continue
      layer.x=x;layer.z=z
      inner=i
      outer=Math.max(outer,i)
      for(let b=z-extent;b<=z+extent;b++){
        for(let a=x-extent;a<=x+extent;a++){
          if(Math.abs(a-oldX)<=extent&&Math.abs(b-oldZ)<=extent)continue
          sampled++
          point.copy(anchor).addScaledVector(east,a*pitch).addScaledVector(south,b*pitch).setLength(radius)
          const h=lunarRelief(point.x,point.y,point.z,pitch)
          point.multiplyScalar(1+h/radius).sub(anchor)
          positions.setXYZ(vertex(i,a,b),point.x,point.y,point.z)
        }
      }
    }
    if(outer!==-1)upload(positions,3*size*inner,3*size*(outer+1))
    if(first!==active){
      inner=first
      // Cached levels can be in place without moving any vertices.
      // Reopen the previous centre or close the new one.
      outer=Math.max(outer,first,active-1)
    }
    if(outer===-1)return false
    active=first
    geo.userData.first=first
    // A moving ring also changes the hole and shared edge in its parent.
    outer=Math.min(count-1,outer+1)
    cursor=outer===count-1?0:levels[outer+1].end
    for(let i=outer;i>=inner;i--)stitch(i,first)
    geo.setDrawRange(0,levels[first].end)
    upload(indices,levels[outer].start,cursor)
    // Accumulate in scratch space so shared boundary vertices outside this
    // range retain their original normals. Include faces of the next finer
    // ring for its contribution to the inner seam.
    const start=3*size*inner,end=3*size*(outer+1)
    sums.fill(0,start,end)
    const last=levels[Math.max(first,inner-1)].end
    accumulateNormals(p,idx,sums,levels[outer].start,last)
    normalizeNormals(norm,sums,start,end)
    upload(normals,start,end)
    return true
  }
  return {geo,anchor,update}
}

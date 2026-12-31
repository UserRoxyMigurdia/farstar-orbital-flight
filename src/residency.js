// Evict only after the frame. The debris pass must first restore the old
// ship's geometry, and both sides of a gate may use the cache in one draw.
export class AssetCache{
  constructor(capacity,create){
    this.capacity=capacity
    this.create=create
    this.items=new Map()
  }
  get size(){return this.items.size}
  get(key){
    let entry=this.items.get(key)
    if(!entry)entry=this.create(key)
    else this.items.delete(key)
    this.items.set(key,entry)
    return entry
  }
  trim(pin){
    for(const [key,entry] of this.items){
      if(this.size<=this.capacity)break
      if(key===pin)continue
      this.items.delete(key)
      entry.dispose()
    }
  }
  clear(){
    for(const entry of this.items.values())entry.dispose()
    this.items.clear()
  }
}

// Capture the original resources before a model can shed parts. Three.js
// shares maps, geometries and sometimes entire materials between hulls.
// Render target textures, scene lighting and the Sprite quad are borrowed.
export function modelResources(){
  const refs=new WeakMap()
  return function retain(root){
    const resources=new Set()
    const texture=t=>{if(t?.isTexture&&!t.isRenderTargetTexture)resources.add(t)}
    function material(m){
      if(!m||resources.has(m))return
      if(Array.isArray(m)){m.forEach(material);return}
      resources.add(m)
      for(const value of Object.values(m))texture(value)
      if(m.uniforms)for(const u of Object.values(m.uniforms))texture(u.value)
    }
    root.traverse(node=>{
      if(node.geometry&&!node.isSprite)resources.add(node.geometry)
      if(node.isInstancedMesh)resources.add(node)
      if(node.shadow)resources.add(node.shadow)
      material(node.material)
      material(node.customDepthMaterial)
      material(node.customDistanceMaterial)
    })
    for(const item of resources)refs.set(item,(refs.get(item)||0)+1)
    return ()=>{
      root.removeFromParent()
      for(const item of resources){
        const count=refs.get(item)-1
        if(count)refs.set(item,count)
        else{refs.delete(item);item.dispose()}
      }
      resources.clear()
    }
  }
}

// Use physical render pixels, including the much smaller portal target.
// Hysteresis prevents a distant probe from changing meshes on every frame.
export function detailedProbe(span,range,focal,wasDetailed){
  return span*focal/Math.max(range,.01)>=(wasDetailed?7:11)
}

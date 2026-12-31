// A short dip may just be a shader compile. Require sustained headroom to
// raise resolution, and never change simulation, collisions or input timing.
export class RenderBudget{
  constructor(){
    this.scale=1
    this.fps=0
    this.reset()
  }
  reset(){
    this.time=0
    this.frames=0
    this.fast=0
  }
  sample(dt){
    if(dt<=0||dt>.5)return false
    this.time+=dt;this.frames++
    if(this.time<2.5)return false
    this.fps=this.frames/this.time
    this.time=this.frames=0
    this.fast=this.fps>52?this.fast+1:0
    const before=this.scale
    if(this.fps<30)this.scale=Math.max(.72,this.scale-.14)
    else if(this.fast>=3){
      this.scale=Math.min(1,this.scale+.14)
      this.fast=0
    }
    return before!==this.scale
  }
}

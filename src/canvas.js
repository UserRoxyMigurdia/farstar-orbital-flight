import * as T from 'three'
export function paint(size,draw,colorSpace=T.SRGBColorSpace){
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d')
  draw(ctx,size)
  const t=new T.CanvasTexture(c)
  t.colorSpace=colorSpace
  t.anisotropy=8
  t.wrapS=t.wrapT=T.RepeatWrapping
  return t
}

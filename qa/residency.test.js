import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh,InstancedMesh,BoxGeometry,MeshStandardMaterial,Texture,WebGLRenderTarget} from 'three'
import {AssetCache,modelResources,detailedProbe} from '../src/residency.js'
import {RenderBudget} from '../src/quality.js'

test('defer eviction until after the frame and never evict the piloted hull during preview',()=>{
  const disposed=[],cache=new AssetCache(2,id=>({id,dispose(){disposed.push(id)}}))
  const ship=cache.get('tower')
  cache.get('keel');cache.get('sail')
  assert.deepEqual(disposed,[])
  cache.trim('tower')
  assert.deepEqual(disposed,['keel'])
  assert.equal(cache.get('tower'),ship)
  cache.get('transport');cache.trim()
  assert.deepEqual(disposed,['keel','sail'])
  assert.equal(cache.size,2)
  cache.clear()
  assert.equal(cache.size,0)
  assert.deepEqual(disposed,['keel','sail','tower','transport'])
})
test('resources survive a shared model eviction and are freed exactly once after the last use',()=>{
  const pool=modelResources(),owner=new Group()
  const panel=new BoxGeometry(),paint=new Texture(),rt=new WebGLRenderTarget()
  const skin=new MeshStandardMaterial({map:paint,envMap:rt.texture})
  const nose=new MeshStandardMaterial({map:paint})
  const a=new Mesh(panel,[skin,skin,nose]),b=new InstancedMesh(panel,skin,2)
  const disposed=[]
  for(const item of [panel,paint,skin,nose,b,rt.texture])item.addEventListener('dispose',()=>disposed.push(item))
  owner.add(a,b)
  const releaseA=pool(a),releaseB=pool(b)
  a.geometry=new BoxGeometry()
  releaseA();releaseA()
  assert.deepEqual(disposed,[nose])
  assert.deepEqual(owner.children,[b])
  releaseB()
  assert.equal(disposed.length,5)
  assert.deepEqual(new Set(disposed),new Set([panel,paint,skin,nose,b]))
  assert.equal(owner.children.length,0)
})
test('probe detail responds to projected size and does not flicker around a threshold',()=>{
  assert.ok(detailedProbe(24,1100,600,false))
  assert.equal(detailedProbe(24,1600,600,false),false)
  assert.ok(detailedProbe(24,1600,600,true))
  assert.equal(detailedProbe(24,3200,600,true),false)
  assert.ok(detailedProbe(24,3200,2000,false))
})
test('sustained load reduces resolution within bounds and good frame times restore it slowly',()=>{
  const budget=new RenderBudget()
  const sample=(fps,seconds)=>{for(let i=0;i<fps*seconds;i++)budget.sample(1/fps)}
  sample(20,1)
  assert.equal(budget.scale,1)
  sample(20,8)
  assert.equal(budget.scale,.72)
  budget.reset()
  sample(60,5)
  assert.equal(budget.scale,.72)
  sample(60,15)
  assert.equal(budget.scale,1)
  sample(42,10)
  assert.equal(budget.scale,1)
})

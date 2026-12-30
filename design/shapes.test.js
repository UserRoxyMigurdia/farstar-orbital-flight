import test from 'node:test'
import assert from 'node:assert/strict'
import {branch,decode,roundLabel} from './lineage.js'
import {buildModel} from './ships.js'
import {orientation,dimensions,footprint} from './studio.js'

test('each concept has finite geometry and can be reconstructed from its selection code',()=>{
  const first=branch()
  assert.equal(first.length,10)
  const paths=new Set()
  for(const origin of first){
    const variations=branch([origin],1)
    for(const spec of [origin,...variations]){
      const model=buildModel(spec),g=model.geometry
      assert.ok(!paths.has(spec.path))
      paths.add(spec.path)
      assert.deepEqual(spec.dna,decode(spec.path).dna)
      assert.ok(dimensions(model).every(v=>Number.isFinite(v)&&v>1),spec.code)
      for(const attr of ['position','normal'])assert.ok(g.attributes[attr].array.every(Number.isFinite),spec.path)
      assert.equal(g.index.count%3,0)
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
      for(const angle of ['hero','front','side','top','iso','rear']){
        const {w,h,cx,cy}=footprint(model,orientation(spec,angle))
        assert.ok(w>1&&h>1&&Number.isFinite(cx+cy),spec.code)
      }
      g.dispose()
    }
  }
  assert.equal(paths.size,110)
})

test('A02 study keeps its parent and generates new reproducible branches',()=>{
  const a=branch()[1],b=branch([a],1,true)
  assert.equal(new Set(b.map(spec=>spec.family)).size,10)
  for(const parent of b){
    assert.equal(parent.from,'A02')
    for(const spec of [parent,...branch([parent],2,true)]){
      assert.equal(spec.family,decode(spec.path).family)
      assert.equal(spec.family,parent.family)
      const model=buildModel(spec)
      assert.ok(dimensions(model).every(v=>Number.isFinite(v)&&v>1),spec.path)
      assert.ok(model.geometry.attributes.normal.array.every(Number.isFinite))
      model.geometry.dispose()
    }
  }
})

test('a cohort splits evenly across selected parents and still has unique ids after Z',()=>{
  assert.equal(roundLabel(0),'A')
  assert.equal(roundLabel(25),'Z')
  assert.equal(roundLabel(26),'AA')
  const parents=branch().filter((_,i)=>i%3===0)
  let cohort=parents
  for(let k=1;k<=40;k++){
    const next=branch(cohort,k)
    assert.equal(new Set(next.map(s=>s.path)).size,10)
    for(const [i,spec] of next.entries()){
      const parent=cohort[i%cohort.length]
      assert.equal(spec.from,parent.code)
      assert.equal(spec.family,parent.family)
      assert.ok(spec.path.startsWith(parent.path))
    }
    cohort=[next[k%10],next[(k+2)%10]]
  }
})

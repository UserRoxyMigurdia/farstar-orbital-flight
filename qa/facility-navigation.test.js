import assert from 'node:assert/strict'
import test from 'node:test'
import {Flight} from '../src/flight.js'
import {canFastPrep,restoreFlight,snapshot} from '../src/sim-core.js'
import {facilities,facilityState} from '../src/earthworks.js'
import {instrument,sight} from '../src/instruments.js'
import {beam,sites} from '../src/survey.js'
import {leaveOrbit} from '../src/solar.js'

const empty=new Set()
const copy=f=>restoreFlight(new Flight(),structuredClone(snapshot(f)))

test('switching to a structure is just a mark, with no research, auto-brake or trial start',()=>{
  const f=new Flight(undefined,'heavy')
  f.started=true
  f.v.set(4.5,-2,12)
  for(const {id} of facilities){
    const before=copy(f)
    assert.ok(f.designate(id))
    assert.equal(f.mark,id)
    assert.deepEqual(f.q,before.q)
    assert.deepEqual(f.p,before.p)
    assert.deepEqual(f.v,before.v)
    assert.equal(f.startFacility(id),false)
    assert.equal(f.canMatch,false)
    assert.equal(instrument(f),null)
    assert.ok(f.toggleAlign())
    f.advance(new Set(['Enter']))
    assert.equal(f.power,0)
    assert.equal(f.link,0)
    assert.ok(f.designate('port'))
    assert.equal(f.aligning,false)
  }
  f.job={index:2}
  assert.equal(f.designate('dieya'),false)
  f.reset()
  f.body='hole'
  assert.equal(f.designate('dieya'),false)
  f.reset()
  assert.equal(f.designate('not-a-site'),false)
})

test('each close fly-by is opt-in, repeatable, and starts clear of structures',()=>{
  for(const {id,span} of facilities){
    const f=new Flight(undefined,'tower')
    assert.ok(f.startFacility(id))
    assert.equal(f.facilityTrial,id)
    assert.equal(f.mark,id)
    assert.ok(f.trial&&!f.inHangar)
    if(id==='qianfan')assert.ok(Math.abs(f.distance-6100)<.001)
    else assert.ok(f.distance>span&&f.distance<3*span)
    assert.ok(f.relative.length()<1e-7)
    assert.ok(sight(f).z<-.999999)
    const initial=f.p.clone()
    f.advance(empty)
    assert.deepEqual(f.p,initial)
    assert.ok(f.toggleAlign())
    for(let i=0;i<1200;i++)f.advance(empty)
    assert.equal(f.result,'',id)
    assert.equal(f.power,0)
    assert.ok(sight(f).z<-.99999)
    assert.ok(f.startFacility(id))
    assert.deepEqual(f.p,initial)
    f.reset()
    assert.equal(f.facilityTrial,'')
    assert.equal(f.mark,'gate')
  }
})

test('an Earth facility remains the target across a natural heliocentric frame change',()=>{
  const f=new Flight(undefined,'heavy')
  f.p.set(2e9,5e7,3e8)
  f.v.set(456,-13456,789)
  f.orbitTime=231
  assert.ok(f.designate('yangang'))
  const range=f.distance,closing=f.closing,speed=f.relative.length()
  assert.equal(leaveOrbit(f),'sun')
  f.changedFrame()
  assert.equal(f.mark,'yangang')
  assert.ok(Math.abs(f.distance-range)<.001)
  assert.ok(Math.abs(f.closing-closing)<.00001)
  assert.ok(Math.abs(f.relative.length()-speed)<.00001)
  assert.ok(f.designate('qianfan'))
  assert.ok(f.toggleAlign())
  assert.ok(f.setCourse('mars'))
  assert.equal(f.mark,'world')
  assert.ok(!f.aligning)
})

test('swept impact survives a worker round trip even with a different target selected',()=>{
  const f=new Flight(undefined,'heavy')
  const {p,v,q}=facilityState('dieya',0)
  f.p.set(0,0,2200).applyQuaternion(q).add(p)
  f.v.set(0,0,-600000).applyQuaternion(q).add(v)
  f.started=true
  f.helm.preparing=true
  assert.equal(canFastPrep(f),false)
  f.helm.preparing=false
  f.advance(empty)
  const after=copy(f)
  assert.equal(after.result,'facilityImpact')
  assert.equal(after.impact.id,'dieya')
  assert.ok(after.impact.velocity.length()>590000)
  assert.ok(after.impact.fraction>0&&after.impact.fraction<1)
  assert.ok(after.p.distanceTo(p)<1900)
})

test('inside a survey corridor alignment tracks the indicated beam',()=>{
  for(const hull of ['heavy','transport']){
    const f=new Flight(undefined,hull)
    f.body='hole'
    f.designate('axis')
    f.p.copy(sites[2]).addScaledVector(beam,f.surveyOffset)
    assert.ok(f.toggleAlign())
    for(let i=0;i<800;i++)f.advance(empty)
    assert.equal(f.result,'')
    assert.ok(sight(f).z<-.9999)
  }
})

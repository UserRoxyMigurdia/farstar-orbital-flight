import test from 'node:test'
import assert from 'node:assert/strict'
import {planetList} from '../src/system.js'
import {fleet} from '../src/harbor.js'
import {Flight} from '../src/flight.js'
import {restoreFlight,snapshot} from '../src/sim-core.js'
import {contract,fieldCue,readPort,settle,startContract,upgrade} from '../src/contracts.js'
import {advice} from '../src/pilot-guide.js'
import {trajectory} from '../src/trajectory.js'

const fresh=(seed=5)=>({...readPort(null),seed})
function fly(f,ticks,key){
  if(key)f.started=true
  const keys=new Set(key?[key]:[])
  for(let i=0;i<ticks&&!f.result;i++)f.advance(keys)
}
function follow(f,slice){
  for(let n=0;n<7200&&!f.result;n+=slice){
    const {key}=fieldCue(f)
    const actual=key==='action'?(f.heavy?'Enter':'Space'):key?'Key'+key:''
    fly(f,slice,actual)
  }
}
test('all nine hulls can complete the three jobs by following just the live key and release cues',()=>{
  for(const [i,hull] of Object.keys(fleet).entries()){
    const f=new Flight(undefined,hull)
    for(const kind of ['scan','salvage','rescue']){
      const port={...fresh((i+1)*84741),line:i%2===1,array:i%3===2}
      const job=contract(port,kind,planetList[i%8].id)
      assert.ok(startContract(f,job,port))
      fly(f,30)
      assert.equal(f.time,0)
      assert.equal(f.hull,hull)
      follow(f,i%2?30:60)
      assert.equal(f.result,'jobDone',hull+' '+kind)
      assert.equal(f.book.count,0)
      if(kind==='scan')assert.equal(f.job.count,3)
      else assert.ok(f.job.cradle)
    }
  }
})
test('passing a field without listening cannot earn a discovery, and retry preserves the signal',()=>{
  const f=new Flight(undefined,'heavy'),port=fresh(),scan=contract(port,'scan')
  startContract(f,scan,port)
  fly(f,300,'KeyW');fly(f,3600)
  assert.equal(f.job.count,0)
  assert.deepEqual(port.known,[])
  assert.deepEqual(contract(port,'scan'),scan)
  assert.equal(startContract(f,contract(port,'scan','hole'),port),false)
  startContract(f,scan,port)
  follow(f,30)
  assert.equal(f.result,'jobDone')
  assert.equal(port.credits,0)
})
test('only a returned manifest is paid, exactly once, with a separate optional rescue',()=>{
  const port=fresh(),scan=contract(port,'scan')
  assert.equal(scan.body,'saturn')
  assert.equal(scan.distress,true)
  const rescue=contract(port,'rescue',scan.body)
  assert.equal(rescue.distress,false)
  const manifest=[scan,rescue]
  assert.equal(settle(port,manifest),320)
  assert.equal(settle(port,manifest),0)
  assert.equal(port.flights,1)
  assert.equal(port.saved,2)
  assert.equal(port.credits,320)
  assert.deepEqual(port.known,['saturn'])
  assert.equal(contract(port,'scan',scan.body).fee,80)
  assert.notEqual(contract(port,'scan').body,scan.body)
  assert.equal(settle(port,[]),0)
  assert.ok(upgrade(port,'line'))
  assert.equal(upgrade(port,'line'),false)
  assert.ok(upgrade(port,'array'))
  assert.equal(port.credits,20)
  assert.equal(upgrade(fresh(),'line'),false)
  assert.deepEqual(readPort({getItem:()=>JSON.stringify(port)}),port)
  assert.equal(readPort({getItem:()=>'{invalid'}).credits,0)
})
test('station equipment changes sensor and tether ranges only on field jobs',()=>{
  const f=new Flight(),port=fresh()
  for(const [kind,field,module] of [['scan','band','array'],['rescue','reach','line']]){
    const order=contract(port,kind)
    startContract(f,order,port)
    const before=f.job[field],p=f.p.clone(),v=f.v.clone()
    startContract(f,order,{...port,[module]:true})
    assert.ok(f.job[field]>before)
    assert.ok(f.p.equals(p)&&f.v.equals(v))
    f.reset()
    assert.equal(f.job,null)
  }
})
test('abandoned hull coasts independently, collides and survives a worker round trip',()=>{
  const f=new Flight(),port=fresh()
  startContract(f,contract(port,'salvage'),port)
  const p=f.job.wreck.clone()
  fly(f,75,'KeyW')
  assert.ok(f.job.wreck.distanceTo(p)>.01)
  const copy=restoreFlight(new Flight(),structuredClone(snapshot(f)))
  fly(f,120);fly(copy,120)
  assert.ok(f.job.pod.equals(copy.job.pod)&&f.job.wreck.equals(copy.job.wreck))
  copy.p.copy(copy.job.wreck).addScalar(1)
  fly(copy,1)
  assert.equal(copy.result,'contactImpact')
  assert.equal(copy.impact.otherMass,46000)
})
test('guidance switches from approach to coast and retro at the predicted window without applying thrust',()=>{
  const f=new Flight(undefined,'heavy')
  f.startFar()
  const cue=()=>advice(f,trajectory(f))
  assert.equal(cue().key,'X')
  f.toggleDrive()
  assert.equal(cue().key,'8')
  fly(f,18000)
  assert.equal(cue().key,'W')
  fly(f,1200,'KeyW')
  assert.equal(cue().key,'W')
  fly(f,7500,'KeyW')
  assert.equal(cue().key,'')
  const fuel=f.fuel
  fly(f,600)
  assert.equal(cue().key,'S')
  assert.ok(cue().risk)
  assert.equal(f.fuel,fuel)
  fly(f,240,'KeyS')
  assert.equal(cue().title,'保持反推')
})

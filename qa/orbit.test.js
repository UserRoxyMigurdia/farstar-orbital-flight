import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Flight} from '../src/flight.js'
import {
  horizon,holeOrbit,c,localRate,properRate,lapse,period,beta,gamma,radial,pole,prograde,
  diskInner,diskOuter,diskPole,diskAt,orbitMatrix,phaseLabel,shadow,shadowRadius,tides
} from '../src/blackhole.js'
const V=(...x)=>new Vector3(...x)
const near=(x,y,tol=1e-10)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)

test('the emitting annulus and the gate are outside the Schwarzschild ISCO',()=>{
  assert.ok(diskInner>=3&&diskOuter>diskInner&&diskOuter<holeOrbit)
  assert.ok((holeOrbit-diskOuter)*horizon>12000)
  const gm=c*c*horizon/2,r=horizon*holeOrbit
  near(localRate**2,gm/(r*r*r),1e-19)
  near(lapse,Math.sqrt(1-1/holeOrbit)/gamma)
  near(beta*c,r*localRate/Math.sqrt(1-1/holeOrbit),1e-6)
  near(period,4176.0291374,1e-6)
  near(period/lapse,4730.2058598,1e-6)
  near(period*properRate,2*Math.PI)
})
test('a complete orbit returns to its inertial position and cuts the disk plane only beyond the gas',()=>{
  near(radial.dot(pole),0)
  near(prograde.dot(pole),0)
  near(radial.dot(prograde),0)
  near(radial.clone().applyMatrix4(orbitMatrix(period/4)).distanceTo(prograde),0)
  near(diskAt(period/4).dot(radial),0)
  near(diskAt(period/2).dot(radial),-diskAt(0).dot(radial))
  for(const t of [0,155,period*.5,period,period*1.125]){
    near(diskAt(t).applyMatrix4(orbitMatrix(t)).distanceTo(diskPole),0)
  }
  assert.equal(phaseLabel(period-1e-7),'000.0°')
  assert.equal(phaseLabel(period),'000.0°')
  assert.equal(phaseLabel(period/4),'090.0°')
})
test('the predicted apparent shadow rim maps back to the critical photon impact parameter',()=>{
  const x=pole.clone().projectOnPlane(shadow).normalize(),y=V().crossVectors(shadow,x)
  near(2*shadowRadius*180/Math.PI,39.6481,1e-4)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    const sight=shadow.clone().multiplyScalar(Math.cos(shadowRadius))
      .addScaledVector(x,Math.cos(a)*Math.sin(shadowRadius))
      .addScaledVector(y,Math.sin(a)*Math.sin(shadowRadius))
    const along=sight.dot(prograde)
    const local=sight.addScaledVector(prograde,(gamma-1)*along-gamma*beta)
      .divideScalar(gamma*(1-beta*along))
    near(local.length(),1)
    const impact=holeOrbit*local.cross(radial).length()/Math.sqrt(1-1/holeOrbit)
    near(impact,1.5*Math.sqrt(3))
  }
})
test('local free flight has tidal drift, a stable radial mode and conserved Jacobi integral',()=>{
  near(tides(V(),V()).length(),0)
  near(tides(prograde,V()).length(),0)
  const s=tides(radial,V()).dot(radial)
  const n=-tides(pole,V()).dot(pole)
  near(n,properRate**2,1e-17)
  near(4*localRate**2-s,(1-3/holeOrbit)*properRate**2,1e-17)
  assert.ok(4*localRate**2>s)
  const f=new Flight(undefined,'transport')
  f.body='hole';f.mark='gate';f.started=true
  f.p.set(332,48,-653);f.v.set(.31,.22,.19)
  const integral=()=>f.v.lengthSq()-s*f.p.dot(radial)**2+n*f.p.dot(pole)**2
  const initial=integral(),fuel=f.fuel,velocity=f.v.clone()
  const keys=new Set()
  for(let i=0;i<120*150;i++)f.advance(keys)
  assert.equal(f.result,'')
  near(integral(),initial,1e-7)
  assert.ok(f.v.distanceTo(velocity)>.15)
  assert.equal(f.fuel,fuel)
})
test('remaining delta-v is calculated from propellant and decreases with a burn',()=>{
  const f=new Flight(undefined,'transport')
  const start=f.deltaV
  near(start,4340*Math.log(13000/10600))
  f.started=true
  f.advance(new Set(['KeyW']))
  assert.ok(f.deltaV<start)
  f.fuel=0
  near(f.deltaV,0)
})

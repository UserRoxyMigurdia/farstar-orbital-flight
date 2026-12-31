import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const source=await readFile(new URL('../src/sound.js',import.meta.url),'base64')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({offline:true})
  const results=await page.evaluate(async source=>{
    const {Cabin}=await import('data:text/javascript;base64,'+source)
    const rate=48000, start=1.5
    let now
    window.AudioContext=class extends OfflineAudioContext{
      constructor(){super(1,9*rate,rate)}
      get currentTime(){return now}
      async resume(){}
    }
    const db=power=>10*Math.log10(Math.max(1e-14,power))
    // A 200 ms Hann window gives 5 Hz bins. Use Goertzel for the low
    // bins, then Parseval's identity for all remaining power up to Nyquist.
    function bands(samples,center){
      const n=rate/5, offset=Math.round((start+center)*rate)-n/2
      const x=new Float64Array(n)
      let total=0,low=0,sub=0
      for(let i=0;i<n;i++){
        x[i]=samples[offset+i]*(.5-.5*Math.cos(2*Math.PI*i/n))
        total+=x[i]*x[i]/n
      }
      for(let hz=0;hz<300;hz+=5){
        const c=2*Math.cos(2*Math.PI*hz/rate)
        let a=0,b=0
        for(let i=0;i<n;i++){
          const next=x[i]+c*a-b
          b=a;a=next
        }
        const power=(hz?2:1)*(a*a+b*b-c*a*b)/(n*n)
        if(hz<20)sub+=power
        else low+=power
      }
      return {rms:db(total*8/3),bass:db(low*8/3),ratio:db(total-low-sub)-db(low)}
    }
    const rows=[]
    for(const thrust of [0,1.8]){
      let seed=17
      Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
      now=0
      const cabin=new Cabin()
      cabin.unlock()
      for(let frame=0;frame<9*60;frame++){
        now=frame/60
        const t=now-start
        if(now===8)cabin.sound(false)
        cabin.update(t<5.8?thrust:1.8,false,t<5.8?Math.max(-.72,t):-1)
      }
      const pcm=(await cabin.ctx.startRendering()).getChannelData(0)
      const at=t=>bands(pcm,t)
      const entry=[.1,.3,.5,.7].map(at),exit=[4.7,4.9,5.1,5.3,5.5,5.7].map(at)
      const worst=group=>Math.max(...group.map(b=>b.ratio))
      rows.push({thrust,entry:worst(entry),exit:worst(exit),bass:Math.min(at(.2).bass,at(2.85).bass,at(5).bass),
        hush:at(4.1).rms,normal:at(6.3).rms,muted:at(7.1).rms})
    }
    now=0
    const radio=new Cabin()
    radio.unlock()
    now=.5;radio.radio(false)
    now=1.5;radio.radio(true)
    const signal=(await radio.ctx.startRendering()).getChannelData(0)
    const peak=t=>signal.subarray(t*rate,(t+.05)*rate).reduce((a,b)=>Math.max(a,Math.abs(b)),0)
    if(peak(.5)<.005||peak(1.5)<.005||peak(1.61)<.005||peak(.78)>.0001)throw Error('Radio envelope')
    // Scheduling an impact in advance must leave earlier frames silent.
    now=0
    const entry=new Cabin()
    entry.unlock()
    now=.75;entry.tear(7)
    now=1.92;entry.click(84,.48)
    const cabin=(await entry.ctx.startRendering()).getChannelData(0)
    const loud=t=>cabin.subarray(t*rate,(t+.07)*rate).reduce((a,b)=>Math.max(a,Math.abs(b)),0)
    if(loud(.4)>.0001||loud(.76)<.006||loud(1.93)<.005||loud(2.6)>.0001)throw Error('Entry damage sound envelope')
    now=0
    const pod=new Cabin()
    pod.unlock()
    now=.3;pod.latch()
    now=1;pod.update(0,false,-1,0,false,0,0,45)
    now=3;pod.update(0,true)
    const fluid=(await pod.ctx.startRendering()).getChannelData(0)
    const peakAt=t=>fluid.subarray(t*rate,(t+.2)*rate).reduce((a,b)=>Math.max(a,Math.abs(b)),0)
    if(peakAt(0)>.0001||peakAt(.3)<.005||peakAt(2)<.001||peakAt(6)>.0001)throw Error('Latch, pump or pause')
    // One pulse per second, two in the last ten. Disarming or pausing
    // between pulses must suppress the second pulse as well.
    now=0
    const drive=new Cabin()
    drive.unlock()
    now=.3;drive.driveAlarm(30)
    now=.8;drive.driveAlarm(30)
    now=1.3;drive.driveAlarm(10)
    now=2;drive.driveAlarm(9)
    now=2.1;drive.driveAlarm(0)
    now=3;drive.driveAlarm(5)
    now=3.1;drive.update(0,true)
    now=4;drive.sound(false);drive.driveAlarm(4)
    const warn=(await drive.ctx.startRendering()).getChannelData(0)
    const burst=t=>warn.subarray(t*rate,(t+.045)*rate).reduce((a,b)=>Math.max(a,Math.abs(b)),0)
    if(burst(.3)<.01||burst(.8)>.0001||burst(1.3)<.01||burst(1.46)<.01||
      burst(2.16)>.0001||burst(3.17)>.0001||burst(4)>.0001)throw Error('Field warning timing or cutoff')
    return rows
  },source)
  console.log('Entry/exit are worst high-to-bass ratios in dB. Other levels are dBFS.')
  console.table(results.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(1)]))))
  for(const r of results){
    assert.ok(r.entry<=-30&&r.exit<=-30,'excess high frequencies during transit')
    assert.ok(r.bass>-46,'missing low-frequency cabin resonance')
    assert.ok(r.hush<r.bass-15,'missing quiet interval at 4.1 s')
    assert.ok(r.normal>-45&&r.muted< -80,'normal propulsion or mute failed')
  }
  console.log('Cabin audio PASS')
}finally{await browser.close()}

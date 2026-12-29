// Synthetic cabin and thruster vibration. No audio is requested until a player gesture.
export class Cabin {
  enabled=true
  unlock(){
    if(!this.enabled || !window.AudioContext)return
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
    const c=this.ctx=new AudioContext()
    const output=this.master=c.createGain()
    output.gain.value=.34;output.connect(c.destination)
    const noise=c.createBuffer(1,2*c.sampleRate,c.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const source=c.createBufferSource()
    source.buffer=noise;source.loop=true
    const low=this.filter=c.createBiquadFilter()
    low.type='lowpass';low.frequency.value=210
    const gain=this.turbine=c.createGain();gain.gain.value=0
    source.connect(low).connect(gain).connect(output)
    // Narrow-band cabin resonance driven by the same broadband vibration.
    // The envelope follows simulation time, including aborts, pauses and resets.
    const body=this.body=c.createBiquadFilter()
    body.type='bandpass';body.frequency.value=140;body.Q.value=1.4
    const pressure=this.pressure=c.createGain();pressure.gain.value=0
    source.connect(body).connect(pressure).connect(output)
    source.start()
    const osc=this.vibration=c.createOscillator()
    osc.type='sine';osc.frequency.value=52
    const oscGain=this.vibeGain=c.createGain();oscGain.gain.value=0
    osc.connect(oscGain).connect(output);osc.start()
  }
  sound(on){
    this.enabled=on
    if(on)this.unlock()
    if(this.ctx)this.master.gain.setTargetAtTime(on?.34:0,this.ctx.currentTime,.02)
  }
  update(level,paused,phase=-1){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    const intensity=Math.min(1.8,level)
    const pulse=(center,width)=>Math.exp(-(((phase-center)/width)**2))
    const load=pulse(-.06,.235),passing=pulse(.31,.41),exit=pulse(4.97,.26)
    const gravity=pulse(2.84,.73),compression=pulse(3.53,.16)
    const audible=paused?0:(1-.994*pulse(4.12,.52))*(1-.82*pulse(1.25,.44))
    this.body.frequency.setTargetAtTime(91+610*load+69*gravity+385*exit,t,.053)
    this.pressure.gain.setTargetAtTime(audible*(1.16*load+.48*passing+.48*gravity+1.25*exit),t,.045)
    this.turbine.gain.setTargetAtTime(audible*(.043+intensity*.91+.48*passing+.68*compression+.64*exit),t,.096)
    this.vibeGain.gain.setTargetAtTime(audible*(.023+.104*intensity+.16*passing+.10*gravity+.145*compression+.092*exit),t,.06)
    this.vibration.frequency.setTargetAtTime(52+intensity*35+49*load-17*passing-19*gravity+16*exit,t,.097)
    this.filter.frequency.setTargetAtTime(190+intensity*310+350*load+290*exit,t,.13)
  }
  click(freq=750,duration=.074){
    if(!this.ctx||!this.enabled)return
    const c=this.ctx,t=c.currentTime
    const osc=c.createOscillator(),vol=c.createGain()
    osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*.79,t+duration)
    vol.gain.setValueAtTime(.13,t);vol.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(vol).connect(this.master);osc.start();osc.stop(t+duration)
  }
}

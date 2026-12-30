// Synthetic cabin and thruster vibration. No audio is requested until a player gesture.
export class Cabin {
  enabled=true
  unlock(){
    if(!this.enabled || !window.AudioContext)return
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
    const c=this.ctx=new AudioContext()
    const output=this.master=c.createGain()
    output.gain.value=.34;output.connect(c.destination)
    // Longer than a complete transit, so the same shudder never repeats mid-flight.
    const noise=c.createBuffer(1,8*c.sampleRate,c.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    this.staticBuffer=noise
    const source=c.createBufferSource()
    source.buffer=noise;source.loop=true
    const low=this.filter=c.createBiquadFilter()
    low.type='lowpass';low.frequency.value=210
    const gain=this.turbine=c.createGain();gain.gain.value=0
    source.connect(low).connect(gain).connect(output)
    // Two fixed hull modes. Keep the excitation low even on full manual thrust.
    const damp=c.createBiquadFilter(),shell=c.createBiquadFilter()
    for(const filter of [damp,shell]){
      filter.type='lowpass';filter.frequency.value=136;filter.Q.value=-3
    }
    source.connect(damp).connect(shell)
    function resonance(hz,q){
      const mode=c.createBiquadFilter(),amount=c.createGain()
      mode.type='bandpass';mode.frequency.value=hz;mode.Q.value=q
      amount.gain.value=0
      shell.connect(mode).connect(amount).connect(output)
      return amount.gain
    }
    this.hull=resonance(52,2.6)
    this.frame=resonance(96,3.1)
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
  update(level,paused,phase=-1,rcs=0,field=false){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    const intensity=Math.min(1.8,level)
    // Fade the ordinary engine out before the aperture. Phase returns to
    // -0.72 away from the gate, including an aborted approach or a reset.
    const gate=Math.max(0,Math.min(1,(phase+.72)/.46))
    const engine=paused?0:1-gate
    const fade=(paused||gate>0) ? .04 : .096
    // Structure-borne sound in the cabin. The reaction jets give short
    // valve bursts, while the field coils load the low-frequency bus.
    const valve=Math.min(1,rcs)
    this.turbine.gain.setTargetAtTime(engine*(.043+intensity*(field?.21:.91)+valve*.41),t,valve?.022:fade)
    this.vibeGain.gain.setTargetAtTime(engine*(.023+(field?.145:.104)*intensity),t,.06)
    this.vibration.frequency.setTargetAtTime(field?36+intensity*17:52+intensity*35,t,.097)
    this.filter.frequency.setTargetAtTime(190+intensity*(field?88:310)+valve*920,t,valve?.015:.13)

    // Only the load changes. Let the vibration die with the eclipse, then
    // slowly settle onto the exit orbit without a pitch sweep or a burst.
    const pulse=(center,width)=>Math.exp(-(((phase-center)/width)**2))
    const contact=pulse(.08,.6),shadow=pulse(2.88,.82),release=pulse(5.02,.49)
    const load=paused?0:gate*(1-pulse(4.1,.55))*(1-.84*pulse(1.23,.46))
    this.hull.setTargetAtTime(load*(.38+3.7*contact+3.2*shadow+2.45*release),t,.075)
    this.frame.setTargetAtTime(load*(.18+1.75*contact+1.35*pulse(3.31,.58)+1.16*release),t,.06)
  }
  radio(reply){
    if(!this.ctx||!this.enabled)return
    // One carrier burst for transmission, a pair of short static bursts
    // for a valid reply. Loss is audible as silence, not an extra cue.
    const c=this.ctx
    for(const delay of (reply?[0,.105]:[0])){
      const t=c.currentTime+delay, length=reply?.068:.16
      const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
      src.buffer=this.staticBuffer
      filter.type='bandpass';filter.Q.value=2.5
      filter.frequency.value=reply?2250:970
      gain.gain.setValueAtTime(0,t)
      gain.gain.linearRampToValueAtTime(.72,t+.007)
      gain.gain.exponentialRampToValueAtTime(.0001,t+length)
      src.connect(filter).connect(gain).connect(this.master)
      src.start(t,reply?2+delay:1,length)
    }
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

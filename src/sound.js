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
    // Airflow coupled into the pressure hull, independent of engine power.
    const wind=c.createBiquadFilter(),air=c.createGain()
    wind.type='bandpass';wind.frequency.value=480;wind.Q.value=.54
    air.gain.value=0
    source.connect(wind).connect(air).connect(output)
    this.wind=wind;this.air=air.gain
    // The pilot hears the fluid manifold through the helmet and seat.
    const pump=c.createBiquadFilter(),returnLine=c.createGain()
    pump.type='bandpass';pump.frequency.value=290;pump.Q.value=1.75
    returnLine.gain.value=0
    source.connect(pump).connect(returnLine).connect(output)
    this.pump=pump;this.fluid=returnLine.gain
    source.start()
    const osc=this.vibration=c.createOscillator()
    osc.type='sine';osc.frequency.value=52
    const oscGain=this.vibeGain=c.createGain();oscGain.gain.value=0
    osc.connect(oscGain).connect(output);osc.start()
  }
  sound(on){
    this.enabled=on
    if(on)this.unlock()
    else this.stopAlarm()
    if(this.ctx)this.master.gain.setTargetAtTime(on?.34:0,this.ctx.currentTime,.02)
  }
  stopAlarm(){
    const alarm=this.warning
    if(!alarm)return
    // The second pulse may still be queued. Fade the whole pair on a
    // separate gain so a pause or takeover cuts it even between pulses.
    alarm.gain.setTargetAtTime(0,this.ctx.currentTime,.004)
    this.warning=null
  }
  driveAlarm(seconds){
    if(seconds===this.alarmSecond)return
    this.alarmSecond=seconds
    if(!seconds){this.stopAlarm();this.nextAlarm=0;return}
    if(!this.ctx||!this.enabled)return
    const c=this.ctx,t=c.currentTime
    // Never replay missed seconds in a burst after a slow frame or a
    // cruise warp. Prioritise the change to urgent double pulses.
    const urgent=seconds<=10
    if(t<this.nextAlarm&&!(urgent&&!this.urgentAlarm))return
    this.stopAlarm()
    this.urgentAlarm=urgent
    this.nextAlarm=t+(urgent?.30:.22)
    const bus=this.warning=c.createGain()
    bus.connect(this.master)
    const tone=c.createOscillator(),env=c.createGain()
    tone.type='triangle'
    tone.frequency.value=urgent?880:760
    tone.connect(env).connect(bus)
    const length=urgent?.085:.143
    for(const at of urgent?[t,t+.147]:[t]){
      env.gain.setValueAtTime(0,at)
      env.gain.linearRampToValueAtTime(.178,at+.007)
      env.gain.setValueAtTime(.143,at+length-.023)
      env.gain.linearRampToValueAtTime(0,at+length)
    }
    tone.start(t)
    tone.stop(t+(urgent?.147:0)+length)
    tone.onended=()=>{
      bus.disconnect()
      if(this.warning===bus)this.warning=null
    }
  }
  update(level,paused,phase=-1,rcs=0,field=false,entry=0,wreck=0,pressure=0,motion,surface){
    if(!this.ctx)return
    if(paused)this.stopAlarm()
    const t=this.ctx.currentTime
    // Inside a sealed rover, wheel loads reach the pilot through the
    // frame. Reuse the vibration bus while the spacecraft mix is muted.
    const car=surface?.car,speed=Math.abs(car?.speed??0)
    const rolling=Math.min(speed/18,1),motor=rolling**.52
    const lock=surface?.apron?.pressure,cycling=lock>0&&lock<1
    const filling=pressure>=20&&pressure<70
    const circulating=pressure>=70&&pressure<120
    const pulseRate=1+.13*Math.sin(t*3.4)+.06*Math.sin(t*1.2)
    this.fluid.setTargetAtTime(cycling?.13:paused?0:(filling?.065:circulating?.023:0)*pulseRate,t,.19)
    this.pump.frequency.setTargetAtTime(cycling?320+lock*350:(filling?401:205)*pulseRate,t,.18)
    const intensity=Math.min(1.8,level)
    const flow=paused?0:entry**1.65*Math.exp(-wreck*1.8)
    const buffet=flow*(1+.13*Math.sin(t*24)+.05*Math.sin(t*57))
    this.air.setTargetAtTime(.195*buffet,t,.07)
    this.wind.frequency.setTargetAtTime(164+flow*418,t,.12)
    // Fade the ordinary engine out before the aperture. Phase returns to
    // -0.72 away from the gate, including an aborted approach or a reset.
    const gate=Math.max(0,Math.min(1,(phase+.72)/.46))
    const engine=paused?0:1-gate
    const fade=(paused||gate>0) ? .04 : .096
    // Structure-borne sound in the cabin. The reaction jets give short
    // valve bursts, while the field coils load the low-frequency bus.
    const valve=Math.min(1,rcs)
    this.turbine.gain.setTargetAtTime(engine*(.043+intensity*(field?.21:.91)+valve*.41),t,valve?.022:fade)
    this.vibeGain.gain.setTargetAtTime(.054*motor+engine*(.023+(field?.145:.104)*intensity),t,.06)
    const resonance=engine*(motion?.resonance??0)
    this.vibration.frequency.setTargetAtTime(car?44+speed*6.6:(field?36+intensity*17:52+intensity*35)*(motion?.tone??1),t,.097)
    this.filter.frequency.setTargetAtTime(190+intensity*(field?88:310)+valve*920,t,valve?.015:.13)

    // Only the load changes. Let the vibration die with the eclipse, then
    // slowly settle onto the exit orbit without a pitch sweep or a burst.
    const pulse=(center,width)=>Math.exp(-(((phase-center)/width)**2))
    const contact=pulse(.08,.6),shadow=pulse(2.88,.82),release=pulse(5.02,.49)
    const load=paused?0:gate*(1-pulse(4.1,.55))*(1-.84*pulse(1.23,.46))
    this.hull.setTargetAtTime(.46*resonance+2.27*buffet+load*(.38+3.7*contact+3.2*shadow+2.45*release),t,.075)
    this.frame.setTargetAtTime(motor*(car?.brake?.68:.38)+.28*resonance+1.23*buffet+load*(.18+1.75*contact+1.35*pulse(3.31,.58)+1.16*release),t,.06)
  }
  // A suit microphone picks up a muted boot impact through the garment.
  // No airborne footsteps or engine bed outside on the Moon.
  surfaceStep(step,impact=0){
    if(!this.ctx||!this.enabled)return
    const c=this.ctx,t=c.currentTime
    const src=c.createBufferSource(),pass=c.createBiquadFilter(),gain=c.createGain()
    src.buffer=this.staticBuffer
    pass.type='lowpass'
    pass.frequency.value=178+29*(step%2)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.38+impact*.44,t+.012)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.26)
    src.connect(pass).connect(gain).connect(this.master)
    src.start(t,(step*.36)%7,.27)
  }
  footfall(step){
    if(!this.ctx||!this.enabled)return
    // A damped impact through the floor plate, then the boot catch.
    const c=this.ctx,side=step%2
    for(const [delay,hz,amp,decay] of [[0,136+side*11,.87,.19],[.036,890+side*62,.12,.078]]){
      const t=c.currentTime+delay
      const source=c.createBufferSource(),filter=c.createBiquadFilter(),env=c.createGain()
      source.buffer=this.staticBuffer
      filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=1.23
      env.gain.setValueAtTime(0,t)
      env.gain.linearRampToValueAtTime(amp,t+.006)
      env.gain.exponentialRampToValueAtTime(.0001,t+decay)
      source.connect(filter).connect(env).connect(this.master)
      source.start(t,(step*.531+delay)%7,decay)
    }
  }
  latch(){
    if(!this.ctx||!this.enabled)return
    const c=this.ctx
    for(const [offset,hz] of [[0,770],[.106,245]]){
      const when=c.currentTime+offset
      const src=c.createBufferSource(),filter=c.createBiquadFilter(),env=c.createGain()
      src.buffer=this.staticBuffer
      filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=2.2
      env.gain.setValueAtTime(.34,when)
      env.gain.exponentialRampToValueAtTime(.0001,when+.18)
      src.connect(filter).connect(env).connect(this.master)
      src.start(when,2.8+offset,.2)
    }
  }
  tear(stage){
    if(!this.ctx||!this.enabled)return
    // Brief metal snaps followed by a low vibration through the frame.
    // Excite the hull with filtered noise from the existing cabin buffer.
    const c=this.ctx,force=.34+.057*stage
    // A short mechanical knock and its reflection along the keel. The
    // low resonance falls as the failing joint loses its tension.
    for(const [offset,hz,amp,span] of [[0,151,.37,.245],[.115,82,.23,.32],[.29,337,.09,.105]]){
      const t=c.currentTime+offset
      const mode=c.createOscillator(),level=c.createGain()
      const start=hz*(1.12-.029*stage)
      mode.frequency.setValueAtTime(start,t)
      mode.frequency.exponentialRampToValueAtTime(start*.49,t+span*.4)
      level.gain.setValueAtTime(.0001,t)
      level.gain.linearRampToValueAtTime(force*amp,t+.003)
      level.gain.exponentialRampToValueAtTime(.0001,t+span)
      mode.connect(level).connect(this.master)
      mode.start(t);mode.stop(t+span)
    }
    for(const [delay,hz,duration,level] of [[0,1740,.086,.54],[.049,635,.17,.67],[.086,122,.59,1.58],[.23,331,.18,.31]]){
      const t=c.currentTime+delay
      const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
      src.buffer=this.staticBuffer
      filter.type='bandpass';filter.Q.value=1.7
      filter.frequency.setValueAtTime(hz,t)
      filter.frequency.exponentialRampToValueAtTime(hz*.54,t+duration)
      gain.gain.setValueAtTime(0,t)
      gain.gain.linearRampToValueAtTime(level*force,t+.005)
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
      src.connect(filter).connect(gain).connect(this.master)
      src.start(t,stage*.71+delay,duration)
    }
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
    osc.connect(vol).connect(this.master);osc.start(t);osc.stop(t+duration)
  }
}

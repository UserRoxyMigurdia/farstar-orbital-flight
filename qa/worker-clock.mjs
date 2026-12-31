// Keep the real offline worker and advance it with the recorded timestamps.
// Disable only its wall-time wakeups while the test owns performance.now().
export function freezeHeartbeat(){
  const Blob=window.Blob
  window.Blob=class extends Blob{
    constructor(parts,options){
      if(options?.type==='text/javascript')parts=['self.setInterval=()=>0;\n',...parts]
      super(parts,options)
    }
  }
}

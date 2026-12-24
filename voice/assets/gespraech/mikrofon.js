// Process the caller's voice only after explicit activation. No network APIs.
class Caller extends AudioWorkletProcessor {
  constructor() {
    super();
    this.port.onmessage=({data})=>{
      this.reset();
      this.enabled=data==='listen';
    };
    this.frameSize=Math.round(.025*sampleRate);
    this.reset();
    this.enabled=false;
  }
  reset() {
    this.history=[];
    this.window=new Float32Array(this.frameSize);
    this.pos=0;
    this.duration=0;
    this.speech=0;
    this.quiet=0;
    this.voice=false;
    this.noise=.002;
  }
  frame(samples) {
    let power=0;
    for(const s of samples)power+=s*s;
    const rms=Math.sqrt(power/samples.length);
    const active=rms>Math.max(.006,Math.min(.035,this.noise*3.8));
    if(!this.voice&&!active)this.noise=this.noise*.93+rms*.07;
    this.history.push(samples);
    this.duration++;
    this.quiet=active?0:this.quiet+1;
    if(active)this.speech++;
    if(!this.voice){
      if(this.quiet>3)this.speech=0;
      if(this.history.length>12)this.history.shift();
      if(this.speech>=3){this.voice=true;this.duration=0}
    }
    if(this.duration%3===0)this.port.postMessage({peak:rms,voice:this.voice});
    if(!this.voice||!(this.quiet>=30||this.duration>=540))return;
    if(this.speech<5){this.reset();return}
    const size=samples.length*this.history.length;
    const rate=sampleRate/16000;
    const pcm=new Int16Array(Math.floor(size/rate));
    for(let i=0;i<pcm.length;i++){
      const lo=Math.floor(i*rate),hi=Math.max(lo+1,Math.floor((i+1)*rate));
      let sum=0;
      for(let j=lo;j<hi;j++)sum+=this.history[Math.floor(j/samples.length)][j%samples.length];
      pcm[i]=Math.round(32767*Math.max(-1,Math.min(1,sum/(hi-lo))));
    }
    this.enabled=false;
    this.reset();
    this.port.postMessage({audio:pcm.buffer},[pcm.buffer]);
    this.port.postMessage({peak:0,voice:false});
  }
  process(inputs){
    const channel=inputs[0]?.[0];
    if(!channel||!this.enabled)return true;
    for(const value of channel){
      this.window[this.pos++]=value;
      if(this.pos===this.window.length){
        this.frame(this.window);
        this.window=new Float32Array(this.frameSize);
        this.pos=0;
        if(!this.enabled)break;
      }
    }
    return true;
  }
}
registerProcessor('local-caller',Caller);

// Run the recognizer in an isolated worker. Only fixed assets are downloaded.
// Speech and transcription travel between this worker and its owning page.
import create from './engine/whisper-node.js';

const size=32152673;
const quiet=()=>{};
async function readModel(){
  const res=await fetch(new URL('./engine/ggml-tiny-q5_1.bin',import.meta.url),{
    mode:'same-origin',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'
  });
  if(!res.ok)throw Error('missing asset');
  const model=new Uint8Array(size);
  const reader=res.body.getReader();
  let offset=0,last=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    model.set(value,offset);
    offset+=value.length;
    const percent=Math.floor(offset*20/size)*5;
    if(last<percent){last=percent;self.postMessage({percent})}
  }
  if(offset!==size)throw Error('incomplete model');
  return model;
}
async function initialize(){
  const [engine,model]=await Promise.all([
    create({noInitialRun:true,print:quiet,printErr:quiet}),
    readModel()
  ]);
  engine.FS.writeFile('/tiny.bin',model);
  const instance=await engine.__wasm_init_whisper('/tiny.bin',false,false,'',-1);
  engine.FS.unlink('/tiny.bin');
  if(!instance.ok)throw Error('model');
  self.onmessage=async({data:{id,buffer}})=>{
    try{
      if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>512000||!buffer.byteLength)throw Error('input');
      const samples=Float32Array.from(new Int16Array(buffer),n=>n/32768);
      const result=await engine.__wasm_transcribe(instance.id,samples,{
        language:'de',maxThreads:1,bestOf:1,beamSize:1,singleSegment:true,temperature:0,temperatureInc:0,
        prompt:'AIFOREU. Workforce. Traffic. Demo buchen.',
        audioCtx:Math.max(200,Math.ceil(samples.length/320)+35)
      });
      if(!result.ok)throw Error('speech');
      // Collapse identical full sentences sometimes repeated during a pause.
      const text=result.result.trim().slice(0,320).replace(/^(.{5,}?[.!?])(?:\s+\1)+$/iu,'$1');
      self.postMessage({id,text:/^(\[.*\]|\(.*\)|Untertitel.*)$/iu.test(text)?'':text});
    }catch{self.postMessage({failed:true})}
  };
  self.postMessage({ready:true});
}
initialize().catch(()=>self.postMessage({failed:true}));

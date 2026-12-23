import type {StepTimer} from "./model";
type Words=Pick<StepTimer,"message"|"voice">;
type Samples={samples:Float32Array;sampleRate:number};
type Job={key:string;words:Words;resolve:(ok:boolean)=>void;cancelled:boolean};
let context:AudioContext|undefined, worker:Worker|undefined;
let current:Job|undefined, source:AudioBufferSourceNode|undefined, serial=0;
const waiting:Job[]=[];
const pending=new Map<number,{resolve:(value:Samples)=>void;reject:()=>void}>();

// Keep the user's text in this browser. Only fetch the local speech worker
// when the user actually asks for audio.
function getWorker(){
 if(worker)return worker;
 const w=new Worker(new URL("./voice/worker.js",document.baseURI),{type:"module"});
 worker=w;
 const fail=()=>{
  if(worker!==w)return;
  for(const request of pending.values())request.reject();
  pending.clear();w.terminate();worker=undefined;
 };
 w.onmessage=({data})=>{
  if(data.error&&!data.id){fail();return}
  const request=pending.get(data.id);
  if(data.error)request?.reject();else request?.resolve(data);
 };
 w.onerror=fail;
 return w;
}
function synthesize(words:Words){
 return new Promise<Samples>((resolve,reject)=>{
  const w=getWorker();
  const id=++serial;
  const timeout=setTimeout(()=>{pending.delete(id);reject()},15000);
  const clear=()=>{clearTimeout(timeout);pending.delete(id)};
  pending.set(id,{resolve:v=>{clear();resolve(v)},reject:()=>{clear();reject()}});
  w.postMessage({id,message:words.message,voice:words.voice});
 });
}
export function soundReady(){return context?.state==="running"}
export async function enableSound(){
 try{
  if(!context||context.state==="closed")context=new AudioContext();
  const audio=context;
  if(audio.state!=="running")void audio.resume().catch(()=>{});
  // A direct gesture makes playback possible on mobile devices.
  const unlock=audio.createBufferSource();
  unlock.buffer=audio.createBuffer(1,1,audio.sampleRate);
  unlock.connect(audio.destination);unlock.start();
  getWorker();
  if(audio.state!=="running")await new Promise(r=>setTimeout(r,160));
  return audio.state==="running";
 }catch{return false}
}
async function drain(){
 if(current||!waiting.length)return;
 const job=waiting.shift()!;
 current=job;
 let ok=false;
 try{
  if(!soundReady())throw Error("Tap to enable audio");
  const {samples,sampleRate}=await synthesize(job.words);
  if(job.cancelled||!context||!soundReady())return;
  const pcm=context.createBuffer(1,samples.length,sampleRate);
  pcm.getChannelData(0).set(samples);
  const audio=context.createBufferSource();
  source=audio;audio.buffer=pcm;audio.connect(context.destination);
  await new Promise<void>(finish=>{audio.onended=()=>finish();audio.start()});
  ok=!job.cancelled;
 }catch{/* The visible reminder includes a manual playback button. */}
 finally{
  source?.disconnect();source=undefined;current=undefined;
  job.resolve(ok);void drain();
 }
}
export function stopVoice(key?:string){
 for(const job of [...waiting]){
  if(!key||job.key===key){waiting.splice(waiting.indexOf(job),1);job.resolve(false)}
 }
 if(current&&(!key||current.key===key)){
  current.cancelled=true;
  try{source?.stop()}catch{}
 }
}
export function speak(key:string,words:Words){
 stopVoice(key);
 return new Promise<boolean>(resolve=>{
  waiting.push({key,words,cancelled:false,resolve});
  void drain();
 });
}
export function closeSound(){
 stopVoice();
 if(worker){worker.terminate();worker=undefined}
 for(const request of pending.values())request.reject();
 pending.clear();
 void context?.close().catch(()=>{});context=undefined;
}

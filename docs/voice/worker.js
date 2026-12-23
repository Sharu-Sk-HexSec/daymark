// SPDX-License-Identifier: GPL-3.0
import init from "./engine.js";
import {renderVoice} from "./synth.js";
async function load(){
 const parts=await Promise.all(["part1.bin","part2.bin"].map(async file=>{
  const r=await fetch(new URL(file,import.meta.url));
  if(!r.ok)throw Error("Speech files unavailable");
  return r.arrayBuffer();
 }));
 const bytes=await new Blob(parts).arrayBuffer();
 const module=await init({getPreloadedPackage:()=>bytes});
 return new module.eSpeakNGWorker();
}
const ready=load();
ready.catch(()=>self.postMessage({error:true}));
self.onmessage=async({data:{id,message,voice}})=>{
 try{
  const result=renderVoice(await ready,message,voice);
  self.postMessage({id,...result},[result.samples.buffer]);
 }catch{self.postMessage({id,error:true})}
};

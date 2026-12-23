// SPDX-License-Identifier: GPL-3.0
export function renderVoice(engine,message,voice){
 const text=message.trim().slice(0,220);
 if(!text || !["man","woman"].includes(voice))throw Error("Invalid reminder");
 const language=/[\u0b80-\u0bff]/.test(text)?"ta":"en-us";
 const variant=voice==="woman"?"f3":"m3";
 if(engine.set_voice(language+"+"+variant)!==0)throw Error("Unknown voice");
 engine.rate=150;
 const chunks=[];
 let length=0;
 engine.synthesize(text,chunk=>{
  if(!chunk.length)return false;
  chunks.push(chunk);length+=chunk.length;
  return length>engine.samplerate*75;
 });
 if(!length)throw Error("No speech");
 const samples=new Float32Array(length);
 let i=0;
 for(const chunk of chunks)for(const value of chunk)samples[i++]=value/32768;
 return {samples,sampleRate:engine.samplerate};
}

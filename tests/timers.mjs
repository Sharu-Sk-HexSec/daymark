import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {goalDraft,templates,GoalSchema} from "../work/model.mjs";
import {schedule,remaining,localDateTime,timersFor,withTimers} from "../work/timers.mjs";
import init from "../docs/voice/engine.js";
import {renderVoice} from "../docs/voice/synth.js";

const now=Date.parse("2026-12-25T10:00:00Z");
const goal=goalDraft(templates[0]);
const [first,second]=goal.steps;
const plan={voice:"woman",message:"  Get back to work!  ",seconds:90};
const a=withTimers(goal,{[first.id]:plan,[second.id]:{voice:"man",message:"Focus!",at:now+60000}},now);
assert.equal(goal.steps[0].timer,undefined);
assert.deepEqual(GoalSchema.parse(goal),goal);
assert.deepEqual(GoalSchema.parse(JSON.parse(JSON.stringify(a))),a);
assert.equal(new Date(localDateTime(now)).getTime(),now);
assert.equal(a.steps[0].timer.message,"Get back to work!");
assert.equal(remaining(a.steps[0].timer,now),"01:30");
assert.equal(remaining(a.steps[0].timer,now+89999),"00:01");
assert.equal(remaining(a.steps[0].timer,now+90000),"Time’s up");
assert.equal(timersFor([a])[0].step.id,second.id);
assert.deepEqual(withTimers(a,{},now+1000),a);
assert.notEqual(withTimers(a,{[first.id]:plan},now+1000).steps[0].timer.id,a.steps[0].timer.id);
assert.equal(withTimers(a,{[first.id]:null}).steps[0].timer,undefined);
const done=withTimers({...a,steps:a.steps.map(s=>s.id===first.id?{...s,done:new Date(now+50000).toISOString()}:s)});
assert.equal(done.steps[0].timer,undefined);
assert.deepEqual(timersFor([done]).map(x=>x.step.id),[second.id]);
assert(!withTimers({...a,archived:true}).steps.some(s=>s.timer));
assert.equal(timersFor([{...a,archived:true}]).length,0);
for(const seconds of [0,-1,0.5,86401,NaN])assert.throws(()=>schedule({...plan,seconds},now));
for(const message of ["  ","A".repeat(201)])assert.throws(()=>schedule({...plan,message},now));
assert.throws(()=>schedule({at:now,voice:"man",message:"Time!"},now));
const data=Buffer.concat([1,2].map(i=>readFileSync("docs/voice/part"+i+".bin")));
const api=await init({getPreloadedPackage:()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)});
const synth=new api.eSpeakNGWorker();
for(const message of ["Get back to work and finish your step!", "நேரம் முடிந்துவிட்டது! படிக்கலாம்."]){
 const sounds=["man","woman"].map(voice=>{
  const {samples,sampleRate}=renderVoice(synth,message,voice);
  assert.equal(sampleRate,22050);
  assert(samples.length>sampleRate/2&&samples.some(v=>Math.abs(v)>0.1));
  return samples;
 });
 assert(sounds[0].some((v,i)=>Math.abs(v-sounds[1][i])>0.1));
}
console.log("PASS timer lifecycle, existing goals, deadlines and English/Tamil audio for both voices.");

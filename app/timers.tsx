import {useEffect,useMemo,useRef,useState} from "react";
import {AlarmClock,Check,Clock3,Play,Square,Timer,Volume2,X} from "lucide-react";
import type {Goal,Step,StepTimer} from "../lib/model";
import {localDateTime,remaining,schedule,timersFor,type Plan,type Alarm} from "../lib/timers";
import {closeSound,enableSound,soundReady,speak,stopVoice} from "../lib/voice";
import type {Storage} from "../lib/connection";

const defaultMessage="Time’s up! Put distractions aside and finish this step.";
const endTime=(timer:StepTimer)=>new Date(timer.endsAt).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
const audioHelp="Couldn’t play audio here. Check your sound settings and try again.";
export function Countdown({timer}:{timer:StepTimer}){
 const [clock,tick]=useState(Date.now);
 useEffect(()=>{
  const update=()=>{tick(Date.now());if(Date.now()>=Date.parse(timer.endsAt))clearInterval(interval)};
  const interval=setInterval(update,1000);update();
  document.addEventListener("visibilitychange",update);
  return ()=>{clearInterval(interval);document.removeEventListener("visibilitychange",update)}
 },[timer.endsAt]);
 return <time dateTime={timer.endsAt} title={endTime(timer)}>{remaining(timer,clock)}</time>;
}
export function TimerButton({step,onClick,disabled=false,compact=false,pending}:{step:Step;pending?:Plan|null;onClick:()=>void;disabled?:boolean;compact?:boolean}){
 const timer=pending===undefined?step.timer:undefined;
 const title=(timer||pending?"Edit timer for ":"Set timer for ")+step.title;
 return <button type="button" aria-label={title} title={title} disabled={disabled}
  className={"clock-button"+(timer||pending?" timed":"")+(compact?" mini":"")} onClick={onClick}>
  <Timer size={17}/>{timer?<Countdown timer={timer}/>:pending?<Check size={14}/>:compact?null:"Set timer"}
 </button>
}
export function TimerForm({step,pending,editing=false,busy=false,error,onApply}:{
 step:Step;pending?:Plan|null;editing?:boolean;busy?:boolean;error?:string;
 onApply:(plan:Plan|null)=>void
}){
 const existing=pending===null?undefined:step.timer;
 const duration=pending&&"seconds" in pending?pending.seconds:existing?.seconds??1500;
 const absolute=pending&&"at" in pending?pending.at:existing?Date.parse(existing.endsAt):0;
 const [mode,setMode]=useState<"count"|"date">(pending?("at" in pending?"date":"count"):existing&&!existing.seconds?"date":"count");
 const [minutes,setMinutes]=useState(String(Math.floor(duration/60)));
 const [seconds,setSeconds]=useState(String(duration%60));
 const [at,setAt]=useState(localDateTime(absolute>Date.now()?absolute:Date.now()+30*60*1000));
 const [message,setMessage]=useState(pending?.message??existing?.message??defaultMessage);
 const [voice,setVoice]=useState<StepTimer["voice"]>(pending?.voice??existing?.voice??"man");
 const [preview,setPreview]=useState(false),[problem,setProblem]=useState("");
 const run=useRef(0);
 function stop(){run.current++;stopVoice("preview");setPreview(false)}
 useEffect(()=>()=>{run.current++;stopVoice("preview")},[]);
 async function listen(){
  if(preview){stop();return}
  if(!message.trim()){setProblem("Enter your reminder first.");return}
  const id=++run.current;setPreview(true);setProblem("");
  const enabled=await enableSound();
  if(id!==run.current)return;
  const ok=enabled&&await speak("preview",{message,voice});
  if(id===run.current){setPreview(false);if(!ok)setProblem(audioHelp)}
 }
 function apply(){
  stop();setProblem("");
  const plan:Plan=mode==="count"?{message,voice,seconds:Number(minutes)*60+Number(seconds)}:{message,voice,at:new Date(at).getTime()};
  try{
   if(mode==="count"&&(!/^\d{0,4}$/.test(minutes)||!/^\d{0,2}$/.test(seconds)||Number(seconds)>59))
    throw Error("Use whole minutes and 0 to 59 seconds.");
   schedule(plan);
   void enableSound();onApply(plan);
  }catch(e){setProblem(e instanceof Error?e.message:"Check your timer.")}
 }
 return <div className="timer-form"><fieldset disabled={busy}>
 <div className="dialogbody">
  {(existing&&!pending)&&<div className="current-clock"><span className="flex"><AlarmClock size={18}/><Countdown timer={existing}/></span><small>{endTime(existing)}</small></div>}
  <div className="segments" role="group" aria-label="Timer type">
   <button type="button" aria-pressed={mode==="count"} onClick={()=>setMode("count")}><Timer size={17}/>Countdown</button>
   <button type="button" aria-pressed={mode==="date"} onClick={()=>setMode("date")}><Clock3 size={17}/>Date & time</button>
  </div>
  {mode==="count"?<div className="duration">
   <div className="two">
    <label>Minutes<input type="number" inputMode="numeric" min={0} max={1440} step={1} value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
    <label>Seconds<input type="number" inputMode="numeric" min={0} max={59} step={1} value={seconds} onChange={e=>setSeconds(e.target.value)}/></label>
   </div>
   <div className="presets">{[5,15,25,45].map(n=><button key={n} type="button" aria-pressed={Number(minutes)===n&&!Number(seconds)} onClick={()=>{setMinutes(String(n));setSeconds("0")}}>{n} min</button>)}</div>
  </div>:<label>Remind me at<input type="datetime-local" min={localDateTime(Date.now())} value={at} onChange={e=>setAt(e.target.value)}/></label>}
  <label>If this step is unfinished, say<textarea maxLength={200} rows={2} value={message} placeholder="Write your own reminder" onChange={e=>{stop();setMessage(e.target.value)}}/></label>
  <div className="voice-choices">
   <div className="spread"><b>Reminder voice</b>
   <button className="textbtn flex" type="button" onClick={listen}>{preview?<><Square size={14}/>Stop</>:<><Play size={15}/>Preview voice</>}</button></div>
   <div className="segments" role="group" aria-label="Reminder voice">{(["man","woman"] as const).map(v=>
    <button key={v} type="button" aria-pressed={voice===v} onClick={()=>{stop();setVoice(v)}}>{voice===v?<Check size={16}/>:<Volume2 size={16}/>}{v==="man"?"Man voice":"Woman voice"}</button>)}</div>
  </div>
  <small>{editing?"The timer starts when you save the goal. ":""}Keep Daymark open and your device awake with sound on. Speech plays on this device.</small>
  {(problem||error)&&<p className="warning" role="alert">{problem||error}</p>}
 </div>
 <div className="dialogfoot spread">
  {existing||pending?<button type="button" className="textbtn" onClick={()=>{stop();onApply(null)}}>Remove timer</button>:<span/>}
  <button type="button" className="primary" onClick={apply}>{busy?"Saving…":editing?"Apply timer":existing&&mode==="count"?"Restart timer":mode==="count"?"Start timer":"Set reminder"}</button>
 </div>
 </fieldset></div>
}

export function TimerPicker({goal,selected,busy,error,onApply}:{
 goal:Goal;selected:string;busy:boolean;error:string;onApply:(id:string,plan:Plan|null)=>void
}){
 const steps=goal.steps.filter(s=>!s.done);
 const [id,setId]=useState(selected);
 const step=steps.find(s=>s.id===id);
 if(!step||goal.archived)return <p className="dialogbody">This step is no longer active. Reopen the goal to see its latest steps.</p>;
 return <>
  <div className="timer-target"><div className="small">{goal.title}</div><label>Step<select value={id} disabled={busy} onChange={e=>setId(e.target.value)}>
   {steps.map(s=><option value={s.id} key={s.id}>{s.title}{s.timer?" · Timer set":""}</option>)}
  </select></label></div>
  <TimerForm key={id} step={step} busy={busy} error={error} onApply={plan=>onApply(id,plan)}/>
 </>
}

function readFlag(key:string){
 try{return localStorage.getItem(key)}catch{return null}
}
function flag(key:string,value:string){
 try{localStorage.setItem(key,value)}catch{/* In-memory tracking still works in restricted browsers. */}
}

function AlertRow({alarm,auto,onDismiss}:{alarm:Alarm;auto:boolean;onDismiss:()=>void}){
 const {step,goal,timer}=alarm;
 const [playing,setPlaying]=useState(false),[problem,setProblem]=useState(false);
 const token=useRef(0);
 async function play(automatic=false){
  const seq=++token.current;
  if(playing){stopVoice(timer.id);setPlaying(false);return}
  setPlaying(true);setProblem(false);
  const armed=automatic?soundReady():await enableSound();
  if(seq!==token.current)return;
  const ok=armed&&await speak(timer.id,timer);
  if(seq===token.current){setPlaying(false);setProblem(!ok)}
 }
 useEffect(()=>{
  if(auto)void play(true);
  return ()=>{token.current++;stopVoice(timer.id)}
 },[timer.id]);
 return <div className="alarm-row" role="alert">
  <span className="alarm-icon"><AlarmClock size={21}/></span>
  <div className="alarm-text"><b>Time’s up · {step.title}</b><small>{goal.title}</small>
   <p>{timer.message}</p>{problem&&<small>{audioHelp}</small>}
  </div>
  <div className="flex alarm-actions">
   <button type="button" className="outlined" onClick={()=>void play()}>{playing?<><Square size={14}/>Stop</>:<><Volume2 size={17}/>Play</>}</button>
   <button className="square" title="Dismiss reminder" aria-label={"Dismiss reminder for "+step.title} onClick={onDismiss}><X size={18}/></button>
  </div>
 </div>
}

export function ReminderRail({storage}:{storage:Storage}){
 const {goals,phase}=storage;
 const alarms=useMemo(()=>timersFor(goals),[goals]);
 const [now,tick]=useState(Date.now);
 const [ready,setReady]=useState(soundReady);
 const [failed,setFailed]=useState(false);
 const [alerts,show]=useState<{id:string;auto:boolean}[]>([]);
 const handled=useRef(new Set<string>());
 const key=(id:string)=>"daymark-reminder-v1-"+id;
 useEffect(()=>()=>closeSound(),[]);
 useEffect(()=>{
  const update=()=>{tick(Date.now());setReady(soundReady())};
  update();
  const onStorage=(e:StorageEvent)=>{
   if(e.key?.startsWith("daymark-reminder-v1-")&&e.newValue==="dismissed")show(list=>list.filter(a=>key(a.id)!==e.key));
  };
  window.addEventListener("storage",onStorage);
  window.addEventListener("focus",update);window.addEventListener("pageshow",update);
  document.addEventListener("visibilitychange",update);
  return ()=>{
   window.removeEventListener("storage",onStorage);
   window.removeEventListener("focus",update);window.removeEventListener("pageshow",update);
   document.removeEventListener("visibilitychange",update);
  }
 },[alarms]);
 useEffect(()=>{
  if(!alarms.length){show(list=>list.length?[]:list);return}
  const current=Date.now();
  const future=alarms.find(a=>Date.parse(a.timer.endsAt)>current);
  const timeout=future?setTimeout(()=>tick(Date.now()),Math.min(2147480000,Date.parse(future.timer.endsAt)-current+10)):undefined;
  let disposed=false;
  // Let an in-flight step completion settle before speaking.
  if(phase!=="saving"&&phase!=="loading")for(const {timer} of alarms){
   if(Date.parse(timer.endsAt)>current||handled.current.has(timer.id))continue;
   const deliver=()=>{
    if(disposed||handled.current.has(timer.id))return;
    handled.current.add(timer.id);
    const prev=readFlag(key(timer.id));
    if(prev==="dismissed")return;
    const auto=!prev&&soundReady()&&Date.now()-Date.parse(timer.endsAt)<60000;
    if(auto)flag(key(timer.id),"announced");
    show(list=>[...list,{id:timer.id,auto}]);
   };
   if(navigator.locks)void navigator.locks.request(key(timer.id),deliver).catch(deliver);
   else deliver();
  }
  return ()=>{disposed=true;clearTimeout(timeout)}
 },[alarms,now,phase]);
 const future=alarms.some(a=>Date.parse(a.timer.endsAt)>now);
 const visible=alerts.flatMap(item=>{
  const alarm=alarms.find(a=>a.timer.id===item.id);
  return alarm?[{...item,alarm}]:[];
 });
 if(!visible.length&&(!future||ready))return null;
 return <section aria-label="Step reminders" className="alarm-rail">
  {future&&!ready&&<div className="banner spread">
   <span>{failed?audioHelp:"A step timer is running. Turn on voice reminders in this tab."}</span>
   <button className="textbtn flex" type="button" onClick={async()=>{const ok=await enableSound();setReady(ok);setFailed(!ok)}}><Volume2 size={17}/>Enable voice</button>
  </div>}
  {visible.map(({alarm,auto,id})=><AlertRow key={id} alarm={alarm} auto={auto} onDismiss={()=>{flag(key(id),"dismissed");show(old=>old.filter(x=>x.id!==id))}}/>)}
 </section>
}

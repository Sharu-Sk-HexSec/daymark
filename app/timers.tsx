import {useEffect,useMemo,useState} from "react";
import {AlarmClock,Check,Clock3,Timer,X} from "lucide-react";
import type {Goal,Step,StepTimer} from "../lib/model";
import {localDateTime,remaining,schedule,timersFor,type Plan} from "../lib/timers";
import type {Storage} from "../lib/connection";

const defaultMessage="Time’s up! Put distractions aside and finish this step.";
const endTime=(timer:StepTimer)=>new Date(timer.endsAt).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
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
 const [problem,setProblem]=useState("");
 function apply(){
  setProblem("");
  const plan:Plan=mode==="count"?{message,seconds:Number(minutes)*60+Number(seconds)}:{message,at:new Date(at).getTime()};
  try{
   if(mode==="count"&&(!/^\d{0,4}$/.test(minutes)||!/^\d{0,2}$/.test(seconds)||Number(seconds)>59))
    throw Error("Use whole minutes and 0 to 59 seconds.");
   schedule(plan);
   onApply(plan);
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
  <label>Reminder message<textarea maxLength={200} rows={2} value={message} placeholder="Write your own reminder" onChange={e=>setMessage(e.target.value)}/></label>
  <small>{editing?"The timer starts when you save the goal. ":""}If the step is unfinished, this message will appear in Daymark when time runs out.</small>
  {(problem||error)&&<p className="warning" role="alert">{problem||error}</p>}
 </div>
 <div className="dialogfoot spread">
  {existing||pending?<button type="button" className="textbtn" onClick={()=>onApply(null)}>Remove timer</button>:<span/>}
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

const key=(id:string)=>"daymark-reminder-v1-"+id;
function dismissed(id:string){
 try{return localStorage.getItem(key(id))==="dismissed"}catch{return false}
}

export function ReminderRail({storage}:{storage:Storage}){
 const {goals,phase}=storage;
 const alarms=useMemo(()=>timersFor(goals),[goals]);
 const [visible,show]=useState<string[]>([]);
 useEffect(()=>{
  // Wait for a pending completion to finish before displaying a new reminder.
  if(phase==="saving"||phase==="loading")return;
  let timeout:ReturnType<typeof setTimeout>|undefined;
  const update=()=>{
   clearTimeout(timeout);
   const now=Date.now();
   const due:string[]=[];
   for(const {timer} of alarms){
    const delay=Date.parse(timer.endsAt)-now;
    if(delay>0){
     timeout=setTimeout(update,Math.min(delay+10,2147480000));
     break;
    }
    if(!dismissed(timer.id))due.push(timer.id);
   }
   show(due);
  };
  update();
  const sync=(event:StorageEvent)=>{
   if(event.key?.startsWith("daymark-reminder-v1-")&&event.newValue==="dismissed")
    show(ids=>ids.filter(id=>key(id)!==event.key));
  };
  window.addEventListener("storage",sync);
  window.addEventListener("pageshow",update);
  document.addEventListener("visibilitychange",update);
  return ()=>{
   clearTimeout(timeout);
   window.removeEventListener("storage",sync);
   window.removeEventListener("pageshow",update);
   document.removeEventListener("visibilitychange",update);
  };
 },[alarms,phase]);
 function dismiss(id:string){
  try{localStorage.setItem(key(id),"dismissed")}catch{/* Dismiss for this view if storage is unavailable. */}
  show(ids=>ids.filter(item=>item!==id));
 }
 const active=alarms.filter(({timer})=>visible.includes(timer.id));
 if(!active.length)return null;
 return <section aria-label="Step reminders" className="alarm-rail">
  {active.map(({goal,step,timer})=><div className="alarm-row" role="alert" key={timer.id}>
   <span className="alarm-icon"><AlarmClock size={21}/></span>
   <div className="alarm-text"><b>Time’s up · {step.title}</b><small>{goal.title}</small>
    <p>{timer.message}</p>
   </div>
   <button className="square" title="Dismiss reminder" aria-label={"Dismiss reminder for "+step.title} onClick={()=>dismiss(timer.id)}><X size={18}/></button>
  </div>)}
 </section>
}

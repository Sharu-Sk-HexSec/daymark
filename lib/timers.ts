import type {Goal,Step,StepTimer} from "./model";

export type Plan=Pick<StepTimer,"voice"|"message">&({seconds:number}|{at:number});
export type Alarm={goal:Goal;step:Step;timer:StepTimer};

export function schedule(plan:Plan,now=Date.now()):StepTimer{
 const ends="seconds" in plan?now+plan.seconds*1000:plan.at;
 if(!Number.isFinite(ends)||ends<=now)throw Error("Choose a time in the future.");
 if("seconds" in plan&&(!Number.isInteger(plan.seconds)||plan.seconds<1||plan.seconds>86400))
  throw Error("Choose a duration between 1 second and 24 hours.");
 const message=plan.message.trim();
 if(!message||message.length>200)throw Error("Enter up to 200 characters for your reminder.");
 return {id:crypto.randomUUID(),endsAt:new Date(ends).toISOString(),message,voice:plan.voice,
  ...("seconds" in plan?{seconds:plan.seconds}:{})};
}

export function withTimers(goal:Goal,changes:Record<string,Plan|null>={},now=Date.now()):Goal{
 return {...goal,steps:goal.steps.map(step=>{
  const plan=changes[step.id];
  if(step.done||goal.archived||plan===null){
   const {timer,...rest}=step;return rest;
  }
  return plan?{...step,timer:schedule(plan,now)}:step;
 })};
}
export function timersFor(goals:Goal[]):Alarm[]{
 const found:Alarm[]=[];
 for(const goal of goals){
  if(goal.archived)continue;
  for(const step of goal.steps)if(!step.done&&step.timer)found.push({goal,step,timer:step.timer});
 }
 return found.sort((a,b)=>Date.parse(a.timer.endsAt)-Date.parse(b.timer.endsAt));
}
export function remaining(timer:StepTimer,now=Date.now()){
 const n=Math.ceil((Date.parse(timer.endsAt)-now)/1000);
 if(n<=0)return "Time’s up";
 const two=(v:number)=>String(v).padStart(2,"0");
 if(n>=86400)return Math.floor(n/86400)+"d "+two(Math.floor(n%86400/3600))+"h";
 return (n>=3600?two(Math.floor(n/3600))+":":"")+two(Math.floor(n%3600/60))+":"+two(n%60);
}
export function localDateTime(ms:number){
 const d=new Date(ms);
 return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}

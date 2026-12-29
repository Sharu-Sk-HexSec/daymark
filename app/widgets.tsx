"use client";
import {useId,useEffect,useRef,useState,type ReactNode} from 'react';
import {BookOpen,GraduationCap,BriefcaseBusiness,Heart,Wallet,Plane,Target,Laptop,CalendarDays,Ellipsis,Plus,X,Check,Archive,RotateCcw,ChevronLeft,ChevronRight,Cloud,Download,LogOut,Copy,CloudCheck,Settings2} from 'lucide-react';
import {GoalSchema,categories,progress,dayCount,isoDay,weekDates,type Goal,type Step} from '../lib/model';
import {type Storage} from '../lib/connection';
import {TimerButton,TimerForm} from "./timers";
import {timersFor,withTimers,type Plan} from "../lib/timers";
import type {Library} from "./pdfs";
import {StudyLink,StepResources} from "./resources";
import type {StudyPdf} from "../lib/pdfs";
export const icons={Study:BookOpen,Education:GraduationCap,Career:BriefcaseBusiness,Personal:Target,Health:Heart,Money:Wallet,Travel:Plane,Project:Laptop}
export const pretty=(d:Date,long=false)=>d.toLocaleDateString('en-GB',{day:'numeric',month:long?'long':'short',year:'numeric',...(long?{weekday:'long'}:{})})
export const countLabel=(n:number,label:string)=>n+" "+label+(n===1?"":"s")

export function Modal({title,close,children,busy=false}:{title:string;close:()=>void;children:ReactNode;busy?:boolean}){
 const titleId=useId();
 const box=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const n=box.current!,prev=document.body.style.overflow;n.showModal();document.body.style.overflow="hidden";return()=>{document.body.style.overflow=prev;n.close()}},[]);
 return <dialog aria-labelledby={titleId} ref={box} onCancel={e=>{e.preventDefault();if(!busy)close()}}><div className="dialoghead spread"><h2 id={titleId}>{title}</h2><button type="button" className="square" aria-label="Close" onClick={close} disabled={busy}><X/></button></div>{children}</dialog>
}
export function Meter({steps,hero=false}:{steps:Step[],hero?:boolean}){
 const {pct,count,total}=progress(steps);
 const bar=<div className="track" role="progressbar" aria-label={hero?"Overall progress":"Goal progress"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><div style={{width:pct+"%"}}/></div>;
 if(hero)return <section className="hero"><h2>Overall progress</h2><strong>{pct}%</strong>{bar}<span>{total?count+" of "+total+" steps completed":"No steps tracked yet"}</span></section>
 return <div className="meter"><div className="spread small"><span>{count} of {countLabel(total,'step')}</span><b>{pct}%</b></div>{bar}</div>
}
export function Week({steps,now,controls=false}:{steps:Step[],now:Date,controls?:boolean}){
 const [shift,setShift]=useState(0);const dates=weekDates(now,shift);
 const counts=dates.map(d=>steps.filter(s=>s.done&&isoDay(new Date(s.done))===isoDay(d)).length);
 const sum=counts.reduce((a,b)=>a+b,0);const maximum=Math.max(2,...counts);
 return <section className="panel week"><div className="spread"><h2>{!shift?"This week":"Week of "+pretty(dates[0]).slice(0,-5)}</h2>
 {controls?<div className="flex"><button aria-label="Previous week" onClick={()=>setShift(shift-1)} className="square"><ChevronLeft/></button><button aria-label="Next week" disabled={!shift} className="square" onClick={()=>setShift(shift+1)}><ChevronRight/></button></div>:<b className="small">{countLabel(sum,"step")}</b>}</div>
 <div className="chart">{counts.map((v,i)=>{const today=isoDay(now)===isoDay(dates[i]);const t=pretty(dates[i])+" · "+countLabel(v,'step');return <div key={i} className={today?'day today':'day'} title={t} aria-label={t}><div className="col">{v>0&&<i style={{height:v/maximum*100+"%"}}/>}</div><span>{'MTWTFSS'[i]}</span>{controls&&<b>{v}</b>}</div>})}</div></section>
}
export function GoalCard({goal,open,now,busy,onTimer}:{goal:Goal;open:()=>void;now:Date;busy:boolean;onTimer:(step:Step)=>void}){
 const I=icons[goal.category];const due=goal.due?pretty(new Date(goal.due+'T12:00:00')):"No deadline";
 const days=dayCount(goal.due,now);
 const timers=timersFor([goal]);
 const featured=timers.find(({timer})=>Date.parse(timer.endsAt)>Date.now())??timers.at(-1);
 const step=goal.archived?undefined:featured?.step??goal.steps.find(s=>!s.done);
 return <div className="panel goal-shell"><button className="gcard" onClick={open}><span className="spread"><span className={'tile '+goal.category}><I/></span><Ellipsis size={20}/></span><span className="gname">{goal.title}</span><span className="flex small"><CalendarDays size={16}/>{due}{goal.due&&!goal.steps.every(s=>s.done)&&<span className="days">{days===0?'Today':countLabel(Math.abs(days),'day')+(days>0?' left':' late')}</span>}</span><Meter steps={goal.steps}/></button>
 {step&&<div className="card-clock"><div className="card-step"><span className="small" title={step.title}>{step.title}</span>
 {step.study&&<StudyLink study={step.study}/>}</div><TimerButton step={step} onClick={()=>onTimer(step)} disabled={busy}/></div>}
 </div>
}
export function Editor({initial,now,onSave,busy,error,onArchive,library}:{initial:Goal,now:Date,library:Library,onSave:(g:Goal,files:StudyPdf[])=>void,busy:boolean,error:string,onArchive:(g:Goal)=>void}){
 const [goal,set]=useState(initial),[problem,warn]=useState("");
 const [pending,setPending]=useState<StudyPdf[]>([]);
 const [reading,read]=useState(0);
 const [plans,setPlans]=useState<Record<string,Plan|null>>({});
 const [timerStep,setTimerStep]=useState<Step|null>(null);
 const area=useRef<HTMLDivElement>(null);
 const patch=(p:Partial<Goal>)=>set(g=>({...g,...p}));
 const update=(step:Step,p:Partial<Step>)=>patch({steps:goal.steps.map(s=>s.id===step.id?{...s,...p}:s)});
 const add=()=>{patch({steps:[...goal.steps,{title:"",id:crypto.randomUUID(),done:null}]});requestAnimationFrame(()=>area.current?.querySelector<HTMLInputElement>(".step-entry:last-child .step input")?.focus())};
 function submit(){
  if(reading)return;
  if(pending.some(f=>!goal.steps.some(s=>s.id===f.step&&s.title.trim()))){warn("Give each step with a PDF a name.");return}
  if(goal.steps.some(s=>s.study&&!s.title.trim())){warn("Give each step with a link a name.");return}
  const valid=GoalSchema.safeParse({...goal,steps:goal.steps.filter(s=>s.title.trim()||s.done)});
  if(!valid.success){warn('Give your goal a title and add at least one step. Completed steps need a name.');return}warn("");
  if(JSON.stringify(valid.data).length>=149900){warn("This goal is too large to save. Shorten some links or split it into two goals.");return}
  try{onSave(withTimers(valid.data,plans),pending)}catch(e){warn(e instanceof Error?e.message:"Check your step timers.")}
 }
 return <><form onSubmit={e=>{e.preventDefault();submit()}}><fieldset disabled={busy}>
 <div className="dialogbody">
 <label>Goal name<input required value={goal.title} placeholder="What do you want to achieve?" maxLength={100} onChange={e=>patch({title:e.target.value})}/></label>
 <div className="two"><label>Category<select value={goal.category} onChange={e=>patch({category:e.target.value as Goal["category"]})}>{categories.map(k=><option key={k}>{k}</option>)}</select></label>
 <label>Target date<input type="date" value={goal.due} onChange={e=>patch({due:e.target.value})}/></label></div>
 <label>Notes <span className="optional">Optional</span><textarea rows={2} maxLength={2000} value={goal.notes} placeholder="Why does this matter to you?" onChange={e=>patch({notes:e.target.value})}/></label>
 <div className="spread"><b>Steps</b><span className="small">{progress(goal.steps).pct}% complete</span></div>
 <div ref={area} className="steps">{goal.steps.map((s,i)=><div className="step-entry" key={s.id}><div className="step"><button type="button" className={'tick '+(s.done?"checked":"")} aria-label={"Complete step "+(i+1)} aria-pressed={!!s.done} onClick={()=>update(s,{done:s.done?null:new Date().toISOString()})}>{s.done&&<Check size={16}/>}</button><input className={s.done?"done":""} value={s.title} aria-label={"Step "+(i+1)} placeholder={i?"Another small step":"Your first small step"} onKeyDown={e=>{if(e.key==='Enter'&&s.title.trim()&&goal.steps.length<150){e.preventDefault();add()}}} maxLength={180} onChange={e=>update(s,{title:e.target.value})}/>
 {!goal.archived&&!s.done&&<TimerButton compact disabled={!s.title.trim()} pending={plans[s.id]} step={s} onClick={()=>setTimerStep(s)}/>}
 {goal.steps.length>1&&<button type="button" className="square" aria-label={"Remove step "+(i+1)} onClick={()=>{if(pending.some(f=>f.step===s.id)&&!confirm("Discard this step’s pending PDFs?"))return;
 if(s.done&&!confirm("Remove this completed step from your history?"))return;
 setPending(files=>files.filter(f=>f.step!==s.id));patch({steps:goal.steps.filter(t=>t.id!==s.id)})}}><X size={17}/></button>}</div>
 {(s.title.trim()||s.study||pending.some(f=>f.step===s.id))&&<StepResources study={s.study} change={study=>update(s,{study})} library={library} goal={goal.id} step={s.id} pending={pending} update={setPending} reading={diff=>read(n=>n+diff)}/>}
 </div>)}</div>
 <button type="button" className="textbtn flex" disabled={goal.steps.length>=150} onClick={add}><Plus size={17}/>Add step</button>
 <span className="small pdf-note">Save the goal to sync links across devices. PDFs stay in this browser and are erased if you clear site data.</span>
 {library.error&&<p role="alert" className="warning">{library.error}</p>}
 {goal.due&&<span className="small">{dayCount(goal.due,now)<0?"Past target date":dayCount(goal.due,now)===0?"Due today":countLabel(dayCount(goal.due,now),'day')+" to go"}</span>}
 {(error||problem)&&<p role="alert" className="warning">{error||problem}</p>}
 </div>
 <div className="dialogfoot spread">{initial.rev?<button type="button" className="textbtn flex" disabled={!!pending.length||!!reading} onClick={()=>onArchive({...initial,archived:!initial.archived})}>{initial.archived?<><RotateCcw size={17}/>Restore</>:<><Archive size={17}/>Archive</>}</button>:<span/>}<button className="primary" disabled={!!reading}>{reading?"Checking…":busy?"Saving…":goal.rev?"Save changes":"Save goal"}</button></div>
 </fieldset></form>
 {timerStep&&<Modal title="Step timer" close={()=>setTimerStep(null)}>
  <div className="timer-target"><b>{timerStep.title}</b></div>
  <TimerForm step={timerStep} pending={plans[timerStep.id]} editing onApply={plan=>{
    setPlans(prev=>({...prev,[timerStep.id]:plan}));setTimerStep(null)
   }}/>
 </Modal>}</>
}
export function AccountPanel({storage}:{storage:Storage}){
 const {goals,user,logout}=storage;
 function download(){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify({format:"daymark-1",goals},null,2)],{type:"application/json"}));
  a.download="daymark-"+isoDay(new Date())+".json";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
 return <div className="dialogbody profile">
  <h3 className="flex"><CloudCheck/>Cloud Firestore</h3>
  <p>{user.email}</p>
  <div className="soft">{countLabel(goals.length,"goal")} including archived goals</div>
  <button className="outlined flex" onClick={download}><Download size={18}/>Download goal backup</button>
  <small>Download your local study PDFs separately.</small>
  <button className="textbtn flex" onClick={()=>void logout()}><LogOut size={17}/>Sign out</button>
 </div>
}

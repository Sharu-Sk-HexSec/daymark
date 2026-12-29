"use client";
import {StudyLink} from "./resources";
import {ThemeToggle} from "./theme";
import {useState,useEffect} from "react";
import {MountainSnow,CloudCheck,Cloud,CloudOff,Plus,Check,Flame,Archive,CalendarDays,CircleCheck,CloudCog,RotateCcw,LoaderCircle,ChevronLeft,ChevronRight,Trophy} from "lucide-react";
import {type Storage,explain} from "../lib/connection";
import {templates,goalDraft,isoDay,complete,type Goal,type Step} from "../lib/model";
import {AccountPanel,Modal,GoalCard,Week,Meter,Editor,icons,countLabel,pretty} from "./widgets";

import {ReminderRail,TimerButton,TimerPicker} from "./timers";
import {withTimers,type Plan} from "../lib/timers";

import {useStudyFiles,PdfRow} from "./pdfs";
import type {StudyPdf} from "../lib/pdfs";
import {CalendarPanel,useCalendar} from "./calendar";
const tabs=["Overview","My goals","Activity","Calendar"] as const;
const filters=["Active","Completed","Archived"] as const;
type Tab=typeof tabs[number];type Filter=typeof filters[number];
function status(g:Goal):Filter{return g.archived?"Archived":complete(g)?"Completed":"Active"}
export default function Tracker({storage}:{storage:Storage}){
 const {goals,phase,user}=storage;
 const calendar=useCalendar(storage);
 const library=useStudyFiles(user.uid);
 const [showFiles,toggleFiles]=useState(false);
 const names=user.displayName?.trim().split(/\s+/).filter(Boolean)||[];
 const initials=names.slice(0,2).map(n=>n[0]).join("").toUpperCase()||"D";
 const [view,setView]=useState<Tab>("Overview"),[filter,setFilter]=useState<Filter>("Active");
 const [time,setTime]=useState<Date|null>(null),[panel,show]=useState(false),[editing,edit]=useState<Goal|null>(null);
 const [timing,setTiming]=useState<{goal:Goal;step:string}|null>(null);
 const [notice,say]=useState(""),[problem,warn]=useState("");
 const [reminder,ask]=useState(false),[query,search]=useState(""),[month,shift]=useState(0);
 useEffect(()=>{setTime(new Date());const tick=setInterval(()=>setTime(new Date()),60000);return()=>clearInterval(tick)},[]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>say(""),3500);return()=>clearTimeout(t)},[notice]);
 const active=goals.filter(g=>status(g)==="Active");
 const visible=goals.filter(g=>!g.archived);
 const all=visible.flatMap(g=>g.steps);
 const done=goals.flatMap(g=>g.steps.flatMap(s=>s.done?[{goal:g,step:s,when:new Date(s.done)}]:[])).sort((a,b)=>+b.when-+a.when);
 const busy=phase==="saving"||library.working;
 const term=query.trim().toLowerCase();
 const shown=goals.filter(g=>status(g)===filter&&(!term||
  [g.title,g.category,g.notes,...g.steps.flatMap(s=>[s.title,s.study?.platform,s.study?.url])]
   .some(value=>value?.toLowerCase().includes(term))));
 const stateLabel={login:"Sign in",ready:"Saved",saving:"Saving…",offline:"Offline",loading:"Connecting…",error:"Retry sync"}[phase];
 function open(g:Goal){edit(g);warn("");ask(false)}
 function nav(t:Tab,f:Filter="Active"){setView(t);setFilter(f);search("");shift(0);window.scrollTo({top:0})}
 function timeStep(goal:Goal,step:Step){warn("");setTiming({goal,step:step.id})}
 function applyTimer(id:string,plan:Plan|null){
  if(!timing)return;
  try{void save(withTimers(timing.goal,{[id]:plan}),plan?"Step timer saved":"Timer removed")}
  catch(e){warn(e instanceof Error?e.message:"Check your timer.")}
 }
 async function save(g:Goal,message?:string,files:StudyPdf[]=[]){
  warn("");
  try{const next=await storage.save(withTimers(g));await library.store(files);edit(null);ask(false);setTiming(null);
   if(!g.rev){nav("Overview");say("Goal saved")}
   else{if(view==="My goals")setFilter(status(next));say(message??(next.archived?"Moved to archive":complete(next)?"Goal complete!":"Changes saved"))}
  }catch(e){warn(explain(e))}
 }
 async function stepChange(g:Goal,s:Step){
  const next={...g,steps:g.steps.map(t=>t.id===s.id?{...t,done:t.done?null:new Date().toISOString()}:t)};
  await save(next)
 }
 const now=time||new Date(2000,0,1);
 const thisMonth=new Date(now.getFullYear(),now.getMonth()+month,1);
 const monthDone=done.filter(d=>d.when.getMonth()===thisMonth.getMonth()&&d.when.getFullYear()===thisMonth.getFullYear());
 const distinct=new Set(done.map(x=>isoDay(x.when)));let streak=0;
 const anchor=new Date(now);if(!distinct.has(isoDay(anchor)))anchor.setDate(anchor.getDate()-1);
 while(distinct.has(isoDay(anchor))){streak++;anchor.setDate(anchor.getDate()-1)}
 const achievements=goals.filter(g=>complete(g)&&g.steps.some(s=>s.done)).map(g=>new Date(Math.max(...g.steps.map(s=>Date.parse(s.done!))))).filter(d=>d.getMonth()===thisMonth.getMonth()&&d.getFullYear()===thisMonth.getFullYear()).length;
 const cards=(items:Goal[])=><div className="grid">{items.map(g=><GoalCard key={g.id} goal={g} open={()=>open(g)} now={now} busy={busy} onTimer={s=>timeStep(g,s)}/>)}</div>;
 const starter=<section className="block"><div className="spread"><h2>Start with a template</h2><button className="textbtn" onClick={()=>open(goalDraft())}>Start blank</button></div>
 <div className="grid">{templates.map(t=>{const Icon=icons[t.category];return <button key={t.title} className="panel template" onClick={()=>open(goalDraft(t))}>
 <span className={'tile '+t.category}><Icon/></span>
 <span className="gname">{t.title}</span>
 <span className="spread small"><span>{t.steps.length} editable steps</span><b>Use template</b></span>
 </button>})}</div></section>;
 return <><header><div className="wrap top">
 <button className="brand flex" aria-label="Daymark home" onClick={()=>nav("Overview")}><span><MountainSnow/></span>Daymark</button>
 <nav aria-label="Main">{tabs.map(t=><button key={t} className={view===t?"selected":""} aria-current={view===t?'page':undefined} onClick={()=>nav(t)}>{t}</button>)}</nav>
 <div className="header-actions flex">
 <ThemeToggle/>
 <button type="button" className="account flex" aria-label={"Cloud and account · "+stateLabel} onClick={()=>show(true)} disabled={busy}>
 {phase==="ready"?<CloudCheck/>:phase==="offline"||phase==="error"?<CloudOff/>:<Cloud/>}<span className="small">{stateLabel}</span><b>{initials}</b></button>
 </div>
 </div></header>
 <main className="wrap">
 <div className="spread greeting"><div><div className="small date">{time?<><span className="wide">{pretty(time,true)}</span><span className="narrow">{pretty(time)}</span></>:" "}</div><h1>{view==="Overview"?(names.length?"Hello, "+names[0]:"Overview"):view}</h1></div>
 <button className="primary flex" onClick={()=>open(goalDraft())} disabled={busy||phase==="offline"}><Plus size={20}/>New goal</button></div>
 {storage.error&&<div className="banner spread" role="alert"><span>{storage.error}</span><button className="textbtn" onClick={()=>storage.refresh()}>{phase==="offline"?"Retry":"Reconnect"}</button></div>}
 {library.error&&<div className="banner spread" role="alert">{library.error}{!!library.retry.length&&<button className="textbtn" disabled={busy} onClick={()=>void library.store(library.retry)}>Retry PDFs</button>}</div>}
 {view!=="Calendar"&&calendar.issue&&<div className="banner spread" role="alert">Calendar sync stopped.<button className="textbtn" onClick={()=>nav("Calendar")}>View details</button></div>}
 {view==="Calendar"&&<CalendarPanel storage={storage} connection={calendar}/>}
 <ReminderRail storage={storage}/>
 {view==="Overview"&&<>
 <div className="stats"><Meter steps={all} hero/><Week steps={done.map(x=>x.step)} now={now}/></div>
 {!goals.length?starter:<>
 <section className="block"><div className="spread"><h2>Active goals</h2><button className="textbtn" onClick={()=>nav("My goals")}>View all</button></div>
 {active.length?cards(active.slice(0,3)):<div className="panel empty"><Trophy/><h3>No active goals</h3><button className="textbtn" onClick={()=>nav("My goals",visible.length?"Completed":"Archived")}>View {visible.length?"completed":"archived"} goals</button></div>}</section>
 {active.length>0&&<section className="block"><h2>Next steps</h2><div className="panel list">{active.map(g=>{const next=g.steps.find(s=>!s.done)!;const pdfCount=library.files.filter(f=>f.goal===g.id&&f.step===next.id).length;return <div key={g.id} className="item"><button disabled={busy} className="tick" aria-label={"Complete "+next.title} onClick={()=>void stepChange(g,next)}><Check size={14}/></button><div className="step-main"><button className="steptext" onClick={()=>open(g)}><span>{next.title}{pdfCount>0&&<small className="pdf-count">{countLabel(pdfCount,"PDF")} on this device</small>}</span><span className="small">{g.title}</span></button>{next.study&&<StudyLink study={next.study}/>}</div><TimerButton step={next} disabled={busy} onClick={()=>timeStep(g,next)}/></div>})}</div></section>}
 </>}
 </>}
 {view==="My goals"&&<><div className="filters spread"><div className="flex">{filters.map(f=><button key={f} className={filter===f?"selected":""} onClick={()=>setFilter(f)}>{f} <span>{goals.filter(g=>status(g)===f).length}</span></button>)}</div><input type="search" aria-label="Search goals" placeholder="Search goals" value={query} onChange={e=>search(e.target.value)}/></div>
 {shown.length?cards(shown):<div className="panel empty"><Archive/><h3>{query?"No matching goals":"No "+filter.toLowerCase()+" goals yet"}</h3>{query&&<button className="textbtn" onClick={()=>search("")}>Clear search</button>}</div>}{filter==="Active"&&!query&&starter}</>}
 {view==="Activity"&&<>
 <div className="stats activity"><section className="panel month"><div className="spread"><h2>{thisMonth.toLocaleString('en-GB',{month:'long',year:'numeric'})}</h2><div className="flex"><button className="square" aria-label="Previous month" onClick={()=>shift(month-1)}><ChevronLeft/></button><button className="square" aria-label="Next month" disabled={!month} onClick={()=>shift(month+1)}><ChevronRight/></button></div></div>
 <div className="summary"><div><CircleCheck/><strong>{monthDone.length}</strong>Steps done</div><div><Trophy/><strong>{achievements}</strong>Goals achieved</div><div><Flame/><strong>{streak}</strong>Current streak (days)</div></div>
 </section><Week controls steps={done.map(d=>d.step)} now={now}/></div>
 <section className="block"><h2>Completed steps</h2>{monthDone.length?<div className="panel list">{monthDone.map(({goal:g,step:s,when})=><div key={g.id+s.id} className="item"><button disabled={busy} className="tick checked" onClick={()=>void stepChange(g,s)} aria-label={"Undo "+s.title}><Check size={16}/></button><div className="step-main"><button className="steptext" onClick={()=>open(g)}><span>{s.title}<small>{g.title}</small></span><span className="small">{pretty(when)}</span></button>{s.study&&<StudyLink study={s.study}/>}</div></div>)}</div>:<p className="panel empty">No steps completed this month.</p>}</section>
 </>}
 </main>
 {timing&&<Modal title="Step timer" busy={busy} close={()=>setTiming(null)}>
  <TimerPicker goal={timing.goal} selected={timing.step} busy={busy} error={problem} onApply={applyTimer}/>
 </Modal>}
 {editing&&!panel&&<Modal title={reminder?"Move to archive?":editing.rev?"Edit goal":"New goal"} busy={busy} close={()=>{edit(null);ask(false)}}>
 {reminder?<div className="dialogbody"><p>“{editing.title}” will move out of your active goals. You can restore all its steps from My goals.</p><div className="spread"><button className="textbtn" onClick={()=>ask(false)}>Cancel</button><button className="primary" disabled={busy} onClick={()=>void save({...editing,archived:true})}>Archive goal</button></div></div>:<Editor key={editing.id} initial={editing} now={now} busy={busy} error={problem} library={library} onSave={(g,files)=>void save(g,undefined,files)} onArchive={g=>g.archived?ask(true):void save(g)}/>}
 </Modal>}
 {panel&&<Modal title="Account & sync" close={()=>{show(false)}} busy={busy}><div className="file-link"><button type="button" className="outlined" onClick={()=>toggleFiles(true)}>Study PDFs · {library.files.length}</button></div>
 <AccountPanel storage={storage}/>
 {showFiles&&<Modal title="Study PDFs" close={()=>toggleFiles(false)}>
 <div className="dialogbody">
 <span className="small">On this browser only. Download a backup before clearing site data. Removing a file here deletes its local copy.</span>
 {!library.files.length&&<p>Open a goal and choose Add PDF under a step.</p>}
 {library.files.map(pdf=>{
 const goal=goals.find(g=>g.id===pdf.goal),step=goal?.steps.find(s=>s.id===pdf.step);
 return <div key={pdf.id}><div className="small">{goal?.title} · {step?.title||"Removed step"}</div><PdfRow pdf={pdf} remove={()=>void library.remove(pdf)}/></div>
 })}
 {library.error&&<p role="alert" className="warning">{library.error}</p>}
 </div></Modal>}</Modal>}
 {notice&&<div className="toast flex" role="status"><Check size={17}/>{notice}</div>}
 </>;
}


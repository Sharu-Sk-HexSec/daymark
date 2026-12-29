import {useEffect,useRef,useState} from "react";
import {CalendarDays,CalendarPlus,Clock3,ExternalLink} from "lucide-react";
import {agenda,CalendarError,calendarSetup,googleLink} from "../lib/calendar";
import {connectCalendar} from "../lib/calendar-link";
import {explain,type Storage} from "../lib/connection";

type Connection={sync:Awaited<ReturnType<typeof connectCalendar>>;signal:AbortSignal};
export function useCalendar({user,goals,phase}:Storage){
 const [session,set]=useState<Connection|null>(null);
 const [busy,work]=useState(false),[status,report]=useState("");
 const [issue,warn]=useState<CalendarError|null>(null);
 const active=useRef<AbortController|null>(null);
 const queue=useRef(Promise.resolve());
 useEffect(()=>()=>active.current?.abort(),[]);
 function stop(message:string){
  active.current?.abort();active.current=null;set(null);report(message);work(false);
 }
 function fail(e:unknown){
  stop("");
  const code=(e as {code?:string})?.code;
  const message=code==="auth/user-mismatch"?"Choose the Google account shown here.":
   code==="permission-denied"?"Daymark can’t access the private Calendar setting. Check the project’s Firestore rules.":
   code?.startsWith("auth/")?explain(e):"Couldn’t reach Google Calendar. Check your connection and try again.";
  warn(e instanceof CalendarError?e:new CalendarError(message));
 }
 async function start(){
  if(active.current)return;
  const controller=new AbortController();
  active.current=controller;
  const {signal}=controller;
  work(true);warn(null);report("Connecting to Google…");
  try{
   const sync=await connectCalendar(user,signal);
   if(!signal.aborted)set({sync,signal});
  }catch(e){if(!signal.aborted)fail(e)}
 }
 useEffect(()=>{
  if(!session)return;
  const timeout=setTimeout(()=>stop("Calendar session ended. Connect again to sync."),55*60*1000);
  return ()=>clearTimeout(timeout);
 },[session]);
 useEffect(()=>{
  if(!session||phase!=="ready")return;
  let superseded=false;
  const timer=setTimeout(()=>{
   work(true);report("Syncing dates…");
   queue.current=queue.current.then(async()=>{
    if(superseded||session.signal.aborted)return;
    try{
     await session.sync(goals);
     if(!session.signal.aborted){
      work(false);report("Synced at "+new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}));
     }
    }catch(e){if(!session.signal.aborted)fail(e)}
   });
  },450);
  return ()=>{superseded=true;clearTimeout(timer)};
 },[session,goals,phase]);
 return {session,busy,status,issue,start,stop};
}

export function CalendarPanel({storage,connection}:{storage:Storage;connection:ReturnType<typeof useCalendar>}){
 const {session,busy,issue,status,start,stop}=connection;
 const email=storage.user.email||"";
 const entries=agenda(storage.goals);
 return <>
 <section className="panel cal-intro">
  <div className="cal-copy">
   <h2 className="flex"><CalendarDays/>Google Calendar</h2>
   <span className="small">{email}</span>
   <p>Sync active goal dates and unfinished step deadlines to a separate Daymark calendar. Events show the title and date or time. Completing a step removes its event. Finishing or archiving a goal removes its synced events.</p>
   <p className="small">Sync runs in this tab for up to 55 minutes. Reconnect after a refresh or when access expires. Changes in Google Calendar won’t edit Daymark.</p>
   {issue&&<p className="warning" role="alert">{issue.message} {issue.setup&&<a href={calendarSetup} target="_blank" rel="noreferrer">Check Calendar API</a>}</p>}
   {status&&<b role="status">{status}</b>}
  </div>
  <div className="cal-actions">
   {session?<button className="outlined" onClick={()=>stop("Disconnected. Existing events remain in Google Calendar.")}>Disconnect</button>:
    <button className="primary" disabled={busy||!email||storage.phase!=="ready"} onClick={()=>void start()}>{busy?"Connecting…":"Connect & sync"}</button>}
   <a className="textbtn flex" href={googleLink(email)} rel="noreferrer" target="_blank">Open Google Calendar <ExternalLink size={15}/></a>
  </div>
 </section>
 <section className="block">
  <h2>Goal dates & step deadlines</h2>
  <p className="small cal-hint">{!session?"Add a single event without connecting. Check the account in Google, then click Save. Manual copies won’t update automatically.":"Step deadlines appear as 15-minute events. Target dates appear as all-day events."}</p>
  {!entries.length?<p className="panel empty">Set a target date or add a timer to an unfinished step to see it here.</p>:
   <div className="panel list">{entries.map(item=>{
    const timed=!!item.start.dateTime;
    const date=new Date(item.start.dateTime||item.start.date+"T12:00:00");
    return <div className="item cal-item" key={item.extendedProperties.private.key}>
     {timed?<Clock3 size={20}/>:<CalendarDays size={20}/>}
     <div className="cal-title">{item.summary}<div className="small">{timed?"Step deadline":"Target date"} · {date.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}{timed&&" · "+date.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</div></div>
     {!session&&<a href={googleLink(email,item)} className="textbtn flex" target="_blank" rel="noreferrer"><CalendarPlus size={16}/>Add to Google Calendar</a>}
    </div>
   })}</div>}
 </section>
 </>
}

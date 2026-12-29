import {complete,type Goal} from "./model";

type Moment={date:string;dateTime?:never}|{dateTime:string;date?:never};
type EventBody={
 summary:string;start:Moment;end:Moment;
 extendedProperties:{private:{source:string;goal:string;key:string;revision:string}};
};
type Entry=EventBody&{id:string;etag:string;status:string};
const source="daymark-v1";
const value=(m:Moment)=>m.date??m.dateTime;
export const calendarScope="https://www.googleapis.com/auth/calendar.app.created";
export const calendarSetup="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com?project=daymark-goals";
export const validId=(id:unknown):id is string=>typeof id==="string"&&/^[a-zA-Z0-9_-]+@group\.calendar\.google\.com$/.test(id);

export function agenda(goals:Goal[]){
 const items:EventBody[]=[];
 for(const g of goals){
  if(g.archived||complete(g))continue;
  function add(key:string,summary:string,start:Moment,end:Moment){
   items.push({summary,start,end,extendedProperties:{private:{source,goal:g.id,key,revision:String(g.rev)}}});
  }
  if(g.due){
   const tomorrow=new Date(Date.parse(g.due+"T00:00:00Z")+86400000);
   add(g.id,g.title,{date:g.due},{date:tomorrow.toISOString().slice(0,10)});
  }
  for(const s of g.steps){
   if(s.done||!s.timer)continue;
   const at=Date.parse(s.timer.endsAt);
   add(g.id+"."+s.id,s.title+" · "+g.title,{dateTime:new Date(at).toISOString()},{dateTime:new Date(at+900000).toISOString()});
  }
 }
 return items.sort((a,b)=>Date.parse(value(a.start))-Date.parse(value(b.start)));
}
export function googleLink(email:string,item?:EventBody){
 const params=new URLSearchParams({authuser:email});
 if(item){
  const compact=(m:Moment)=>value(m).replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z");
  params.set("action","TEMPLATE");params.set("text",item.summary);
  params.set("dates",compact(item.start)+"/"+compact(item.end));params.set("trp","TRANSPARENT");
 }
 return "https://calendar.google.com/calendar/render?"+params;
}
export class CalendarError extends Error{
 constructor(message:string,public setup=false){super(message)}
}
export function calendarClient(token:string,signal:AbortSignal){
 async function request(path:string,method="GET",body?:object,etag?:string){
  signal.throwIfAborted();
  const response=await fetch("https://www.googleapis.com/calendar/v3/calendars"+path,{
   method,signal,redirect:"error",cache:"no-store",referrerPolicy:"no-referrer",
   headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{}),...(etag?{"If-Match":etag}:{})},
   body:body?JSON.stringify(body):undefined
  });
  if(response.status===204)return;
  if(!response.ok){
   const reason=await response.text();
   if(response.status===403&&/SERVICE_DISABLED|accessNotConfigured|has not been used|is disabled/i.test(reason))
    throw new CalendarError("Enable Google Calendar API in the Daymark project, wait a few minutes, then connect again.",true);
   if(response.status===401)throw new CalendarError("Calendar access expired. Connect again to sync.");
   if(response.status===403)throw new CalendarError("Google did not allow Calendar access. Check the app permission and try again.",true);
   if(response.status===404)throw new CalendarError("The linked calendar or event is missing. Check your Daymark calendar in Google.");
   if([409,412,429].includes(response.status))throw new CalendarError("Calendar changed or is busy. Wait a moment, then reconnect.");
   throw new CalendarError("Couldn’t sync Google Calendar. Reconnect to retry.");
  }
  return response.json();
 }
 return {
  async create(){
   const created=await request("","POST",{summary:"Daymark",timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});
   if(!validId(created.id))throw new CalendarError("Couldn’t identify the new Daymark calendar.");
   return created.id;
  },
  async sync(id:string,goals:Goal[]){
   if(!validId(id))throw new CalendarError("Invalid calendar link.");
   const path="/"+encodeURIComponent(id)+"/events";
   const wanted=new Map(agenda(goals).map(e=>[e.extendedProperties.private.key,e]));
   const versions=new Map(goals.map(g=>[g.id,g.rev]));
   const entries:Entry[]=[];
   let page="";
   do{
    const params=new URLSearchParams({privateExtendedProperty:"source="+source,maxResults:"2500",fields:"nextPageToken,items(id,etag,status,summary,start,end,extendedProperties/private)"});
    if(page)params.set("pageToken",page);
    const data=await request(path+"?"+params);
    entries.push(...(data.items||[]));
    page=data.nextPageToken;
   }while(page);
   const same=(a:Moment,b:Moment)=>a.date!==undefined?a.date===b.date:!!b.dateTime&&Date.parse(a.dateTime)===Date.parse(b.dateTime);
   for(const e of entries){
    const tag=e.extendedProperties?.private;
    if(!tag||tag.source!==source||!versions.has(tag.goal)||e.status==="cancelled"||!e.id||!e.etag)continue;
    if(tag.key!==tag.goal&&!(tag.key?.startsWith(tag.goal+".")&&/^[0-9a-f-]{36}$/.test(tag.key.slice(tag.goal.length+1))))continue;
    const target=wanted.get(tag.key);
    wanted.delete(tag.key);
    if(!(Number(tag.revision)<=versions.get(tag.goal)!))continue;
    const url=path+"/"+encodeURIComponent(e.id);
    if(!target)await request(url,"DELETE",undefined,e.etag);
    else if(target.summary!==e.summary||!same(target.start,e.start)||!same(target.end,e.end))
     await request(url,"PATCH",target,e.etag);
   }
   for(const item of wanted.values()){
    const tag=item.extendedProperties.private;
    // Stable across retries and devices. A restored goal has a fresh revision.
    const eventId="d"+tag.key.replace(/[.-]/g,"")+"v"+Number(tag.revision).toString(16);
    await request(path,"POST",{id:eventId,...item,visibility:"private",transparency:"transparent",reminders:{useDefault:false}});
   }
  }
 };
}

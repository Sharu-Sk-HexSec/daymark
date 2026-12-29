import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {goalDraft,GoalSchema,studyUrl} from "../work/model.mjs";
import {preparePdf,savePdfs,listPdfs,removePdf} from "../work/pdfs.mjs";
import {agenda,googleLink,calendarClient,CalendarError} from "../work/calendar.mjs";
const goal=goalDraft();
goal.rev=1;goal.title="Study & practice";goal.due="2028-02-29";goal.notes="Private notes";
const step=goal.steps[0];
step.title="Review questions";
step.timer={endsAt:"2028-02-29T23:58:01.512Z",id:crypto.randomUUID(),message:"Private message"};
// Optional links keep old goals readable and are separate from local study PDFs.
assert.deepEqual(GoalSchema.parse(goal),goal);
assert.equal(studyUrl("  EXAMPLE.com/lesson?id=2#chapter  "),"https://example.com/lesson?id=2#chapter");
assert.equal(studyUrl("http://courses.example.com"),"http://courses.example.com/");
for(const bad of ["", "invalid", "not a domain", "javascript:alert(1)", "data:text/html,test", "mailto:a@example.com", "file:///tmp/x", "//example.com", "ftp://example.com", "https://user:password@example.com", "https:///example.com", "example..com", "example.com/"+"a".repeat(2050)]){
 assert.equal(studyUrl(bad),undefined);
 assert(!GoalSchema.safeParse({...goal,steps:[{...step,study:{url:bad}}]}).success);
}
step.study={platform:"Study platform",url:"https://lessons.example.com/course?unit=4#read"};
const multi=GoalSchema.parse({...goal,steps:[step,{...step,id:crypto.randomUUID(),study:{url:"other.example.com"}}]});
assert.equal(multi.steps[1].study.url,"https://other.example.com/");
assert.deepEqual(multi.steps[0].study,step.study);
assert.deepEqual(GoalSchema.parse(JSON.parse(JSON.stringify(multi))),multi);
console.log("PASS optional study links, independent websites, valid domains, unsafe URLs and old steps.");
const make=(name,text="%PDF-1.7\n%%EOF")=>preparePdf("alice",goal.id,step.id,new File([text],name));
await assert.rejects(make("bad.pdf","html"));
await assert.rejects(make("no.txt"));
const batch=await Promise.all([make("folder test.pdf"),make("Second.PDF")]);
await savePdfs("alice",batch);
assert.equal((await listPdfs("alice")).length,2);
assert.deepEqual(await listPdfs("bob"),[]);
assert.throws(()=>savePdfs("bob",batch));
await removePdf("bob",batch[0].id);
await removePdf("alice",batch[1].id);
const [pdf]=await listPdfs("alice");
assert.equal(pdf.id,batch[0].id);
assert.equal(pdf.step,step.id);
assert.equal(pdf.blob.type,"application/pdf");
assert.equal(await pdf.blob.text(),"%PDF-1.7\n%%EOF");
assert.doesNotMatch(JSON.stringify(goal),/folder test|PDF-/);
console.log("PASS IndexedDB files survive reopen, multiple attachments, type validation, account isolation and removal.");
const [day,timed]=agenda([goal]);
assert.equal(day.end.date,"2028-03-01");
assert.equal(timed.end.dateTime,"2028-03-01T00:13:01.512Z");
const link=new URL(googleLink("alice+work@example.com",timed));
assert.equal(link.searchParams.get("authuser"),"alice+work@example.com");
assert.equal(link.searchParams.get("dates"),"20280229T235801Z/20280301T001301Z");
assert.equal(new URL(googleLink("alice@example.com",day)).searchParams.get("dates"),"20280229/20280301");
assert.doesNotMatch(JSON.stringify([day,timed,link.href]),/Private|folder test|PDF-|lessons.example.com|Study platform/);
const original=globalThis.fetch;
const controller=new AbortController();
const api=calendarClient("demo",controller.signal);
const id="test@group.calendar.google.com";
const items=new Map([["personal",{id:"personal",etag:"a",summary:"Untouched"}]]);
const writes=[];
try{
 globalThis.fetch=async(url,opts)=>{
  assert.equal(opts.headers.Authorization,"Bearer demo");
  assert.equal(new URL(url).origin,"https://www.googleapis.com");
  const endpoint=new URL(url);
  const body=opts.body?JSON.parse(opts.body):{};
  if(url.endsWith("/calendars"))return Response.json({id});
  if(opts.method==="GET"){
   assert.equal(endpoint.searchParams.get("privateExtendedProperty"),"source=daymark-v1");
   if(!endpoint.searchParams.has("pageToken"))return Response.json({items:[items.get("personal")],nextPageToken:"next"});
   return Response.json({items:[...items.values()].slice(1)});
  }
  writes.push(opts.method);
  assert.doesNotMatch(JSON.stringify(body),/Private|folder test|PDF-|lessons.example.com|Study platform/);
  const key=opts.method==="POST"?body.id:endpoint.pathname.split("/").at(-1);
  if(opts.method==="POST"){assert(!items.has(key));assert.match(key,/^[0-9a-v]{5,1024}$/)}
  else assert.equal(opts.headers["If-Match"],items.get(key).etag);
  if(opts.method==="DELETE"){items.delete(key);return new Response(null,{status:204})}
  items.set(key,{...items.get(key),...body,etag:"example"});
  return Response.json({});
 };
 assert.equal(await api.create(),id);
 await api.sync(id,[goal]);await api.sync(id,[goal]);
 assert.deepEqual(writes,["POST","POST"]);
 goal.due="2028-03-04";goal.rev++;
 await api.sync(id,[goal]);
 assert.equal(writes.at(-1),"PATCH");
 step.done="2028-03-01T00:00:00Z";goal.rev++;
 await api.sync(id,[goal]);
 assert.deepEqual(writes.slice(-2),["DELETE","DELETE"]);
 assert.equal(items.size,1);assert(items.has("personal"));
 step.done=null;goal.rev++;
 await api.sync(id,[goal]);assert.equal(items.size,3);
 goal.archived=true;goal.rev++;
 await api.sync(id,[goal]);assert.equal(items.size,1);
 await assert.rejects(api.sync("primary",[goal]),CalendarError);
 globalThis.fetch=async()=>Response.json({reason:"SERVICE_DISABLED"},{status:403});
 await assert.rejects(api.create(),err=>err.setup===true);
 controller.abort();
 await assert.rejects(api.create(),{name:"AbortError"});
 console.log("PASS Calendar dates, account links, private fields, simulated pagination, deduplication, edits, completion, restore, archive and permission errors.");
}finally{globalThis.fetch=original}
